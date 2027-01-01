/* 화면 전체가 함께 쓰는 상태. 서버는 아무것도 저장하지 않으므로 화면이 들고 있다가 매번 보낸다.
   새로고침·탭 닫기 뒤에도 남도록 이 브라우저의 localStorage에만 적어 둔다. 7일 동안 쓰지 않으면 지운다(공용 컴퓨터 대비). */
import { useSyncExternalStore } from 'react';
import { tr } from './text/index.js';
import { SHOW } from './show.js';

/* 처음에는 화면도 대화도 한국어다. 다른 언어는 위쪽 메뉴에서 고른다 */
export const fresh = (ui = 'ko', lang = 'ko') => ({
  ui, screen: 'start',
  /* 내 조건 */
  agree: false, lang, visa: 'D-10', topik: 4, kiip: 0, nationality: '', degree: '4년제 졸업', major: '경영학', school: '', cert: '', years: 0, langs: ['베트남어'], jobs: ['마케팅', '판매·상담'],
  /* 조건 화면: pf는 몇 번째 질문인지, asked는 학생이 직접 답한 질문(위 예시값과 구분한다) */
  pf: 0, asked: [],
  /* 대화와 경험. 질문 아래 한국어 뜻 줄(gloss)은 화면 언어가 한국어일 때만 기본으로 켠다 */
  qa: [], draft: '', gloss: ui === 'ko', asking: false, facts: [],
  /* 공고 */
  rec: null, pick: null, job: null, text: '', pasteUrl: '', warn: [], sheet: null, moreJobs: 0, // moreJobs: 공고 목록의 '더 보기'로 더 펼친 수
  /* pasted: 직접 붙여넣어 정리한 공고(맨 앞이 최신). autoJobs: 대화의 경험에서 자동으로 더한 희망 직무, autoOff: 사용자가 빼서 다시 더하지 않을 분야 */
  pasted: [], autoJobs: [], autoOff: [],
  /* alba: 알바 안전 체크(#alba)에 붙여넣은 글과 고른 조건. 서버로 보내지 않는다. talkDone: 질문이 끝나 '경험 확인하기'를 누르기 전 상태 */
  alba: { text: '', visa: 'D-2', name: '', wage: '', hours: '', days: '' }, talkDone: false,
  /* oneStop: '서류 한 번에 만들기' 진행 상태(잠깐 쓰는 값) */
  oneStop: null,
  /* prog: 조건·대화 화면에서 지금 단계가 얼마나 찼는지(0~1). 머리의 단계 막대가 읽는다(잠깐 쓰는 값) */
  prog: null,
  /* 맞춰 보기와 서류. resumeProfile: 이력서를 쓸 때 서버가 돌려준 기본 칸(label, value) */
  /* words: 모국어로 적은 전공(major)·자격증(cert)을 서류에 쓸 한국어로 바꾼 말 { of: 학생이 적은 말, ko } */
  words: {},
  fit: null, main: [], questions: [], refit: false, qs: null, sents: [], res: [], port: [], resumeProfile: null, sources: {}, tab: 'letter', filter: 'ask', trans: true, copied: '',
  /* plan: 공고 번호마다 지원 준비를 어디까지 했는지 { read: 공고를 이해했는지, applied: 지원한 날, seen: 마지막으로 본 날 } */
  plan: {},
  /* onePager: 회사별 '입사 전 제안 · 아이디어 1장' 응답. 누르기 전에는 null(자동으로 부르지 않는다) */
  onePager: null,
  /* cmpA·cmpB: 두 공고 비교(#compare)에서 고른 공고 번호. 비어 있으면 서로 다른 분야의 두 공고를 고른다 */
  cmpA: '', cmpB: '',
  /* made: 서류를 쓸 때의 경험(바뀌었는지 비교). doc: 경험이나 공고를 바꿔서 잠시 치워 둔 서류 한 벌. 이름·연락처·이메일은 서버로 보내지 않고 화면에서만 넣는다 */
  made: {}, doc: null, name: '', phone: '', email: '', survey: { use: '', why: '' },
  /* pfSlots: 포트폴리오 사례별 결과물 링크·스크린샷 미리보기. 이 브라우저에만 남고 서버로 보내지 않는다 */
  pfSlots: {},
  /* 서버 부르는 중 */
  busy: null, long: false, started: 0, err: null,
  /* 맨 위 알림. { kind: 'restored' | 'expired', screen } */
  note: null
});

/* ---------- 이 브라우저에만 적어 두기 ---------- */
/* 상태의 모양을 바꾸면 KEY의 숫자를 올린다. 옛 모양을 읽어 화면이 깨지지 않게 한다 */
/* 동의 칸에 보여 주는 내용(components/Privacy.jsx)이 바뀐 날. 내용을 고치면 이 날짜도 바꾼다 */
export const AGREE_OF = '2027-01-01';
const KEY = 'busan-job-buddy-3', IDLE = 7 * 24 * 60 * 60 * 1000;
/* 잠깐 쓰는 값은 적지 않는다 */
const SKIP = ['busy', 'long', 'started', 'err', 'note', 'sheet', 'copied', 'oneStop', 'prog'];
/* 작업 내용(내 조건·경험 대화·서류·알바 확인)도 localStorage에 둬서 탭을 닫았다 와도 이어진다. 공용 컴퓨터면 '모두 지우기'로 지운다 */
const box = (() => { try { const b = globalThis.localStorage; b.setItem(KEY + '-test', '1'); b.removeItem(KEY + '-test'); return b; } catch { return null; } })();
/* 화면 언어는 작업 내용을 지워도 남도록 따로 적어 둔다 */
const UI_KEY = 'busan-job-buddy-ui', UI_LANGS = ['ko', 'vi', 'zh', 'en'];
const store = (() => { try { const b = globalThis.localStorage; b.setItem(UI_KEY + '-test', '1'); b.removeItem(UI_KEY + '-test'); return b; } catch { return null; } })();
function savedUi() { try { const k = store?.getItem(UI_KEY); return UI_LANGS.includes(k) ? k : ''; } catch { return ''; } }
function keepUi(ui) { try { if (store && UI_LANGS.includes(ui) && store.getItem(UI_KEY) !== ui) store.setItem(UI_KEY, ui); } catch { /* 넘어간다 */ } }
/* 저장을 막아 둔 브라우저에서는 false. 화면 안내도 달라진다 */
export const canKeep = !!box;
/* 학생이 넣은 것이 있는지. 처음부터 들어 있는 가상 조건과 화면 언어는 세지 않는다 */
const MINE = ['agree', 'asked', 'visa', 'topik', 'kiip', 'nationality', 'degree', 'major', 'school', 'cert', 'years', 'langs', 'jobs', 'draft', 'qa', 'facts', 'text', 'pasted', 'name', 'phone', 'email', 'alba'];
const EMPTY = fresh();
export const hasWork = s => MINE.some(k => JSON.stringify(s[k]) !== JSON.stringify(EMPTY[k]));
/* 결과물 자리: http(s) 링크와 data: 이미지만 살린다. blob: 미리보기는 새로고침하면 사라지는 이 탭 전용 주소다 */
function cleanSlots(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (!x || typeof x !== 'object') continue;
    const url = typeof x.url === 'string' && /^https?:\/\//i.test(x.url) ? x.url : '';
    const img = typeof x.img === 'string' && /^data:image\//i.test(x.img) ? x.img : '';
    if (url || img) out[k] = { url, img, name: typeof x.name === 'string' ? x.name : '' };
  }
  return out;
}
function load() {
  const kept = savedUi();
  try {
    const { at, state } = JSON.parse(box.getItem(KEY));
    /* 이 탭에 적어 둔 언어가 있으면 그것을, 없으면(새 탭) 지난번에 고른 언어를 쓴다 */
    const ui = UI_LANGS.includes(state.ui) ? state.ui : (kept || 'ko');
    /* 동의 내용이 바뀌면 새 내용으로 다시 동의를 받는다 */
    if (state.agreeOf !== AGREE_OF) state.agree = false;
    const s = { ...fresh(ui), ...state, ui, pfSlots: cleanSlots(state.pfSlots) };
    /* 지금 숨긴 화면에서 멈췄던 사람은 갈 수 있는 곳에서 다시 시작한다 */
    if (s.screen === 'compare' && !SHOW.compare) s.screen = s.rec ? 'jobs' : 'start';
    if (s.screen === 'alba' && !SHOW.alba) s.screen = 'start';
    if (s.tab === 'onepager' && !SHOW.onePager) s.tab = 'letter';
    keepUi(ui);
    if (!hasWork(s)) return s;
    if (Date.now() - at < IDLE) return { ...s, note: { kind: 'restored', screen: s.screen } };
    box.removeItem(KEY);
    return { ...fresh(ui, state.lang), note: { kind: 'expired', screen: 'start' } };
  } catch { return fresh(kept || 'ko', kept || 'ko'); }
}

let S = load(), touched = Date.now(), queued = false;
const subs = new Set();
/* 서버를 부르는 동안에는 적지 않는다. 중간에 새로고침하면 누르기 전으로 돌아가 다시 할 수 있다 */
function save() {
  queued = false;
  /* 보여 줄 것이 없거나(fresh 그대로), '모두 지우기'로 비운 뒤에는 적지 않는다 */
  if (!box || S.busy || !hasWork(S)) return;
  try { box.setItem(KEY, JSON.stringify({ at: touched, state: Object.fromEntries(Object.entries(S).filter(([k]) => !SKIP.includes(k))) })); }
  catch { /* 자리가 모자라면 전에 적은 것이 남는다 */ }
}
const later = () => { if (!queued) { queued = true; queueMicrotask(save); } };
export const get = () => S;
export function set(patch) {
  S = { ...S, ...(typeof patch === 'function' ? patch(S) : patch) };
  touched = Date.now(); keepUi(S.ui); later();
  subs.forEach(f => f());
}
/* 화면과 이 탭에 적어 둔 것을 모두 지운다. 부르던 서버 요청은 flow.js의 clearAll이 먼저 멈춘다 */
export function reset(note = null) {
  S = { ...fresh(S.ui, S.lang), note }; touched = Date.now();
  try { box?.removeItem(KEY); } catch { /* 넘어간다 */ }
  subs.forEach(f => f());
}
/* 켜 둔 채 7일 동안 아무것도 안 하면 지운다 */
if (globalThis.document) {
  const idle = () => { if (!S.busy && Date.now() - touched >= IDLE && hasWork(S)) reset({ kind: 'expired', screen: 'start' }); };
  const touch = () => { idle(); touched = Date.now(); };
  setInterval(idle, 30000);
  addEventListener('visibilitychange', () => !document.hidden && idle(), true);
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, touch, true);
  /* 읽기만 한 시간도 쓴 시간으로 친다 */
  addEventListener('pagehide', save);
}
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), get);
/* 화면 언어로 글 고르기: t(한국어 문구). 번역은 text 폴더에 있다 */
export const useT = () => { const { ui } = useStore(); return ko => tr(ui, ko); };
