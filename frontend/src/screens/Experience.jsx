/* S3 경험 확인: 체크한 경험만 서류에 쓴다. 답변에서 못 찾은 것은 꺼져 있다 */
import { useState } from 'react';
import { useStore, useT } from '../store.js';
import { KeptDocs } from '../components/KeptDocs.jsx';
import { written } from '../text/index.js';
import { Bar, Btn, Page, Sheet, Status, Tag, TwoLang } from '../components/ui.jsx';
import { changeFacts, chosen, compare, confirmed, fixFact, showJobs, tellMore } from '../flow.js';

function FixSheet({ f, onSave, onClose }) {
  const S = useStore(), t = useT(), [v, setV] = useState(f.ko);
  return <Sheet title={t('문장 고치기')} onClose={onClose} foot={<Btn main off={!v.trim()} onClick={() => { onSave(v); onClose(); }}>{t('저장하기')}</Btn>}>
    <p className="src">{t('서류에 쓸 한국어 문장이에요. 내가 정말 한 일만 적어 주세요.')}</p>
    <textarea id="fix" rows={3} lang="ko" value={v} maxLength={1000} onChange={e => setV(e.target.value)} autoFocus />
    <p className="src"><b>{t('내 답변 ')}{f.answer}</b> <span lang={written(S.lang, f.quote)}>“{f.quote}”</span></p>
  </Sheet>;
}
export default function Experience() {
  const S = useStore(), t = useT(), on = confirmed(S).length, [ed, setEd] = useState(null);
  const all = v => changeFacts(f => ({ ...f, on: v ? f.on || f.found : false }));
  const flip = (i, v) => changeFacts((f, j) => (j === i ? { ...f, on: v } : f));
  return <Page title={t('내가 말한 내용이 맞나요?')} sub={<>{t('맞는 것만 체크를 남겨 주세요. 체크한 경험만 서류에 들어갑니다.')}</>}>
    <KeptDocs />
    <div className="toolbar card">
      <p className="count" aria-live="polite"><b>{on}</b> / {S.facts.length} <span>{t('개 체크함')}</span></p>
      <span className="grow" />
      {/* 전체 선택은 답변에서 찾은 경험만 켠다. 못 찾은 것은 학생이 하나씩 직접 켠다 */}
      <Btn small plain onClick={() => all(true)}>{t('전체 선택')}</Btn>
      <Btn small plain onClick={() => all(false)}>{t('전체 해제')}</Btn>
    </div>
    <ul className="facts">
      {S.facts.map((f, i) => <li key={f.id + i} className={'fact' + (f.on ? ' on' : '')}>
        <label className="tick" htmlFor={'f' + i}>
          <input type="checkbox" id={'f' + i} checked={f.on} onChange={e => flip(i, e.target.checked)} />
          <span className="body">
            <span className="main"><TwoLang native={f.native} ko={f.ko} /></span>
            {(f.posting || !f.found || f.edited) && <span className="tags">
              {f.posting && <Tag kind="mine">{t('고른 공고에만 씀')}</Tag>}
              {f.edited && <Tag kind="mine">{t('고친 문장')}</Tag>}
              {!f.found && <Tag kind="bad">{t('답변에서 이 말을 찾지 못했습니다')}</Tag>}
            </span>}
          </span>
        </label>
        <details className="quote"><summary><b>{t('내 답변 ')}{f.answer}</b><span className="clip" lang={written(S.lang, f.quote)}>“{f.quote}”</span></summary><p lang={written(S.lang, f.quote)}>“{f.quote}”</p></details>
        <button type="button" className="plain fixbtn" disabled={!!S.busy} aria-label={t('고치기') + ': ' + f.ko} onClick={() => setEd(i)}>{t('고치기')}</button>
      </li>)}
    </ul>
    <div className="row"><Btn small onClick={() => tellMore()}>＋ {t('더 말하기')}</Btn></div>
    {ed !== null && S.facts[ed] && <FixSheet f={S.facts[ed]} onSave={v => fixFact(ed, v)} onClose={() => setEd(null)} />}
    <Status />
    <Bar>
      {chosen(S) && <Btn off={!on} onClick={showJobs}>{t('다른 공고')}</Btn>}
      {chosen(S) ? <Btn main off={!on} onClick={compare}>{t('고른 공고와 맞춰 보기')}</Btn> : <Btn main off={!on} onClick={showJobs}>{t('맞는 부산 공고 보기')}</Btn>}
    </Bar>
  </Page>;
}
