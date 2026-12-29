/* S0 시작: 무엇을 해 주는지. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다 */
import { set, useStore, useT } from '../store.js';
import { Btn } from '../components/ui.jsx';

const hangers = Array.from({ length: 44 }, (_, i) => `M${20 + i * 36} 236V258`).join('');
const Bridge = () => <svg viewBox="0 0 1440 440" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3f7df2" /><stop offset="1" stopColor="#1457e6" /></linearGradient></defs>
  <circle cx="1010" cy="150" r="62" fill="#ff7a59" />
  <path d="M0 270C120 180 250 170 370 232C480 160 640 170 740 236C900 160 1040 180 1160 236C1270 180 1370 190 1440 220V300H0Z" fill="#9dbdf3" />
  <path d="M60 290V150h34v140zM104 290V108h30v182zM144 290V180h38v110zM1210 290V120h32v170zM1252 290V74h36v216zM1298 290V140h30v150zM1338 290V170h42v120z" fill="#7ea6ea" />
  <rect y="286" width="1440" height="154" fill="url(#sea)" />
  <path d="M-130 80Q100 330 330 80Q560 330 790 80Q1020 330 1250 80Q1480 330 1710 80" fill="none" stroke="#fff" strokeWidth="6" />
  <path d={hangers} stroke="#fff" strokeWidth="2" /><path d="M0 256h1440v14H0z" fill="#fff" /><path d="M0 270h1440v6H0z" fill="#b9cdf2" />
  {[330, 790, 1250].map(x => <g key={x}><path d={`M${x - 15} 66h9v268h-9zM${x + 6} 66h9v268h-9zM${x - 15} 104h30v8h-30zM${x - 15} 170h30v8h-30z`} fill="#fff" /><path d={`M${x - 30} 328h60v16h-60z`} fill="#dbe7ff" /></g>)}
  <path d="M930 316h160M950 332h120M972 348h76" stroke="#ffb19c" strokeWidth="5" strokeLinecap="round" />
  <path d="M0 392Q90 370 180 392T360 392T540 392T720 392T900 392T1080 392T1260 392T1440 392V440H0Z" fill="#0f49c8" />
</svg>;

/* 시작하기는 조건과 동의 화면으로 간다. 동의하기 전에는 아무 답도 보내지 않는다 */
function StartBtn() {
  const { qa } = useStore(), t = useT();
  return <Btn main onClick={() => set({ screen: 'profile' })}>{qa.length ? t('이어 하기', 'Tiếp tục') : t('시작하기', 'Bắt đầu')}</Btn>;
}
/* 화면과 대화 언어를 함께 고른다. 대화를 시작한 뒤에는 화면 언어만 바꾼다(대화 언어는 조건 화면에서) */
function LangPick() {
  const { ui, qa } = useStore(), t = useT();
  return <div className="pick" role="group" aria-label={t('화면 언어', 'Ngôn ngữ giao diện')}>
    {[['vi', 'Tiếng Việt'], ['ko', '한국어']].map(([k, n]) => <button key={k} type="button" lang={k} aria-pressed={ui === k} onClick={() => set(qa.length ? { ui: k } : { ui: k, lang: k })}>{n}</button>)}
  </div>;
}
function How() {
  const t = useT();
  const steps = [
    [t('모국어로 경험 말하기', 'Kể trải nghiệm bằng tiếng mẹ đẻ'), t('질문에 메신저처럼 답하면, 역할과 결과를 되물어요.', 'Trả lời như nhắn tin, AI sẽ hỏi thêm về vai trò và kết quả.')],
    [t('맞는 부산 공고 고르기', 'Chọn việc làm phù hợp ở Busan'), t('조건에 맞는 공고를 최대 3개까지 이유와 함께 보여 줘요.', 'Xem tối đa 3 tin phù hợp cùng với lý do.')],
    [t('근거 있는 한국어 서류 받기', 'Nhận hồ sơ tiếng Hàn có căn cứ'), t('문장마다 내 답변을 붙이고, 근거 없는 문장은 빼요.', 'Mỗi câu gắn với câu trả lời của bạn. Câu không có căn cứ sẽ bị bỏ ra.')]
  ];
  return <section className="how" id="how"><div className="in"><h2>{t('이렇게 진행돼요', 'Các bước')}</h2>
    <ol>{steps.map(([h, p], i) => <li key={i}><b>{h}</b>{p}</li>)}</ol></div></section>;
}

export default function Start() {
  const t = useT();
  return <>
    <section className="hero"><Bridge /><div className="in">
      <h1 tabIndex={-1}>{t('내 경험을 말하면\n한국어 지원 서류가 됩니다', 'Kể trải nghiệm của bạn,\nnhận hồ sơ xin việc tiếng Hàn')}</h1>
      <p>{t('모국어로 편하게 말해 주세요. 맞는 부산 공고도 찾아 드려요.', 'Cứ kể bằng tiếng mẹ đẻ. Chúng tôi cũng tìm việc phù hợp ở Busan.')}</p>
      <div className="go"><LangPick /><StartBtn /></div>
    </div></section>
    <section className="turn"><div className="in">
      <p lang="vi"><small lang={t('ko', 'vi')}>{t('내가 한 말 (예시)', 'Lời bạn kể (ví dụ)')}</small>Tôi làm thêm ở quán cà phê 6 tháng.</p>
      <svg width="44" height="24" viewBox="0 0 44 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12h38M30 3l10 9-10 9" /></svg>
      <p lang="ko"><small lang={t('ko', 'vi')}>{t('서류에 들어가는 문장', 'Câu trong hồ sơ')}</small>카페에서 <mark>6개월</mark> 동안 아르바이트를 했습니다.</p>
    </div></section>
    <How />
  </>;
}
