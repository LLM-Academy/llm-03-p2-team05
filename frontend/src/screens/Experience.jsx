/* S3 경험 확인: 체크한 경험만 서류에 쓴다. 답변에서 못 찾은 것은 꺼져 있다 */
import { set, useStore, useT } from '../store.js';
import { Bar, Btn, Status, Tag, TwoLang, Page } from '../components/ui.jsx';
import { chosen, compare, confirmed, showJobs, tellMore } from '../flow.js';

export default function Experience() {
  const S = useStore(), t = useT(), on = confirmed(S).length;
  const all = v => set(s => ({ facts: s.facts.map(f => ({ ...f, on: v ? f.on || f.found : false })), rec: null, fit: null, sents: [], res: [], qs: null }));
  const flip = (i, v) => set(s => ({ facts: s.facts.map((f, j) => (j === i ? { ...f, on: v } : f)), rec: null, fit: null, sents: [], res: [], qs: null }));
  return <Page title={t('내가 말한 내용이 맞나요?', 'Những điều bạn kể có đúng không?')} sub={<>{t('맞는 것만 체크를 남겨 주세요. 체크한 경험만 서류에 들어갑니다.', 'Chỉ giữ dấu ở những mục đúng. Hồ sơ chỉ dùng các mục được chọn.')}</>}>
    <div className="toolbar card">
      <p className="count" aria-live="polite"><b>{on}</b> / {S.facts.length} <span>{t('개 체크함', 'mục đã chọn')}</span></p>
      <span className="grow" />
      {/* 전체 선택은 답변에서 찾은 경험만 켠다. 못 찾은 것은 학생이 하나씩 직접 켠다 */}
      <Btn small plain onClick={() => all(true)}>{t('전체 선택', 'Chọn tất cả')}</Btn>
      <Btn small plain onClick={() => all(false)}>{t('전체 해제', 'Bỏ chọn')}</Btn>
    </div>
    <ul className="facts">
      {S.facts.map((f, i) => <li key={f.id + i} className={'fact' + (f.on ? ' on' : '')}>
        <label className="tick" htmlFor={'f' + i}>
          <input type="checkbox" id={'f' + i} checked={f.on} onChange={e => flip(i, e.target.checked)} />
          <span className="body">
            <span className="main"><TwoLang native={f.native} ko={f.ko} /></span>
            {(f.posting || !f.found) && <span className="tags">
              {f.posting && <Tag kind="mine">{t('고른 공고에만 씀', 'Chỉ dùng cho việc đã chọn')}</Tag>}
              {!f.found && <Tag kind="bad">{t('답변에서 이 말을 찾지 못했습니다', 'Không tìm thấy câu này trong câu trả lời')}</Tag>}
            </span>}
          </span>
        </label>
        <details className="quote"><summary><b>{t('내 답변 ', 'Câu trả lời ')}{f.answer}</b><span className="clip" lang={S.lang}>“{f.quote}”</span></summary><p lang={S.lang}>“{f.quote}”</p></details>
      </li>)}
    </ul>
    <div className="row"><Btn small onClick={() => tellMore()}>＋ {t('더 말하기', 'Kể thêm')}</Btn></div>
    <Status />
    <Bar>
      {chosen(S) && <Btn off={!on} onClick={showJobs}>{t('다른 공고', 'Việc khác')}</Btn>}
      {chosen(S) ? <Btn main off={!on} onClick={compare}>{t('고른 공고와 맞춰 보기', 'So với việc đã chọn')}</Btn> : <Btn main off={!on} onClick={showJobs}>{t('맞는 부산 공고 보기', 'Xem việc làm ở Busan')}</Btn>}
    </Bar>
  </Page>;
}
