/* S1 내 조건: 도리가 한 화면에 하나씩 묻는다. 선택지는 서버의 GET /api/options에서 받는다.
   다 고르면 답을 모아 보여 주고, 세부 조건(접어 둠)과 동의를 받은 뒤 대화를 시작한다.
   S.pf는 몇 번째 질문인지, S.asked는 학생이 직접 답한 질문이다. 처음부터 들어 있는 예시값을 학생의 답처럼 보이지 않게 구분한다 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Factory, FileText, GraduationCap, Languages, Megaphone, Monitor, ShoppingBag, Wrench } from 'lucide-react';
import { AGREE_OF, get, set, useStore, useT } from '../store.js';
import { LANGS } from '../text/index.js';
import { AbroadList } from '../components/Privacy.jsx';
import { NoTalk } from '../components/NoTalk.jsx';
import { DoriSay, QuizTop, warmDori } from '../components/Dori.jsx';
import { Bar, Btn, Status } from '../components/ui.jsx';
import { away, startChat } from '../flow.js';
import { notKorean } from '../docRender.js';

const JOB_ICON = { '마케팅': Megaphone, '사무·인사': FileText, '판매·상담': ShoppingBag, '통역': Languages, 'IT': Monitor, '기술·설계': Wrench, '생산': Factory, '교육': GraduationCap };
const LANG_MARK = { '베트남어': 'Vi', '중국어': '中', '영어': 'En', '일본어': 'あ', '러시아어': 'Ру', '말레이어': 'Ms' };

function Field({ id, label, hint, children }) {
  return <div><label htmlFor={id}>{label}</label>{children}{hint && <p className="src">{hint}</p>}</div>;
}
/* 큰 선택 카드. many면 여러 개, 아니면 하나만 고른다 */
function Cards({ id, label, many, two, opts, has, onPick }) {
  return <fieldset className={'qcards' + (two ? ' two' : '')}><legend className="sr">{label}</legend>{opts.map(o => <label key={o.v} className="qcard">
    <input type={many ? 'checkbox' : 'radio'} name={'q-' + id} checked={has(o.v)} onChange={e => onPick(o.v, e.target.checked)} />
    {o.mark && <span className="qmark" aria-hidden="true">{o.mark}</span>}
    <span className="qtext"><b lang={o.lang}>{o.name}</b>{o.sub && <small>{o.sub}</small>}</span>
    {many && <span className="qtick" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>}
  </label>)}</fieldset>;
}

export default function Profile({ opt }) {
  const S = useStore(), t = useT(), w = t, top = useRef(null), [edit, setEdit] = useState(null), [beat, setBeat] = useState(0);
  const talked = S.qa.length > 0;
  /* 조건이 바뀌면 추천을 다시 받아야 한다 */
  const put = (k, v) => set({ [k]: v, rec: null });
  const mark = (k, patch) => { setBeat(n => n + 1); set(s => ({ rec: null, asked: s.asked.includes(k) ? s.asked : [...s.asked, k], ...patch(s) })); };
  const told = k => talked || S.asked.includes(k);
  const sel = (id, label, opts, onPick, hint) => <Field id={id} label={label} hint={hint}>
    <select id={id} value={String(S[id])} onChange={e => (onPick ? onPick(e.target.value) : put(id, e.target.value))}>{opts.map(([v, n]) => <option key={v} value={String(v)}>{n ?? w(v)}</option>)}</select>
  </Field>;
  const changeLang = v => { if (v !== S.lang) set(s => ({ ...away(s), lang: v, qa: [], facts: [], draft: '', pick: null, job: null, rec: null })); };
  const one = (id, label, opts, pick, two) => <Cards id={id} label={label} two={two} opts={opts} has={v => (id === 'lang' || told(id)) && S[id] === v} onPick={v => (pick ? (pick(v), setBeat(n => n + 1)) : mark(id, () => ({ [id]: v })))} />;
  const many = (id, label, opts) => <Cards id={id} label={label} many two opts={opts} has={v => told(id) && S[id].includes(v)} onPick={(v, on) => mark(id, s => {
    /* 아직 답하지 않았으면 예시값을 버리고 빈 데서 시작한다 */
    const cur = talked || s.asked.includes(id) ? s[id] : [], next = opts.map(o => o.v).filter(x => (x === v ? on : cur.includes(x)));
    if (id !== 'jobs') return { [id]: next };
    /* 희망 직무를 직접 바꾸면 자동 추가 안내와 되돌리기 기록도 맞춘다 */
    const removed = cur.filter(j => !next.includes(j));
    return { jobs: next, autoJobs: (s.autoJobs || []).filter(j => next.includes(j)), autoOff: [...new Set([...(s.autoOff || []).filter(j => !next.includes(j)), ...removed])] };
  })} />;
  const visaName = { 'D-2': t('유학'), 'D-10': t('구직'), 'E-7': t('특정활동 (취업)'), 'F-2': t('거주'), 'F-4': t('재외동포'), 'F-5': t('영주'), 'F-6': t('결혼이민') };
  const topik = n => (n ? 'TOPIK ' + n + t('급') : t('아직 없어요')), own = k => LANGS.find(x => x[0] === k)?.[1];
  const list = v => v.map(w).join(', ') || t('없음');

  const Q = [
    { id: 'lang', name: t('대화할 언어'), pose: 'ask', say: t('안녕하세요, 저는 도리예요! 어떤 언어로 이야기할까요?'), sub: t('몇 가지만 물어보고 맞는 부산 공고를 찾아 드릴게요.'), value: w(opt.languages[S.lang] || S.lang), ok: true,
      body: l => <><NoTalk opt={opt} />{one('lang', l, [...new Set([...Object.keys(opt.languages), S.lang])].map(k => ({ v: k, name: own(k) || w(opt.languages[k] || k), lang: own(k) ? k : undefined, sub: own(k) !== w(opt.languages[k] || k) && w(opt.languages[k] || k) })), changeLang)}</> },
    { id: 'visa', name: t('지금 비자'), pose: 'check', say: t('지금 비자가 뭐예요?'), value: S.visa, ok: told('visa'),
      body: l => one('visa', l, opt.visas.map(x => ({ v: x, name: x, sub: visaName[x] })), null, true) },
    { id: 'topik', name: t('한국어 수준'), pose: 'note', say: t('TOPIK은 몇 급이에요?'), value: topik(S.topik), ok: told('topik'),
      body: l => one('topik', l, [0, 1, 2, 3, 4, 5, 6].map(n => ({ v: n, name: topik(n) })), null, true) },
    { id: 'jobs', name: t('하고 싶은 일'), pose: 'find', say: t('어떤 일을 하고 싶어요?'), sub: t('여러 개 골라도 돼요.'), value: list(S.jobs), ok: told('jobs') && S.jobs.length > 0,
      body: l => many('jobs', l, opt.categories.map(x => { const I = JOB_ICON[x]; return { v: x, name: w(x), mark: I && <I size={22} /> }; })) },
    { id: 'degree', name: t('학력과 전공'), pose: 'write', say: t('학교는 어디까지 다녔어요?'), sub: t('이력서와 자기소개서에 들어가요.'), value: [w(S.degree), S.major].filter(Boolean).join(' · '), ok: told('degree'),
      body: l => <>{one('degree', l, opt.degrees.map(x => ({ v: x, name: w(x) })), v => mark('degree', s => ({ degree: v, major: talked || s.asked.includes('degree') ? s.major : '' })), true)}
        {told('degree') && <div className="qmajor"><Field id="major" label={t('전공')}><input id="major" value={S.major} maxLength={100} placeholder={t('예: 관광경영학')} onChange={e => put('major', e.target.value)} /></Field></div>}</> },
    { id: 'langs', name: t('할 수 있는 언어'), pose: 'ask', say: t('한국어 말고 어떤 언어를 할 수 있어요?'), sub: t('모두 골라 주세요. 없으면 그냥 넘어가도 돼요.'), value: list(S.langs), ok: true,
      body: l => many('langs', l, opt.spokenLanguages.map(x => ({ v: x, name: w(x), mark: LANG_MARK[x] || w(x).slice(0, 1) }))) },
    { id: 'nationality', name: t('국적 (선택)'), pose: 'note', say: t('어느 나라에서 왔어요?'), sub: t('공고의 국적 조건 비교에만 씀'), value: S.nationality ? w(S.nationality) : t('선택 안 함'), ok: true,
      body: l => one('nationality', l, [...(opt.nationalities || []).map(x => ({ v: x, name: w(x) })), { v: '', name: t('선택 안 함') }], null, true) }
  ];
  const LAST = Q.length, at = edit ?? (talked || S.err?.code === 'no_consent' ? LAST : Math.min(S.pf, LAST)), q = Q[at];
  useEffect(warmDori, []);
  /* 질문이 바뀌면 맨 위로 올리고 새 질문에 초점을 둔다. 처음 열 때는 App이 한다 */
  const seen = useRef(at);
  useEffect(() => {
    if (seen.current === at) return;
    seen.current = at; scrollTo(0, 0); top.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [at]);
  /* 질문마다 주소 기록을 하나씩 남겨, 휴대폰의 뒤로 가기가 첫 화면이 아니라 앞 질문으로 가게 한다. 화면 사이의 이동은 App이 맡는다 */
  const trace = (st, how) => { try { history[how](st, '', '#profile'); } catch { /* 주소를 바꿀 수 없는 곳에서는 넘어간다 */ } };
  const step = to => { trace({ ...history.state, pf: at }, 'replaceState'); trace({ pf: to, from: at }, 'pushState'); };
  /* 아직 답하지 않은 질문을 건너뛰지는 못한다 */
  const open = Q.findIndex(x => !x.ok), reach = useRef(0);
  reach.current = open < 0 ? LAST : open;
  useEffect(() => {
    const on = e => {
      if (location.hash !== '#profile' || get().busy) return;
      setEdit(null); set({ err: null, pf: Math.min(Number.isInteger(e.state?.pf) ? e.state.pf : 0, reach.current) });
    };
    addEventListener('popstate', on); return () => removeEventListener('popstate', on);
  }, []);
  const forward = () => {
    /* 고치기를 마치면 요약으로 돌아간다. 고치기를 열 때 남긴 기록을 되돌린다 */
    const done = edit !== null && history.state?.edit === true;
    if (edit === null) step(at + 1);
    /* 아무것도 고르지 않고 넘어가면 예시값 대신 비워 둔다 */
    set(s => ({ err: null, pf: edit === null ? at + 1 : LAST, ...(q.id === 'langs' && !told('langs') ? { langs: [], asked: [...s.asked, 'langs'] } : {}) }));
    setEdit(null);
    if (done) history.back();
  };
  const back = () => (at === 0 ? set({ screen: 'start' }) : history.state?.pf === at && history.state.from === at - 1 ? history.back() : set({ err: null, pf: at - 1 }));

  if (q) return <div className="quiz" ref={top}>
    <QuizTop now={at + 1} max={LAST} label={t('질문 진행')} back={edit === null && <button type="button" className="plain quiz-back" aria-label={at ? t('이전 질문') : t('처음으로')} onClick={back}><ArrowLeft size={22} aria-hidden="true" /></button>} />
    <DoriSay pose={q.pose} beat={beat}><h1 tabIndex={-1}>{q.say}</h1>{q.sub && <p>{q.sub}</p>}</DoriSay>
    {q.body(q.name)}
    <Bar stick><Btn main className="tc" off={!q.ok} onClick={forward}>{edit === null ? t('계속하기') : t('고치기 완료')}</Btn></Bar>
  </div>;

  return <div className="quiz" ref={top}>
    <DoriSay pose="yay"><h1 tabIndex={-1}>{talked ? t('지금 조건이에요. 바꿀 것이 있나요?') : t('다 됐어요! 이제 경험을 들려주세요.')}</h1><p>{t('고칠 것이 있으면 눌러서 바꾸세요.')}</p></DoriSay>
    <ul className="qsum">{Q.map((x, i) => <li key={x.id}><button type="button" onClick={() => { set({ pf: LAST, err: null }); trace({ ...history.state, pf: LAST }, 'replaceState'); trace({ pf: LAST, edit: true }, 'pushState'); setEdit(i); }}>
      <span>{x.name}</span><b>{x.value}</b><small>{t('바꾸기')}</small></button></li>)}</ul>
    <details className="card extra-cond">
      <summary>{t('추가 조건 입력 (선택)')}</summary>
      <div className="grid">
        {sel('years', t('회사에서 일한 기간'), [[0, t('없음 또는 1년 미만')], ...Array.from({ length: 10 }, (_, i) => [i + 1, t(i + 1 + '년' + (i === 9 ? ' 이상' : ''))])], v => put('years', Number(v)))}
        {sel('kiip', t('사회통합프로그램 (선택)'), [[0, t('없음')], ...Array.from({ length: opt.kiipMax || 5 }, (_, i) => [i + 1, t((i + 1) + '단계')])], v => put('kiip', Number(v)))}
        <Field id="school" label={t('학교')} hint={t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.')}><input id="school" value={S.school} placeholder="부산대학교" onChange={e => set({ school: e.target.value })} />{notKorean(S.school) && <p className="src">{t('한국어로 적어 주세요. 적은 그대로 이력서에 들어가요.')}</p>}</Field>
        <Field id="cert" label={t('자격증, 쓸 수 있는 도구')}><input id="cert" value={S.cert} placeholder={t('예: 컴퓨터활용능력 2급')} onChange={e => put('cert', e.target.value)} /></Field>
      </div>
    </details>
    <Status />
    <Bar stick top={<div className="consent-box">
      <label className="tick consent" htmlFor="agree">
        <input type="checkbox" id="agree" checked={S.agree} onChange={e => set({ agree: e.target.checked, agreeOf: AGREE_OF, err: null })} />
        <span>{t('내 조건·답변·고른 공고를 해외(싱가포르 서버, 미국 AI 회사 Anthropic)로 보내는 데 동의합니다.')}</span>
      </label>
      <details className="consent-more">
        <summary>{t('자세히')}</summary>
        <AbroadList />
      </details>
    </div>}>
      <Btn main className="tc" off={!S.agree} onClick={startChat}>{talked ? t('대화 이어 가기') : t('대화 시작하기')}</Btn>
    </Bar>
  </div>;
}
