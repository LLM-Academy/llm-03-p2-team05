/* S1 내 조건: 선택지는 서버의 GET /api/options에서 받는다 */
import { set, useStore, useT } from '../store.js';
import { word } from '../words.js';
import { Bar, Btn, Status, Page } from '../components/ui.jsx';
import { startChat } from '../flow.js';

function Field({ id, label, hint, children }) {
  return <div><label htmlFor={id}>{label}</label>{children}{hint && <p className="src">{hint}</p>}</div>;
}
export default function Profile({ opt }) {
  const S = useStore(), t = useT(), w = x => word(S.ui, x);
  /* 조건이 바뀌면 추천을 다시 받아야 한다 */
  const put = (k, v) => set({ [k]: v, rec: null });
  const sel = (id, label, opts, onPick) => <Field id={id} label={label}>
    <select id={id} value={String(S[id])} onChange={e => (onPick ? onPick(e.target.value) : put(id, e.target.value))}>{opts.map(([v, n]) => <option key={v} value={String(v)}>{n ?? w(v)}</option>)}</select>
  </Field>;
  const chips = (key, label, opts) => <fieldset><legend>{label}</legend><div className="chips">{opts.map(o => <label key={o}>
    <input type="checkbox" checked={S[key].includes(o)} onChange={e => put(key, opts.filter(x => (x === o ? e.target.checked : S[key].includes(x))))} />{w(o)}</label>)}</div></fieldset>;
  const changeLang = v => { if (v !== S.lang) set({ lang: v, ui: v, qa: [], facts: [], draft: '', pick: null, job: null, rec: null, fit: null, sents: [], res: [], qs: null }); };
  return <Page title={t('내 조건을 알려 주세요', 'Cho chúng tôi biết về bạn')} sub={<>{t('바로 시험할 수 있게 가상의 학생 조건을 넣어 두었습니다.', 'Đã điền sẵn thông tin mẫu để thử. Bạn có thể đổi.')}</>}>
    <section className="card">
      <h3 className="cardh">{t('기본 조건', 'Điều kiện cơ bản')}</h3>
      <div className="grid">
        {sel('lang', t('대화할 언어', 'Ngôn ngữ trò chuyện'), Object.keys(opt.languages).map(k => [k, w(opt.languages[k])]), changeLang)}
        {sel('visa', t('지금 비자', 'Visa hiện tại'), opt.visas.map(x => [x, x]))}
        {sel('topik', t('한국어 수준', 'Trình độ tiếng Hàn'), [[0, t('없음', 'Chưa có')], ...[1, 2, 3, 4, 5, 6].map(n => [n, 'TOPIK ' + n + t('급', '')])], v => put('topik', Number(v)))}
        {sel('degree', t('학위', 'Bằng cấp'), opt.degrees.map(x => [x]))}
        {sel('years', t('회사에서 일한 기간', 'Thời gian đã đi làm'), [[0, t('없음 또는 1년 미만', 'Chưa có hoặc dưới 1 năm')], ...Array.from({ length: 10 }, (_, i) => [i + 1, t(i + 1 + '년' + (i === 9 ? ' 이상' : ''), i + 1 + ' năm' + (i === 9 ? ' trở lên' : ''))])], v => put('years', Number(v)))}
        <Field id="major" label={t('전공', 'Chuyên ngành')}><input id="major" value={S.major} onChange={e => put('major', e.target.value)} /></Field>
      </div>
    </section>
    <section className="card">
      <h3 className="cardh">{t('희망 직무와 언어', 'Công việc và ngôn ngữ')}</h3>
      {chips('jobs', t('하고 싶은 일', 'Công việc muốn làm'), opt.categories)}
      {chips('langs', t('할 수 있는 언어', 'Ngôn ngữ bạn dùng được'), opt.spokenLanguages)}
    </section>
    <section className="card quiet">
      <h3 className="cardh">{t('선택 입력', 'Không bắt buộc')}</h3>
      <div className="grid">
        <Field id="school" label={t('학교', 'Trường')} hint={t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.', 'Không gửi cho máy chủ hay AI. Chỉ đưa vào sơ yếu lý lịch.')}><input id="school" value={S.school} onChange={e => set({ school: e.target.value })} /></Field>
        <Field id="cert" label={t('자격증, 쓸 수 있는 도구', 'Chứng chỉ, công cụ')}><input id="cert" value={S.cert} placeholder={t('예: 컴퓨터활용능력 2급', 'VD: Excel')} onChange={e => put('cert', e.target.value)} /></Field>
      </div>
    </section>
    <Status />
    <Bar top={<label className="tick consent" htmlFor="agree">
      <input type="checkbox" id="agree" checked={S.agree} onChange={e => set({ agree: e.target.checked, err: null })} />
      <span>{t('글을 만들기 위해 내 조건과 답변, 고른 공고가 외부 AI로 전송되고 AI 회사가 일정 기간 보관할 수 있다는 데 동의합니다. 이름, 연락처, 외국인등록번호는 적지 않겠습니다.', 'Tôi đồng ý gửi thông tin, câu trả lời và tin tuyển dụng đã chọn cho AI bên ngoài để viết hồ sơ, và công ty AI có thể lưu trong một thời gian. Tôi sẽ không ghi tên, số điện thoại hay số đăng ký người nước ngoài.')}</span>
    </label>}>
      <Btn onClick={() => set({ screen: 'start' })}>{t('처음으로', 'Trang đầu')}</Btn>
      <Btn main off={!S.agree} onClick={startChat}>{S.qa.length ? t('대화 이어 가기', 'Tiếp tục trò chuyện') : t('대화 시작하기', 'Bắt đầu trò chuyện')}</Btn>
    </Bar>
  </Page>;
}
