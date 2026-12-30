/* 화면 틀: 위(이름, 언어, 단계), 가운데(지금 화면), 아래 고정 버튼, 기다림 화면.
   주소의 #뒤가 화면 이름이다(#profile, #chat …). 휴대폰의 뒤로 가기도 된다. */
import { useEffect, useRef, useState } from 'react';
import { Menu, Sparkles, X } from 'lucide-react';
import { canKeep, get, hasWork, set, useStore, useT } from './store.js';
import { STEPS, STEP_OF } from './words.js';
import { LANGS } from './text/index.js';
import { api, isMock } from './api.js';
import { canGo, clearAll, go, openCompare, showJobs, stop } from './flow.js';
import { Sheet, Status } from './components/ui.jsx';
import Start from './screens/Start.jsx';
import Profile from './screens/Profile.jsx';
import Chat from './screens/Chat.jsx';
import Experience from './screens/Experience.jsx';
import Jobs from './screens/Jobs.jsx';
import Fit from './screens/Fit.jsx';
import Documents from './screens/Documents.jsx';
import Compare from './screens/Compare.jsx';

const SCREENS = { start: Start, profile: Profile, chat: Chat, experience: Experience, jobs: Jobs, fit: Fit, documents: Documents, compare: Compare };
/* 단계 칸을 누르면 갈 화면 */
const STEP_SCREEN = ['profile', 'chat', 'experience', 'jobs', 'documents'];

export default function App() {
  const S = useStore(), t = useT(), [boot, setBoot] = useState({ opt: null, schema: null, mode: '', fail: false }), [menu, setMenu] = useState(false), [hint, setHint] = useState(''), [wipe, setWipe] = useState(false);
  useEffect(() => {
    /* 서류 양식(직무 프리셋·도구 목록)은 doc-schema에서 받는다. 없거나 옛 서버여도 화면은 일반 양식으로 뜨게 둔다 */
    Promise.all([api('options'), api('health'), api('doc-schema').catch(() => null)]).then(([opt, h, schema]) => {
      /* 새 서버는 언어 목록을 주지 않고 답을 보고 언어를 알아낸다. 그때는 화면 언어 네 가지로 시작한다 */
      if (!opt.languages) opt = { ...opt, languages: { vi: '베트남어', ko: '한국어', zh: '중국어', en: '영어' } };
      setBoot({ opt, schema, mode: h.ai, fail: false });
    }).catch(() => setBoot(b => ({ ...b, fail: true })));
  }, []);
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
    document.documentElement.dataset.screen = S.screen; setMenu(false); setHint('');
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
  useEffect(() => { document.documentElement.lang = S.ui === 'zh' ? 'zh-CN' : S.ui; document.title = t('부산취업짝꿍'); }, [S.ui]);

  const Screen = SCREENS[S.screen] || Start, step = STEP_OF[S.screen];
  /* 위쪽 메뉴. 아직 볼 것이 없으면 이유를 알려 준다 */
  const nav = [
    ['how', t('이용 방법'), () => { go('start'); setMenu(false); setTimeout(() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }), 60); }],
    ['jobs', t('공고|메뉴'), () => (S.rec && canGo('jobs') ? go('jobs') : canGo('jobs') ? showJobs() : say(t('경험을 먼저 말하면 맞는 공고를 보여 드려요.')))],
    ['compare', t('두 공고 비교'), () => { setMenu(false); openCompare(); }],
    ['documents', t('내 서류'), () => (canGo('documents') ? go('documents') : say(t('공고를 고르고 자기소개서를 쓰면 여기에 나와요.')))]
  ];
  /* 화면 언어를 바꾸면, 대화를 시작하기 전이고 대화 언어를 따로 고르지 않았을 때만 대화 언어도 함께 바꾼다 */
  const talk = k => (boot.opt?.languages[k] ? k : 'ko');
  const pickUi = k => set(s => (!s.qa.length && s.lang === talk(s.ui) ? { ui: k, lang: talk(k) } : { ui: k }));
  /* 기다리는 동안에는 내용을 바꾸지 못하게 한다. 읽고 펼쳐 보는 것과 취소는 된다 */
  const hold = e => {
    if (!S.busy || !e.target.closest('button,input,textarea,select,label') || e.target.closest('.busy,summary,.x') || e.key === 'Tab') return;
    e.preventDefault(); e.stopPropagation();
  };
  const say = x => { setHint(x); setMenu(false); };
  const start = () => set({ screen: 'profile' });
  return <>
    <header className="site-head">
      <div className="in head-in">
        <button type="button" className="brand" disabled={!!S.busy} onClick={() => go('start')}><span className="brand-mark" aria-hidden="true"><Sparkles size={17} /></span>{t('부산취업짝꿍')}</button>
        <nav id="menu" className={'head-nav' + (menu ? ' open' : '')} aria-label={t('메뉴')}>{nav.map(([k, n, f]) => <button key={k} type="button" disabled={!!S.busy} aria-current={S.screen === k ? 'page' : undefined} onClick={f}>{n}</button>)}</nav>
        <select className="langs" aria-label={t('화면 언어')} value={S.ui} onChange={e => pickUi(e.target.value)}>{LANGS.map(([k, n]) => <option key={k} value={k} lang={k}>{n}</option>)}</select>
        {S.screen === 'start' && <button type="button" className="pill main sm head-cta" disabled={!!S.busy} onClick={start}>{S.qa.length ? t('이어 하기') : t('모국어로 시작하기')}</button>}
        <button type="button" className="mn" aria-expanded={menu} aria-controls="menu" aria-label={t('메뉴')} onClick={() => setMenu(!menu)}>{menu ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}</button>
      </div>
      {step >= 0 && <ol className="in steps">{STEPS.map((s, i) => {
        const to = STEP_SCREEN[i], can = i !== step && canGo(to);
        return <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
          <button type="button" disabled={!can || !!S.busy} onClick={() => go(to)}>{t(s)}</button></li>;
      })}</ol>}
    </header>
    {(boot.mode === 'fake' || isMock) && <p className="in demo">{isMock ? t('미리보기: 서버 없이 예시 답으로 움직여요. 진짜 개인정보는 넣지 마세요.') : t('가짜 AI라서 질문과 글은 정해진 예시예요.')}</p>}
    {S.note && <div className="in"><p className="note" role="status">{S.note.kind === 'expired' ? t('1시간 동안 쓰지 않아 쓰던 내용을 지웠어요.') : t('쓰던 내용을 불러왔어요. 여럿이 쓰는 컴퓨터라면 다 쓴 뒤 맨 아래의 "모두 지우기"를 눌러 주세요.')}</p></div>}
    {hint && <div className="in"><p className="note" role="status">{hint}</p></div>}
    {S.screen === 'start' && (S.busy || S.err) && <div className="in"><Status /></div>}
    <main className={S.screen === 'start' ? '' : 'in'} key={S.screen} aria-busy={!!S.busy} onClickCapture={hold} onMouseDownCapture={hold} onKeyDownCapture={hold}>
      {boot.fail ? <div className="in"><p className="err">{t('서버에 연결하지 못했어요. 서버를 켠 뒤 새로고침해 주세요.')}</p></div>
        : !boot.opt ? <p className="mute in">…</p> : <Screen opt={boot.opt} schema={boot.schema} onLang={pickUi} />}
    </main>
    <footer><div className="in"><span>{t('완성한 글은 직접 읽고 직접 내세요. 대신 지원하지 않아요.')}</span>
      <span>{t('비자가 궁금하면 외국인종합안내센터(국번 없이 1345)에 물어보세요. 이 서비스는 비자 허가를 보장하지 않아요.')}</span>
      <span>{canKeep ? t('쓰던 내용은 우리 서버가 아니라 이 브라우저 탭에만 잠시 남아요. 탭을 닫거나 1시간 동안 쓰지 않으면 지워져요.') : t('이 브라우저에서는 쓰던 내용을 남길 수 없어요. 새로고침하면 지워져요.')}</span>
      {hasWork(S) && <button type="button" className="small" onClick={() => setWipe(true)}>{t('모두 지우기')}</button>}</div></footer>
    {wipe && <Sheet title={t('모두 지울까요?')} onClose={() => setWipe(false)} foot={<><button type="button" onClick={() => setWipe(false)}>{t('그대로 두기')}</button><button type="button" className="danger" onClick={() => { setWipe(false); clearAll(); }}>{t('모두 지우기')}</button></>}>
      <p>{t('내 조건, 대화, 고른 공고, 서류가 이 브라우저에서 지워져요. 되돌릴 수 없으니 필요한 글은 먼저 복사해 두세요.')}</p>
    </Sheet>}
  </>;
}
