/* S0 시작: 무엇을 해 주는지. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다 */
import { set, useStore, useT } from '../store.js';
import { Btn } from '../components/ui.jsx';
import { Bridge } from '../components/Bridge.jsx';
import { LANGS } from '../text/index.js';
import { NoTalk } from '../components/NoTalk.jsx';

/* 학생이 하는 말의 예. 아직 대화할 수 없는 언어면 베트남어 예를 보여 준다 */
const SAID = { vi: 'Tôi làm thêm ở quán cà phê 6 tháng.', zh: '我在咖啡店打工了 6 个月。', en: 'I worked part-time at a cafe for 6 months.' };

/* 시작하기는 조건과 동의 화면으로 간다. 동의하기 전에는 아무 답도 보내지 않는다 */
function StartBtn() {
  const { qa } = useStore(), t = useT();
  return <Btn main onClick={() => set({ screen: 'profile' })}>{qa.length ? t('이어 하기') : t('시작하기')}</Btn>;
}
/* 화면과 대화 언어를 함께 고른다. 대화를 시작한 뒤에는 화면 언어만 바꾼다(대화 언어는 조건 화면에서) */
function LangPick({ opt }) {
  const { ui, qa } = useStore(), t = useT();
  return <div className="pick" role="group" aria-label={t('화면 언어')}>
    {LANGS.map(([k, n]) => <button key={k} type="button" lang={k} aria-pressed={ui === k} onClick={() => set(qa.length ? { ui: k } : { ui: k, lang: opt.languages[k] ? k : 'ko' })}>{n}</button>)}
  </div>;
}
function How() {
  const t = useT();
  const steps = [
    [t('모국어로 경험 말하기'), t('질문에 메신저처럼 답하면, 역할과 결과를 되물어요.')],
    [t('맞는 부산 공고 고르기'), t('조건에 맞는 공고를 최대 3개까지 이유와 함께 보여 줘요.')],
    [t('근거 있는 한국어 서류 받기'), t('문장마다 내 답변을 붙이고, 근거 없는 문장은 빼요.')]
  ];
  return <section className="how" id="how"><div className="in"><h2>{t('이렇게 진행돼요')}</h2>
    <ol>{steps.map(([h, p], i) => <li key={i}><b>{h}</b>{p}</li>)}</ol></div></section>;
}

export default function Start({ opt }) {
  const t = useT(), { ui } = useStore(), said = opt.languages[ui] && SAID[ui] ? ui : 'vi';
  return <>
    <section className="hero"><Bridge /><div className="in">
      <h1 tabIndex={-1}>{t('내 경험을 말하면\n한국어 지원 서류가 됩니다')}</h1>
      <p>{t('모국어로 편하게 말해 주세요. 맞는 부산 공고도 찾아 드려요.')}</p>
      <div className="go"><LangPick opt={opt} /><StartBtn /></div>
      <NoTalk opt={opt} />
    </div></section>
    <section className="turn"><div className="in">
      <p lang={said}><small lang={ui}>{t('내가 한 말 (예시)')}</small>{SAID[said]}</p>
      <svg width="44" height="24" viewBox="0 0 44 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12h38M30 3l10 9-10 9" /></svg>
      <p lang="ko"><small lang={ui}>{t('서류에 들어가는 문장')}</small>카페에서 <mark>6개월</mark> 동안 아르바이트를 했습니다.</p>
    </div></section>
    <How />
  </>;
}
