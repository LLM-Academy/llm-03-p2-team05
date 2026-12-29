/* S6 서류: 문장마다 근거를 보고 넣기/빼기/고치기. 완성본은 한국어로 복사한다 */
import { useEffect, useState } from 'react';
import { set, useStore, useT } from '../store.js';
import { written } from '../text/index.js';
import { Bar, Btn, Marked, Page, Sheet, Status, Tag, useWide } from '../components/ui.jsx';
import { NeedCard, postName } from './Fit.jsx';
import { copyText, selectAll } from '../copy.js';
import { answerOf, backToDocs, go, letter, patchSentence, resume, saveEdit, showJobs, stale, tellMore, used, waiting, write } from '../flow.js';

function Sentence({ s, cv, onOpen, onEdit }) {
  const S = useStore(), t = useT(), on = used(s), mine = s.keep === true && s.status !== 'ok', refs = s.refs.filter(r => S.sources[r]);
  const keep = v => patchSentence(s.key, { keep: v });
  return <li className={'sent ' + s.status + (on ? '' : ' out')}>
    <div className="head">
      <Tag kind={mine ? 'mine' : s.status} />
      {s.edited && <Tag kind="mine">{t('고친 문장')}</Tag>}
      {!on && <span className="src">· {t('글에 안 들어감')}</span>}
    </div>
    <p className="txt" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && S.trans && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    {s.reason && !mine && <p className={'why ' + s.status} lang="ko">{s.reason}</p>}
    {cv && on && <div className="period"><label htmlFor={'p' + s.key}>{t('한 기간')}</label>
      <input id={'p' + s.key} value={s.period || ''} maxLength={100} placeholder="예: 2026년 3월부터 5개월" onChange={e => patchSentence(s.key, { period: e.target.value })} />
      {!s.period && <p className="src">{t('비어 있으면 직접 적어 주세요. 이력서에 한국어로 들어갑니다.')}</p>}</div>}
    <div className="acts">
      {refs.length > 0 && <Btn small plain onClick={() => onOpen(s)}>{t('근거 ')}{refs.length} ›</Btn>}
      {!refs.length && s.edited && <span className="src">{t('확인한 경험 전체와 대조함')}</span>}
      <span className="grow" />
      {waiting(s) ? <><Btn small onClick={() => keep(false)}>{t('아니에요')}</Btn><Btn small main onClick={() => keep(true)}>{t('맞아요, 넣기')}</Btn></>
        : <>{on && <Btn small onClick={() => keep(false)}>{t('빼기')}</Btn>}
          {!on && s.status !== 'bad' && <Btn small onClick={() => keep(true)}>{s.status === 'ask' ? t('맞아요, 넣기') : t('다시 넣기')}</Btn>}</>}
      <Btn small onClick={() => onEdit(s)}>{t('고치기')}</Btn>
    </div>
  </li>;
}
function EvidenceSheet({ s, onClose }) {
  const S = useStore(), t = useT(), refs = s.refs.filter(r => S.sources[r]);
  const kind = k => (k[0] === 'F' ? t('내가 한 말') : k[0] === 'P' ? t('공고 원문') : t('내 조건'));
  return <Sheet title={t('이 문장의 근거')} onClose={onClose}>
    <p className="quoteBig" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    <ul className="refs big">{refs.map(k => <li key={k} className={'ref' + k[0]}><b>{kind(k)} · {t(S.sources[k].label)}</b><span lang={k[0] === 'F' ? written(S.lang, S.sources[k].text) : 'ko'}>“<Marked text={S.sources[k].text} against={s.ko + ' ' + (s.native || '')} />”</span></li>)}</ul>
    <p className="src">{t('문장과 겹치는 말은 노란색으로 표시했어요. ')}{t('근거와 다르면 "고치기"로 문장을 바꾸거나 빼 주세요.')}</p>
  </Sheet>;
}
function EditSheet({ s, onClose }) {
  const t = useT(), [v, setV] = useState(s.ko);
  return <Sheet title={t('문장 고치기')} onClose={onClose} foot={<Btn main off={!v.trim()} onClick={async () => (await saveEdit(s, v)) && onClose()}>{t('저장하고 근거 확인')}</Btn>}>
    <p className="src">{t('고친 문장은 내가 확인한 경험과 다시 대조합니다. 말하지 않은 숫자나 역할을 넣으면 근거 없음이 됩니다.')}</p>
    <textarea id="edit" rows={4} lang="ko" value={v} onChange={e => setV(e.target.value)} autoFocus />
    <p className="src">{[...v].length}{t('자')}</p>
    <Status />
  </Sheet>;
}

/* 연락처와 이메일. 서버와 AI로 보내지 않고 이력서 글에만 넣는다 */
function Contact() {
  const S = useStore(), t = useT();
  return <section className="card contact">
    <div className="grid">
      <div><label htmlFor="phone">{t('연락처')}</label><input id="phone" type="tel" autoComplete="off" value={S.phone} maxLength={30} placeholder="010-0000-0000" onChange={e => set({ phone: e.target.value, copied: '' })} /></div>
      <div><label htmlFor="email">{t('이메일')}</label><input id="email" type="email" autoComplete="off" value={S.email} maxLength={100} placeholder="name@example.com" onChange={e => set({ email: e.target.value, copied: '' })} /></div>
    </div>
    <p className="src">{t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.')}</p>
  </section>;
}
/* 마지막 질문. 답을 모을 곳이 정해지지 않아 아직 어디에도 보내지 않는다 */
const USE = [['yes', '네, 그대로 쓸게요'], ['edit', '고쳐서 쓸게요'], ['no', '아니요']];
function Survey() {
  const S = useStore(), t = useT(), { use, why } = S.survey, put = x => set(s => ({ survey: { ...s.survey, ...x } }));
  return <section className="card survey" aria-labelledby="surveyq">
    <h3 id="surveyq">{t('이 서류를 실제 지원에 쓸 건가요?')}</h3>
    <div className="filters" role="group">{USE.map(([k, l]) => <button key={k} type="button" aria-pressed={use === k} onClick={() => put({ use: use === k ? '' : k })}>{t(l)}</button>)}</div>
    {use && <><label htmlFor="why">{t('왜 그런지 한 줄로 적어 주세요 (선택)')}</label>
      <input id="why" value={why} maxLength={200} onChange={e => put({ why: e.target.value })} />
      <p className="src" role="status">{t('답해 주셔서 고마워요. 이 답은 아직 팀에 전해지지 않고 이 브라우저에만 남아요.')}</p></>}
  </section>;
}

export default function Documents() {
  const S = useStore(), t = useT(), wide = useWide(), [ev, setEv] = useState(null), [ed, setEd] = useState(null), [tries, setTries] = useState(0);
  const cv = S.tab === 'resume', items = cv ? S.res : S.sents, n = k => items.filter(s => s.status === k).length, left = items.filter(waiting).length;
  const decided = items.length - left, out = cv ? resume(S) : letter(S);
  const SHOW = { all: () => true, ask: waiting, bad: s => s.status === 'bad' }, shown = items.filter(SHOW[S.filter]);
  const copy = async () => {
    const ok = await copyText(out);
    set({ copied: ok ? 'ok' : 'manual' }); if (!ok) setTries(n => n + 1);
  };
  useEffect(() => { if (tries && S.copied === 'manual') selectAll(document.getElementById('final')); }, [tries]);
  const card = s => <Sentence key={s.key} s={s} cv={cv} onOpen={setEv} onEdit={setEd} />;
  let sec = '';
  const preview = items.length > 0 && <div className="previewbody">
      <h3>{cv ? t('완성된 이력서 (한국어)') : t('완성된 자기소개서 (한국어)')}</h3>
      {left > 0 && <p className="note">{t('확인하지 않은 문장 ' + left + '개는 아직 빠져 있어요.')}</p>}
      <div className={'final' + (S.copied === 'manual' ? ' whole' : '')} id="final" lang="ko" tabIndex={0}>{out || t('(넣은 문장이 없어요)')}</div>
      {cv && <p className="src">{t('이름은 복사한 뒤 직접 적으세요.')}</p>}
      {!wide && <div className="row"><Btn main off={!out} onClick={copy}>{t('글 복사하기')}</Btn></div>}
      {S.copied && <p className={S.copied === 'ok' ? 'src' : 'note'} role="status">{S.copied === 'ok' ? t('복사했습니다. 내기 전에 한 번 더 읽어 보세요.')
        : matchMedia('(pointer: coarse)').matches ? t('자동 복사가 막혀서 글 전체를 선택해 두었어요. 선택된 글을 길게 누르고 "복사"를 눌러 주세요.')
          : t('자동 복사가 막혀서 글 전체를 선택해 두었어요. Ctrl+C(맥은 ⌘C)를 눌러 주세요.')}</p>}
  </div>;
  return <Page wide title={t('문장마다 근거를 확인하세요')} sub={<span lang="ko">{postName(S)}</span>}>
    <div className="tabs" role="group">{[['letter', t('자기소개서')], ['resume', t('이력서')]].map(([k, l]) =>
      <button key={k} type="button" aria-pressed={S.tab === k} onClick={() => set({ tab: k, filter: 'all', copied: '', err: null })}>{l}</button>)}</div>

    {cv && !items.length && <div className="card"><p>{t('확인한 경험을 짧은 이력서 항목으로 바꿉니다. 학교는 AI로 보내지 않고 화면에서 넣습니다.')}</p><Btn main onClick={() => write('resume')}>{t('이력서 만들기')}</Btn><Status /></div>}

    {items.length > 0 && stale(S) && <p className="note">{t('서류를 쓴 뒤에 경험이 바뀌었어요. 바뀐 내용을 넣으려면 "다시 쓰기"를 눌러 주세요.')}</p>}
    {cv && items.length > 0 && <Contact />}

    <div className="split docs"><div className="col">
    {items.length > 0 && <>
      <div className="card progress">
        <p className="sum">{left ? t('확인할 문장 ' + left + '개가 남았어요') : t('모든 문장을 확인했어요')}</p>
        <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={decided}><i style={{ width: Math.round(decided / items.length * 100) + '%' }} /></div>
        <p className="src">{t('근거 있음 ')}{n('ok')} · {t('직접 확인 ')}{n('ask')} · {t('근거 없음 ')}{n('bad')}</p>
      </div>
      <div className="filters" role="group">{[['all', t('전체'), items.length], ['ask', t('확인할 것'), left], ['bad', t('근거 없음'), n('bad')]].map(([k, l, c]) =>
        <button key={k} type="button" aria-pressed={S.filter === k} onClick={() => set({ filter: k })}>{l} {c}</button>)}</div>
      {S.lang !== 'ko' && <label className="tick small" htmlFor="trans"><input type="checkbox" id="trans" checked={S.trans} onChange={e => set({ trans: e.target.checked })} /><span>{t('문장 번역도 보기')}</span></label>}
      {!shown.length && <p className="mute">{t('여기에 해당하는 문장이 없어요.')}</p>}
      {(cv || !S.qs) && <ul className="sents">{shown.flatMap(s => [!cv && s.section !== sec ? <li key={'h' + s.key} className="sec">{t(sec = s.section)}</li> : null, card(s)])}</ul>}
      {!cv && S.qs && S.qs.map((q, i) => {
        const txt = answerOf(S, q), size = [...txt].length, over = q.limit && size > q.limit, mine = shown.filter(s => s.section === q.section), all = items.filter(s => s.section === q.section);
        return <section key={i} className="qsec">
          <div className="qhead"><h3 lang="ko">{i + 1}. {q.text}</h3><Tag kind={over ? 'bad' : 'ok'}>{size}{q.limit ? ' / ' + q.limit : ''}{t('자')}</Tag></div>
          {over && <p className="why bad">{t((size - q.limit) + '자를 줄여야 해요. 덜 중요한 문장을 빼거나 고치세요.')}</p>}
          {q.ask && <div className="note"><b>{all.length ? t('더 말하면 좋은 내용: ') : t('아직 말한 내용이 없어 비워 두었어요. ')}</b>{S.lang !== 'ko' && q.askNative ? q.askNative : q.ask}
            <div className="row"><Btn small onClick={() => tellMore(null, q)}>{t('이 문항에 대해 더 말하기')}</Btn></div></div>}
          <ul className="sents">{mine.map(card)}</ul>
        </section>;
      })}
    </>}
    </div>{wide && items.length > 0 && <aside className="side"><section className="inspector preview">{preview}<div className="sheetfoot"><Btn main off={!out} onClick={copy}>{t('글 복사하기')}</Btn></div></section></aside>}</div>
    {!wide && preview}
    <div className="row">
      {S.fit && <Btn small onClick={() => set({ refit: true, screen: 'fit' })}>{t('중심 경험·문항 바꾸기')}</Btn>}
      {items.length > 0 && <Btn small onClick={() => write(S.tab)}>{t('다시 쓰기')}</Btn>}
      {S.doc && <Btn small onClick={backToDocs}>{t('전에 쓴 서류 보기')}</Btn>}
      <Btn small onClick={() => (S.rec ? go('jobs') : showJobs())}>{t('다른 공고 고르기')}</Btn>
    </div>
    {!(cv && !items.length) && <Status />}
    {S.fit && <details className="card"><summary>{t('공고와 맞춰 본 결과')}</summary><ul className="needs">{S.fit.needs.map((x, i) => <NeedCard key={i} n={x} />)}</ul></details>}
    {items.length > 0 && <Survey />}
    <p className="note">{t('비자가 궁금하면 외국인종합안내센터(국번 없이 1345)에 물어보세요. 이 서비스는 비자 허가를 보장하지 않아요.')}</p>
    {ev && <EvidenceSheet s={ev} onClose={() => setEv(null)} />}
    {ed && <EditSheet s={ed} onClose={() => setEd(null)} />}
    <Bar>{items.length > 0 ? null : <Btn onClick={() => go('fit')}>{t('맞춰 보기로')}</Btn>}</Bar>
  </Page>;
}
