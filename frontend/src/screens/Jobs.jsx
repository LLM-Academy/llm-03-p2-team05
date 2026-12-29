/* S4 공고: 추천 최대 3개. 상세와 붙여넣기는 components/jobparts.jsx에 있다 */
import { set, useStore, useT } from '../store.js';
import { word } from '../words.js';
import { Bar, Btn, Page, Status, Tag, TwoLang, useWide } from '../components/ui.jsx';
import { JobSheet, More, PasteSheet, useEnds, useJobs } from '../components/jobparts.jsx';
import { askForPost, askedPost, chosen, compare, go, linkUp, showJobs } from '../flow.js';

/* 조건, 목록, 상세가 나란히. 좁은 화면에서는 상세가 창으로 뜬다 */
function Board() {
  const S = useStore(), t = useT(), ends = useEnds(), wide = useWide(), { r, sheetJob, shown, pasting } = useJobs();
  const w = x => word(S.ui, x);
  return <>
    <div className="aj">
      <aside className="cond" aria-label={t('내 조건', 'Thông tin của tôi')}>
        <h2>{t('내 조건', 'Thông tin của tôi')}</h2>
        <dl>
          <dt>{t('비자', 'Visa')}</dt><dd>{S.visa}</dd>
          <dt>{t('한국어', 'Tiếng Hàn')}</dt><dd>{S.topik ? 'TOPIK ' + S.topik + t('급', '') : t('없음', 'Chưa có')}</dd>
          <dt>{t('하고 싶은 일', 'Công việc muốn làm')}</dt><dd>{S.jobs.map(w).join(', ')}</dd>
        </dl>
        <Btn plain onClick={() => go('profile')}>{t('바꾸기', 'Đổi')}</Btn>
      </aside>
      <div className="col">
        <ul className="rows">{r.jobs.map(m => { const p = m.job, on = wide && !pasting && shown?.job.id === p.id; return <li key={p.id}>
          <button type="button" className={'ro' + (on ? ' on' : '')} aria-pressed={wide ? on : undefined} onClick={() => set({ sheet: 'job:' + p.id })}>
            <span className="r"><span lang="ko">{[p.company, p.area].filter(Boolean).join(' · ')}</span><span className={p.deadline ? '' : 'warn'}>{ends(p.deadline)}</span></span>
            <b className="rt" lang="ko">{p.title}</b>
            <span className="pay" lang="ko">{[p.employment, p.salary && '연봉 ' + p.salary].filter(Boolean).join(' · ')}{!p.salary && <span lang={S.ui}> · {t('급여 안 적혀 있음', 'Không ghi lương')}</span>}</span>
            <span className="tags">{S.pick === p.id && <Tag kind="ok">{t('고른 공고', 'Đã chọn')}</Tag>}{m.recheck && <Tag kind="ask">{t('다시 확인 필요', 'Cần kiểm tra lại')}</Tag>}
              <Tag kind="mine">{t('맞는 점 ', 'Phù hợp ')}{m.good.length}</Tag>{m.lacking.length > 0 && <Tag kind="bad">{t('부족한 점 ', 'Còn thiếu ')}{m.lacking.length}</Tag>}{m.ask.length > 0 && <Tag kind="ask">{t('물어볼 것 ', 'Nên hỏi ')}{m.ask.length}</Tag>}</span>
            {m.link && <span className="linkline"><TwoLang native={m.link.native} ko={m.link.ko} /></span>}
          </button></li>; })}</ul>
        <More />
      </div>
      {wide && <div className="det">{pasting ? <PasteSheet inline /> : shown && <JobSheet m={shown} inline />}</div>}
    </div>
    {!wide && sheetJob && <JobSheet m={sheetJob} />}
    {!wide && S.sheet === 'paste' && <PasteSheet />}
  </>;
}

export default function Jobs() {
  const S = useStore(), t = useT(), r = S.rec, done = askedPost(S);
  if (!r) return <Page wide title={t('맞는 부산 공고', 'Việc làm phù hợp ở Busan')}><Status />
    <Bar>{!S.busy && <><Btn onClick={() => go('experience')}>{t('경험 확인으로', 'Về kinh nghiệm')}</Btn><Btn main onClick={showJobs}>{t('공고 다시 찾기', 'Tìm lại')}</Btn></>}</Bar></Page>;
  const n = r.jobs.length;
  return <Page wide title={!n ? t('지금 조건에 맞는 공고가 없습니다', 'Chưa có việc phù hợp') : t('조건에 맞는 부산 공고 ' + n + '개', n + ' việc làm phù hợp ở Busan')}
    sub={t('모아 둔 공고 ' + r.total + '건 중 ' + r.fit + '건이 조건과 부딪치지 않습니다. 합격이나 비자 허가를 뜻하지 않습니다.', r.fit + '/' + r.total + ' tin không mâu thuẫn với điều kiện của bạn. Không có nghĩa là chắc chắn đậu hay được cấp visa.')}
    extra={<div className="row">
      {n > 0 && r.link !== 'done' && <Btn small onClick={linkUp}>{t('내 경험과 이어지는 점 보기', 'Xem điểm liên quan đến kinh nghiệm')}</Btn>}
      <Btn small onClick={() => go('experience')}>{t('경험 확인', 'Kinh nghiệm')}</Btn></div>}>
    {!S.sheet && <Status />}
    <Board />
    {chosen(S) && <Bar stick top={<p className="barnote">{done ? t('공고 질문에 답했습니다. 이제 맞춰 볼 수 있어요.', 'Bạn đã trả lời câu hỏi cho việc này. Giờ có thể so sánh.') : t('공고 질문 몇 개에 답하면 지원 이유와 하고 싶은 일이 서류에 들어갑니다.', 'Trả lời vài câu cho việc này thì lý do ứng tuyển và việc muốn làm sẽ có trong hồ sơ.')}</p>}>
      {!done && <Btn onClick={askForPost}>{t('공고 질문 받기', 'Nhận câu hỏi')}</Btn>}<Btn main onClick={compare}>{t('이 공고와 맞춰 보기', 'So với việc này')}</Btn>
    </Bar>}
  </Page>;
}
