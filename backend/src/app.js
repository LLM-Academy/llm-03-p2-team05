import http from 'node:http';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as options from './options.js';
import { makeAgent } from './agent.js';
import { AIError, withDailyLimit, withIPLimit, requestMeta, clientIP } from './ai.js';
import { privateInfo, mask } from './evidence.js';
import { validLang } from './lang.js';
import { needCheck, jobText, postingWarnings, today } from './jobs.js';
import { verifyCompany } from './companyVerify.js';
import { visaSignal } from './visaSignal.js';
import { extractPosting, fetchExternalText, parseExternalUrl, MAX_RAW_TEXT, MAX_URL } from './externalPosting.js';
import { makeSafeFetch } from './safeFetch.js';
import { readPostingPage, PAGE_BYTES } from './postingPage.js';
import { TRACK_IDS, TRACK_PRESETS, BLOCK_IDS, STANDARD_HEADINGS, TOOL_CATALOG } from './docSchema.js';
import { detectFields } from './jobFields.js';
import { checkPastedUrl, findHttpsUrl, parsePastedFallback, applyAiFields, pastedJobText, PASTED_MIN, PASTED_MAX } from './pastedJob.js';

class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const bad = m => new HttpError(400, 'bad_request', m);
const AI_MESSAGE = { ai_busy: [429, '지금은 AI를 쓰는 사람이 많습니다. 잠시 뒤에 다시 해 주세요.'], ai_limit: [429, '오늘 쓸 수 있는 AI 횟수를 모두 썼습니다.'], ai_failed: [502, 'AI의 답을 받지 못했습니다. 다시 해 주세요.'] };

/* 공고 주소를 못 읽었을 때. 어느 경우든 글을 붙여넣으면 이어서 할 수 있다 */
const URL_CLOSED = '이 사이트는 주소만으로 읽을 수 없어요. 공고 내용을 복사해서 아래 칸에 붙여넣어 주세요.';
const URL_UNREAD = '이 주소에서 공고 내용을 읽지 못했어요. 공고 내용을 복사해서 아래 칸에 붙여넣어 주세요.';
const URL_LIMIT = '지금은 주소로 읽을 수 있는 횟수를 모두 썼어요. 공고 내용을 복사해서 아래 칸에 붙여넣어 주세요.';

/* ---------- 화면이 보낸 값 검사 ---------- */
function str(v, name, max, required) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw bad(name + '은(는) 글자여야 합니다.');
  v = v.trim();
  if (required && !v) throw bad(name + '이(가) 비어 있습니다.');
  if (v.length > max) throw bad(name + '은(는) ' + max + '자까지 쓸 수 있습니다.');
  return v;
}
function pick(v, all, name) { if (!all.includes(v)) throw bad(name + '은(는) ' + all.join(', ') + ' 중 하나여야 합니다.'); return v; }
function array(v, name, max) { if (!Array.isArray(v) || v.length > max) throw bad(name + '은(는) 최대 ' + max + '개의 목록이어야 합니다.'); return v; }
function noPrivate(v) { const p = privateInfo(v); if (p) throw new HttpError(422, 'private_info', p + '로 보이는 내용이 있습니다. 지우고 다시 보내 주세요.'); return v; }
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

function readLang(v) { const x = str(v, 'student.language', 20); if (x && !validLang(x)) throw bad('student.language는 vi, en 같은 언어 코드여야 합니다. 모르면 비워 두세요.'); return validLang(x); }
const readLangField = (v, name) => { const x = str(v, name, 20); if (x && !validLang(x)) throw bad(name + '은(는) vi, en 같은 언어 코드여야 합니다. 모르면 비워 두세요.'); return validLang(x); };
/* 회사별 한 장 작업물: 학생 정보(profile)에서 국적·언어·전공·기술만 받는다. 이름·학교처럼 여기 없는 항목은 버린다 */
function readProfile(v) {
  v = obj(v);
  return {
    nationality: noPrivate(str(v.nationality, 'profile.nationality', 30)),
    language: readLangField(v.language, 'profile.language'),
    languages: array(v.languages ?? [], 'profile.languages', 10).map((x, i) => noPrivate(str(x, `profile.languages[${i}]`, 30))),
    major: noPrivate(str(v.major, 'profile.major', 100)),
    skills: noPrivate(str(v.skills, 'profile.skills', 200))
  };
}
/* 한 장 작업물의 확인한 경험: documents와 같은 F 번호를 쓰되, ko만 있으면 되고 quote는 없으면 ko를 쓴다 */
function readOneFacts(v) {
  const seen = new Set(), facts = array(v ?? [], 'facts', 30).map((x, i) => {
    x = obj(x);
    if (!/^F\d{1,2}$/.test(x.id) || seen.has(x.id)) throw bad(`facts[${i}].id는 겹치지 않는 F1, F2 같은 번호여야 합니다.`);
    seen.add(x.id);
    const ko = noPrivate(str(x.ko, `facts[${i}].ko`, 1000, true));
    return { id: x.id, posting: str(x.posting, `facts[${i}].posting`, 60), answer: Number(x.answer) || 1, ko, native: noPrivate(str(x.native, `facts[${i}].native`, 1000)), quote: noPrivate(str(x.quote ?? ko, `facts[${i}].quote`, 2000)) };
  });
  if (!facts.length) throw bad('확인한 경험이 하나 이상 있어야 합니다.');
  return facts;
}
/* 지원 공고: 공고 표의 번호(id)나 화면이 가진 공고 내용(company, title, duties/text)으로 보낸다 */
function readJob(v, jobs) {
  if (v === undefined || v === null) throw bad('job이(가) 비어 있습니다.');
  if (typeof v !== 'object' || Array.isArray(v)) throw bad('job은 공고 정보를 담은 객체여야 합니다.');
  const id = str(v.id, 'job.id', 60);
  if (id) {
    const job = jobs.find(j => j.id === id);
    if (job) return { id: job.id, company: job.company || '', title: job.title || '', duties: job.duties || '', text: jobText(job) };
  }
  const company = mask(str(v.company, 'job.company', 100));
  const title = mask(str(v.title, 'job.title', 100));
  const duties = mask(str(v.duties !== undefined ? v.duties : v.text, 'job.duties', 3000));
  if (!title && !duties) {
    if (id) throw new HttpError(404, 'not_found', '이 공고는 목록에서 빠졌습니다. 다른 공고를 고르거나 job.company·title·duties를 보내 주세요.');
    throw bad('job에 회사·직무·업무 내용이 있어야 합니다.');
  }
  return { id, company, title, duties, text: [[company, title].filter(Boolean).join(' '), duties ? '업무: ' + duties : ''].filter(Boolean).join('\n') };
}
/* 여기 없는 항목(학교, 이름 등)은 보내도 버린다. AI로 가지 않는다 */
function readStudent(v) {
  v = obj(v);
  const topik = v.topik ?? 0;
  if (!Number.isInteger(topik) || topik < 0 || topik > 6) throw bad('topik은 0(없음)부터 6까지의 숫자여야 합니다.');
  const kiip = v.kiip ?? 0;
  if (!Number.isInteger(kiip) || kiip < 0 || kiip > options.KIIP_MAX) throw bad('kiip은 사회통합프로그램 단계(0부터 ' + options.KIIP_MAX + '까지의 숫자)여야 합니다. 없으면 0입니다.');
  const workYears = v.workYears ?? 0;
  if (!Number.isInteger(workYears) || workYears < 0 || workYears > 50) throw bad('workYears는 회사에서 일한 햇수(0부터 50까지의 숫자)여야 합니다.');
  const student = {
    /* 언어는 고르지 않는다. 화면이 답변에서 알아낸 코드(vi, en 등)를 보내고, 없으면 빈 값이다 */
    language: readLang(v.language), visa: pick(v.visa, options.VISAS, 'student.visa'),
    degree: pick(v.degree, options.DEGREES, 'student.degree'), topik, kiip, workYears,
    /* 국적은 공고의 국적 조건과 비교할 때만 쓴다. AI에 보내는 글에는 넣지 않는다. 고르지 않으면 빈 값 */
    nationality: v.nationality ? pick(v.nationality, options.NATIONALITIES, 'student.nationality') : '', major: noPrivate(str(v.major, 'student.major', 100)), skills: noPrivate(str(v.skills, 'student.skills', 200)),
    languages: array(v.languages ?? [], 'student.languages', 10).map(x => pick(x, options.LANGUAGES, 'student.languages')),
    wantedJobs: array(v.wantedJobs, 'student.wantedJobs', 10).map(x => pick(x, options.CATEGORIES, 'student.wantedJobs')),
    /* wantedJobs 가운데 학생이 고르지 않고 경험에서 자동으로 더한 것. 추천 순서를 정할 때만 쓴다 */
    autoJobs: array(v.autoJobs ?? [], 'student.autoJobs', 10).map(x => pick(x, options.CATEGORIES, 'student.autoJobs'))
  };
  if (!student.wantedJobs.length) throw bad('하고 싶은 일을 하나 이상 골라 주세요.');
  return student;
}
const readQa = (v, required) => {
  const qa = array(v ?? [], 'qa', 30).map((x, i) => {
    x = obj(x);
    return { kind: pick(x.kind, ['basic', 'posting', 'why', 'plan'], `qa[${i}].kind`), question: str(x.question, `qa[${i}].question`, 1000, true), answer: noPrivate(str(x.answer, `qa[${i}].answer`, 2000, true)), posting: str(x.posting, `qa[${i}].posting`, 60) };
  });
  if (required && !qa.length) throw bad('답변이 하나 이상 있어야 합니다.');
  return qa;
};
const readFacts = (v, required) => {
  const seen = new Set(), facts = array(v ?? [], 'facts', 30).map((x, i) => {
    x = obj(x);
    if (!/^F\d{1,2}$/.test(x.id) || seen.has(x.id)) throw bad(`facts[${i}].id는 겹치지 않는 F1, F2 같은 번호여야 합니다.`);
    seen.add(x.id);
    return { id: x.id, posting: str(x.posting, `facts[${i}].posting`, 60), answer: Number(x.answer) || 0, ko: noPrivate(str(x.ko, `facts[${i}].ko`, 1000, true)), native: noPrivate(str(x.native, `facts[${i}].native`, 1000)), quote: noPrivate(str(x.quote, `facts[${i}].quote`, 2000, true)) };
  });
  if (required && !facts.length) throw bad('확인한 경험이 하나 이상 있어야 합니다.');
  return facts;
};
/* 서류에서 중심으로 쓸 경험 (선택, 최대 2개) */
const readMain = (v, facts) => {
  const main = [...new Set(array(v ?? [], 'main', 2).map(String))];
  if (main.some(k => !facts.some(f => f.id === k))) throw bad('main에는 facts에 있는 경험 번호만 넣어야 합니다.');
  return main;
};
/* 회사가 정한 자기소개서 문항 (선택, 최대 5개). limit은 공백을 넣은 최대 글자 수 */
const readQuestions = (v, type) => {
  const list = array(v ?? [], 'questions', 5).map((x, i) => {
    x = obj(x); const limit = x.limit ?? null;
    if (limit !== null && (!Number.isInteger(limit) || limit < 100 || limit > 3000)) throw bad(`문항 ${i + 1}의 글자 수는 100부터 3000까지의 숫자로 적어 주세요.`);
    return { text: mask(str(x.text, `questions[${i}].text`, 500, true)), limit };
  });
  if (list.length && type !== 'letter') throw bad('questions는 자기소개서에만 쓸 수 있습니다.');
  return list;
};
/* 공고는 우리 표의 번호(id), 붙여 넣은 글(text), 또는 붙여넣은 공고 객체(source: 'pasted')로 보낸다 */
function readPosting(v, jobs, required) {
  if (!v && !required) return null;
  v = obj(v);
  if (v.text !== undefined) {
    const text = mask(str(v.text, 'posting.text', 8000, true));
    return { key: v.id ? str(v.id, 'posting.id', 60) : 'text-' + createHash('sha256').update(text).digest('hex').slice(0, 10), text };
  }
  /* 붙여넣은 공고는 공고 표에 없다. 공고 객체의 칸으로 글을 만들어 근거(P)로 쓴다 */
  const pastedId = typeof v.id === 'string' && v.id.startsWith('pasted-');
  if (v.source === 'pasted' || (pastedId && !jobs.some(j => j.id === v.id))) {
    const id = str(v.id, 'posting.id', 60);
    const company = mask(str(typeof v.company === 'string' ? v.company : '', 'posting.company', 100));
    const title = mask(str(typeof v.title === 'string' ? v.title : '', 'posting.title', 100));
    const duties = mask(str(typeof v.duties === 'string' ? v.duties : '', 'posting.duties', 3000));
    const text = pastedJobText({ ...v, company, title, duties });
    if (!title && !duties) {
      if (id) throw new HttpError(404, 'not_found', '이 공고는 목록에서 빠졌습니다. 다른 공고를 고르거나 job.company·title·duties를 보내 주세요.');
      throw bad('posting에 공고 내용이 있어야 합니다.');
    }
    return { key: id || 'pasted-' + createHash('sha256').update(text).digest('hex').slice(0, 10), text };
  }
  const job = jobs.find(j => j.id === v.id);
  if (!job) throw v.id ? new HttpError(404, 'not_found', '이 공고는 목록에서 빠졌습니다. 다른 공고를 골라 주세요.') : bad('posting에 id나 text가 있어야 합니다.');
  return { key: job.id, text: jobText(job) };
}
const readSentences = v => {
  const out = array(v, 'sentences', 30).map((x, i) => {
    x = obj(x);
    return { section: str(x.section, `sentences[${i}].section`, 200), ko: noPrivate(str(x.ko, `sentences[${i}].ko`, 1000, true)), native: str(x.native, `sentences[${i}].native`, 1000), ...(x.period === undefined ? {} : { period: noPrivate(str(x.period, `sentences[${i}].period`, 100)) }), kind: x.kind === 'wish' ? 'wish' : 'fact', refs: array(x.refs ?? [], `sentences[${i}].refs`, 40).map(String) };
  });
  if (!out.length) throw bad('확인할 문장이 없습니다.');
  return out;
};

/* ---------- 서버 ---------- */
const PAGE = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'] };
const PAGE_HEAD = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src https://fonts.gstatic.com https://cdn.jsdelivr.net; base-uri 'none'; form-action 'none'; frame-ancestors 'self'" };

export function createApp({
  ai, jobs: source, mode = 'fake', origins = [], log = console.log, day, stale, dataSource = 'demo',
  companyVerifier = verifyCompany, externalFetch = makeSafeFetch({ maxBytes: PAGE_BYTES }), publicDataApiKey = process.env.PUBLIC_DATA_API_KEY,
  externalFetchLimit = 100, externalFetchDay = () => new Date().toDateString(),
  serveLegacyUi = process.env.SERVE_LEGACY_UI === 'true', enableExternalAnalyze = process.env.ENABLE_EXTERNAL_ANALYZE === 'true'
}) {
  const jobs = typeof source === 'function' ? source : () => source;
  const agent = makeAgent(ai);
  /* 외부 공고 주소는 하루 횟수 제한을 둔다 (같은 withDailyLimit 패턴). rawText 분석은 제한하지 않는다 */
  const fetchExternalLimited = withDailyLimit(url => fetchExternalText(url, { fetchImpl: externalFetch }), externalFetchLimit, externalFetchDay);
  /* 학생이 넣은 공고 주소 한 쪽 읽기. 같은 하루 횟수를 쓰고, 한 사람이 다 쓰지 못하게 IP마다도 나눈다 */
  const readPage = withIPLimit(withDailyLimit(url => readPostingPage(url, { fetchImpl: externalFetch, max: PASTED_MAX }), externalFetchLimit, externalFetchDay), { perMin: 10, perDay: 50 });
  const consent = b => { if (b.consent !== true) throw new HttpError(403, 'no_consent', 'AI로 보내는 데 먼저 동의해야 합니다.'); };
  const GET = {
    /* 기본으로는 옛 화면(backend/public, 비자·회사 확인 포함) 대신 API 상태만 돌려준다. 레거시 화면은 SERVE_LEGACY_UI=true일 때만 */
    '/': () => ({ ok: true, service: 'busan-job-buddy-api', note: 'Use the React frontend URL.' }),
    '/api/health': () => { const all = jobs(); return { ok: true, ai: mode, jobs: all.length, recheck: needCheck(all, day, stale), today: day || today(), source: dataSource }; },
    '/api/options': () => ({ visas: options.VISAS, degrees: options.DEGREES, spokenLanguages: options.LANGUAGES, categories: options.CATEGORIES, nationalities: options.NATIONALITIES, kiipMax: options.KIIP_MAX }),
    /* 화면이 서류 미리보기 양식을 그릴 때 쓰는 직무 프리셋. 서버의 docSchema.js 한 곳에서만 고친다 */
    '/api/doc-schema': () => ({ trackIds: TRACK_IDS, presets: TRACK_PRESETS, blockIds: BLOCK_IDS, headings: STANDARD_HEADINGS, tools: TOOL_CATALOG })
  };
  const POST = {
    '/api/interview/next': (b, sig) => { const x = { student: readStudent(b.student), qa: readQa(b.qa), posting: readPosting(b.posting, jobs()) }; consent(b); return agent.nextQuestion(x, sig); },
    /* #chat에서 정리한 경험(facts)에서 직무 분야를 찾아 함께 돌려준다. 화면은 아직 고르지 않은 분야를 희망 직무에 자동으로 더한다.
       가짜 AI가 붙이는 "(예시 번역)" 표시는 경험 내용이 아니므로 빼고 본다 */
    '/api/facts': async (b, sig) => { const x = { student: readStudent(b.student), qa: readQa(b.qa, true) }; consent(b); const r = await agent.organize(x, sig); return { ...r, fields: detectFields(r.facts.map(f => f.ko.replace(/\([^)]*예시 번역\)/g, ' ')).join('\n')) }; },
    '/api/jobs/recommend': async (b, sig) => { const x = { student: readStudent(b.student), facts: readFacts(b.facts) }; if (x.facts.length) consent(b); const r = await agent.recommendJobs(x, jobs(), sig, day, stale); return { ...r, source: dataSource }; },
    '/api/postings/check': b => { const p = readPosting({ text: b.text }, jobs(), true); return { id: p.key, text: p.text, warnings: postingWarnings(p.text, readStudent(b.student)) }; },
    '/api/jobs/analyze-external': async b => {
      const rawText = str(b.rawText, 'rawText', MAX_RAW_TEXT);
      const url = str(b.url, 'url', MAX_URL);
      if (!rawText && !url) throw bad('url이나 rawText 중 하나는 보내 주세요.');
      /* rawText가 있으면 그걸 먼저 쓴다 (사이트가 크롤링을 막는 경우) */
      let text = rawText, source = rawText ? 'rawText' : 'url', fetched = false, finalUrl = url || null;
      if (!text) {
        const checked = parseExternalUrl(url);
        if (checked.error === 'invalid_url') throw bad('url 형식이 올바르지 않습니다.');
        if (checked.error) throw new HttpError(400, 'blocked_url', '이 주소는 불러올 수 없습니다. 공고 내용을 직접 붙여넣어(rawText) 주세요.');
        let page;
        try { page = await fetchExternalLimited(url); }
        catch (e) {
          if (e instanceof AIError && e.code === 'ai_limit') throw new HttpError(429, 'rate_limit', '오늘 외부 공고 주소를 불러올 수 있는 횟수를 모두 썼습니다. 공고 내용을 직접 붙여넣어(rawText) 주세요.');
          throw e;
        }
        if (!page.ok) {
          if (page.reason === 'blocked_url') throw new HttpError(400, 'blocked_url', '이 주소는 불러올 수 없습니다. 공고 내용을 직접 붙여넣어(rawText) 주세요.');
          return { ok: false, source: 'url', url, finalUrl, fetched: false, fetchError: page.reason, notice: '공고 페이지를 자동으로 불러오지 못했습니다. 페이지 내용을 복사해 rawText로 붙여넣어 주세요.', text: '', extracted: null, company: null, visaSignal: null };
        }
        text = page.text; fetched = true; finalUrl = page.finalUrl;
      }
      const extracted = extractPosting(text);
      let company;
      try { company = await companyVerifier({ bizNo: extracted.bizNo, companyName: extracted.companyName, apiKey: publicDataApiKey }); }
      catch { company = { status: 'unverified', reason: 'api_error', nts: { status: 'unverified', label: '확인 불가', b_stt_cd: '', taxType: '', endDate: '', reason: 'api_error' }, nps: { matched: false, status: 'unverified', workplaceName: '', subscriberCount: null, asOf: '', reason: 'api_error' } }; }
      return { ok: true, source, url: url || null, finalUrl, fetched, notice: '', text, extracted, company, visaSignal: visaSignal(text) };
    },
    /* 찾은 공고 넣기: 글(100~12,000자)이나 원문 링크(https만) 가운데 하나는 있어야 한다. 글이 있으면 글을 쓰고, 링크만 있으면 그 쪽을 읽는다. 공고 표준 객체로 정리해 돌려준다.
       AI=claude일 때만 AI로 구조화하고, AI가 실패하거나 AI=fake면 규칙만으로 만든다 */
    '/api/jobs/parse-external': async (b, sig) => {
      if (mode === 'claude') consent(b);
      const pasted = str(b.text, 'text', PASTED_MAX);
      if (pasted && pasted.length < PASTED_MIN) throw bad('공고 내용이 너무 짧습니다. 100자 이상 붙여넣어 주세요.');
      const urlIn = str(b.url === undefined || b.url === null ? '' : b.url, 'url', MAX_URL);
      const checked = checkPastedUrl(urlIn);
      if (urlIn && !checked.ok) throw new HttpError(400, 'bad_url', '원문 링크는 https://로 시작하는 주소만 넣을 수 있습니다.');
      if (!pasted && !checked.url) throw bad('공고 주소나 공고 내용 가운데 하나는 넣어 주세요.');
      const language = readLangField(b.language, 'language');
      let page = null;
      if (!pasted) {
        try { page = await readPage(checked.url); }
        catch (e) { if (e instanceof AIError && e.code === 'ai_limit') throw new HttpError(429, 'url_limit', URL_LIMIT); throw e; }
        if (!page.ok) { log('공고 주소를 읽지 못함(' + page.reason + ')'); throw ['paste_only', 'robots'].includes(page.reason) ? new HttpError(422, 'url_closed', URL_CLOSED) : new HttpError(422, 'url_unread', URL_UNREAD); }
      }
      const text = mask(page ? page.text : pasted);
      const url = checked.url || findHttpsUrl(text);
      /* 주소로 읽은 쪽은 조회 수처럼 볼 때마다 바뀌는 글이 섞여 있어, 번호를 주소로 만든다(같은 공고가 두 번 쌓이지 않게) */
      const base = parsePastedFallback(text, { url, day: day || today(), key: page ? url : '', heading: page?.title });
      let job = base;
      if (mode === 'claude') {
        try { job = applyAiFields(base, await agent.parsePosting({ text, language, page: !!page }, sig), text); }
        catch (e) {
          if (sig?.aborted) throw e;
          log('붙여넣은 공고를 AI로 정리하지 못해 규칙으로 정리했습니다(' + (e?.code || e?.name || 'error') + ')');
        }
      }
      /* 웹 쪽에는 메뉴가 섞여 있다. 회사, 제목, 하는 일 가운데 하나라도 못 찾았으면 엉뚱한 공고를 보여 주지 말고 붙여넣어 달라고 한다 */
      if (page && !(job.company && job.title && job.duties)) throw new HttpError(422, 'url_unread', URL_UNREAD);
      return { ok: true, job, from: page ? 'url' : 'text' };
    },
    '/api/fit': (b, sig) => { const x = { student: readStudent(b.student), facts: readFacts(b.facts, true), posting: readPosting(b.posting, jobs(), true) }; consent(b); return agent.fit(x, sig); },
    '/api/documents': (b, sig) => { const x = { type: pick(b.type, ['letter', 'resume', 'portfolio'], 'type'), student: readStudent(b.student), facts: readFacts(b.facts, true), posting: readPosting(b.posting, jobs(), true) }; x.main = readMain(b.main, x.facts); x.questions = readQuestions(b.questions, x.type); consent(b); return agent.write(x, sig, day); },
    '/api/documents/one-pager': (b, sig) => { const x = { profile: readProfile(b.profile), job: readJob(b.job, jobs()), facts: readOneFacts(b.facts), lang: readLangField(b.lang, 'lang') }; consent(b); return agent.onePager(x, sig); },
    '/api/documents/verify': (b, sig) => { const x = { student: readStudent(b.student), facts: readFacts(b.facts, true), posting: readPosting(b.posting, jobs()), sentences: readSentences(b.sentences) }; consent(b); return agent.verifySentences(x, sig); }
  };

  /* 보완 기획안에서 제외한 기능이라 기본으로 닫아 둔다. ENABLE_EXTERNAL_ANALYZE=true일 때만 연다 */
  if (!enableExternalAnalyze) delete POST['/api/jobs/analyze-external'];

  async function body(req) {
    const parts = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > 200_000) throw new HttpError(413, 'too_large', '보낸 내용이 너무 깁니다.'); parts.push(c); }
    try { return obj(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { throw bad('JSON 형식이 아닙니다.'); }
  }

  return http.createServer((req, res) => requestMeta.run({ ip: clientIP(req.headers, req.socket) }, () => handle(req, res)));

  async function handle(req, res) {
    const start = Date.now(), path = req.url.split('?')[0], origin = req.headers.origin, gone = new AbortController();
    res.on('close', () => { if (!res.writableEnded) gone.abort(); });
    const send = (status, value, code = '') => {
      if (res.destroyed) return;
      const head = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'origin' };
      if (origins.includes(origin)) Object.assign(head, { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST' });
      res.writeHead(status, head).end(value === null ? undefined : JSON.stringify(value));
      /* 답변 내용은 기록하지 않는다 */
      log([req.method, GET[path] || POST[path] ? path : '(없는 주소)', status, code, Date.now() - start + 'ms'].filter(Boolean).join(' '));
    };
    try {
      if (req.method === 'OPTIONS') return send(204, null);
      if (serveLegacyUi && req.method === 'GET' && Object.hasOwn(PAGE, path)) { const [file, type] = PAGE[path]; return res.writeHead(200, { ...PAGE_HEAD, 'content-type': type + '; charset=utf-8' }).end(fs.readFileSync(new URL('../public/' + file, import.meta.url))); }
      if (origin && !origins.includes(origin) && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host) throw new HttpError(403, 'bad_origin', '허용하지 않은 주소에서 온 요청입니다.');
      if (!Object.hasOwn(GET, path) && !Object.hasOwn(POST, path)) throw new HttpError(404, 'not_found', '없는 주소입니다.');
      const table = req.method === 'GET' ? GET : req.method === 'POST' ? POST : {};
      if (!Object.hasOwn(table, path)) throw new HttpError(405, 'bad_method', '이 주소에서 쓸 수 없는 방식입니다.');
      send(200, table === GET ? GET[path]() : await POST[path](await body(req), gone.signal));
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: { code: e.code, message: e.message } }, e.code);
      /* 모르는 AIError 코드가 와도 여기서 TypeError로 서버가 멈추지 않게 500으로 돌려준다 */
      if (e instanceof AIError) {
        const known = Object.hasOwn(AI_MESSAGE, e.code), [status, message] = known ? AI_MESSAGE[e.code] : [500, '서버에 문제가 생겼습니다. 다시 해 주세요.'], code = known ? e.code : 'server_error';
        if (e.message !== e.code) log('ai 오류: ' + e.message);
        return send(status, { error: { code, message } }, code);
      }
      log('서버 오류: ' + (gone.signal.aborted ? '화면이 연결을 끊음' : e.stack));
      send(500, { error: { code: 'server_error', message: '서버에 문제가 생겼습니다. 다시 해 주세요.' } });
    }
  }
}
