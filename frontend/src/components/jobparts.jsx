/* 공고 화면의 부품: 마감일, 상세, 붙여넣기 */
import { useRef, useState } from 'react';
import { set, useStore, useT } from '../store.js';
import { copyText, selectAll } from '../copy.js';
import { written } from '../text/index.js';
import { Btn, Sheet, Status, Tag, TwoLang } from './ui.jsx';
import { choose, chosen, go, oneStopDocs, parsePaste } from '../flow.js';
import { payText } from '../words.js';
import KB from '../data/koreanBreakdown.json';
import { explainTerms } from '../jobTerms.js';
import { matchText } from '../matchText.js';

/* ---------- 한국어 실력 구체화: 미리 만들어 둔 3영역(말하기·듣기/쓰기/읽기) 수준 ---------- */
const SKILLS = [['speaking', '말하기·듣기'], ['writing', '쓰기'], ['reading', '읽기']];
export const breakdownOf = id => (id && KB.jobs?.[id]) || null;
/* 점 3개(●●○). 채운 점 #0B6E75, 빈 점 #D1DFE0. 읽어 주는 이름은 옆의 글자가 맡는다 */
export function Dots({ n }) {
  return <span className="kb-dots" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;
}
/* 문구가 이미 '한국어'로 시작하면 한국어 화면에서는 앞에 '한국어'를 또 붙이지 않는다 */
const saysKorean = (ui, v) => ui === 'ko' && /^한국어/.test(v || '');
/* 목록 카드: 한국어 수준 옆에 점 세로줄 하나만. 긴 설명은 상세 창에 있다.
   실제 공고는 미리 만든 점(koreanBreakdown.json)이 없으므로, 공고에 적힌 한국어 문구를 그대로 보여 준다 */
export function KoreanRow({ job }) {
  const S = useStore(), t = useT(), b = breakdownOf(job?.id);
  if (!b) return job?.korean ? <span className="kb-row"><span className="kb-lvl long">{!saysKorean(S.ui, job.korean) && t('한국어') + ' '}<span lang="ko">{job.korean}</span></span></span> : null;
  const s = b.speaking.level, w = b.writing.level, r = b.reading.level;
  const label = t('한국어 실력: 말하기 ' + s + '단계, 쓰기 ' + w + '단계, 읽기 ' + r + '단계');
  return <span className="kb-row" role="img" aria-label={label}>
    {job.korean && <span className="kb-lvl">{t('한국어')} {t(job.korean)}</span>}
    <span className="kb-item"><b>{t('말하기')}</b> <Dots n={s} /></span>
    <span className="kb-item"><b>{t('쓰기')}</b> <Dots n={w} /></span>
    <span className="kb-item"><b>{t('읽기')}</b> <Dots n={r} /></span>
  </span>;
}
/* 번역이 없어 한국어 원문이 그대로 남는 값(예: 실제 공고의 'TOPIK 4급 이상')은 lang="ko"로 감싼다 */
const koLang = s => (typeof s === 'string' && /[가-힣]/.test(s) ? <span lang="ko">{s}</span> : s);
/* 상세 창: 이 공고가 실제로 뭘 하는지 3영역으로 풀어 쓴 상자. 근거는 공고 원문 그대로 */
export function KoreanBox({ job }) {
  const S = useStore(), t = useT(), b = breakdownOf(job?.id);
  if (!b) return null;
  const ui = S.ui || 'ko';
  return <section className="kb-box" aria-label={t('이 공고의 실제 한국어 수준')}>
    <div className="kb-head"><h4>{t('이 공고의 실제 한국어 수준')}</h4><span className="kb-tag">{t('업무 내용 기준 추정')}</span></div>
    <p className="kb-note">{t('공식 TOPIK 등급이 아니라, 공고에 적힌 일을 기준으로 추정했어요.')}</p>
    {/* 점 3개 범례: ●○○ 단어·짧은 확인 · ●●○ 정해진 업무 설명·이메일 · ●●● 돌발 대응·서류 작성 */}
    <p className="kb-legend">
      <span><Dots n={1} />{t('단어·짧은 확인')}</span>
      <span><i className="kb-legend-sep" aria-hidden="true">·</i><Dots n={2} />{t('정해진 업무 설명·이메일')}</span>
      <span><i className="kb-legend-sep" aria-hidden="true">·</i><Dots n={3} />{t('돌발 대응·서류 작성')}</span>
    </p>
    <ul className="kb-list">{SKILLS.map(([k, label]) => {
      const it = b[k];
      return <li key={k}>
        <span className="kb-skill"><b>{t(label)}</b><Dots n={it.level} /><span className="kb-sr">{t(it.level + '단계')}</span></span>
        <span className="kb-desc" lang={ui === 'zh' ? 'zh-CN' : ui}>{it[ui] || it.ko}</span>
      </li>;
    })}</ul>
    <details className="kb-ev"><summary>{t('공고 문구로 보기')}</summary>
      <ul>{SKILLS.map(([k, label]) => <li key={k}><b>{t(label)}</b><span lang="ko">“{b[k].evidence}”</span></li>)}</ul>
    </details>
  </section>;
}
/* 상세 창: 공고에 실제로 적힌 말만 보고 헷갈리는 표현을 풀어 준다(접힌 채로 시작) */
export function JobTerms({ job, open }) {
  const S = useStore(), t = useT(), groups = explainTerms(job);
  if (!groups.length) return null;
  const ui = S.ui || 'ko', n = groups.reduce((a, g) => a + g.items.length, 0);
  return <details className="terms" open={open || undefined}>
    <summary>{t('이 공고에서 헷갈리는 표현 풀어 보기')}<span className="terms-n" aria-hidden="true">{n}</span></summary>
    <p className="src">{t('공고에 적힌 말만 보고 풀어 줘요.')}</p>
    {groups.map(g => <div key={g.id} className="term-group">
      <h4>{g.title[ui] || g.title.ko}</h4>
      <ul>{g.items.map(it => <li key={it.id}>{it[ui] || it.ko}</li>)}</ul>
    </div>)}
  </details>;
}

/* 카드의 '맞는 이유' 한 줄. 서버가 준 맞는 점(한국어)에서 화면 언어로 옮길 수 있는 것만 최대 3개 고른다 */
export function whyOf(m, t) {
  const has = re => (m.good || []).some(x => re.test(x));
  return [has(/^희망 직무/) && t(m.job.category), has(/언어:/) && t('내 언어를 쓰는 일'), has(/^(TOPIK|KIIP|사회통합|한국어)/) && t('한국어 조건 맞음'), has(/^신입도/) && t('신입 지원 가능')].filter(Boolean).slice(0, 3).join(' · ');
}
/* 공고에 내 비자가 적혀 있지 않아 회사에 물어봐야 하는 공고. 서버가 준 질문에 비자 질문이 있는지로 안다 */
export const asksVisa = m => (m.ask || []).some(x => /비자도 지원할 수 있나요/.test(x));
/* 공고에 내 비자가 적혀 있는 공고('ok')인지, 회사에 물어봐야 하는 공고('ask')인지. 붙여넣은 공고는 맞춰 본 결과가 없어 빈칸이다 */
export const visaOf = (m, visa) => ((m.good || []).includes('공고에 ' + visa + ' 표시가 있음') ? 'ok' : asksVisa(m) ? 'ask' : '');
/* 맞는 공고가 이 수보다 적으면 '찾은 공고 붙여넣기'를 크게 보여 준다 */
export const FEW = 3;
/* 지금 보여 줄 공고: 붙여넣은 공고(맨 위) > 추천 공고 > 누른 공고 > 고른 공고 > 첫 공고 */
export function useJobs() {
  const S = useStore(), r = S.rec, more = r?.more || [];
  /* 비자로 골라 보기. 두 종류가 모두 있을 때만 고를 수 있고, '더 보기'에 숨은 공고까지 함께 거른다. 붙여넣은 공고는 '전체'에서만 보인다 */
  const fit = [...(r?.jobs || []), ...more], kinds = new Set(fit.map(m => visaOf(m, S.visa))), canFilter = kinds.has('ok') && kinds.has('ask');
  const visaPick = canFilter ? S.visaPick || 'all' : 'all', list = visaPick === 'all' ? fit : fit.filter(m => visaOf(m, S.visa) === visaPick), base = r?.jobs.length || 0;
  /* 고른 공고가 '더 보기' 안에 있으면 거기까지 펼쳐 둔다 */
  const open = Math.max(S.moreJobs || 0, list.findIndex(m => m.job.id === S.pick) + 1 - base);
  const all = [...(visaPick === 'all' ? S.pasted || [] : []).map(p => ({ job: p, good: [], lacking: [], ask: [], recheck: false, link: null, pasted: true })), ...list.slice(0, base + open)];
  const sheetJob = S.sheet?.startsWith('job:') && all.find(m => 'job:' + m.job.id === S.sheet);
  return { r, sheetJob, all, open, canFilter, visaPick, hidden: Math.max(0, list.length - base - open), shown: sheetJob || all.find(m => m.job.id === S.pick) || all[0], pasting: S.sheet === 'paste' || (chosen(S) && !S.job && !sheetJob) };
}
export function useEnds() {
  const t = useT();
  return d => (!d ? t('마감일 확인 필요') : d === '상시' ? t('상시 채용') : t(Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8)) + '일 마감'));
}
/* 화면 언어로 옮겨 보여 준다. both면(회사에 보낼 질문) 복사될 한국어도 아래에 함께 둔다 */
function Said({ text, both }) {
  const S = useStore(), t = useT(), said = S.ui !== 'ko' && matchText(text, t);
  return said ? <>{said}{both && <span className="ko" lang="ko">{text}</span>}</> : <span lang="ko">{text}</span>;
}
function List({ kind, title, items }) {
  return items?.length > 0 && <div className={'list ' + kind}><Tag kind={kind}>{title} {items.length}</Tag><ul>{items.map((x, i) => <li key={i}><Said text={x} both={kind === 'ask'} /></li>)}</ul></div>;
}
/* 줄로 나뉜 글(자격 요건·우대 사항·복리 후생 등). 붙여넣은 공고 상세에서 보여 준다 */
function Lines({ kind, title, text }) {
  const items = String(text || '').split('\n').map(x => x.trim()).filter(Boolean);
  return items.length > 0 && <div className={'list ' + kind}><Tag kind={kind}>{title} {items.length}</Tag><ul>{items.map((x, i) => <li key={i} lang="ko">{x}</li>)}</ul></div>;
}
/* inline이면 목록 옆의 칸, 아니면 창으로 뜬다 */
function Panel({ title, name, onClose, foot, footClass, inline, children }) {
  if (!inline) return <Sheet title={title} name={name} onClose={onClose} foot={foot} footClass={footClass}>{children}</Sheet>;
  return <section className="inspector" aria-label={name || title}><div className="sheethead"><h3>{title}</h3></div><div className="sheetbody">{children}</div>{foot && <div className={'sheetfoot' + (footClass ? ' ' + footClass : '')}>{foot}</div>}</section>;
}
/* 회사에 물어볼 것. 한국어 질문을 한 번에 복사해 회사에 보낼 수 있다 */
export function Ask({ items }) {
  const t = useT(), box = useRef(null), [done, setDone] = useState('');
  const copy = async () => { const ok = await copyText(items.join('\n')); setDone(ok ? 'ok' : 'manual'); if (!ok) selectAll(box.current.querySelector('ul')); };
  return items?.length > 0 && <div ref={box}><List kind="ask" title={t('회사에 물어볼 것')} items={items} />
    <div className="row askcopy"><Btn small onClick={copy}>{t('질문 복사하기')}</Btn>{done && <span className="src" role="status">{done === 'ok' ? t('복사했습니다.') : t('질문을 선택해 두었어요. 복사를 눌러 주세요.')}</span>}</div></div>;
}
export function JobSheet({ m, inline }) {
  const S = useStore(), t = useT(), ends = useEnds(), p = m.job, picked = S.pick === p.id, l = m.link;
  const close = () => set({ sheet: null });
  /* 서류 한 번에 만들기: 진행 창을 띄우고 비교 → 자기소개서 → 이력서 → 포트폴리오를 차례로 만든다 */
  const oneStop = () => { if (!inline) set({ sheet: null }); oneStopDocs(); };
  return <Panel inline={inline} title={<span lang="ko">{p.title}</span>} name={p.title} onClose={close} footClass={picked && !inline ? 'stack' : undefined}
    foot={picked
      ? <><Btn main onClick={() => go('plan')}>{t('지원 준비하기')}</Btn><Btn plain onClick={oneStop}>{t('서류 한 번에 만들기')}</Btn></>
      : <Btn main onClick={() => choose(p.id)}>{t('이 공고 고르기')}</Btn>}>
    <p className="mute" lang="ko">{[p.company, p.area, p.employment, payText(p.salary)].filter(Boolean).join(' · ')}</p>
    <p><Tag kind="mine">{ends(p.deadline)}</Tag> {p.korean && <><Tag>{!saysKorean(S.ui, p.korean) && t('한국어') + ' '}{koLang(t(p.korean))}</Tag> </>}{koLang(t(p.category))}</p>
    {m.recheck && <p className="note"><b>{t('다시 확인 필요. ')}</b>{t('팀이 확인한 지 오래된 공고입니다. 아직 모집 중인지 원래 공고에서 먼저 보세요.')}</p>}
    {/* 가장 궁금한 것부터: 내 조건으로 지원할 수 있는지, 무엇을 물어봐야 하는지 */}
    {m.good.length + m.lacking.length + m.ask.length > 0 && <section className="can"><h4>{t('지원할 수 있나요?')}</h4>
      <List kind="ok" title={t('맞는 점')} items={m.good} />
      <List kind="bad" title={t('부족한 점')} items={m.lacking} />
      <Ask key={p.id} items={m.ask} />
      <p className="src">{t('추천은 합격이나 비자 허가를 뜻하지 않아요.')}</p></section>}
    {p.duties && <p lang="ko">{p.duties}</p>}
    {/* 붙여넣은 공고는 맞춰 본 결과가 아직 없어 자격 요건을 펼쳐 둔다 */}
    {(p.requirements || p.preferences) && <details key={'req' + p.id} className="terms" open={m.pasted || undefined}><summary>{t('자격 요건·우대 사항 보기')}</summary>
      {p.requirements && <Lines kind="ask" title={t('자격 요건')} text={p.requirements} />}
      {p.preferences && <Lines kind="mine" title={t('우대 사항')} text={p.preferences} />}</details>}
    <KoreanBox job={p} />
    {l && <div className="list"><Tag kind="mine">{t('내 경험과 이어지는 점')}</Tag><p><TwoLang native={l.native} ko={l.ko} /></p>
      <ul className="refs">{l.refs.map(k => { const f = S.facts.find(x => x.id === k); return f && <li key={k}><b>{t('내 답변 ')}{f.answer}</b><span lang={written(S.lang, f.quote)}>“{f.quote}”</span></li>; })}</ul></div>}
    {(p.benefits || p.workDays) && <details className="terms"><summary>{t('복리 후생·근무 시간 보기')}</summary>
      {p.benefits && <Lines kind="mine" title={t('복리 후생')} text={p.benefits} />}
      {p.workDays && <Lines kind="mine" title={t('근무 시간')} text={p.workDays} />}</details>}
    <JobTerms job={p} />
    {p.documents && <p className="src">{t('제출 서류: ')}<span lang="ko">{p.documents}</span></p>}
    <p className="src">{p.url && <><a className="joblink" href={p.url} target="_blank" rel="noopener noreferrer">{t('원문 공고 보기')} ↗</a> · </>}{p.source === 'pasted' ? t('직접 넣은 공고라 원문과 마감일을 꼭 다시 확인하세요.') : t(p.checkedOn + '에 확인한 내용입니다. 지원하기 전에 원래 공고를 다시 보세요.')}</p>
  </Panel>;
}
export function PasteSheet({ inline }) {
  const S = useStore(), t = useT(), len = [...(S.text || '').trim()].length;
  const close = () => set({ sheet: null });
  return <Panel inline={inline} title={S.rec?.jobs.length < FEW ? t('찾은 공고 붙여넣기') : t('다른 공고 붙여넣기')} onClose={close} footClass="stack"
    foot={<><Btn main onClick={parsePaste}>{t('이 공고 분석하기')}</Btn><Btn plain onClick={close}>{t('닫기')}</Btn></>}>
    <div className="pasteform">
      <p className="mute">{t('공고 주소나 공고 내용 가운데 하나만 넣으면 돼요. 회사·직무·업무를 정리해 목록 맨 위에 추가합니다.')}</p>
      <label htmlFor="paste-url">{t('공고 주소')}</label>
      <input id="paste-url" type="url" inputMode="url" autoComplete="off" value={S.pasteUrl || ''} maxLength={2000} placeholder="https://..." onChange={e => set({ pasteUrl: e.target.value })} />
      <p className="src">{t('고용24, 공공기관, 대학, 회사 홈페이지의 공고는 주소만 넣어도 돼요.')}</p>
      {/* 주소를 못 읽으면 "아래 칸에 붙여넣어 주세요"가 바로 이 자리에 나온다 */}
      <Status />
      <label htmlFor="post">{t('공고 내용')}</label>
      <p className="src">{t('사람인, 잡코리아 같은 채용 사이트의 공고는 내용을 복사해서 넣어 주세요. 전화번호와 이메일은 지웁니다.')}</p>
      <textarea id="post" rows={6} lang="ko" value={S.text} maxLength={12000} placeholder={t('예: 회사명, 모집 직무, 업무 내용, 자격 요건, 근무 지역, 마감일을 공고에서 그대로 복사해 붙여넣으세요.')} onChange={e => set({ text: e.target.value })} />
      <p className="src">{len} / 12,000 · {t('100자 이상 붙여넣어 주세요.')}</p>
    </div>
  </Panel>;
}
/* 맞는 공고가 적을 때 목록 바로 아래(공고가 없으면 맨 위)에 크게 보여 주는 칸 */
export function Found() {
  const S = useStore(), t = useT();
  return <section className="found">
    <h2>{t('직접 찾은 공고가 있나요?')}</h2>
    <p>{t('공고 주소나 공고 내용을 넣으면, 그 공고에 맞춰 서류를 만들어요.')}</p>
    <Btn main={!chosen(S)} onClick={() => set({ sheet: 'paste' })}>{t('찾은 공고 붙여넣기')}</Btn>
  </section>;
}
/* 목록 아래: 직접 찾은 공고, 조건 조금 완화해서 더 보기(조건 하나만 달라 숨긴 공고를 이유와 함께 펼침) */
export function More() {
  const S = useStore(), t = useT(), near = S.rec?.near || [];
  return <div className="more">
    {!(S.rec?.jobs.length < FEW) && <button type="button" className="pastebtn" onClick={() => set({ sheet: 'paste' })}>
      <b>{t('다른 공고 붙여넣기')}</b><span>{t('공고 주소나 내용을 넣으면 이 목록 맨 위에 추가돼요')}</span>
    </button>}
    {near.length > 0 && <details className="card relax"><summary>{t('조건 조금 완화해서 더 보기')}<span className="cnt">{near.length}</span></summary>
      <p className="src">{t('조건 하나만 맞지 않아 숨겨 둔 공고예요. 걸린 이유를 보고 지원할 수 있는지 직접 판단해 보세요.')}</p>
      <ul className="nearlist">{near.map(m => <li key={m.id}>
        <b lang="ko">{m.company} {m.title}</b>
        <span className="whyline">{t('걸린 이유:')} <Said text={m.reason} /></span>
      </li>)}</ul>
    </details>}
  </div>;
}
