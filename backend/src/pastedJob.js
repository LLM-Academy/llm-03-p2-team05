/* 공고 직접 붙여넣기: 붙여넣은 글을 화면·맞춰 보기·서류가 쓰는 공고 객체로 정리한다.
   - AI가 실패하거나 AI=fake일 때도 줄·키워드 규칙만으로 깨지지 않고 돌려준다.
   - 글에 없는 값은 만들지 않는다. 급여·한국어·마감일은 적힌 문구만 옮긴다.
   - 원문 링크는 https://만 받는다(javascript:, http:, 자격 증명이 든 주소는 막는다). */
import { createHash } from 'node:crypto';
import { mask } from './evidence.js';
import { today, normCategory, untilFilled } from './jobs.js';
import { CATEGORIES } from './options.js';
import { extractPosting, normalizeText, MAX_URL } from './externalPosting.js';
import { detectFields } from './jobFields.js';

export const PASTED_MIN = 100;
export const PASTED_MAX = 12000;

/* 칸마다 받는 최대 길이. readJob(job.title 100, job.duties 3000)과 맞춘다 */
const F = { company: 100, title: 100, category: 20, location: 80, employment: 40, salary: 80, korean: 80, deadline: 10, duties: 2000, requirements: 1200, preferences: 600, documents: 400, benefits: 600, process: 600, workDays: 120 };

/* 줄바꿈은 살리고 빈칸만 정리한다(업무 내용·자격 요건은 줄 단위로 쓴다) */
const clip = (s, n) => { const v = String(s ?? '').replace(/\u0000/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim(); return v.length > n ? v.slice(0, n).trim() : v; };
/* 한 줄 칸(회사·직무·급여 등)은 줄바꿈을 빈칸으로 합친다 */
const one = (s, n) => clip(String(s ?? '').replace(/\s+/g, ' '), n);

const BULLET = /^[\s\-•·*▶●○■□>]+/;
const PAY_WORD = /시급|월급|주급|일급|연봉|급여|면접|내규|협의|시간당|건당|건별|초봉|연\s*\d|월\s*\d|일\s*\d/;

/* ---------- 원문 링크 ---------- */
/* 빈 값은 '링크 없음'으로 받는다. 값이 있으면 https:// 주소만 허용한다 */
export function checkPastedUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return { ok: true, url: '' };
  if (s.length > MAX_URL) return { ok: false, error: 'too_long' };
  if (/[\s\u0000-\u001f]/.test(s)) return { ok: false, error: 'invalid' };
  let u;
  try { u = new URL(s); } catch { return { ok: false, error: 'invalid' }; }
  if (u.protocol !== 'https:') return { ok: false, error: 'not_https' };
  if (u.username || u.password || !u.hostname) return { ok: false, error: 'invalid' };
  return { ok: true, url: u.href };
}
/* 글 속에 https 주소가 있으면 첫 하나를 원문 링크로 쓴다. http://는 쓰지 않는다 */
export function findHttpsUrl(text) {
  const m = /https:\/\/[^\s<>"'`]+/.exec(String(text ?? ''));
  if (!m) return '';
  const checked = checkPastedUrl(m[0].replace(/[).,;:!?，。、」』)>\]]+$/u, ''));
  return checked.ok ? checked.url : '';
}

/* ---------- 글에서 칸 뽑기 (규칙) ---------- */
const SECTION = {
  duties: /^(?:업무\s*내용|직무\s*내용|담당\s*업무|주요\s*업무|수행\s*업무|하는\s*일|업무\s*소개)\s*[:：]?\s*(.*)$/,
  requirements: /^(?:지원\s*자격|자격\s*요건|응시\s*자격|지원\s*요건|자격\s*조건|필요\s*역량|요구\s*역량)\s*[:：]?\s*(.*)$/,
  preferences: /^(?:우대\s*사항|우대\s*조건)\s*[:：]?\s*(.*)$/,
  documents: /^(?:제출\s*서류)\s*[:：]?\s*(.*)$/,
  benefits: /^(?:복리\s*후생|복리후생|급여\s*및\s*복리후생)\s*[:：]?\s*(.*)$/,
  process: /^(?:전형\s*절차|채용\s*절차|전형\s*방법)\s*[:：]?\s*(.*)$/,
  workDays: /^(?:근무\s*요일\s*[·ㆍ/]?\s*시간|근무\s*시간|근무\s*요일)\s*[:：]?\s*(.*)$/
};
const OTHER_HEADING = /^(?:모집\s*분야|채용\s*직무|모집\s*직무|직무\s*내용|업무\s*내용|담당\s*업무|주요\s*업무|수행\s*업무|업무\s*소개|근무\s*조건|근무\s*지(?:역)?|근무지역|복리\s*후생|복리후생|전형\s*절차|채용\s*절차|전형\s*방법|제출\s*서류|접수\s*기간|지원\s*기간|마감일|지원\s*방법|문의\s*처?|회사\s*소개|채용\s*개요|공고\s*개요|지원\s*자격|자격\s*요건|응시\s*자격|지원\s*요건|자격\s*조건|필요\s*역량|요구\s*역량|우대\s*사항|우대\s*조건|연봉|급여|근무\s*요일\s*[·ㆍ/]?\s*시간|근무\s*시간|근무\s*요일|채용\s*포지션|포지션|직무명?)\s*[:：]?/;
const LABELED = /^[가-힣A-Za-z\s]{2,15}\s*[:：]/;

function sectionBlock(lines, re, { maxItems = 8, maxChars = 600 } = {}) {
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (!m) continue;
    const out = [];
    const add = s => { const v = String(s ?? '').replace(BULLET, '').trim(); if (v) out.push(v); };
    if (m[1]) add(m[1]);
    for (let j = i + 1; j < lines.length && out.length < maxItems; j++) {
      const next = lines[j];
      if (!next) { if (out.length) break; continue; }
      if (OTHER_HEADING.test(next) || LABELED.test(next)) break;
      add(next);
    }
    const text = out.join('\n').trim();
    if (text) return text.slice(0, maxChars);
  }
  return '';
}

const toIso = (y, m, d) => {
  const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : '';
};
/* 한 줄에 적힌 날짜(연도가 있는 것만). start는 '12월 24일 ~ 1월 23일'의 앞 날짜처럼 기간이 시작하는 날이다 */
const RANGE = /^\s*(?:\([^)]{1,4}\))?\s*(?:\d{1,2}\s*[:시]\s*(?:\d{1,2}\s*분?)?)?\s*(?:[~∼〜～–—]|-\s|부터)/;
function datesIn(line) {
  return [...line.matchAll(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*[일.]?/g)]
    .map(m => ({ iso: toIso(m[1], m[2], m[3]), start: RANGE.test(line.slice(m.index + m[0].length)) })).filter(d => d.iso);
}
/* 마감일: 연도가 적힌 날짜만 옮긴다(연도를 짐작하지 않는다). 기간이면 끝나는 날을 쓰고, 마감과 관계없는 날짜(등록일 등)는 쓰지 않는다.
   날짜가 제목 바로 다음 줄에 있을 수도 있어 앞줄도 본다. '상시'는 글에 그 말이 있을 때만 */
export function extractDeadline(text) {
  const NEAR = /마감|접수|(?:지원|모집)\s*기간|기한|까지/;
  let prev = '';
  for (const line of String(text ?? '').split('\n').filter(x => x.trim())) {
    const end = (NEAR.test(line) || NEAR.test(prev)) && datesIn(line).find(d => !d.start);
    if (end) return end.iso;
    prev = datesIn(line).length ? '' : line;
  }
  return /상시\s*(?:채용|모집|접수)|채용\s*시\s*까지/.test(text) ? '상시' : '';
}
function extractSalary(text) {
  for (const m of String(text ?? '').matchAll(/(?:연봉|초봉|월급|시급|일급|주급|급여|임금|보수)\s*[:：]?\s*([^\n]{1,50})/g)) {
    const label = m[0].split(/[:：]/)[0].trim(), raw = m[1].trim();
    if (/^(?:및|[·,/])\s*복리/.test(raw)) continue;
    const v = one(raw, 50);
    if (!v) continue;
    return one(PAY_WORD.test(v) ? v : label + ' ' + v, F.salary);
  }
  const p = /((?:연|월|일|시)\s?[\d,.]+\s*(?:만\s?원|원|만))/.exec(text);
  return p ? one(p[1], F.salary) : '';
}
function extractKorean(text) {
  const topik = /TOPIK\s*[1-6]\s*급(?:\s*이상)?/i.exec(text), kiip = /(?:사회통합프로그램|KIIP)\s*[0-5]\s*(?:단계|급)/i.exec(text);
  if (topik && kiip) return one(topik[0] + ' 또는 ' + kiip[0], F.korean);
  if (topik) return one(topik[0], F.korean);
  if (kiip) return one(kiip[0], F.korean);
  const line = String(text ?? '').split('\n').map(x => x.replace(BULLET, '').trim()).find(x => /한국어/.test(x) && !/우대/.test(x) && x.length <= 80);
  return line ? one(line, F.korean) : '';
}
function extractEmployment(text) {
  const m = /(정규직|무기계약직|계약직|기간제|인턴(?:십)?|아르바이트|파트타임|프리랜서|병역특례)/.exec(text);
  return m ? m[1] : '';
}
/* 제목이 없을 때만: 일을 설명하는 줄 몇 개를 업무 내용으로 모은다 */
function dutyLines(lines) {
  const out = [];
  for (const raw of lines) {
    const line = raw.replace(BULLET, '').trim();
    if (line.length < 8 || line.length > 160 || OTHER_HEADING.test(line) || LABELED.test(line)) continue;
    if (!/담당|수행|기획|운영|제작|관리|응대|작성|분석|개발|상담|판매|안내|홍보|조사|정리|번역|통역|교육|지도|제공/.test(line)) continue;
    out.push(line);
    if (out.length >= 3) break;
  }
  return out.join('\n').slice(0, F.duties);
}
function pickCategory(text, ext) {
  const roleText = [ext.role, ext.title].filter(Boolean).join(' ');
  const byRole = normCategory(roleText);
  if (byRole) return byRole;
  const roleFields = detectFields(roleText);
  if (roleFields.length) return roleFields[0];
  const fromText = detectFields(text);
  return fromText[0] || '';
}

/* 규칙만으로 공고 객체를 만든다. AI가 없거나 실패해도 이 결과를 그대로 돌려준다 */
export function parsePastedFallback(rawText, { url = '', day = today(), key = '', heading = '' } = {}) {
  const text = mask(normalizeText(rawText));
  const lines = text.split('\n').map(l => l.trim());
  const nonEmpty = lines.filter(Boolean);
  const ext = extractPosting(text);
  const company = one(ext.companyName || '', F.company);
  const title = one(ext.role || (key ? heading : ext.title || nonEmpty[0]) || '', F.title); // 웹 쪽의 첫 줄은 메뉴일 수 있어 쪽에서 찾은 제목만 쓴다
  const category = one(pickCategory(text, ext), F.category);
  const location = one(ext.region || '', F.location);
  const salary = extractSalary(text);
  const korean = extractKorean(text);
  const deadline = extractDeadline(text);
  const duties = sectionBlock(lines, SECTION.duties, { maxItems: 8, maxChars: F.duties }) || (key ? '' : dutyLines(nonEmpty)); // 웹 쪽은 메뉴가 섞여 있어, 업무 내용이라고 적힌 칸만 쓴다
  const requirements = clip(ext.qualifications.length ? ext.qualifications.join('\n') : sectionBlock(lines, SECTION.requirements, { maxItems: 10, maxChars: F.requirements }), F.requirements);
  const preferences = sectionBlock(lines, SECTION.preferences, { maxItems: 6, maxChars: F.preferences });
  const documents = sectionBlock(lines, SECTION.documents, { maxItems: 6, maxChars: F.documents });
  const benefits = sectionBlock(lines, SECTION.benefits, { maxItems: 6, maxChars: F.benefits });
  const process = sectionBlock(lines, SECTION.process, { maxItems: 6, maxChars: F.process });
  const workDays = sectionBlock(lines, SECTION.workDays, { maxItems: 4, maxChars: F.workDays });
  const employment = extractEmployment(text);
  const id = 'pasted-' + createHash('sha256').update(key || text + '\n' + String(url || '')).digest('hex').slice(0, 10);
  return {
    id, source: 'pasted', company, title, category, location, area: location || null,
    employment: employment || null, salary: salary || null, korean: korean || null, deadline: deadline || null, ...(untilFilled(text) && { untilFilled: true }),
    duties: duties || null, requirements: requirements || null, preferences: preferences || null, documents: documents || null,
    benefits: benefits || null, process: process || null, workDays: workDays || null,
    requiredLanguages: [], preferredLanguages: [], visas: [], moreVisas: false, degree: null, career: null,
    url: url || '', checkedOn: day
  };
}

/* ---------- AI가 뽑은 칸 검사: 글에 근거가 없는 값은 버리고 규칙 결과를 쓴다 ---------- */
const normKey = s => String(s ?? '').toLowerCase().replace(/\s+/g, '').replace(/[()\[\]{}"'“”‘’·•,.;:!?~…\-_/\\|]/g, '');
const tokens = s => String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
/* 짧은 칸: 숫자는 모두, 낱말(2글자 이상)은 모두 글에 있어야 한다 */
export function groundedValue(value, text) {
  const flat = normKey(text), all = tokens(value);
  if (!all.length) return false;
  const nums = all.filter(t => /\d/.test(t));
  if (nums.some(t => !flat.includes(t))) return false;
  const words = all.filter(t => t.length >= 2 && !/^\d+$/.test(t));
  return words.length > 0 && words.every(w => flat.includes(w));
}
/* 긴 칸(업무 내용·자격 요건): 숫자가 모두 글에 있고, 낱말의 60% 이상이 글에 있으면 받는다(문장이 다듬어질 수 있어서) */
export function groundedLong(value, text) {
  const flat = normKey(text), all = tokens(value);
  const nums = all.filter(t => /\d/.test(t));
  if (nums.some(t => !flat.includes(t))) return false;
  const words = all.filter(t => t.length >= 2 && !/^\d+$/.test(t));
  if (!words.length) return false;
  return words.filter(w => flat.includes(w)).length / words.length >= 0.6;
}
function groundedDeadline(value, text) {
  if (value === '상시') return /상시/.test(text);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (!toIso(y, m, d)) return false;
  /* 접수를 시작하는 날을 마감일로 적었으면 버린다 */
  const same = text.split('\n').flatMap(datesIn).filter(x => x.iso === value);
  if (same.length && same.every(x => x.start)) return false;
  return new RegExp(`${y}\\s*[.\\-/년]\\s*0?${m}\\s*[.\\-/월]\\s*0?${d}\\s*일?`).test(text);
}
/* AI 결과(out)에서 근거가 확인되는 칸만 얹는다. 나머지는 규칙 결과(base) 그대로 */
export function applyAiFields(base, out, rawText) {
  const text = normalizeText(rawText), o = out && typeof out === 'object' ? out : {};
  const str = k => one(o[k], F[k]);
  const job = { ...base };
  for (const k of ['company', 'title', 'location', 'employment', 'salary', 'korean']) {
    const v = str(k);
    if (v && groundedValue(v, text)) job[k] = v;
  }
  job.area = job.location || null;
  const cat = str('category');
  if (CATEGORIES.includes(cat)) job.category = cat;
  const dl = one(o.deadline, 10);
  if (dl && groundedDeadline(dl, text)) job.deadline = dl;
  for (const k of ['duties', 'requirements', 'preferences', 'documents', 'benefits', 'process', 'workDays']) {
    const v = clip(o[k], F[k]);
    if (v && groundedLong(v, text)) job[k] = v;
  }
  job.id = base.id;
  job.source = 'pasted';
  job.url = base.url;
  job.checkedOn = base.checkedOn;
  return job;
}

/* 맞춰 보기(fit)·서류(documents)가 AI에 보내는 공고 글. 한 줄이 근거 P1, P2 …가 된다 */
export function pastedJobText(job = {}) {
  const g = k => clip(job[k], F[k] || 200), l = k => one(job[k], F[k] || 200);
  const flat = k => g(k).replace(/\n+/g, ' / ');
  const company = l('company'), title = l('title'), category = l('category');
  const salary = l('salary'), korean = l('korean'), deadline = l('deadline');
  return [
    [company, title, category && '(직무 분야: ' + category + ')'].filter(Boolean).join(' '),
    g('duties') && '업무: ' + flat('duties'),
    g('requirements') && '자격 요건: ' + flat('requirements'),
    l('location') && '근무지: ' + l('location'),
    l('employment') && '고용 형태: ' + l('employment'),
    salary && (PAY_WORD.test(salary) ? salary : '급여: ' + salary),
    korean && '한국어: ' + korean,
    deadline && '마감일: ' + deadline,
    g('preferences') && '우대 사항: ' + flat('preferences'),
    g('documents') && '제출 서류: ' + flat('documents'),
    g('benefits') && '복리 후생: ' + flat('benefits'),
    g('process') && '채용 절차: ' + flat('process'),
    g('workDays') && '근무 시간: ' + flat('workDays')
  ].filter(Boolean).join('\n').slice(0, 7900);
}
