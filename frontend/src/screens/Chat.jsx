/* S2 경험 대화: 도리가 지금 질문 하나를 크게 묻고, 앞에서 한 이야기는 접어 둔다. 공고를 고른 뒤의 질문도 이 화면을 쓴다 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { Bar, Btn, Status } from '../components/ui.jsx';
import { DoriSay, QuizTop, warmDori } from '../components/Dori.jsx';
import { RETRY } from '../words.js';
import { tr, written } from '../text/index.js';
import { on } from '../trial.js';
import { answer, answered, finish, go, moreTalk, next, organize, retryLast } from '../flow.js';
import { SPEECH_LANG } from '../chatExtras.js';
import { shown as pickText } from '../questions.js';

/* 몇 번째 질문인지. 서버는 처음 대화와 공고마다 최대 4개를 묻고 일찍 끝낼 수도 있어서, 남은 수가 아니라 "최대 4개"로 알린다.
   학생이 "더 말하기"로 연 질문은 세지 않는다 */
const MAX = 4;
const order = (qa, i) => { const x = qa[i]; if (x.extra) return 0; const n = qa.slice(0, i + 1).filter(y => (x.posting ? y.posting === x.posting : !y.posting)).length; return n <= MAX ? n : 0; };
/* 지금 대화 갈래에서 답한 질문 수(최대 4). '더 말하기'로 연 질문은 세지 않고, 공고 질문은 그 공고의 질문만 센다 */
const counted = qa => { const last = qa.at(-1); if (!last) return 0; const cur = last.posting || null; return Math.min(MAX, qa.filter(x => x.answer && !x.extra && (cur ? x.posting === cur : !x.posting)).length); };

export default function Chat({ opt }) {
  const S = useStore(), t = useT(), top = useRef(null), shown = useRef(false), box = useRef(null);
  /* 음성 입력: 브라우저가 SpeechRecognition을 지원할 때만 버튼을 보여 준다 */
  const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  const recRef = useRef(null), [micOn, setMicOn] = useState(false), [micMsg, setMicMsg] = useState('');
  useEffect(() => () => { try { recRef.current?.abort(); } catch { /* 넘어간다 */ } }, []);
  const stopMic = () => { try { recRef.current?.stop(); } catch { /* 넘어간다 */ } recRef.current = null; setMicOn(false); };
  const toggleMic = () => {
    if (!SR) return;
    if (micOn) { stopMic(); return; }
    let r; try { r = new SR(); } catch { setMicMsg(t('음성 입력을 시작하지 못했어요.')); return; }
    r.lang = SPEECH_LANG[S.lang] || 'ko-KR'; r.continuous = true; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => { let add = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) add += e.results[i][0].transcript; if (add.trim()) set(s => ({ draft: (s.draft ? s.draft.replace(/\s+$/, '') + ' ' : '') + add.trim() })); };
    r.onerror = e => {
      const c = e.error || '';
      setMicOn(false); recRef.current = null;
      setMicMsg(c === 'not-allowed' || c === 'service-not-allowed' ? t('마이크 권한을 허용해 주세요. 브라우저 설정에서 마이크를 켜면 돼요.') : c === 'no-speech' ? t('목소리가 들리지 않았어요. 다시 눌러 말해 주세요.') : t('음성 입력에 문제가 생겼어요. 다시 눌러 주세요.'));
    };
    r.onend = () => { recRef.current = null; setMicOn(false); };
    recRef.current = r;
    try { setMicMsg(''); r.start(); setMicOn(true); } catch { setMicMsg(t('음성 입력을 시작하지 못했어요.')); }
  };
  const last = S.qa.at(-1), open = last && !last.answer, n = answered(S).length, forPost = S.pick && (S.asking || last?.posting), done = counted(S.qa);
  useEffect(warmDori, []);
  /* 새 질문이 오면 도리와 말풍선이 보이는 곳으로 맞춘다. App이 맨 위로 올린 다음에 움직이도록 한 박자 늦춘다 */
  useEffect(() => {
    if (open && !S.busy) box.current?.focus({ preventScroll: true });
    const i = setTimeout(() => { top.current?.scrollIntoView({ block: matchMedia('(max-width: 860px)').matches ? 'start' : 'nearest', behavior: shown.current ? 'smooth' : 'auto' }); shown.current = true; }, 30);
    return () => clearTimeout(i);
  }, [S.qa.length, S.busy, open]);
  const send = e => { e.preventDefault(); answer(); };
  /* 빠른 답: 대화 언어로 바로 보낸다 */
  const quick = v => { set({ draft: v }); answer(); };
  /* 빠른 답은 대화 언어로. 화면 언어로 아직 대화할 수 없으면(중국어, 영어) 학생이 읽을 수 있게 화면 언어로 보여 주고 그대로 보낸다 */
  const no = on(4) && !opt.languages[S.ui] ? S.ui : S.lang, NO = tr(no, '없어요');
  /* 입력칸을 글 길이에 맞춘다. 가장 큰 높이는 styles.css의 .grow-box. scrollHeight는 소수점을 버리므로 1을 더해야 한 줄일 때 스크롤 막대가 생기지 않는다 */
  useLayoutEffect(() => {
    const e = box.current; if (!e || !on(1)) return;
    const y = scrollY; e.style.height = 'auto'; e.style.height = e.scrollHeight + e.offsetHeight - e.clientHeight + 1 + 'px'; if (scrollY !== y) scrollTo(0, y);
  }, [S.draft, open, S.busy]);
  const label = i => on(2) && order(S.qa, i) > 0 && t(order(S.qa, i) === MAX ? '마지막 질문' : (S.qa[i].posting ? '공고 질문 ' : '질문 ') + order(S.qa, i));
  const about = x => x.about ? <span className="meta"><span className="metak">{t('공고에서')}</span><span lang="ko">{x.about}</span></span> : null;
  const asked = x => { const q = pickText(x, S.lang); return <span lang={q.lang}>{q.text}{S.lang !== 'ko' && S.gloss && x.ko && x.ko !== q.text && <span className="ko" lang="ko">{x.ko}</span>}</span>; };
  const mine = (x, i) => x.answer ? <div className="bubble a" lang={written(S.lang, x.answer)}><span className="sr">{t('내 답변 ')}{i + 1}</span>{x.answer}</div> : null;
  /* 접어 둘 이야기: 지금 묻는 질문은 빼고, 마지막 답을 보낸 직후에는 그 답을 아래에 그대로 보여 준다 */
  const at = S.qa.length - 1, past = S.qa.slice(0, open || S.busy ? at : S.qa.length), name = S.ui === 'ko' ? '도리' : 'Dori', no4 = open && label(at);
  const pose = S.err ? 'hmm' : S.busy ? 'note' : !open ? 'yay' : forPost ? 'find' : n % 2 ? 'note' : 'ask';
  return <div className="quiz chatq" ref={top}>
    <h1 className="sr" tabIndex={-1}>{forPost ? t('고른 공고에 맞춰 더 물어볼게요') : t('경험을 편하게 말해 주세요')}</h1>
    <QuizTop now={(open && order(S.qa, S.qa.length - 1)) || done} max={MAX} label={t('질문 진행')} />
    {past.length > 0 && <details className="qpast"><summary>{t('앞에서 한 이야기 보기')} ({past.length})</summary>
      <div className="chat">{past.map((x, i) => <div key={i} className="pair">{about(x)}<div className="bubble q">{asked(x)}</div>{mine(x, i)}</div>)}</div>
    </details>}
    <div aria-live="polite">
      <DoriSay pose={pose} beat={S.qa.length} name={no4 ? name + ' · ' + no4 : name}>
        {S.busy ? <span className="typing" role="status" aria-label={t(S.busy)}><i /><i /><i /></span>
          : open ? <>{about(last)}{asked(last)}{pickText(last, S.lang).late && <p>{t('다음 질문부터 바뀐 언어로 나와요.')}</p>}</>
            : S.err ? t('잠깐 문제가 생겼어요. 아래를 확인해 주세요.') : t('잘 들었어요! 이제 이야기를 정리해 볼까요?')}
      </DoriSay>
      {S.busy && last && <div className="chat">{mine(last, at)}</div>}
    </div>
    {open && !S.busy && n === 0 && <p className="qhint">{t('짧게 답해도 됩니다. 없거나 모르면 그렇게 말해 주세요.')} {forPost ? t('공고 질문은 최대 4개입니다.') : t('최대 4개를 묻습니다.')}</p>}
    {S.lang !== 'ko' && open && !S.busy && <label className="tick small" htmlFor="gloss"><input type="checkbox" id="gloss" checked={S.gloss} onChange={e => set({ gloss: e.target.checked })} /><span>{t('질문의 한국어 뜻도 보기')}</span></label>}
    <Status />
    {open && !S.busy && <div className="dock">
    <div className="quick" role="group" aria-label={t('빠른 답')}>
      <button type="button" className="chip" lang={no} onClick={() => quick(NO)}>{NO}</button>
      {!on(3) && n > 0 && <button type="button" className="chip strong" onClick={organize}>{t('정리하기')}</button>}
    </div>
    <form className="composer" onSubmit={send}>
      <label htmlFor="draft" className="sr">{t('내 답변')}</label>
      {/* 마이크와 보내기 버튼은 입력칸 안 오른쪽 아래에 둔다 */}
      <div className="inbox">
      <textarea id="draft" className={on(1) ? 'grow-box' : undefined} ref={box} rows={1} lang={written(S.lang, S.draft)} value={S.draft} maxLength={2000} placeholder={t('여기에 답을 적어 주세요')} onChange={e => set({ draft: e.target.value })}
        onKeyDown={e => {
          /* Enter로 보내기, Shift+Enter는 줄바꿈, 한글·중국어·일본어 IME 조합 중(229)에는 보내지 않는다 */
          if (e.key !== 'Enter' || e.shiftKey) return;
          if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          if (!S.busy) answer();
        }} />
      <div className="tools">
      {SR && <button type="button" className={'mic' + (micOn ? ' on' : '')} aria-pressed={micOn} aria-label={micOn ? t('음성 입력 멈추기') : t('음성으로 말하기')} onClick={toggleMic}>{micOn ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}</button>}
      <button type="button" onClick={send} className="main send" disabled={!S.draft.trim()} aria-label={t('답변 보내기')}>↑</button>
      </div></div>
      <p className="src">{S.draft.length > 1500 && [...S.draft].length + ' / 2000 · '}{t('이름, 전화번호, 이메일, 여권번호, 외국인등록번호는 적지 마세요.')}{SR && ' ' + t('음성은 브라우저 회사(크롬은 Google)로 전해질 수 있어요.')}</p>
      {(micOn || micMsg) && <p className="src micmsg" role="status">{micOn ? t('듣고 있어요. 말해 주세요…') : micMsg}</p>}
    </form></div>}
    {/* 아래에 붙는 입력칸 밖에 두어, 키보드가 올라와도 자리를 차지하지 않는다 */}
    {on(3) && open && !S.busy && n > 0 && <div className="finish"><button type="button" className="small" onClick={finish}>{t('그만 답하고 경험 정리하기')}</button></div>}
    <Bar>
      {!open && !S.busy && <><Btn onClick={() => go('profile')}>{t('조건으로')}</Btn>
        {n > 0 && <Btn onClick={moreTalk}>{t('경험 더 말하기')}</Btn>}
        {S.talkDone ? <Btn main onClick={organize}>{t('경험 확인하기')}</Btn>
          : S.facts.length ? <Btn main onClick={() => go('experience')}>{t('정리한 경험 보기')}</Btn> : !RETRY.has(S.err?.code) && <Btn main onClick={() => (S.err ? retryLast() : next())}>{t('다시 시도하기')}</Btn>}</>}
    </Bar>
  </div>;
}
