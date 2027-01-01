/* 화면 틀: 위(이름, 언어, 단계), 가운데(지금 화면), 아래 고정 버튼, 기다림 화면.
   주소의 #뒤가 화면 이름이다(#profile, #chat …). 휴대폰의 뒤로 가기도 된다.
   머리에는 이름과 언어 고르기만 둔다. 화면 이동은 진행 단계 칸과 각 화면의 버튼이 맡는다 */
import { useEffect, useRef, useState } from 'react';
import symbol from './assets/symbol.png';
import { canKeep, get, hasWork, set, useStore, useT } from './store.js';
import { STEPS, STEP_OF } from './words.js';
import { LANGS, LANGS_SHORT } from './text/index.js';
import { api, isMock } from './api.js';
import { SHOW } from './show.js';
import { OPTIONS, TALK_LANGS } from './options.js';
import { canGo, clearAll, go, stop } from './flow.js';
import { Sheet, Status } from './components/ui.jsx';
import Start from './screens/Start.jsx';
import Profile from './screens/Profile.jsx';
import Chat from './screens/Chat.jsx';
import Experience from './screens/Experience.jsx';
import Jobs from './screens/Jobs.jsx';
import Plan from './screens/Plan.jsx';
import Fit from './screens/Fit.jsx';
import Documents from './screens/Documents.jsx';
import Compare from './screens/Compare.jsx';
import Alba from './screens/Alba.jsx';
import { PrivacySheet } from './components/Privacy.jsx';
import { OneStopSheet } from './components/OneStop.jsx';

const SCREENS = { start: Start, alba: Alba, profile: Profile, chat: Chat, experience: Experience, jobs: Jobs, plan: Plan, fit: Fit, documents: Documents, compare: Compare };
/* 단계 칸을 누르면 갈 화면 */
const STEP_SCREEN = ['profile', 'chat', 'experience', 'jobs', 'documents'];
/* 좁은 화면(≤560px)에서는 언어 메뉴를 짧은 이름(VI·中文·EN·한국)으로 줄여 OhMyJob 로고와 나란히 맞춘다 */
const NARROW_Q = '(max-width: 560px)';
function useNarrow() {
  const [narrow, setNarrow] = useState(() => !!globalThis.matchMedia?.(NARROW_Q).matches);
  useEffect(() => { const m = globalThis.matchMedia?.(NARROW_Q); if (!m) return; const f = () => setNarrow(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return narrow;
}

export default function App() {
  const S = useStore(), t = useT(), narrow = useNarrow(), [boot, setBoot] = useState({ opt: { ...OPTIONS, languages: TALK_LANGS }, schema: null, mode: '', up: false, late: false, fail: false }), [tries, setTries] = useState(0), [wipe, setWipe] = useState(false), [policy, setPolicy] = useState(false);
  useEffect(() => {
    /* 화면은 서버를 기다리지 않고 먼저 뜬다. 무료 서버는 한동안 안 쓰면 잠들고 깨어나는 데 약 50초가 걸리므로, 뒤에서 깨우고 2분까지 다시 불러 본다 */
    let off = false, timer; const since = Date.now(), late = setTimeout(() => setBoot(b => ({ ...b, late: true })), 3000);
    /* 서류 양식(직무 프리셋·도구 목록)은 doc-schema에서 받는다. 없거나 옛 서버여도 화면은 일반 양식으로 뜨게 둔다 */
    const wake = () => Promise.all([api('options'), api('health'), api('doc-schema').catch(() => null)]).then(([opt, h, schema]) => {
      if (off) return;
      /* 새 서버는 언어 목록을 주지 않고 답을 보고 언어를 알아낸다. 그때는 화면 언어 네 가지로 시작한다 */
      if (!opt.languages) opt = { ...opt, languages: TALK_LANGS };
      setBoot({ opt, schema, mode: h.ai, up: true, late: false, fail: false });
    }).catch(() => { if (off) return; if (Date.now() - since < 120000) timer = setTimeout(wake, 4000); else setBoot(b => ({ ...b, fail: true })); });
    wake();
    return () => { off = true; clearTimeout(timer); clearTimeout(late); };
  }, [tries]);
  /* 화면이 바뀌면 주소와 맨 위로. 처음 열 때 주소의 #화면이 열 수 있는 화면이면 그 화면을 먼저 연다 (#compare 공유 링크) */
  const opened = useRef(false);
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      const want = location.hash.slice(1);
      if (want && want !== S.screen && SCREENS[want] && canGo(want)) { go(want); return; }
    }
    if (location.hash.slice(1) !== S.screen) try { history.pushState(null, '', '#' + S.screen); } catch { /* 주소를 바꿀 수 없는 곳(미리보기 틀 등)에서는 넘어간다 */ }
    scrollTo(0, 0);
    document.querySelector('main h1')?.focus({ preventScroll: true });
    document.documentElement.dataset.screen = S.screen;
    if (get().note && get().note.screen !== S.screen) set({ note: null });
  }, [S.screen]);
  useEffect(() => {
    const on = () => {
      /* 기다리는 동안의 뒤로 가기는 취소로 본다 */
      if (get().busy) { stop(); try { history.pushState(null, '', '#' + get().screen); } catch { /* 넘어간다 */ } return; }
      const want = location.hash.slice(1) || 'start'; if (want === get().screen) return; if (SCREENS[want] && canGo(want)) go(want); else try { history.replaceState(null, '', '#' + get().screen); } catch { /* 넘어간다 */ } };
    addEventListener('popstate', on); return () => removeEventListener('popstate', on);
  }, []);
  useEffect(() => { if (S.busy && document.activeElement?.matches('input,textarea')) document.activeElement.blur(); }, [S.busy]);
  useEffect(() => { document.documentElement.lang = S.ui === 'zh' ? 'zh-CN' : S.ui; document.title = 'OhMyJob'; }, [S.ui]);

  const Screen = SCREENS[S.screen] || Start, step = STEP_OF[S.screen];
  /* 화면 언어를 바꾸면 대화 언어도 함께 바꾼다. 대화가 이미 있어도 헤더에서 ko/vi/zh/en을 고르면
     다음 질문이 바로 그 언어로 나오고, 질문의 한국어 뜻 줄은 화면 언어가 한국어일 때만 기본으로 켠다 */
  const talk = k => (boot.opt?.languages[k] ? k : 'ko');
  const pickUi = k => set(s => { const l = talk(k); return { ui: k, lang: l, gloss: l === 'ko', qa: s.qa.map(x => ({ ...x, lang: x.lang || s.lang, show: l })) }; });
  /* 기다리는 동안에는 내용을 바꾸지 못하게 한다. 읽고 펼쳐 보는 것과 취소는 된다 */
  const hold = e => {
    if (!S.busy || !e.target.closest('button,input,textarea,select,label') || e.target.closest('.busy,summary,.x') || e.key === 'Tab') return;
    e.preventDefault(); e.stopPropagation();
  };
  return <>
    <header className="site-head">
      <div className="in head-in">
        <button type="button" className="brand" disabled={!!S.busy} onClick={() => go('start')}><img className="brand-mark" src={symbol} alt="" />OhMyJob</button>
        <select className="langs" aria-label={t('화면 언어')} value={S.ui} onChange={e => pickUi(e.target.value)}>{(narrow ? LANGS_SHORT : LANGS).map(([k, n]) => <option key={k} value={k} lang={k}>{n}</option>)}</select>
      </div>
      {/* 투트랙: 시작 화면과 알바 화면에서는 단계 칸 대신 깔끔한 2개 탭만 둔다 */}
      {SHOW.alba && (S.screen === 'start' || S.screen === 'alba') && <div className="in tracks" role="tablist" aria-label={t('서비스 고르기')}>
        <button type="button" role="tab" aria-selected={S.screen === 'start'} disabled={!!S.busy} onClick={() => go('start')}>{t('정규직·인턴')}</button>
        <button type="button" role="tab" aria-selected={S.screen === 'alba'} disabled={!!S.busy} onClick={() => go('alba')}>{t('알바 안전 체크 · 1분 문자')}</button>
      </div>}
      {step >= 0 && <ol className="in steps">{STEPS.map((s, i) => {
        const to = STEP_SCREEN[i], can = i !== step && canGo(to);
        const part = i === step && S.prog !== null;
        return <li key={i} className={i === step ? (part ? 'on filling' : 'on') : i < step ? 'done' : ''} style={part ? { '--p': Math.round(S.prog * 100) + '%' } : undefined} aria-current={i === step ? 'step' : undefined}>
          <button type="button" disabled={!can || !!S.busy} onClick={() => go(to)}>{t(s)}</button></li>;
      })}</ol>}
    </header>
    {(boot.mode === 'fake' || isMock) && <p className="in demo">{isMock ? t('미리보기: 서버 없이 예시 답으로 움직여요. 진짜 개인정보는 넣지 마세요.') : t('가짜 AI라서 질문과 글은 정해진 예시예요.')}</p>}
    {S.note && <div className="in"><p className="note" role="status">{S.note.kind === 'expired' ? t('7일 동안 쓰지 않아 쓰던 내용을 지웠어요.') : t('쓰던 내용을 불러왔어요. 여럿이 쓰는 컴퓨터라면 다 쓴 뒤 맨 아래의 "모두 지우기"를 눌러 주세요.')}</p></div>}
    {!boot.up && (boot.fail
      ? <div className="in"><div className="err" role="alert"><span>{t('서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.')}</span><div className="row"><button type="button" onClick={() => { setBoot(b => ({ ...b, fail: false, late: false })); setTries(n => n + 1); }}>{t('다시 연결하기')}</button></div></div></div>
      : boot.late && S.screen !== 'start' && <div className="in"><p className="note" role="status">{t('서버를 준비하고 있어요. 처음에는 1분쯤 걸릴 수 있어요. 조건은 지금 골라도 돼요.')}</p></div>)}
    {S.screen === 'start' && (S.busy || S.err) && <div className="in"><Status /></div>}
    <main className={S.screen === 'start' ? '' : 'in'} key={S.screen} aria-busy={!!S.busy} onClickCapture={hold} onMouseDownCapture={hold} onKeyDownCapture={hold}>
      <Screen opt={boot.opt} schema={boot.schema} onLang={pickUi} />
    </main>
    <footer><div className="in"><span>{t('완성한 글은 직접 읽고 직접 내세요. 대신 지원하지 않아요.')}</span>
      <details className="foot-more"><summary>{t('안내 보기')}</summary>
      <span>{t('비자가 궁금하면 외국인종합안내센터(국번 없이 1345)에 물어보세요. 이 서비스는 비자 허가를 보장하지 않아요.')}</span>
      <span>{canKeep ? t('쓰던 내용은 우리 서버가 아니라 이 브라우저에만 7일 동안 저장돼요. 공용 컴퓨터면 다 쓴 뒤 맨 아래의 "모두 지우기"를 눌러 주세요.') : t('이 브라우저에서는 쓰던 내용을 남길 수 없어요. 새로고침하면 지워져요.')}</span></details>
      <button type="button" className="wipe-link" onClick={() => setPolicy(true)}>{t('개인정보 처리방침')}</button>
      {hasWork(S) && <button type="button" className="wipe-link" onClick={() => setWipe(true)}>{t('모두 지우기')}</button>}</div></footer>
    <OneStopSheet />
    {policy && <PrivacySheet onClose={() => setPolicy(false)} />}
    {wipe && <Sheet title={t('모두 지울까요?')} onClose={() => setWipe(false)} foot={<><button type="button" onClick={() => setWipe(false)}>{t('그대로 두기')}</button><button type="button" className="danger" onClick={() => { setWipe(false); clearAll(); }}>{t('모두 지우기')}</button></>}>
      <p>{t('내 조건, 대화, 고른 공고, 서류가 이 브라우저에서 지워져요. 되돌릴 수 없으니 필요한 글은 먼저 복사해 두세요.')}</p>
    </Sheet>}
  </>;
}
