/* 화면에서 누르는 버튼이 하는 일. 서버와 주고받는 형식은 backend/docs/데이터-형식.md를 따른다. */
import { get, reset, set } from './store.js';
import { api, ApiError } from './api.js';
import { TEXT, tr } from './text/index.js';
import { holdPeriod, portfolioText, resumeText, used, wordOf } from './docRender.js';
import { SHOW } from './show.js';
export { used };

let ctl = null, again = null, back = null, failed = null;
export const fail = ko => set({ err: { code: 'local', message: ko } });

/* "취소하고 돌아가기"를 누르면 돌아갈 자리. 버튼을 누르기 바로 전의 화면과 대화를 적어 둔다.
   한 번 누른 일이 서버를 여러 번 불러도(답 보내기 → 정리하기) 처음 누르기 전으로 돌아간다 */
const place = () => { const { screen, qa, draft, asking, sheet } = get(); return { screen, qa, draft, asking, sheet }; };
const step = f => async (...a) => {
  const first = !back;
  if (first) back = place();
  try { return await f(...a); } finally { if (first) { failed = get().err ? back : null; back = null; } }
};
/* 실패한 뒤 다시 하다가 취소해도 처음 누르기 전으로 돌아간다 */
export const retryLast = () => { if (back || !again) return; const at = failed || place(); back = at; return Promise.resolve(again()).finally(() => { failed = get().err ? at : null; back = null; }); };

/* 학교와 이름은 보내지 않는다. 국적은 공고의 국적 조건을 비교할 때만 서버가 쓴다 */
export const student = (S = get()) => ({ language: S.lang, visa: S.visa, topik: S.topik, kiip: S.kiip || 0, nationality: S.nationality || '', degree: S.degree, major: wordOf(S, 'major'), skills: wordOf(S, 'cert'), workYears: S.years, languages: S.langs, wantedJobs: S.jobs, autoJobs: (S.autoJobs || []).filter(j => S.jobs.includes(j)) });
export const answered = (S = get()) => S.qa.filter(x => x.answer).map(({ kind, question, answer, posting }) => ({ kind, question, answer, posting }));
export const confirmed = (S = get()) => S.facts.filter(f => f.on).map(({ id, native, ko, answer, quote, posting }) => ({ id, native, ko, answer, quote, posting }));
/* pick: 고른 공고 번호. 'own'은 예전에 글만 붙여 넣은 상태. job: 고른 공고(공고 표의 공고 또는 붙여넣은 공고) */
export const chosen = (S = get()) => !!S.pick && S.pick !== 'own';
/* 붙여넣은 공고는 서버 공고 표에 없으니 공고 객체(source: 'pasted')를 그대로 보낸다. 나머지는 번호(id)만 보낸다 */
export const posting = (S = get()) => {
  if (!chosen(S)) return undefined;
  if (S.job) return S.job.source === 'pasted' ? S.job : { id: S.pick };
  return { id: S.pick, text: S.text };
};
const noDocs = { fit: null, main: [], refit: false, qs: null, sents: [], res: [], port: [], resumeProfile: null, onePager: null, made: {}, copied: '', filter: 'ask' };

/* ---------- 써 둔 서류 지키기 ---------- */
/* 경험이나 공고를 바꾸면 맞춰 보기부터 다시 하지만, 써 둔 서류는 지우지 않고 doc에 치워 둔다. 공고까지 함께 두어야 그대로 되돌릴 수 있다 */
const DOC = ['pick', 'job', 'text', 'questions', 'fit', 'qs', 'sents', 'res', 'port', 'resumeProfile', 'onePager', 'sources', 'tab', 'made'];
const hasDocs = S => S.sents.length > 0 || !!S.qs || S.res.length > 0 || S.port.length > 0 || !!S.onePager;
export const keptDocs = S => hasDocs(S) || !!S.doc;
const pack = S => ({ ...Object.fromEntries(DOC.map(k => [k, S[k]])), facts: S.facts, mains: S.facts.filter(f => S.main.includes(f.id)).map(f => f.quote) });
export const away = S => ({ ...noDocs, doc: hasDocs(S) ? pack(S) : S.doc });
/* 치워 둔 서류로 돌아간다. 지금 서류가 있으면 서로 자리를 바꾼다 */
export function backToDocs() {
  const S = get();
  if (!S.doc) return set({ screen: 'documents', err: null, sheet: null });
  const { facts: old, mains, ...d } = S.doc, facts = S.facts.length ? S.facts : old;
  set({ ...noDocs, ...d, facts, main: facts.filter(f => f.on && !f.posting && mains.includes(f.quote)).map(f => f.id), doc: hasDocs(S) ? pack(S) : null, qa: S.qa.filter(x => x.answer), asking: false, warn: [], err: null, sheet: null, screen: 'documents' });
}
const sig = S => JSON.stringify(confirmed(S).map(f => [f.quote, f.ko]));
/* 이력서의 기간은 경험(묶음)마다 하나만 쓴다. 기간을 적는 칸도 묶음마다 한 문장에만 둔다: 이미 적힌 문장, 없으면 첫 문장 */
export function periodRows(S) {
  const when = new Map();
  for (const s of S.res.filter(used)) { const now = when.get(s.section); if (!now || (!now.period?.trim() && s.period?.trim())) when.set(s.section, s); }
  return when;
}

/* ---------- 지원 준비(#plan) ---------- */
export const planOf = (S = get()) => S.plan?.[S.pick] || {};
export const markPlan = patch => set(s => ({ plan: { ...s.plan, [s.pick]: { ...planOf(s), ...patch } } }));
export const applied = (S = get()) => !!planOf(S).applied;
export const hasDoc = (S, type) => (type === 'letter' ? S.sents.length > 0 || !!S.qs : S.res.length > 0);
/* 서류를 다 확인했는지: 정하지 않은 문장이 없고, 쓴 뒤에 경험이 바뀌지 않았고, 이력서는 기간과 이름도 있어야 한다 */
export function docDone(S, type) {
  const items = type === 'letter' ? S.sents : S.res;
  if (!items.some(used) || items.some(waiting) || (S.made[type] && S.made[type] !== sig(S))) return false;
  return type === 'letter' || (!!S.name.trim() && [...periodRows(S).values()].every(s => s.period?.trim()));
}
/* 서류를 쓴 뒤에 경험이 바뀌었는지 */
export const stale = S => !!S.made[S.tab] && S.made[S.tab] !== sig(S);

/* label: 하고 있는 일(한국어 문구). slow면 오래 걸리는 일(서류 쓰기 20~40초)이라 안내가 다르다 */
async function call(path, body, label, retry, slow = false) {
  ctl?.abort();
  const c = ctl = new AbortController();
  again = retry; set({ busy: label, long: slow, started: Date.now(), err: null });
  try { return await api(path, { consent: get().agree, student: student(), ...body }, c.signal); }
  catch (e) {
    if (c.signal.aborted) return null;
    const err = e instanceof ApiError ? { code: e.code, message: e.message } : { code: 'server_error', message: '서버에 문제가 생겼습니다. 다시 해 주세요.' };
    set(err.code === 'no_consent' ? { err, agree: false, screen: 'profile' } : { err });
    return null;
  } finally { if (ctl === c) { ctl = null; set({ busy: null, long: false }); } }
}
/* 취소하고 돌아가기 */
export function stop() { ctl?.abort(); ctl = null; set({ busy: null, long: false, ...back }); }
/* 모두 지우기 */
export function clearAll() { stop(); again = null; reset(); }
export const go = screen => (screen === 'documents' && !hasDocs(get()) ? backToDocs() : set({ screen, err: null, sheet: null }));

/* ---------- 대화 ---------- */
/* 답을 보고 언어를 알아내는 서버는 lang을 돌려준다. 그 언어로 이어 간다 */
const heard = lang => { if (lang && lang !== get().lang) set({ lang }); };
export const next = step(async () => {
  const S = get(), last = S.qa.at(-1), after = !!last?.posting || S.asking;
  const r = await call('interview/next', { qa: answered(), posting: after ? posting() : undefined }, '다음 질문을 만들고 있습니다', next);
  if (!r) return;
  heard(r.question?.lang || r.lang);
  if (r.done) {
    set({ asking: false });
    /* 공고 질문이 아니면 바로 정리하지 않고 화면에 남는다. 학생이 '경험 확인하기'를 누르거나 '경험 더 말하기'로 5·6·7번째 경험을 이어 말할 수 있다 */
    if (!after) return set({ talkDone: true });
    return organize();
  }
  const q = r.question;
  set(s => ({ qa: [...s.qa, { kind: q.kind, question: q.text, ko: q.ko, about: q.about, posting: q.posting, answer: '', lang: q.lang || s.lang }], screen: 'chat' }));
});
export const answer = step(async () => {
  const v = get().draft.trim();
  if (!v) return;
  set(s => ({ qa: s.qa.map((x, i) => (i === s.qa.length - 1 ? { ...x, answer: v } : x)), draft: '' }));
  const n = get().qa.length;
  await next();
  /* 개인정보가 있어 서버가 돌려보냈으면 답을 입력칸으로 되돌린다 */
  if (get().err?.code === 'private_info' && get().qa.length === n) set(s => ({ qa: s.qa.map((x, i) => (i === n - 1 ? { ...x, answer: '' } : x)), draft: v }));
});
/* 화면이 돌려준 직무 분야 중 아직 고르지 않은 분야를 희망 직무에 자동으로 더한다. 사용자가 빼지 않은 분야만 더한다 */
export function autoPatch(fields) {
  const S = get(), off = new Set(S.autoOff || []), add = (fields || []).filter(f => typeof f === 'string' && !S.jobs.includes(f) && !off.has(f));
  if (!add.length) return {};
  return { jobs: [...S.jobs, ...add], autoJobs: [...new Set([...(S.autoJobs || []), ...add])] };
}
/* 지금 목록에 공고가 있는, 경험에서 자동으로 더한 분야. 이미 고른 공고의 분야는 빼면 쓰던 서류가 치워지므로 넣지 않는다 */
export const autoJobsShown = (S = get()) => (S.autoJobs || []).filter(j => S.jobs.includes(j) && S.job?.category !== j && fits(S.rec).some(m => m.job.category === j));
/* 경험에서 자동으로 더한 분야를 1탭으로 뺀다. 같은 분야는 다시 자동으로 더하지 않는다 */
export function undoAutoJob(job) {
  set(s => ({ jobs: s.jobs.filter(j => j !== job), autoJobs: (s.autoJobs || []).filter(j => j !== job), autoOff: [...new Set([...(s.autoOff || []), job])] }));
  if (get().rec) showJobs();
}
export const organize = step(async () => {
  set(s => ({ qa: s.qa.at(-1) && !s.qa.at(-1).answer ? s.qa.slice(0, -1) : s.qa }));
  const r = await call('facts', { qa: answered() }, '말한 경험을 정리하고 있습니다', organize);
  if (!r) return;
  if (!r.facts.length) return fail('정리할 경험을 찾지 못했습니다. 조금 더 자세히 말해 주세요.');
  /* found가 false면 처음부터 끈다. 학생이 전에 끈 것도 그대로 끈다 */
  heard(r.lang);
  const off = new Set(get().facts.filter(f => !f.on).map(f => f.quote));
  /* 학생이 고친 문장은 다시 정리해도 지킨다 */
  const fixed = new Map(get().facts.filter(f => f.edited).map(f => [f.quote, f.ko]));
  const auto = autoPatch(r.fields);
  set(s => ({ ...away(s), facts: r.facts.map(f => ({ ...f, on: f.found && !off.has(f.quote), ...(fixed.has(f.quote) ? { ko: fixed.get(f.quote), native: '', edited: true } : {}) })), asking: false, talkDone: false, screen: 'experience', ...auto }));
});
/* '경험 더 말하기': 최대 4개 질문이 끝난 뒤에도 자유롭게 다음 경험을 받을 질문을 연다(extra라 진행 칸에 세지 않는다).
   답하면 다시 버튼이 보이고, '경험 확인하기'를 누르면 그때까지 말한 모든 경험을 정리한다 */
export function moreTalk() {
  const S = get();
  const ask = lang => tr(lang === 'ko' || TEXT[lang] ? lang : 'en', '또 다른 경험이 있나요? 아르바이트, 동아리, 팀 프로젝트, 봉사 등 무엇이든 좋아요. 없으면 없다고 해도 됩니다.');
  const qa = S.qa.at(-1) && !S.qa.at(-1).answer ? S.qa.slice(0, -1) : S.qa;
  set({ qa: [...qa, { kind: 'basic', question: ask(S.lang), ko: ask('ko'), about: '', posting: '', answer: '', extra: true }], screen: 'chat', asking: false, talkDone: false, err: null, sheet: null });
}
/* 경험을 바꾼다(체크, 문장 고치기). 공고 추천과 맞춰 보기는 다시 해야 한다 */
export const changeFacts = f => set(s => ({ ...away(s), rec: null, facts: s.facts.map(f) }));
/* 정리된 문장 고치기. 뜻이 달라질 수 있어 번역은 비운다 */
export const fixFact = (i, ko) => { const v = ko.trim(); if (v && v !== get().facts[i].ko) changeFacts((f, j) => (j === i ? { ...f, ko: v, native: '', edited: true } : f)); };
/* 그만 답하고 정리하기. 입력칸에 쓰던 글이 있으면 그것도 답으로 넣는다 */
export const finish = step(async () => {
  const v = get().draft.trim(), n = get().qa.length;
  if (v) set(s => ({ qa: s.qa.map((x, i) => (i === n - 1 ? { ...x, answer: v } : x)), draft: '' }));
  await organize();
  if (v && get().err?.code === 'private_info' && get().qa.length === n) set(s => ({ qa: s.qa.map((x, i) => (i === n - 1 ? { ...x, answer: '' } : x)), draft: v }));
});
/* #fit 카드 안에서 비슷한 경험을 바로 말한다: 대화 화면으로 보내지 않고, 답을 qa에 넣어 경험만 다시 정리한 뒤 같은 화면에서 다시 맞춰 본다.
   실패하면 err에 남고 화면은 fit 그대로다 */
export const addNeedExperience = step(async (need, text) => {
  const v = String(text || '').trim();
  if (!v) return false;
  const S = get();
  const ask = lang => tr(lang === 'ko' || TEXT[lang] ? lang : 'en', '공고에서 원하는 것: {need}. 이것과 비슷한 경험이 있나요? 언제, 무엇을 했는지 말해 주세요. 없으면 없다고 해도 됩니다.')
    .replace('{need}', () => (lang !== 'ko' && need.needNative) || need.need);
  const qa = S.qa.at(-1) && !S.qa.at(-1).answer ? S.qa.slice(0, -1) : S.qa;
  set({ qa: [...qa, { kind: 'basic', question: ask(S.lang), ko: ask('ko'), about: need.need || '', posting: '', answer: v, extra: true }], asking: false, err: null });
  const r = await call('facts', { qa: answered() }, '말한 경험을 정리하고 있습니다', () => addNeedExperience(need, text));
  if (!r) return false;
  if (!r.facts.length) { set({ qa }); fail('정리할 경험을 찾지 못했습니다. 조금 더 자세히 말해 주세요.'); return false; }
  heard(r.lang);
  /* 전에 꺼 둔 경험과 고친 문장은 그대로 지킨다 */
  const prev = get().facts, off = new Set(prev.filter(f => !f.on).map(f => f.quote)), fixed = new Map(prev.filter(f => f.edited).map(f => [f.quote, f.ko]));
  const auto = autoPatch(r.fields);
  set({ facts: r.facts.map(f => ({ ...f, on: f.found && !off.has(f.quote), ...(fixed.has(f.quote) ? { ko: fixed.get(f.quote), native: '', edited: true } : {}) })), asking: false, ...auto });
  /* 같은 화면(#fit)에서 새 경험으로 다시 맞춰 본다. 경험·서류는 지우지 않는다 */
  await compare();
  return !get().err;
});
export function tellMore(need, q) {
  const S = get(), ask = lang => tr(lang === 'ko' || TEXT[lang] ? lang : 'en', need ? '공고에서 원하는 것: {need}. 이것과 비슷한 경험이 있나요? 언제, 무엇을 했는지 말해 주세요. 없으면 없다고 해도 됩니다.' : '더 말하거나 고치고 싶은 내용이 있나요?')
    .replace('{need}', () => (lang !== 'ko' && need.needNative) || need.need);
  const qa = S.qa.at(-1) && !S.qa.at(-1).answer ? S.qa.slice(0, -1) : S.qa;
  set({ asking: false, qa: [...qa, { kind: 'basic', question: q ? (S.lang !== 'ko' && q.askNative) || q.ask : ask(S.lang), ko: q ? q.ask : ask('ko'), about: '', posting: '', answer: '', extra: true }], screen: 'chat', err: null, sheet: null });
}
export const startChat = step(async () => {
  const S = get();
  if (!S.jobs.length) return fail('하고 싶은 일을 하나 이상 골라 주세요.');
  if (S.qa.length) return go('chat');
  await next();
});

/* ---------- 공고 ---------- */
/* 조건에 맞는 공고 전부: 순위가 높은 3개(jobs)와 '더 보기'로 나오는 나머지(more) */
export const fits = r => [...(r?.jobs || []), ...(r?.more || [])];
/* 규칙으로 고른 공고를 먼저 보여 주고, 경험과 이어지는 점은 학생이 누르면 채운다 */
export const showJobs = step(async () => {
  const r = await call('jobs/recommend', { facts: [] }, '맞는 공고를 찾고 있습니다', showJobs);
  if (!r) return;
  const S = get(), gone = S.job && S.job.source !== 'pasted' && !fits(r).some(j => j.job.id === S.pick);
  set({ rec: r, moreJobs: 0, screen: 'jobs', ...(gone ? { ...away(S), pick: null, job: null } : {}) });
});
export const linkUp = step(async () => {
  const r = await call('jobs/recommend', { facts: confirmed() }, '내 경험과 이어지는 점을 찾고 있습니다', linkUp);
  if (!r) return;
  set({ rec: r });
  if (r.link === 'failed') fail('이어지는 점을 찾지 못했습니다. 다시 해 주세요. 추천 공고는 그대로 쓸 수 있습니다.');
});
export function choose(id, text = '') {
  const S = get();
  const job = fits(S.rec).find(j => j.job.id === id)?.job || (S.pasted || []).find(j => j.id === id) || null;
  set({ qa: S.qa.filter(x => x.answer), pick: id, job, text, warn: [], questions: [], asking: false, ...away(S), err: null, sheet: id === 'own' ? 'paste' : null, ...(job && confirmed(S).length ? { screen: 'plan' } : {}) });
}
/* 찾은 공고 넣기: 공고 주소나 본문(100자 이상)을 보내 공고 객체로 정리하고, 목록 맨 위에 골라 둔 채로 더한다. 둘 다 있으면 서버는 본문을 쓴다 */
export const parsePaste = step(async () => {
  const S = get(), text = (S.text || '').trim(), typed = (S.pasteUrl || '').trim(), url = typed && !/^[a-z]+:/i.test(typed) ? 'https://' + typed : typed;
  if (!text && !url) return fail('공고 주소나 공고 내용 가운데 하나를 넣어 주세요.');
  if (text && text.length < 100) return fail('공고 내용을 100자 이상 붙여넣어 주세요.');
  const r = await call('jobs/parse-external', { text, url, language: S.lang }, text ? '공고를 분석하고 있습니다' : '공고 주소를 읽고 있습니다', parsePaste);
  if (!r?.job) return;
  const job = r.job;
  set(s => ({
    /* 칸을 비워 두어야 다음 공고에 앞 공고의 글이 섞이지 않는다 */
    pasted: [job, ...(s.pasted || []).filter(j => j.id !== job.id)], pick: job.id, job, text: '', pasteUrl: '',
    questions: [], asking: false, warn: [], ...away(s), err: null, screen: 'jobs',
    sheet: globalThis.matchMedia?.('(min-width: 960px)').matches ? null : 'job:' + job.id
  }));
  /* 추천 목록을 아직 안 받았으면(조건을 바꿔 비운 경우) 받아서 목록과 함께 보여 준다 */
  if (!get().rec) await showJobs();
});
export const askedPost = (S = get()) => S.qa.some(x => x.kind === 'plan' && x.answer && x.posting === S.pick);
export const askForPost = step(async () => { set({ asking: true, sheet: null }); await next(); });

/* ---------- 두 공고 비교 ---------- */
/* #compare로 간다. 확인한 경험이 있고 추천을 아직 안 받았으면 추천부터 받는다. 경험이 없으면 예시 비교 화면을 보여 준다 */
export async function openCompare() {
  const S = get(), facts = confirmed(S);
  if (!facts.length || S.rec) return set({ screen: 'compare', err: null, sheet: null });
  await showJobs();
  if (get().rec) set({ screen: 'compare' });
}
/* 비교 화면에서 고른 공고로 바로 서류(자기소개서)까지 만든다: 공고 고르기 → 맞춰 보기 → 자기소개서 쓰기 */
export const makeDocsFor = step(async id => {
  choose(id);
  await compare();
  if (get().err || get().screen !== 'fit') return;
  await write('letter');
});

/* ---------- 맞춰 보기와 서류 ---------- */
const hasLetter = S => S.sents.length > 0 || !!S.qs;
export const compare = step(async () => {
  const r = await call('fit', { facts: confirmed(), posting: posting() }, '공고가 원하는 것과 내 경험을 맞춰 보고 있습니다', compare);
  if (r) set(s => ({ fit: r, main: r.main, refit: hasLetter(s), screen: 'fit', sheet: null }));
});
/* 회사 문항. 비어 있는 칸은 보내지 않는다 */
const readQuestions = S => S.questions.filter(q => q.text.trim()).map(q => ({ text: q.text.trim(), limit: String(q.limit).trim() ? Number(q.limit) : null }));
/* 서류 하나를 화면 상태에 넣는다(화면 이동은 부르는 쪽이 정한다) */
function applyDoc(type, r) {
  const word = (k, ko) => (ko ? { [k]: { of: String(get()[k] || '').trim(), ko } } : {});
  const sents = r.sentences.map((s, i) => ({ ...s, key: type[0] + Date.now() + i }));
  return s => ({
    sources: { ...s.sources, ...r.sources }, copied: '', refit: false, filter: 'ask', made: { ...s.made, [type]: sig(s) },
    /* 자기소개서에 쓴 전공 이름을 이력서도 쓴다 */
    words: { ...s.words, ...word('major', r.words?.major), ...word('cert', r.words?.skills) },
    ...(type === 'letter' ? { sents, qs: r.questions || null } : type === 'portfolio' ? { port: sents } : { res: sents, resumeProfile: r.profile || null })
  });
}
export const write = step(async type => {
  const S = get(), questions = type === 'letter' ? readQuestions(S) : undefined;
  if (questions?.some(q => q.limit !== null && !(Number.isInteger(q.limit) && q.limit >= 100 && q.limit <= 3000))) return fail('글자 수는 100부터 3000까지의 숫자로 적어 주세요. 제한이 없으면 비워 두세요.');
  const label = type === 'letter' ? '자기소개서를 쓰고 있어요' : type === 'portfolio' ? '포트폴리오를 쓰고 있어요' : '이력서를 쓰고 있어요';
  const r = await call('documents', { type, facts: confirmed(), posting: posting(), main: S.main, questions }, label, () => write(type), true);
  if (!r) return;
  if (!r.sentences.length && !r.questions) return fail('글을 만들지 못했습니다. 다시 해 주세요.');
  set(s => ({ ...applyDoc(type, r)(s), screen: 'documents', tab: type }));
});

/* ---------- 서류 한 번에 만들기(원스톱 에이전트) ---------- */
/* 순서: 공고 조건 비교 → 자기소개서 → 이력서 → 포트폴리오. 1장 제안은 비용·속도 때문에 넣지 않는다.
   중간에 실패하면 바로 멈추고 그때까지 만든 서류는 그대로 남긴다 */
export const ONE_STOP_STEPS = ['fit', 'letter', 'resume', 'portfolio'];
let oneStopTimer = null;
export async function oneStopDocs() {
  const S0 = get();
  if (S0.busy || !chosen(S0)) return;
  if (!confirmed(S0).length) return fail('확인한 경험이 하나 이상 있어야 합니다.');
  clearTimeout(oneStopTimer);
  /* 이미 맞춰 본 공고면 1단계를 다시 부르지 않는다(비용 절약). 고른 공고가 바뀌면 fit은 비워진다 */
  const reuse = !!S0.fit;
  const steps = ONE_STOP_STEPS.map((key, i) => ({ key, status: i === 0 && reuse ? 'reused' : 'todo' }));
  set({ oneStop: { open: true, jobId: S0.pick, steps, done: false, stopped: false, err: null }, err: null, sheet: null });
  const patch = (i, p) => set(s => (s.oneStop ? { oneStop: { ...s.oneStop, steps: s.oneStop.steps.map((x, j) => (j === i ? { ...x, ...p } : x)) } } : {}));
  const halt = i => {
    const e = get().err;
    if (!e) { set({ oneStop: null }); return; } // 취소하고 돌아가기
    patch(i, { status: 'failed' });
    set(s => ({ oneStop: { ...s.oneStop, stopped: true, err: e } }));
  };
  if (!reuse) {
    patch(0, { status: 'running' });
    const r = await call('fit', { facts: confirmed(), posting: posting() }, '공고가 원하는 것과 내 경험을 맞춰 보고 있습니다', oneStopDocs);
    if (!r) return halt(0);
    set({ fit: r, main: r.main, refit: false, sheet: null });
    patch(0, { status: 'done' });
  }
  const tabs = [];
  const RUN = [[1, 'letter', '자기소개서를 쓰고 있어요'], [2, 'resume', '이력서를 쓰고 있어요'], [3, 'portfolio', '포트폴리오를 쓰고 있어요']];
  for (const [i, type, label] of RUN) {
    if (!get().oneStop) return;
    patch(i, { status: 'running' });
    const cur = get(), questions = type === 'letter' ? readQuestions(cur) : undefined;
    if (questions?.some(q => q.limit !== null && !(Number.isInteger(q.limit) && q.limit >= 100 && q.limit <= 3000))) {
      set({ err: { code: 'local', message: '글자 수는 100부터 3000까지의 숫자로 적어 주세요. 제한이 없으면 비워 두세요.' } }); return halt(i);
    }
    const r = await call('documents', { type, facts: confirmed(), posting: posting(), main: get().main, questions }, label, oneStopDocs, true);
    if (!r) return halt(i);
    if (!r.sentences.length && !r.questions) {
      set({ err: { code: 'local', message: '글을 만들지 못했습니다. 다시 해 주세요.' } }); return halt(i);
    }
    set(applyDoc(type, r));
    tabs.push(type);
    patch(i, { status: 'done' });
  }
  const tab = tabs.includes('letter') ? 'letter' : (tabs[0] || 'letter');
  set(s => ({ screen: 'documents', tab, filter: 'ask', copied: '', err: null, oneStop: { ...s.oneStop, done: true } }));
  /* 완료 표시를 잠깐 보여 준 뒤 서류 화면을 드러낸다 */
  oneStopTimer = setTimeout(() => { if (get().oneStop?.done) set({ oneStop: null }); }, 1400);
}
/* 중간에 멈춘 뒤: 지금까지 만든 서류 화면으로 간다 */
export function showMadeDocs() {
  const S = get(); clearTimeout(oneStopTimer);
  const tab = S.sents.length ? 'letter' : S.res.length ? 'resume' : S.port.length ? 'portfolio' : 'letter';
  set({ oneStop: null, screen: 'documents', tab, filter: 'ask', err: null, copied: '' });
}
/* 원스톱 창을 닫는다. 진행 중이면 하던 요청을 멈춘다 */
export function closeOneStop() {
  if (get().busy) stop();
  clearTimeout(oneStopTimer);
  set({ oneStop: null, err: null });
}
/* 회사별 '입사 전 제안 · 아이디어 1장'. 누르기 전에는 부르지 않는다(쓰던 AI 한도를 아끼려고).
   프로필은 국적·언어·전공·기술만 보낸다(이름·학교·연락처는 보내지 않는다) */
export const onePagerBody = (S = get()) => ({
  profile: { nationality: S.nationality || '', language: S.lang, languages: S.langs || [], major: wordOf(S, 'major'), skills: wordOf(S, 'cert') },
  job: posting(), facts: confirmed(), lang: S.lang
});
export const writeOnePager = step(async () => {
  const S = get();
  if (!confirmed(S).length) return fail('확인한 경험이 하나 이상 있어야 합니다.');
  const r = await call('documents/one-pager', onePagerBody(S), '1장 제안을 쓰고 있어요', writeOnePager, true);
  if (!r) return;
  set(s => ({ sources: { ...s.sources, ...r.sources }, onePager: r, copied: '', filter: 'ask', screen: 'documents', tab: 'onepager', err: null }));
});
/* 문장 하나 바꾸기 (key로 찾는다) */
export function patchSentence(key, patch) {
  const f = x => (x.key === key ? { ...x, ...patch } : x), hold = 'period' in patch ? x => x : holdPeriod;
  set(s => ({ sents: s.sents.map(f), res: hold(s.res.map(f)), port: s.port.map(f), copied: '' }));
}
/* 고친 문장은 확인한 경험 전체와 다시 대조한다. 서버가 돌려준 refs는 쓰지 않는다 */
export const saveEdit = step(async (s, ko) => {
  ko = ko.trim();
  if (!ko) return false;
  const r = await call('documents/verify', { facts: confirmed(), posting: posting(), sentences: [{ section: s.section, ko, kind: s.kind, refs: [] }] }, '고친 문장을 확인하고 있습니다', () => saveEdit(s, ko));
  if (!r) return false;
  const v = r.sentences[0];
  patchSentence(s.key, { ko, native: ko === s.ko ? s.native : '', status: v.status, reason: v.reason, reasonNative: v.reasonNative, refs: [], edited: true, keep: undefined });
  set({ sheet: null });
  return true;
});

/* ---------- 완성된 글 ---------- */
/* keep: 학생이 직접 정한 것(true 넣기, false 빼기). 정하지 않았으면 ok만 넣는다 */
export const waiting = s => s.status === 'ask' && s.keep === undefined;
export const answerOf = (S, q) => S.sents.filter(s => s.section === q.section && used(s)).map(s => s.ko).join(' ');
export const letter = S => (S.qs
  ? S.qs.map((q, i) => { const x = answerOf(S, q); return x && (i + 1) + '. ' + q.text + '\n' + x; })
  : [...new Set(S.sents.map(s => s.section))].map(sec => { const x = S.sents.filter(s => s.section === sec && used(s)).map(s => s.ko).join(' '); return x && sec + '\n' + x; })
).filter(Boolean).join('\n\n');
/* 이력서·포트폴리오는 한국어. 학교, 연락처, 이메일은 서버로 보내지 않고 여기서 넣는다. 이름은 학생이 직접 */
export const resume = S => resumeText(S);
export const portfolio = S => portfolioText(S);

/* 화면 이동이 되는지: 필요한 값이 없으면 갈 수 없다 */
export function canGo(screen, S = get()) {
  switch (screen) {
    case 'start': case 'profile': return true;
    case 'alba': return SHOW.alba;
    case 'chat': return S.agree && S.qa.length > 0;
    case 'experience': return S.facts.length > 0;
    case 'jobs': return confirmed(S).length > 0;
    case 'plan': return chosen(S) && !!S.job && confirmed(S).length > 0;
    case 'fit': return !!S.fit;
    case 'documents': return keptDocs(S);
    /* 비교는 늘 열 수 있다. 경험·공고가 없으면 예시로 보여 준다 */
    case 'compare': return SHOW.compare;
    default: return false;
  }
}
