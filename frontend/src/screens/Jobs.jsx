/* S4 공고: 순위가 높은 3개 + '더 보기'로 나머지 맞는 공고 + 직접 붙여넣은 공고. 카드에는 고를 때 필요한 것만 두고, 자세한 내용은 눌러서 본다.
   상세와 붙여넣기는 components/jobparts.jsx에 있다 */
import { useRef } from 'react';
import { set, useStore, useT } from '../store.js';
import { Columns2 } from 'lucide-react';
import { Bar, Btn, Page, Status, Tag, TwoLang, useWide } from '../components/ui.jsx';
import { Found, FEW, JobSheet, More, PasteSheet, useEnds, useJobs, visaOf, whyOf } from '../components/jobparts.jsx';
import { KeptDocs } from '../components/KeptDocs.jsx';
import { askForPost, askedPost, chosen, fits, go, linkUp, openCompare, showJobs } from '../flow.js';
import { nearArea, payText, shortPay } from '../words.js';
import { SHOW } from '../show.js';

/* '더 보기'를 한 번 누를 때 나오는 수. 한꺼번에 다 펼치면 휴대폰에서 너무 길어진다 */
const STEP = 5;
/* 목록과 상세가 나란히. 좁은 화면에서는 상세가 창으로 뜬다 */
function Board() {
  const S = useStore(), t = useT(), ends = useEnds(), wide = useWide(), { r, sheetJob, all, open, canFilter, visaPick, hidden, shown, pasting } = useJobs(), rows = useRef(null);
  /* 누른 버튼이 사라지므로 새로 나온 첫 공고로 옮겨 준다(키보드·화면 읽기 프로그램) */
  const showMore = () => { const n = all.length; set({ moreJobs: open + STEP }); setTimeout(() => rows.current?.children[n]?.querySelector('button')?.focus(), 0); };
  return <>
    <div className="aj slim">
      <div className="col">
        <div className="linkrow"><Btn small plain onClick={() => go('profile')}>{t('조건 바꾸기')}</Btn>
          {r.jobs.length > 0 && r.link !== 'done' && <Btn small plain onClick={linkUp}>{t('내 경험과 이어지는 점 보기')} ›</Btn>}
          {SHOW.compare && r.jobs.length > 1 && <Btn small plain className="withicon" onClick={openCompare}><Columns2 size={16} aria-hidden="true" />{t('두 공고 나란히 비교')}</Btn>}</div>
        {canFilter && <div className="visapick" role="group" aria-label={t('비자로 골라 보기')}>{[['all', t('전체')], ['ok', t('{visa} 적힌 공고').replace('{visa}', S.visa)], ['ask', t('비자 확인 필요')]].map(([k, name]) =>
          <button key={k} type="button" aria-pressed={visaPick === k} disabled={!!S.busy} onClick={() => set({ visaPick: k, moreJobs: 0 })}>{name}</button>)}</div>}
        <ul className="rows" ref={rows}>{all.map(m => { const p = m.job, on = wide && !pasting && shown?.job.id === p.id, why = whyOf(m, t), visa = visaOf(m, S.visa); return <li key={p.id} className="jobcard">
          <button type="button" className={'ro' + (on ? ' on' : '')} aria-pressed={wide ? on : undefined} onClick={() => set({ sheet: 'job:' + p.id })}>
            <span className="r"><span lang="ko">{[p.company, nearArea(p.area)].filter(Boolean).join(' · ')}</span><span className={p.deadline ? '' : 'warn'}>{ends(p.deadline)}</span></span>
            <b className="rt" lang="ko">{p.title}</b>
            <span className="pay" lang="ko">{shortPay([p.employment, payText(p.salary)].filter(Boolean).join(' · '))}{!p.salary && <>{p.employment ? ' · ' : ''}<span lang={S.ui}>{t('급여 안 적혀 있음')}</span></>}</span>
            {m.link ? <span className="linkline"><TwoLang native={m.link.native} ko={m.link.ko} /></span> : why && <span className="linkline">{t('맞는 이유')}: {why}</span>}
            {visa && <span className={'visaline ' + visa}>{visa === 'ok' ? '✓ ' + t('{visa} 적혀 있음').replace('{visa}', S.visa) : t('비자 확인 필요')}</span>}
            {(S.pick === p.id || m.pasted || m.recheck || m.lacking.length > 0) && <span className="tags">{S.pick === p.id && <Tag kind="ok">{t('고른 공고')}</Tag>}{m.pasted && <Tag kind="mine">{t('붙여넣은 공고')}</Tag>}{m.recheck && <Tag kind="ask">{t('다시 확인 필요')}</Tag>}{m.lacking.length > 0 && <Tag kind="bad">{t('부족한 점 ')}{m.lacking.length}</Tag>}</span>}
          </button>
        </li>; })}</ul>
        {hidden > 0 && <Btn className="morejobs" onClick={showMore}>{t('공고 더 보기 (' + hidden + '개 남음)')}</Btn>}
        {r.jobs.length < FEW && <Found />}
        <More />
      </div>
      {wide && <div className="det">{pasting ? <PasteSheet inline /> : shown && <JobSheet m={shown} inline />}</div>}
    </div>
    {!wide && sheetJob && <JobSheet m={sheetJob} />}
    {!wide && S.sheet === 'paste' && <PasteSheet />}
  </>;
}

export default function Jobs() {
  const S = useStore(), t = useT(), r = S.rec, done = askedPost(S), wide = useWide();
  if (!r) return <Page wide title={t('맞는 부산 공고')}>{!S.busy && <p>{t('지금 조건으로 공고를 다시 찾아 주세요.')}</p>}<Status />
    <Bar>{!S.busy && <><Btn onClick={() => go('experience')}>{t('경험 확인으로')}</Btn><Btn onClick={() => set({ sheet: 'paste' })}>{t('다른 공고 붙여넣기')}</Btn><Btn main onClick={showJobs}>{t('공고 다시 찾기')}</Btn></>}</Bar>
    {S.sheet === 'paste' && <PasteSheet />}</Page>;
  const n = fits(r).length, real = r.source === 'real';
  return <Page wide tight={!wide} title={!n ? t('지금 조건에 맞는 공고가 없습니다') : t('조건에 맞는 부산 공고 ' + n + '개')}
    sub={real ? r.date && t('{date} 기준 · 지원 전 원문 마감일 확인').replace('{date}', r.date) : <span className="tag ask demo-tag">{t('가상 공고예요. 실제 채용이 아니에요.')}</span>}>
    <KeptDocs />
    {!chosen(S) && S.sheet !== 'paste' && <Status />}
    <Board />
    {chosen(S) && <Bar stick top={(S.busy || S.err) && S.sheet !== 'paste' ? <Status /> : done ? <p className="barnote">{t('공고 질문에 답했습니다. 이제 맞춰 볼 수 있어요.')}</p> : null}>
      <Btn main onClick={() => go('plan')}>{t('지원 준비하기')}</Btn>
      {!done && <Btn className="qlink" onClick={askForPost}>{t('공고 질문 받기')}</Btn>}
    </Bar>}
  </Page>;
}
