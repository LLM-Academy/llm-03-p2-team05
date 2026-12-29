/* 화면 틀: 위(이름, 언어, 단계), 가운데(지금 화면), 아래 고정 버튼, 기다림 화면.
   주소의 #뒤가 화면 이름이다(#profile, #chat …). 휴대폰의 뒤로 가기도 된다. */
import { useEffect, useState } from 'react';
import { get, set, useStore, useT } from './store.js';
import { STEPS, STEP_OF } from './words.js';
import { api, isMock } from './api.js';
import { canGo, go, showJobs } from './flow.js';
import { Wait } from './components/ui.jsx';
import Start from './screens/Start.jsx';
import Profile from './screens/Profile.jsx';
import Chat from './screens/Chat.jsx';
import Experience from './screens/Experience.jsx';
import Jobs from './screens/Jobs.jsx';
import Fit from './screens/Fit.jsx';
import Documents from './screens/Documents.jsx';

const SCREENS = { start: Start, profile: Profile, chat: Chat, experience: Experience, jobs: Jobs, fit: Fit, documents: Documents };
/* 단계 칸을 누르면 갈 화면 */
const STEP_SCREEN = ['profile', 'chat', 'experience', 'jobs', 'documents'];

export default function App() {
  const S = useStore(), t = useT(), [boot, setBoot] = useState({ opt: null, mode: '', fail: false }), [menu, setMenu] = useState(false), [hint, setHint] = useState('');
  useEffect(() => {
    Promise.all([api('options'), api('health')]).then(([opt, h]) => setBoot({ opt, mode: h.ai, fail: false })).catch(() => setBoot(b => ({ ...b, fail: true })));
  }, []);
  /* 화면이 바뀌면 주소와 맨 위로 */
  useEffect(() => {
    if (location.hash.slice(1) !== S.screen) try { history.pushState(null, '', '#' + S.screen); } catch { /* 주소를 바꿀 수 없는 곳(미리보기 틀 등)에서는 넘어간다 */ }
    scrollTo(0, 0);
    document.querySelector('main h1')?.focus({ preventScroll: true });
    document.documentElement.dataset.screen = S.screen; setMenu(false); setHint('');
  }, [S.screen]);
  useEffect(() => {
    const on = () => { const want = location.hash.slice(1) || 'start'; if (want === get().screen) return; if (SCREENS[want] && canGo(want)) go(want); else try { history.replaceState(null, '', '#' + get().screen); } catch { /* 넘어간다 */ } };
    addEventListener('popstate', on); return () => removeEventListener('popstate', on);
  }, []);
  useEffect(() => { document.documentElement.lang = S.ui; document.title = t('부산취업짝꿍', 'Bạn đồng hành việc làm Busan'); }, [S.ui]);

  const Screen = SCREENS[S.screen] || Start, step = STEP_OF[S.screen];
  /* 위쪽 메뉴. 아직 볼 것이 없으면 이유를 알려 준다 */
  const nav = [
    ['how', t('이용 방법', 'Cách dùng'), () => { go('start'); setMenu(false); setTimeout(() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }), 60); }],
    ['jobs', t('공고', 'Việc làm'), () => (S.rec && canGo('jobs') ? go('jobs') : canGo('jobs') ? showJobs() : say(t('경험을 먼저 말하면 맞는 공고를 보여 드려요.', 'Hãy kể kinh nghiệm trước, rồi bạn sẽ xem được việc phù hợp.')))],
    ['documents', t('내 서류', 'Hồ sơ của tôi'), () => (canGo('documents') ? go('documents') : say(t('공고를 고르고 자기소개서를 쓰면 여기에 나와요.', 'Chọn việc và viết bản giới thiệu xong, hồ sơ sẽ hiện ở đây.')))]
  ];
  const say = x => { setHint(x); setMenu(false); };
  return <>
    <header>
      <div className="in nav">
        <button type="button" className="brand" onClick={() => go('start')}>{t('부산취업짝꿍', 'Busan Job Buddy')}</button>
        <nav id="menu" className={menu ? 'open' : ''} aria-label={t('메뉴', 'Menu')}>{nav.map(([k, n, f]) => <button key={k} type="button" disabled={!!S.busy} aria-current={S.screen === k ? 'page' : undefined} onClick={f}>{n}</button>)}</nav>
        <div className="seg" role="group" aria-label={t('화면 언어', 'Ngôn ngữ giao diện')}>
          {[['ko', '한국어'], ['vi', 'Tiếng Việt']].map(([k, n]) => <button key={k} type="button" lang={k} aria-pressed={S.ui === k} onClick={() => set({ ui: k })}>{n}</button>)}
        </div>
        <button type="button" className="mn" aria-expanded={menu} aria-controls="menu" aria-label={t('메뉴', 'Menu')} onClick={() => setMenu(!menu)}><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d={menu ? 'M6 6l14 14M20 6L6 20' : 'M4 8h18M4 18h18'} /></svg></button>
      </div>
      {step >= 0 && <ol className="in steps">{STEPS.map((s, i) => {
        const to = STEP_SCREEN[i], can = i !== step && canGo(to);
        return <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
          <button type="button" disabled={!can || !!S.busy} onClick={() => go(to)}>{t(...s)}</button></li>;
      })}</ol>}
    </header>
    {(boot.mode === 'fake' || isMock) && <p className="in demo">{isMock ? t('미리보기: 서버 없이 예시 답으로 움직여요.', 'Bản xem trước: chạy bằng câu trả lời mẫu.') : t('가짜 AI라서 질문과 글은 정해진 예시예요.', 'Đang dùng AI giả: câu hỏi và bài viết là ví dụ cố định.')}</p>}
    {hint && <div className="in"><p className="note" role="status">{hint}</p></div>}
    <main className={S.screen === 'start' ? '' : 'in'} key={S.screen}>
      {boot.fail ? <div className="in"><p className="err">{t('서버에 연결하지 못했어요. 서버를 켠 뒤 새로고침해 주세요.', 'Không kết nối được máy chủ. Hãy bật máy chủ rồi tải lại trang.')}</p></div>
        : !boot.opt ? <p className="mute in">…</p> : <Screen opt={boot.opt} />}
    </main>
    <footer><div className="in"><span>{t('완성한 글은 직접 읽고 직접 내세요. 대신 지원하지 않아요.', 'Hãy tự đọc và tự nộp hồ sơ. Chúng tôi không nộp thay.')}</span><span>{t('추천은 합격이나 비자 허가를 뜻하지 않아요.', 'Gợi ý không có nghĩa là chắc chắn đậu hay được cấp visa.')}</span><span>{t('대화와 서류는 저장하지 않아요. 새로고침하면 지워져요.', 'Không lưu cuộc trò chuyện và hồ sơ. Tải lại trang sẽ mất hết.')}</span></div></footer>
    <Wait />
  </>;
}
