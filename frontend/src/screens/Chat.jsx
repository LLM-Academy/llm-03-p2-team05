/* S2 경험 대화: 메신저처럼 묻고 답한다. 공고를 고른 뒤의 질문도 이 화면을 쓴다 */
import { useEffect, useRef } from 'react';
import { set, useStore, useT } from '../store.js';
import { Bar, Btn, Status, Page } from '../components/ui.jsx';
import { answer, answered, go, next, organize, retryLast } from '../flow.js';

export default function Chat() {
  const S = useStore(), t = useT(), end = useRef(null), box = useRef(null);
  const last = S.qa.at(-1), open = last && !last.answer, n = answered(S).length, forPost = S.pick && (S.asking || last?.posting);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); if (open && !S.busy) box.current?.focus({ preventScroll: true }); }, [S.qa.length, S.busy, open]);
  const send = e => { e.preventDefault(); answer(); };
  /* 빠른 답: 대화 언어로 바로 보낸다 */
  const quick = v => { set({ draft: v }); answer(); };
  const NO = S.lang === 'ko' ? ['없어요', '잘 모르겠어요'] : ['Không có', 'Tôi không rõ'];
  return <Page title={forPost ? t('고른 공고에 맞춰 더 물어볼게요', 'Vài câu hỏi thêm cho việc bạn chọn') : t('경험을 편하게 말해 주세요', 'Hãy kể thoải mái về trải nghiệm của bạn')} sub={<>{t('짧게 답해도 됩니다. 없거나 모르면 그렇게 말해 주세요.', 'Trả lời ngắn cũng được. Nếu không có hoặc không biết, cứ nói vậy.')} {forPost ? t('공고 질문은 최대 4개입니다.', 'Tối đa 4 câu cho việc này.') : t('최대 4개를 묻습니다.', 'Tối đa 4 câu hỏi.')}</>}>
    {S.lang !== 'ko' && <label className="tick small" htmlFor="gloss"><input type="checkbox" id="gloss" checked={S.gloss} onChange={e => set({ gloss: e.target.checked })} /><span>{t('질문의 한국어 뜻도 보기', 'Xem thêm câu hỏi bằng tiếng Hàn')}</span></label>}
    <div className="chat" aria-live="polite">
      {S.qa.map((x, i) => <div key={i} className="pair">
        {x.about && <span className="meta"><span className="metak">{t('공고에서', 'Từ tin tuyển dụng')}</span><span lang="ko">{x.about}</span></span>}
        <div className="bubble q" lang={S.lang}>
          {x.question}
          {S.lang !== 'ko' && S.gloss && x.ko && <span className="ko" lang="ko">{x.ko}</span>}
        </div>
        {x.answer && <div className="bubble a" lang={S.lang}><b>{t('내 답변 ', 'Câu trả lời ')}{i + 1}</b>{x.answer}</div>}
      </div>)}
      {S.busy && <div className="bubble q typing" role="status" aria-label={t(...S.busy)}><i /><i /><i /></div>}
      <div ref={end} className="end" />
    </div>
    <Status />
    {open && !S.busy && <div className="dock">
    <div className="quick" role="group" aria-label={t('빠른 답', 'Trả lời nhanh')}>
      <button type="button" className="chip" lang={S.lang} onClick={() => quick(NO[0])}>{NO[0]}</button>
      <button type="button" className="chip" lang={S.lang} onClick={() => quick(NO[1])}>{NO[1]}</button>
      {n > 0 && <button type="button" className="chip strong" onClick={organize}>{t('정리하기', 'Sắp xếp')}</button>}
    </div>
    <form className="composer" onSubmit={send}>
      <label htmlFor="draft" className="sr">{t('내 답변', 'Câu trả lời của bạn')}</label>
      <textarea id="draft" ref={box} rows={2} lang={S.lang} value={S.draft} maxLength={2000} placeholder={t('여기에 답을 적어 주세요', 'Viết câu trả lời ở đây')} onChange={e => set({ draft: e.target.value })}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e); }} />
      <button type="submit" className="main send" disabled={!S.draft.trim()} aria-label={t('답변 보내기', 'Gửi câu trả lời')}>↑</button>
      <p className="src">{[...S.draft].length} / 2000 · {t('이름, 전화번호, 이메일, 외국인등록번호는 적지 마세요.', 'Đừng ghi tên, số điện thoại, email, số đăng ký người nước ngoài.')}</p>
    </form></div>}
    <Bar>
      {!open && !S.busy && <><Btn onClick={() => go('profile')}>{t('조건으로', 'Về thông tin')}</Btn>
        {S.facts.length ? <Btn main onClick={() => go('experience')}>{t('정리한 경험 보기', 'Xem kinh nghiệm')}</Btn> : <Btn main onClick={() => (S.err ? retryLast() : next())}>{t('다시 시도하기', 'Thử lại')}</Btn>}</>}
    </Bar>
  </Page>;
}
