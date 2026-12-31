/* 공고 화면의 부품: 마감일, 상세, 붙여넣기 */
import { useRef, useState } from 'react';
import { set, useStore, useT } from '../store.js';
import { copyText, selectAll } from '../copy.js';
import { written } from '../text/index.js';
import { Btn, Sheet, Status, Tag, TwoLang } from './ui.jsx';
import { away, checkPost, choose, chosen } from '../flow.js';
import { payText } from '../words.js';
import KB from '../data/koreanBreakdown.json';
import { explainTerms } from '../jobTerms.js';

/* ---------- 한국어 실력 구체화: 미리 만들어 둔 3영역(말하기·듣기/쓰기/읽기) 수준 ---------- */
const SKILLS = [['speaking', '말하기·듣기'], ['writing', '쓰기'], ['reading', '읽기']];
export const breakdownOf = id => (id && KB.jobs?.[id]) || null;
/* 점 3개(●●○). 채운 점 #0B6E75, 빈 점 #D1DFE0. 읽어 주는 이름은 옆의 글자가 맡는다 */
export function Dots({ n }) {
  return <span className="kb-dots" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;
}
/* 목록 카드: 한국어 수준 옆에 점 세로줄 하나만. 긴 설명은 상세 창에 있다.
   실제 공고는 미리 만든 점(koreanBreakdown.json)이 없으므로, 공고에 적힌 한국어 문구를 그대로 보여 준다 */
export function KoreanRow({ job }) {
  const t = useT(), b = breakdownOf(job?.id);
  if (!b) return job?.korean ? <span className="kb-row"><span className="kb-lvl long">{t('한국어')} <span lang="ko">{job.korean}</span></span></span> : null;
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
export function JobTerms({ job }) {
  const S = useStore(), t = useT(), groups = explainTerms(job);
  if (!groups.length) return null;
  const ui = S.ui || 'ko', n = groups.reduce((a, g) => a + g.items.length, 0);
  return <details className="terms">
    <summary>{t('이 공고에서 헷갈리는 표현 풀어 보기')}<span className="terms-n" aria-hidden="true">{n}</span></summary>
    <p className="src">{t('공고에 적힌 말만 보고 풀어 줘요.')}</p>
    {groups.map(g => <div key={g.id} className="term-group">
      <h4>{g.title[ui] || g.title.ko}</h4>
      <ul>{g.items.map(it => <li key={it.id}>{it[ui] || it.ko}</li>)}</ul>
    </div>)}
  </details>;
}

const POST = '부산 화장품 회사 해외 마케팅 신입 (가상 공고)\n베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다.\n베트남 고객의 문의와 의견을 정리해 팀에 전달합니다.\n4년제 대학 졸업자 또는 졸업 예정자\n한국어로 업무 대화가 가능한 분\n베트남어 가능자 우대';

/* 지금 보여 줄 공고: 붙여넣기 > 누른 공고 > 고른 공고 > 첫 공고 */
export function useJobs() {
  const S = useStore(), r = S.rec, sheetJob = S.sheet?.startsWith('job:') && r.jobs.find(m => 'job:' + m.job.id === S.sheet);
  return { r, sheetJob, shown: sheetJob || r.jobs.find(m => m.job.id === S.pick) || r.jobs[0], pasting: S.sheet === 'paste' || (chosen(S) && !S.job && !sheetJob) };
}
export function useEnds() {
  const t = useT();
  return d => (!d ? t('마감일 확인 필요') : d === '상시' ? t('상시 채용') : t(Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8)) + '일 마감'));
}
function List({ kind, title, items }) {
  return items?.length > 0 && <div className={'list ' + kind}><Tag kind={kind}>{title} {items.length}</Tag><ul>{items.map((x, i) => <li key={i} lang="ko">{x}</li>)}</ul></div>;
}
/* inline이면 목록 옆의 칸, 아니면 창으로 뜬다 */
function Panel({ title, name, onClose, foot, inline, children }) {
  if (!inline) return <Sheet title={title} name={name} onClose={onClose} foot={foot}>{children}</Sheet>;
  return <section className="inspector" aria-label={name || title}><div className="sheethead"><h3>{title}</h3></div><div className="sheetbody">{children}</div>{foot && <div className="sheetfoot">{foot}</div>}</section>;
}
/* 회사에 물어볼 것. 한국어 질문을 한 번에 복사해 회사에 보낼 수 있다 */
function Ask({ items }) {
  const t = useT(), box = useRef(null), [done, setDone] = useState('');
  const copy = async () => { const ok = await copyText(items.join('\n')); setDone(ok ? 'ok' : 'manual'); if (!ok) selectAll(box.current.querySelector('ul')); };
  return items?.length > 0 && <div ref={box}><List kind="ask" title={t('회사에 물어볼 것')} items={items} />
    <div className="row askcopy"><Btn small onClick={copy}>{t('질문 복사하기')}</Btn>{done && <span className="src" role="status">{done === 'ok' ? t('복사했습니다.') : t('질문을 선택해 두었어요. 복사를 눌러 주세요.')}</span>}</div></div>;
}
export function JobSheet({ m, inline }) {
  const S = useStore(), t = useT(), ends = useEnds(), p = m.job, picked = S.pick === p.id, l = m.link;
  const close = () => set({ sheet: null });
  return <Panel inline={inline} title={<span lang="ko">{p.title}</span>} name={p.title} onClose={close} foot={picked ? (inline ? <Tag kind="ok">{t('고른 공고 ✓')}</Tag> : <Btn main onClick={close}>{t('고른 공고 ✓')}</Btn>) : <Btn main onClick={() => choose(p.id)}>{t('이 공고 고르기')}</Btn>}>
    <p className="mute" lang="ko">{[p.company, p.area, p.employment, payText(p.salary)].filter(Boolean).join(' · ')}</p>
    <p><Tag kind="mine">{ends(p.deadline)}</Tag> {p.korean && <><Tag>{t('한국어')} {koLang(t(p.korean))}</Tag> </>}{koLang(t(p.category))}</p>
    {p.duties && <p lang="ko">{p.duties}</p>}
    {m.recheck && <p className="note"><b>{t('다시 확인 필요. ')}</b>{t('팀이 확인한 지 오래된 공고입니다. 아직 모집 중인지 원래 공고에서 먼저 보세요.')}</p>}
    <KoreanBox job={p} />
    <JobTerms job={p} />
    <List kind="ok" title={t('맞는 점')} items={m.good} />
    <List kind="bad" title={t('부족한 점')} items={m.lacking} />
    <Ask key={p.id} items={m.ask} />
    {l && <div className="list"><Tag kind="mine">{t('내 경험과 이어지는 점')}</Tag><p><TwoLang native={l.native} ko={l.ko} /></p>
      <ul className="refs">{l.refs.map(k => { const f = S.facts.find(x => x.id === k); return f && <li key={k}><b>{t('내 답변 ')}{f.answer}</b><span lang={written(S.lang, f.quote)}>“{f.quote}”</span></li>; })}</ul></div>}
    {p.documents && <p className="src">{t('제출 서류: ')}<span lang="ko">{p.documents}</span></p>}
    <p className="src"><a className="joblink" href={p.url} target="_blank" rel="noopener noreferrer">{t('원문 공고 보기')} ↗</a> · {t(p.checkedOn + '에 확인한 내용입니다. 지원하기 전에 원래 공고를 다시 보세요.')}</p>
  </Panel>;
}
export function PasteSheet({ inline }) {
  const S = useStore(), t = useT(), ok = chosen(S) && !S.job;
  return <Panel inline={inline} title={t('찾은 공고 붙여넣기')} onClose={() => set({ sheet: null })}
    foot={ok ? <Btn main onClick={() => set({ sheet: null })}>{t('이 공고로 하기')}</Btn> : <Btn main onClick={checkPost}>{t('이 공고 확인하기')}</Btn>}>
    <p className="mute">{t('공고 내용을 그대로 붙여 넣으세요. 비자와 TOPIK 조건을 먼저 확인합니다. 전화번호와 이메일은 AI로 보내기 전에 지웁니다.')}</p>
    <textarea id="post" rows={9} lang="ko" value={S.text} maxLength={8000} onChange={e => set(s => ({ text: e.target.value, ...(s.pick !== 'own' ? { ...away(s), pick: 'own', warn: [] } : {}) }))} />
    {!S.text && <Btn small onClick={() => set({ text: POST })}>{t('가상 공고 넣어 보기')}</Btn>}
    {ok && <p><Tag kind="ok">{t('확인한 공고')}</Tag></p>}
    {S.warn.map((x, i) => <p key={i} className="err" lang="ko">{x}</p>)}
    {(S.sheet === 'paste' || !ok) && <Status />}
  </Panel>;
}
/* 목록 아래: 직접 찾은 공고, 조건 하나가 달라 빠진 공고 */
export function More() {
  const S = useStore(), t = useT(), { near } = S.rec;
  return <div className="more">
    <button type="button" className="pastebtn" onClick={() => choose('own', S.pick && !S.job && S.pick !== 'own' ? S.text : '')}>
      <b>{t('직접 찾은 공고가 있나요?')}</b><span>{t('붙여 넣으면 그 공고로 씁니다')}</span>
    </button>
    {chosen(S) && !S.job && <p className="card" lang="ko"><Tag kind="ok">{t('고른 공고')}</Tag> {S.text.split('\n')[0]}</p>}
    {near.length > 0 && <details className="card"><summary>{t('조건 하나가 달라 빠진 공고 ' + near.length + '개')}</summary><ul lang="ko">{near.map(m => <li key={m.id}>{m.company} {m.title}: {m.reason}</li>)}</ul></details>}
  </div>;
}
