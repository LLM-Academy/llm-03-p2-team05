/* S2 경험 대화: 메신저처럼 묻고 답한다. 공고를 고른 뒤의 질문도 이 화면을 쓴다 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { Bar, Btn, Status, Page } from '../components/ui.jsx';
import { RETRY, cheerFor } from '../words.js';
import { tr, written, TEXT } from '../text/index.js';
import { on } from '../trial.js';
import { answer, answered, finish, go, moreTalk, next, organize, retryLast } from '../flow.js';
import { EXP_CHIPS, FRAMES, SPEECH_LANG } from '../chatExtras.js';
import { shown } from '../questions.js';
import dori from '../assets/dori.png';

/* 몇 번째 질문인지. 서버는 처음 대화와 공고마다 최대 4개를 묻고 일찍 끝낼 수도 있어서, 남은 수가 아니라 "최대 4개"로 알린다.
   학생이 "더 말하기"로 연 질문은 세지 않는다 */
const MAX = 4;
const order = (qa, i) => { const x = qa[i]; if (x.extra) return 0; const n = qa.slice(0, i + 1).filter(y => (x.posting ? y.posting === x.posting : !y.posting)).length; return n <= MAX ? n : 0; };
/* 지금 대화 갈래에서 답한 질문 수(최대 4). '더 말하기'로 연 질문은 세지 않고, 공고 질문은 그 공고의 질문만 센다 */
const counted = qa => { const last = qa.at(-1); if (!last) return 0; const cur = last.posting || null; return Math.min(MAX, qa.filter(x => x.answer && !x.extra && (cur ? x.posting === cur : !x.posting)).length); };

/* 묻는 쪽은 캐릭터 도리다. 메신저처럼 왼쪽에 얼굴, 그 옆에 이름과 말풍선을 둔다 */
const Dori = ({ ui, no, children }) => <div className="dori">
  <img className="dori-face" src={dori} alt="" />
  <div className="dori-say"><span className="dori-name">{ui === 'ko' ? '도리' : 'Dori'}{no && <span className="dori-no"> · {no}</span>}</span>{children}</div>
</div>;

export default function Chat({ opt }) {
  const S = useStore(), t = useT(), end = useRef(null), box = useRef(null), cheer = cheerFor(S);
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
  /* 경험 칩: 대화 언어로 된 문장 틀을 입력칸에 넣고 커서를 끝으로 옮긴다 */
  const addFrame = k => {
    const frame = tr(S.lang === 'ko' || TEXT[S.lang] ? S.lang : 'en', FRAMES[k]);
    const nextDraft = S.draft.trim() ? S.draft.replace(/\s+$/, '') + ' ' + frame : frame;
    set({ draft: nextDraft.slice(0, 2000) });
    requestAnimationFrame(() => { const el = box.current; if (!el) return; el.focus(); const at = el.value.length; try { el.setSelectionRange(at, at); } catch { /* 넘어간다 */ } });
  };
  const last = S.qa.at(-1), open = last && !last.answer, n = answered(S).length, forPost = S.pick && (S.asking || last?.posting), done = counted(S.qa);
  /* 화면이 바뀔 때 App이 맨 위로 올린 다음에 내려가도록 한 박자 늦춘다.
     첫 질문부터 말풍선이 아래 입력 독에 가리지 않도록 스크롤한다 */
  useEffect(() => {
    if (open && !S.busy) box.current?.focus({ preventScroll: true });
    const i = setTimeout(() => (S.busy || S.qa.length >= 1) && end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 30);
    return () => clearTimeout(i);
  }, [S.qa.length, S.busy, open]);
  const send = e => { e.preventDefault(); answer(); };
  /* 빠른 답: 대화 언어로 바로 보낸다 */
  const quick = v => { set({ draft: v }); answer(); };
  /* 빠른 답은 대화 언어로. 화면 언어로 아직 대화할 수 없으면(중국어, 영어) 학생이 읽을 수 있게 화면 언어로 보여 주고 그대로 보낸다 */
  const no = on(4) && !opt.languages[S.ui] ? S.ui : S.lang, NO = ['없어요', '잘 모르겠어요'].map(x => tr(no, x));
  /* 입력칸을 글 길이에 맞춘다. 가장 큰 높이는 styles.css의 .grow-box */
  useLayoutEffect(() => {
    const e = box.current; if (!e || !on(1)) return;
    const y = scrollY; e.style.height = 'auto'; e.style.height = e.scrollHeight + e.offsetHeight - e.clientHeight + 'px'; if (scrollY !== y) scrollTo(0, y);
  }, [S.draft, open, S.busy]);
  return <Page title={forPost ? t('고른 공고에 맞춰 더 물어볼게요') : t('경험을 편하게 말해 주세요')} sub={<>{t('짧게 답해도 됩니다. 없거나 모르면 그렇게 말해 주세요.')} {forPost ? t('공고 질문은 최대 4개입니다.') : t('최대 4개를 묻습니다.')}</>}>
    <div className="qprog-row">
      <div className="qprog" role="progressbar" aria-valuemin={0} aria-valuemax={MAX} aria-valuenow={done} aria-label={t('질문 진행')}><i style={{ width: Math.round(done / MAX * 100) + '%' }} /></div>
      <span className="qprog-n" aria-hidden="true">{done} / {MAX}</span>
    </div>
    {S.lang !== 'ko' && <label className="tick small" htmlFor="gloss"><input type="checkbox" id="gloss" checked={S.gloss} onChange={e => set({ gloss: e.target.checked })} /><span>{t('질문의 한국어 뜻도 보기')}</span></label>}
    <div className="chat" aria-live="polite">
      {S.qa.map((x, i) => { const q = shown(x, S.lang); return <div key={i} className="pair">
        {x.about && <span className="meta"><span className="metak">{t('공고에서')}</span><span lang="ko">{x.about}</span></span>}
        <Dori ui={S.ui} no={on(2) && order(S.qa, i) > 0 && t(order(S.qa, i) === MAX ? '마지막 질문' : (x.posting ? '공고 질문 ' : '질문 ') + order(S.qa, i))}><div className="bubble q" lang={q.lang}>
          {q.text}
          {S.lang !== 'ko' && S.gloss && x.ko && x.ko !== q.text && <span className="ko" lang="ko">{x.ko}</span>}
        </div>{q.late && !x.answer && <p className="src" role="status">{t('다음 질문부터 바뀐 언어로 나와요.')}</p>}</Dori>
        {x.answer && <div className="bubble a" lang={written(S.lang, x.answer)}><span className="sr">{t('내 답변 ')}{i + 1}</span>{x.answer}</div>}
      </div>; })}
      {S.busy && <Dori ui={S.ui}><div className="bubble q typing" role="status" aria-label={t(S.busy)}><i /><i /><i /></div></Dori>}
    </div>
    <Status />
    {!on(3) && <div ref={end} className="end" />}
    {open && !S.busy && <div className="dock">
    <div className="quick" role="group" aria-label={t('빠른 답')}>
      <button type="button" className="chip" lang={no} onClick={() => quick(NO[0])}>{NO[0]}</button>
      <button type="button" className="chip" lang={no} onClick={() => quick(NO[1])}>{NO[1]}</button>
      {!on(3) && n > 0 && <button type="button" className="chip strong" onClick={organize}>{t('정리하기')}</button>}
    </div>
    <div className="expchips" role="group" aria-label={t('경험 칩')}>
      {EXP_CHIPS.map(k => <button key={k} type="button" className="chip" onClick={() => addFrame(k)}>{t(k)}</button>)}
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
      <p className="src">{[...S.draft].length} / 2000 · {t('이름, 전화번호, 이메일, 외국인등록번호는 적지 마세요.')}</p>
      {(micOn || micMsg) && <p className="src micmsg" role="status">{micOn ? t('듣고 있어요. 말해 주세요…') : micMsg}</p>}
    </form>
    <p className="cheer">{t('짧게 말해도 다 괜찮아요 · 1분이면 끝!')}<span className="cheer-n" lang={cheer.lang}> {cheer.text}</span></p></div>}
    {/* 아래에 붙는 입력칸 밖에 두어, 키보드가 올라와도 자리를 차지하지 않는다 */}
    {on(3) && open && !S.busy && n > 0 && <div className="finish"><button type="button" className="small" onClick={finish}>{t('그만 답하고 경험 정리하기')}</button></div>}
    {on(3) && <div ref={end} className="end last" />}
    <Bar>
      {!open && !S.busy && <><Btn onClick={() => go('profile')}>{t('조건으로')}</Btn>
        {n > 0 && <Btn onClick={moreTalk}>{t('경험 더 말하기')}</Btn>}
        {S.talkDone ? <Btn main onClick={organize}>{t('경험 확인하기')}</Btn>
          : S.facts.length ? <Btn main onClick={() => go('experience')}>{t('정리한 경험 보기')}</Btn> : !RETRY.has(S.err?.code) && <Btn main onClick={() => (S.err ? retryLast() : next())}>{t('다시 시도하기')}</Btn>}</>}
    </Bar>
  </Page>;
}
