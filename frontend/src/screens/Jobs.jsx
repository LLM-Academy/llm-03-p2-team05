/* S4 공고: 추천 최대 3개 + 직접 붙여넣은 공고. 상세와 붙여넣기는 components/jobparts.jsx에 있다 */
import { set, useStore, useT } from '../store.js';
import { Columns2 } from 'lucide-react';
import { Bar, Btn, Page, Status, Tag, TwoLang, useWide } from '../components/ui.jsx';
import { JobSheet, KoreanRow, More, PasteSheet, useEnds, useJobs } from '../components/jobparts.jsx';
import { KeptDocs } from '../components/KeptDocs.jsx';
import { on } from '../trial.js';
import { askForPost, askedPost, chosen, compare, go, linkUp, openCompare, showJobs, undoAutoJob } from '../flow.js';
import { payText } from '../words.js';

/* 조건, 목록, 상세가 나란히. 좁은 화면에서는 상세가 창으로 뜬다 */
function Board() {
  const S = useStore(), t = useT(), ends = useEnds(), wide = useWide(), top5 = on(5) && !wide, { r, sheetJob, all, shown, pasting } = useJobs();
  /* 대화의 경험에서 자동으로 더한 희망 직무. 1탭으로 뺄 수 있다 */
  const auto = (S.autoJobs || []).filter(j => S.jobs.includes(j));
  return <>
    <div className="aj">
      <aside className="cond" aria-label={t('내 조건')}>
        <h2>{t('내 조건')}</h2>
        <dl>
          <dt>{t('비자')}</dt><dd>{S.visa}</dd>
          <dt>{t('한국어')}</dt><dd>{S.topik ? 'TOPIK ' + S.topik + t('급') : t('없음')}</dd>
          <dt>{t('하고 싶은 일')}</dt><dd>{S.jobs.map(t).join(', ')}</dd>
        </dl>
        <Btn plain onClick={() => go('profile')}>{t('바꾸기')}</Btn>
      </aside>
      <div className="col">
        {auto.map(j => <div className="syncbar" role="status" key={j}>
          <p>{t('경험에서 {job} 분야를 자동으로 추가했어요').replace('{job}', t(j))}</p>
          <Btn small onClick={() => undoAutoJob(j)}>{t('빼기')}</Btn>
        </div>)}
        {top5 && r.jobs.length > 0 && r.link !== 'done' && <div className="linkrow"><Btn small plain onClick={linkUp}>{t('내 경험과 이어지는 점 보기')} ›</Btn></div>}
        <ul className="rows">{all.map(m => { const p = m.job, on = wide && !pasting && shown?.job.id === p.id; return <li key={p.id} className="jobcard">
          <button type="button" className={'ro' + (on ? ' on' : '')} aria-pressed={wide ? on : undefined} onClick={() => set({ sheet: 'job:' + p.id })}>
            <span className="r"><span lang="ko">{[p.company, p.area].filter(Boolean).join(' · ')}</span><span className={p.deadline ? '' : 'warn'}>{ends(p.deadline)}</span></span>
            <b className="rt" lang="ko">{p.title}</b>
            <span className="pay" lang="ko">{[p.employment, payText(p.salary)].filter(Boolean).join(' · ')}{!p.salary && <>{p.employment ? ' · ' : ''}<span lang={S.ui}>{t('급여 안 적혀 있음')}</span></>}</span>
            <KoreanRow job={p} />
            <span className="tags">{S.pick === p.id && <Tag kind="ok">{t('고른 공고')}</Tag>}{m.pasted && <Tag kind="mine">{t('붙여넣은 공고')}</Tag>}{!m.pasted && <>{m.recheck && <Tag kind="ask">{t('다시 확인 필요')}</Tag>}
              <Tag kind="mine">{t('맞는 점 ')}{m.good.length}</Tag>{m.lacking.length > 0 && <Tag kind="bad">{t('부족한 점 ')}{m.lacking.length}</Tag>}{m.ask.length > 0 && <Tag kind="ask">{t('물어볼 것 ')}{m.ask.length}</Tag>}</>}</span>
            {m.link && <span className="linkline"><TwoLang native={m.link.native} ko={m.link.ko} /></span>}
          </button>
          {p.url && <a className="joblink cardlink" href={p.url} target="_blank" rel="noopener noreferrer">{t('원문 공고 보기')} ↗</a>}
        </li>; })}</ul>
        {top5 && <div className="row"><Btn small onClick={() => go('experience')}>{t('경험 확인')}</Btn>{r.jobs.length > 1 && <Btn small className="withicon" onClick={openCompare}><Columns2 size={16} aria-hidden="true" />{t('두 공고 나란히 비교')}</Btn>}</div>}
        <More />
      </div>
      {wide && <div className="det">{pasting ? <PasteSheet inline /> : shown && <JobSheet m={shown} inline />}</div>}
    </div>
    {!wide && sheetJob && <JobSheet m={sheetJob} />}
    {!wide && S.sheet === 'paste' && <PasteSheet />}
  </>;
}

export default function Jobs() {
  const S = useStore(), t = useT(), r = S.rec, done = askedPost(S), wide = useWide(), top5 = on(5) && !wide;
  if (!r) return <Page wide title={t('맞는 부산 공고')}><Status />
    <Bar>{!S.busy && <><Btn onClick={() => go('experience')}>{t('경험 확인으로')}</Btn><Btn onClick={() => set({ sheet: 'paste' })}>{t('다른 공고 붙여넣기')}</Btn><Btn main onClick={showJobs}>{t('공고 다시 찾기')}</Btn></>}</Bar>
    {S.sheet === 'paste' && <PasteSheet />}</Page>;
  const n = r.jobs.length, real = r.source === 'real';
  return <Page wide tight={top5} title={!n ? t('지금 조건에 맞는 공고가 없습니다') : t('조건에 맞는 부산 공고 ' + n + '개')}
    sub={real
      ? <><span className="tag demo-tag">{t('실제 부산 공고 ' + r.total + '건')}</span> {r.date && <>{t('{date} 기준 · 지원 전 원문 마감일 확인').replace('{date}', r.date)} · </>}{t('이 중 ' + r.fit + '건이 조건과 부딪치지 않습니다. 합격이나 비자 허가를 뜻하지 않습니다.')}</>
      : <><span className="tag ask demo-tag">{t('가상 데이터 ' + r.total + '건')}</span> {t('이 중 ' + r.fit + '건이 조건과 부딪치지 않습니다. 실제 채용 공고가 아니며, 합격이나 비자 허가를 뜻하지 않습니다.')}</>}
    extra={!top5 && <div className="row">
      {n > 0 && r.link !== 'done' && <Btn small onClick={linkUp}>{t('내 경험과 이어지는 점 보기')}</Btn>}
      {n > 1 && <Btn small plain className="withicon" onClick={openCompare}><Columns2 size={16} aria-hidden="true" />{t('두 공고 나란히 비교')}</Btn>}
      <Btn small onClick={() => go('experience')}>{t('경험 확인')}</Btn></div>}>
    <KeptDocs />
    {!chosen(S) && S.sheet !== 'paste' && <Status />}
    <Board />
    {chosen(S) && <Bar stick top={(S.busy || S.err) && S.sheet !== 'paste' ? <Status /> : done ? <p className="barnote">{t('공고 질문에 답했습니다. 이제 맞춰 볼 수 있어요.')}</p> : null}>
      <Btn main onClick={compare}>{t('이 공고와 맞춰 보기')}</Btn>
      {!done && <Btn className="qlink" onClick={askForPost}>{t('공고 질문 받기')}</Btn>}
    </Bar>}
  </Page>;
}
