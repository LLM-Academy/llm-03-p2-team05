/* 화면에서 누르는 버튼이 하는 일. 서버와 주고받는 형식은 backend/docs/데이터-형식.md를 따른다. */
import { get, set } from './store.js';
import { api, ApiError } from './api.js';

let ctl = null, again = null;
const msg = (ko, vi) => ({ code: 'local', message: ko, vi });
export const fail = (ko, vi) => set({ err: msg(ko, vi) });
export const retryLast = () => again?.();

/* 학교와 이름은 보내지 않는다 */
export const student = (S = get()) => ({ language: S.lang, visa: S.visa, topik: S.topik, degree: S.degree, major: S.major, skills: S.cert, workYears: S.years, languages: S.langs, wantedJobs: S.jobs });
export const answered = (S = get()) => S.qa.filter(x => x.answer).map(({ kind, question, answer, posting }) => ({ kind, question, answer, posting }));
export const confirmed = (S = get()) => S.facts.filter(f => f.on).map(({ id, native, ko, answer, quote, posting }) => ({ id, native, ko, answer, quote, posting }));
/* pick: 고른 공고 번호. 'own'은 붙여 넣었지만 아직 확인하지 않은 상태. job: 우리 표의 공고 */
export const chosen = (S = get()) => !!S.pick && S.pick !== 'own';
export const posting = (S = get()) => (!chosen(S) ? undefined : S.job ? { id: S.pick } : { id: S.pick, text: S.text });
const noDocs = { fit: null, main: [], refit: false, qs: null, sents: [], res: [], copied: '', filter: 'all' };

/* label: [한국어, 베트남어]. slow면 화면 전체 기다림(서류 쓰기 20~40초) */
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
export function stop() { ctl?.abort(); ctl = null; set({ busy: null, long: false }); }
export const go = screen => set({ screen, err: null, sheet: null });

/* ---------- 대화 ---------- */
export async function next() {
  const S = get(), last = S.qa.at(-1), after = !!last?.posting || S.asking;
  const r = await call('interview/next', { qa: answered(), posting: after ? posting() : undefined }, ['다음 질문을 만들고 있습니다', 'Đang chuẩn bị câu hỏi tiếp theo'], next);
  if (!r) return;
  if (r.done) { set({ asking: false }); return organize(); }
  const q = r.question;
  set(s => ({ qa: [...s.qa, { kind: q.kind, question: q.text, ko: q.ko, about: q.about, posting: q.posting, answer: '' }], screen: 'chat' }));
}
export async function answer() {
  const v = get().draft.trim();
  if (!v) return;
  set(s => ({ qa: s.qa.map((x, i) => (i === s.qa.length - 1 ? { ...x, answer: v } : x)), draft: '' }));
  const n = get().qa.length;
  await next();
  /* 개인정보가 있어 서버가 돌려보냈으면 답을 입력칸으로 되돌린다 */
  if (get().err?.code === 'private_info' && get().qa.length === n) set(s => ({ qa: s.qa.map((x, i) => (i === n - 1 ? { ...x, answer: '' } : x)), draft: v }));
}
export async function organize() {
  set(s => ({ qa: s.qa.at(-1) && !s.qa.at(-1).answer ? s.qa.slice(0, -1) : s.qa }));
  const r = await call('facts', { qa: answered() }, ['말한 경험을 정리하고 있습니다', 'Đang sắp xếp những gì bạn đã kể'], organize);
  if (!r) return;
  if (!r.facts.length) return fail('정리할 경험을 찾지 못했습니다. 조금 더 자세히 말해 주세요.', 'Chưa tìm thấy kinh nghiệm để sắp xếp. Hãy kể chi tiết hơn một chút.');
  /* found가 false면 처음부터 끈다. 학생이 전에 끈 것도 그대로 끈다 */
  const off = new Set(get().facts.filter(f => !f.on).map(f => f.quote));
  set({ ...noDocs, facts: r.facts.map(f => ({ ...f, on: f.found && !off.has(f.quote) })), asking: false, screen: 'experience' });
}
/* 더 말하기. need가 있으면 공고가 원하는 것, q가 있으면 회사 문항에 대해 묻는다 */
export function tellMore(need, q) {
  const S = get(), ko = need ? '공고에서 원하는 것: ' + need.need + '. 이것과 비슷한 경험이 있나요? 언제, 무엇을 했는지 말해 주세요. 없으면 없다고 해도 됩니다.' : '더 말하거나 고치고 싶은 내용이 있나요?';
  const vi = need ? 'Tin tuyển dụng cần: ' + (need.needNative || need.need) + '. Bạn có kinh nghiệm nào tương tự không? Hãy kể bạn đã làm gì và khi nào. Nếu không có thì cứ nói là không có.' : 'Bạn muốn kể thêm hoặc sửa điều gì?';
  const qa = S.qa.at(-1) && !S.qa.at(-1).answer ? S.qa.slice(0, -1) : S.qa;
  set({ asking: false, qa: [...qa, { kind: 'basic', question: q ? (S.lang === 'vi' && q.askNative) || q.ask : S.lang === 'vi' ? vi : ko, ko: q ? q.ask : ko, about: '', posting: '', answer: '' }], screen: 'chat', err: null, sheet: null });
}
export async function startChat() {
  const S = get();
  if (!S.jobs.length) return fail('하고 싶은 일을 하나 이상 골라 주세요.', 'Hãy chọn ít nhất một công việc muốn làm.');
  if (S.qa.length) return go('chat');
  set({ screen: 'chat' });
  await next();
}

/* ---------- 공고 ---------- */
/* 규칙으로 고른 공고를 먼저 보여 주고, 경험과 이어지는 점은 학생이 누르면 채운다 */
export async function showJobs() {
  set({ screen: 'jobs' });
  const r = await call('jobs/recommend', { facts: [] }, ['맞는 공고를 찾고 있습니다', 'Đang tìm tin tuyển dụng phù hợp'], showJobs);
  if (!r) return;
  const S = get(), gone = S.job && !r.jobs.some(j => j.job.id === S.pick);
  set(gone ? { rec: r, pick: null, job: null, ...noDocs } : { rec: r });
}
export async function linkUp() {
  const r = await call('jobs/recommend', { facts: confirmed() }, ['내 경험과 이어지는 점을 찾고 있습니다', 'Đang tìm điểm liên quan đến kinh nghiệm của bạn'], linkUp);
  if (!r) return;
  set({ rec: r });
  if (r.link === 'failed') fail('이어지는 점을 찾지 못했습니다. 다시 해 주세요. 추천 공고는 그대로 쓸 수 있습니다.', 'Chưa tìm được điểm liên quan. Hãy thử lại. Bạn vẫn có thể dùng các tin đã gợi ý.');
}
export function choose(id, text = '') {
  const S = get();
  set({ qa: S.qa.filter(x => x.answer), pick: id, job: S.rec?.jobs.find(j => j.job.id === id)?.job || null, text, warn: [], questions: [], asking: false, ...noDocs, err: null, sheet: id === 'own' ? 'paste' : null });
}
export async function checkPost() {
  if (!get().text.trim()) return fail('채용공고를 넣어 주세요.', 'Hãy dán nội dung tin tuyển dụng.');
  const r = await call('postings/check', { text: get().text }, ['공고를 확인하고 있습니다', 'Đang kiểm tra tin tuyển dụng'], checkPost);
  if (r) set({ pick: r.id, text: r.text, warn: r.warnings });
}
export const askedPost = (S = get()) => S.qa.some(x => x.kind === 'plan' && x.answer && x.posting === S.pick);
export async function askForPost() { set({ asking: true, screen: 'chat', sheet: null }); await next(); }

/* ---------- 맞춰 보기와 서류 ---------- */
const hasLetter = S => S.sents.length > 0 || !!S.qs;
export async function compare() {
  const r = await call('fit', { facts: confirmed(), posting: posting() }, ['공고가 원하는 것과 내 경험을 맞춰 보고 있습니다', 'Đang so sánh yêu cầu của tin với kinh nghiệm của bạn'], compare);
  if (r) set(s => ({ fit: r, main: r.main, refit: hasLetter(s), screen: 'fit', sheet: null }));
}
/* 회사 문항. 비어 있는 칸은 보내지 않는다 */
const readQuestions = S => S.questions.filter(q => q.text.trim()).map(q => ({ text: q.text.trim(), limit: String(q.limit).trim() ? Number(q.limit) : null }));
export async function write(type) {
  const S = get(), questions = type === 'letter' ? readQuestions(S) : undefined;
  if (questions?.some(q => q.limit !== null && !(Number.isInteger(q.limit) && q.limit >= 100 && q.limit <= 3000))) return fail('글자 수는 100부터 3000까지의 숫자로 적어 주세요. 제한이 없으면 비워 두세요.', 'Số ký tự phải là số từ 100 đến 3000. Nếu không giới hạn thì để trống.');
  const label = type === 'letter' ? ['자기소개서를 쓰고 문장마다 근거를 확인하고 있습니다', 'Đang viết bản giới thiệu và kiểm tra căn cứ từng câu'] : ['이력서를 쓰고 근거를 확인하고 있습니다', 'Đang viết sơ yếu lý lịch và kiểm tra căn cứ'];
  const r = await call('documents', { type, facts: confirmed(), posting: posting(), main: S.main, questions }, label, () => write(type), true);
  if (!r) return;
  if (!r.sentences.length && !r.questions) return fail('글을 만들지 못했습니다. 다시 해 주세요.', 'Chưa viết được. Hãy thử lại.');
  const sents = r.sentences.map((s, i) => ({ ...s, key: type[0] + Date.now() + i }));
  set(s => ({ sources: { ...s.sources, ...r.sources }, copied: '', refit: false, filter: 'all', screen: 'documents', tab: type,
    ...(type === 'letter' ? { sents, qs: r.questions || null, res: [] } : { res: sents }) }));
}
/* 문장 하나 바꾸기 (key로 찾는다) */
export function patchSentence(key, patch) {
  const f = x => (x.key === key ? { ...x, ...patch } : x);
  set(s => ({ sents: s.sents.map(f), res: s.res.map(f), copied: '' }));
}
/* 고친 문장은 확인한 경험 전체와 다시 대조한다. 서버가 돌려준 refs는 쓰지 않는다 */
export async function saveEdit(s, ko) {
  ko = ko.trim();
  if (!ko) return false;
  const r = await call('documents/verify', { facts: confirmed(), posting: posting(), sentences: [{ section: s.section, ko, kind: s.kind, refs: [], period: s.period }] }, ['고친 문장을 확인하고 있습니다', 'Đang kiểm tra câu bạn đã sửa'], () => saveEdit(s, ko));
  if (!r) return false;
  const v = r.sentences[0];
  patchSentence(s.key, { ko, native: ko === s.ko ? s.native : '', status: v.status, reason: v.reason, refs: [], edited: true, keep: undefined });
  set({ sheet: null });
  return true;
}

/* ---------- 완성된 글 ---------- */
/* keep: 학생이 직접 정한 것(true 넣기, false 빼기). 정하지 않았으면 ok만 넣는다 */
export const used = s => s.keep ?? s.status === 'ok';
export const waiting = s => s.status === 'ask' && s.keep === undefined;
export const answerOf = (S, q) => S.sents.filter(s => s.section === q.section && used(s)).map(s => s.ko).join(' ');
export const letter = S => (S.qs
  ? S.qs.map((q, i) => { const x = answerOf(S, q); return x && (i + 1) + '. ' + q.text + '\n' + x; })
  : [...new Set(S.sents.map(s => s.section))].map(sec => { const x = S.sents.filter(s => s.section === sec && used(s)).map(s => s.ko).join(' '); return x && sec + '\n' + x; })
).filter(Boolean).join('\n\n');
/* 이력서는 한국어. 학교는 서버로 보내지 않고 여기서 넣는다. 이름은 학생이 직접 */
export const resume = S => [['이름', '(직접 적으세요)'], ['학력', [S.school, S.major, S.degree].map(x => x.trim()).filter(Boolean).join(' · ')], ['비자', S.visa], ['한국어', S.topik ? 'TOPIK ' + S.topik + '급' : 'TOPIK 없음'], ['언어', S.langs.join(', ')], ['자격과 도구', S.cert.trim()], ['회사 경력', S.years ? S.years + '년' : '']]
  .filter(x => x[1]).map(x => x[0] + ': ' + x[1]).join('\n') + '\n\n경험\n' + S.res.filter(used).map(s => '- ' + s.ko + (s.period ? ' (' + s.period + ')' : '')).join('\n');

/* 화면 이동이 되는지: 필요한 값이 없으면 갈 수 없다 */
export function canGo(screen, S = get()) {
  switch (screen) {
    case 'start': case 'profile': return true;
    case 'chat': return S.agree && S.qa.length > 0;
    case 'experience': return S.facts.length > 0;
    case 'jobs': return confirmed(S).length > 0;
    case 'fit': return !!S.fit;
    case 'documents': return hasLetter(S) || S.res.length > 0;
    default: return false;
  }
}
/* 시연용: 말하지 않은 문장을 넣으면 걸러 내는지 본다 */
export async function testSentence(ko) {
  const r = await call('documents/verify', { facts: confirmed(), posting: posting(), sentences: [{ ko: ko.trim(), kind: 'fact', refs: [] }] }, ['문장과 근거를 대조하고 있습니다', 'Đang đối chiếu câu với căn cứ'], () => testSentence(ko));
  return r?.sentences[0] || null;
}
