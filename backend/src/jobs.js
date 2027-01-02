import fs from 'node:fs';
import { NONE, CATEGORIES, JOB_DEGREES, CAREERS, KOREAN, KOREAN_WORDS, KIIP_MAX, LANGUAGES, NATIONALITIES } from './options.js';

/* ---------- 공고 표(CSV) 읽기 ---------- */
export const NATIONALITY_ONLY = '국적 제한';
/* 없어도 되는 칸. 첫 줄에 없으면 빈 값으로 읽는다. 여기에도 COLUMNS에도 없는 칸은 읽지 않고 그대로 둔다 */
export const OPTIONAL_COLUMNS = ['필수 국적', '우대 국적'];
export const COLUMNS = ['번호', '회사', '직무', '직무 분야', '업무 내용', '근무 지역', '고용 형태', '학력', '경력', '한국어', '필수 언어', '우대 언어', '연봉', '비자', '제출 서류', '마감일', '원문 링크', '확인 날짜', '확인한 사람'];
/* 실제 공고 조사본(backend/data/real-busan-jobs-*.csv)에 더 붙는 칸. 첫 줄에 없으면 null로 두고, 있으면 API 응답에 그대로 싣는다.
   benefits·process·workDays는 화면의 '헷갈리는 표현 풀어 보기'(frontend/src/jobTerms.js)가 바로 쓴다.
   근무 형태·자격 요건·우대 사항은 아직 화면에 쓰지 않지만 실제 자료가 그대로 들어오도록 미리 맞춰 둔다 */
export const DETAIL_COLUMNS = { '복리 후생': 'benefits', '채용 절차': 'process', '근무 요일·시간': 'workDays', '근무 형태': 'workType', '자격 요건': 'requirements', '우대 사항': 'preferences' };

export function parseCSV(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
}

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const list = s => (s ? s.split(/[,/]/).map(x => x.trim()).filter(Boolean) : []);

/* 비자: "E-7-1"은 E-7, "F-2-R"은 F-2, "D10"은 D-10으로 맞춘다. 맞출 수 없는 값은 null */
export function normVisa(v) {
  const m = /^([A-H])\s*-?\s*(\d{1,2})(?:\s*-\s*[0-9A-Z]{1,3})?$/.exec(String(v).trim().toUpperCase());
  return m ? m[1] + '-' + Number(m[2]) : null;
}

/* 한국어 칸: "TOPIK 4급", "사회통합프로그램 4단계", 둘을 "또는"으로 이은 것, "일상" 같은 정한 말, "소통 가능" 같은 서술을 읽는다.
   topik/kiip은 공고에 적힌 숫자, level은 정한 말이나 서술을 KOREAN 수준으로 옮긴 것, guessed는 서술에서 짐작했다는 표시 */
export function parseKorean(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const topik = Number(/TOPIK\s*([1-6])\s*급/i.exec(t)?.[1] || 0);
  const k = /(?:사회통합프로그램|KIIP)\s*([0-5])\s*(?:단계|급)/i.exec(t), kiip = k ? Number(k[1]) : null;
  if (topik || kiip !== null) return { text: t, topik, kiip, level: null, guessed: false };
  if (KOREAN[t]) return { text: t, topik: 0, kiip: null, level: t, guessed: false };
  const w = KOREAN_WORDS.find(([re]) => re.test(t));
  return { text: t, topik: 0, kiip: null, level: w ? w[1] : null, guessed: !!w };
}

/* ---------- 실제 공고 원문의 자유로운 표기를 팀 표의 값으로 옮기기 ----------
   조사한 실제 공고는 "영업 (일반영업)", "학력무관 (졸업 예정자 지원 가능)", "2027-01-14 (인크루트 공고 기준)"처럼
   한 칸에 덧붙인 말이 많다. 줄을 빼지 않고, 괄호 밖의 쉼표·빗금으로만 나눠 읽은 뒤 팀 표의 정한 값으로 옮긴다.
   옮길 수 없으면 null로 두고 알려만 준다(직무 분야처럼 추천에 꼭 필요한 칸만 옛 규칙대로 줄을 뺀다) */

/* 괄호 안의 쉼표·빗금은 자르지 않는다. 예: "사무·총무 (사무보조, 무역사무), 마케팅·광고" -> ["사무·총무 (사무보조, 무역사무)", "마케팅·광고"] */
function splitTop(s) {
  const out = []; let depth = 0, cur = '';
  for (const c of String(s || '')) {
    if (c === '(' || c === '（') depth++;
    else if ((c === ')' || c === '）') && depth) depth--;
    if (!depth && (c === ',' || c === '/')) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}
/* 괄호 안의 덧붙인 설명을 뗀다. 예: "영어 (Fluent)" -> "영어" */
const stripParen = s => String(s || '').replace(/\([^()]*\)/g, ' ').replace(/（[^（）]*）/g, ' ').replace(/\s+/g, ' ').trim();

/* 직무 분야: 실제 공고의 갈래 이름을 화면·매칭이 쓰는 8개 갈래(CATEGORIES)로 옮긴다. 앞에 적힌 갈래부터 본다 */
const CATEGORY_WORDS = [
  [/통역|번역/, '통역'],
  [/마케팅|광고|홍보/, '마케팅'],
  [/(?:^|[^A-Za-z])IT(?:$|[^A-Za-z])|소프트웨어|컴퓨터|데이터|웹\s*개발|앱\s*개발|개발자/i, 'IT'],
  [/교육|강사|교사|교수|보육/, '교육'],
  [/제조|생산|정비|조작|품질|가공|포장/, '생산'],
  [/기술|설계|엔지니어|연구|R&D/i, '기술·설계'],
  [/사무|총무|인사|행정|회계|금융|경리|비서|무역/, '사무·인사'],
  [/영업|판매|상담|서비스|호텔|관광|MICE|매장|식음/i, '판매·상담'],
];
export function normCategory(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  for (const part of splitTop(stripParen(raw))) {
    if (CATEGORIES.includes(part)) return part;
    const hit = CATEGORY_WORDS.find(([re]) => re.test(part));
    if (hit) return hit[1];
  }
  return null;
}

/* 학력: 여러 학력 중 하나만 되면 되는 공고는 가장 낮은 학력으로 본다. "학력무관"이 있으면 무관 */
const DEGREE_RANK = { 무관: 0, 고졸: 1, 전문학사: 2, 학사: 3, 석사: 4 };
const degreeToken = t => {
  const s = t.replace(/\s/g, '');
  if (/학력무관|^무관$/.test(s)) return '무관';
  if (/전문대|초대졸|전문학사|2\/3년제|2~3년|3년제/.test(s)) return '전문학사';
  if (/4년제|학사|학부/.test(s)) return '학사';
  if (/석사|박사|대학원/.test(s)) return '석사';
  if (/대학교|대학(?!원)/.test(s)) return '학사';
  if (/고졸|고등학교/.test(s)) return '고졸';
  return null;
};
export function normDegree(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (/학력\s*무관/.test(raw)) return '무관';
  const mapped = splitTop(raw).map(degreeToken).filter(Boolean);
  if (!mapped.length) return null;
  return mapped.sort((a, b) => DEGREE_RANK[a] - DEGREE_RANK[b])[0];
}

/* 경력: "경력무관 (신입 가능)"은 무관, "신입 가능 (승선 경험자 우대)"는 신입, "경력 3년 이상"은 경력 */
export function normCareer(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (CAREERS.includes(raw)) return raw;
  const s = raw.replace(/\s+/g, '');
  if (/무관/.test(s)) return '무관';
  if (/신입/.test(s) && /경력/.test(s)) return '신입·경력';
  if (/신입/.test(s)) return '신입';
  if (/경력/.test(s)) return '경력';
  return null;
}

/* 마감일: 앞에 적힌 날짜를 쓴다. "2027-01-14 (인크루트 공고 기준...)" -> 2027-01-14.
   날짜로 읽을 수 없으면 null (부르는 곳에서 잘못 적힌 줄로 알린다) */
export function normDeadline(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (raw === '상시') return '상시';
  if (isDate(raw)) return raw;
  const m = /^(\d{4}-\d{2}-\d{2})(?=$|[\s(（])/.exec(raw);
  return m && isDate(m[1]) ? m[1] : null;
}

/* 사람을 뽑으면 바로 닫는 공고: "채용 시까지", "채용시 마감", "충원 시 마감". 함께 적힌 날짜는 채용 사이트에 걸린 날짜일 뿐 정해진 마감일이 아니다.
   "채용 시 마감될 수 있음"은 마감일이 따로 있는 공고에 붙는 말이라 뺀다 */
export const untilFilled = text => /(?:채용|충원)\s*(?:완료\s*)?시\s*(?:까지|마감(?!\s*될))/.test(String(text || ''));

/* 언어 칸: "영어 (Fluent, Toeic...)"처럼 괄호 안 설명을 떼고 학생이 고를 수 있는 언어만 남긴다.
   한국어는 '한국어' 칸(TOPIK·KIIP)에서 따로 보므로 언어 목록에서는 뺀다 */
function parseLangs(column, text, notes) {
  const out = [];
  for (const part of splitTop(text)) {
    const name = stripParen(part).replace(/\s+/g, '');
    if (!name) continue;
    if (name === '한국어') { notes.push(`${column}의 "한국어"는 '한국어' 칸에서 따로 봅니다`); continue; }
    if (!LANGUAGES.includes(name)) notes.push(`${column} "${name}"은(는) 학생이 고를 수 있는 언어(${LANGUAGES.join(' / ')})가 아닙니다`);
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/* 아직 모집 중인 공고인지: 마감일이 없거나 상시 채용이거나 오늘(YYYY-MM-DD, 한국 날짜) 이후
   실제 공고 표(real-busan-jobs-*.csv)만 openOnly로 마감된 줄을 빼고 읽는다. 가상 공고 표는 날짜가 지나도 빼지 않는다 */
export const isOpen = (job, day = today()) => !job.deadline || job.deadline === '상시' || job.deadline >= day;

/* 잘못 적힌 줄은 추천에 쓰지 않고, 어느 줄의 무엇이 틀렸는지 알려 준다 */
export function loadJobs(text, { openOnly = false, day = today() } = {}) {
  const [head = [], ...rows] = parseCSV(text), jobs = [], problems = [], warnings = [], seen = new Set();
  const missing = COLUMNS.filter(c => !head.includes(c));
  if (missing.length) return { jobs, problems: ['첫 줄에 없는 항목: ' + missing.join(', ')], warnings };
  rows.forEach((r, i) => {
    const bad = [], note = [], get = c => { const v = r[head.indexOf(c)] || ''; return v === NONE ? '' : v; };
    for (const c of ['번호', '회사', '직무', '직무 분야', '원문 링크', '확인 날짜']) if (!get(c)) bad.push(c + '이(가) 비어 있습니다');
    if (seen.has(get('번호'))) bad.push('번호 "' + get('번호') + '"이(가) 겹칩니다');
    seen.add(get('번호'));
    if (get('원문 링크') && !/^https?:\/\//.test(get('원문 링크'))) bad.push('원문 링크는 http로 시작해야 합니다');
    if (get('확인 날짜') && !isDate(get('확인 날짜'))) bad.push('확인 날짜는 2026-12-28처럼 적습니다');
    const deadlineText = get('마감일'), deadline = normDeadline(deadlineText), filling = untilFilled(deadlineText);
    if (deadlineText && !deadline && !filling) bad.push('마감일은 2026-12-28처럼 적거나 "상시" 또는 "채용 시 마감"으로 적습니다');
    else if (deadline && deadline !== deadlineText && !filling) note.push(`마감일 "${deadlineText}"을(를) ${deadline}(으)로 읽었습니다`);
    /* 직무 분야는 추천의 희망 직무와 맞추는 칸이라 8개 갈래로 옮기지 못하면 그 줄을 쓴다(옮길 수 없는 값은 뺀다) */
    const categoryText = get('직무 분야'), category = normCategory(categoryText);
    if (categoryText && !category) bad.push(`직무 분야 "${categoryText}"은(는) ${CATEGORIES.join(' / ')} 중 하나로 옮기지 못했습니다`);
    else if (category && category !== categoryText) note.push(`직무 분야 "${categoryText}"을(를) "${category}"(으)로 옮겼습니다`);
    /* 학력·경력은 옮길 수 없는 표기가 와도 줄을 빼지 않고 비워 둔다(조건은 추천할 때 물어본다) */
    const degreeText = get('학력'), degree = normDegree(degreeText);
    if (degreeText && !degree) note.push(`학력 "${degreeText}"을(를) ${JOB_DEGREES.join(' / ')} 중 하나로 옮기지 못해 비워 둡니다`);
    else if (degree && degree !== degreeText) note.push(`학력 "${degreeText}"을(를) "${degree}"(으)로 옮겼습니다`);
    const careerText = get('경력'), career = normCareer(careerText);
    if (careerText && !career) note.push(`경력 "${careerText}"을(를) ${CAREERS.join(' / ')} 중 하나로 옮기지 못해 비워 둡니다`);
    else if (career && career !== careerText) note.push(`경력 "${careerText}"을(를) "${career}"(으)로 옮겼습니다`);
    /* 한국어, 언어, 비자, 국적은 낯선 값이 있어도 그 줄을 빼지 않는다. 알려만 주고, 추천할 때 물어볼 것으로 보낸다 */
    const korean = get('한국어'), need = parseKorean(korean);
    if (need && !need.topik && need.kiip === null && !need.level) note.push(`한국어 "${korean}"을(를) 수준으로 옮기지 못해 회사에 물어볼 것으로 둡니다`);
    else if (need?.guessed) note.push(`한국어 "${korean}"을(를) "${need.level}" 수준으로 짐작했습니다 [가정]`);
    const requiredLanguages = parseLangs('필수 언어', get('필수 언어'), note), preferredLanguages = parseLangs('우대 언어', get('우대 언어'), note);
    /* "D-2, F-4 외"처럼 끝에 "외"가 있으면 다른 비자도 있을 수 있다는 뜻이다 */
    /* 공고 원문이 대한민국 국적자만 받는다고 하면 비자 칸에 "국적 제한"만 적는다. 그런 공고는 추천하지 않는다 */
    const rawVisa = get('비자'), koreanOnly = rawVisa.trim() === NATIONALITY_ONLY, visaText = koreanOnly ? '' : rawVisa;
    let more = /(^|[\s,])외$/.test(visaText);
    const visas = [];
    for (const v of splitTop(visaText.replace(/[\s,]*외$/, '')).map(stripParen).filter(Boolean)) {
      const n = normVisa(v);
      if (v.includes(NATIONALITY_ONLY)) bad.push(`비자 칸의 "${NATIONALITY_ONLY}"은(는) 다른 비자와 함께 적지 않고 혼자 적습니다`);
      else if (!n) { more = true; note.push(`비자 "${v}"은(는) 읽지 못해 다른 비자도 있는 것으로 봅니다`); }
      else { if (n !== v) note.push(`비자 "${v}"을(를) ${n}(으)로 읽었습니다`); if (!visas.includes(n)) visas.push(n); }
    }
    const needNat = list(get('필수 국적')), likeNat = list(get('우대 국적'));
    for (const n of [...needNat, ...likeNat]) if (!NATIONALITIES.includes(n)) note.push(`국적 "${n}"은(는) 학생이 고를 수 있는 국적 목록에 없습니다`);
    /* 실제 공고 조사본에만 있는 칸(복리 후생·채용 절차·근무 요일·시간 등). 없으면 null */
    const details = Object.fromEntries(Object.entries(DETAIL_COLUMNS).map(([col, key]) => [key, get(col) || null]));
    const job = {
      id: get('번호'), company: get('회사'), title: get('직무'), category, duties: get('업무 내용') || null,
      area: get('근무 지역') || null, employment: get('고용 형태') || null, degree, career,
      korean: korean || null, requiredLanguages, preferredLanguages, salary: get('연봉') || null,
      visas, moreVisas: more, ...(koreanOnly && { koreanOnly: true }),
      ...(needNat.length && { requiredNationalities: needNat }), ...(likeNat.length && { preferredNationalities: likeNat }), documents: get('제출 서류') || null, deadline, ...(filling && { untilFilled: true }), url: get('원문 링크'), checkedOn: get('확인 날짜'), ...details
    };
    const where = `공고 ${i + 1}번째 줄(${job.id || '번호 없음'}): `;
    if (bad.length) problems.push(...bad.map(b => where + b)); else { jobs.push(job); warnings.push(...note.map(n => where + n)); }
  });
  /* openOnly: 오늘 기준 모집 중인 공고만 남기고, 뺀 공고 번호는 excluded로 알려 준다 */
  if (!openOnly) return { jobs, problems, warnings };
  return { jobs: jobs.filter(j => isOpen(j, day)), problems, warnings, excluded: jobs.filter(j => !isOpen(j, day)).map(j => j.id) };
}

/* 공고 표 파일이 바뀌면 다음 요청 때 다시 읽는다. 새 표를 쓸 수 없으면 전에 읽은 공고를 계속 쓴다 */
export function jobsFile(file, { log = console.log, stale = STALE, openOnly = false } = {}) {
  let jobs = [], last = '';
  return () => {
    /* openOnly면 날짜가 바뀔 때도 다시 읽어 그날 기준으로 거른다 */
    const day = openOnly ? today() : '';
    let now = '없음', text;
    try { const s = fs.statSync(file); now = s.mtimeMs + '/' + s.size + (day ? '/' + day : ''); if (now === last) return jobs; text = fs.readFileSync(file, 'utf8'); }
    catch (e) { const why = '읽지 못함 ' + e.code; if (last !== why) log('공고 표를 읽지 못했습니다(' + e.code + '). ' + (jobs.length ? '전에 읽은 공고 ' + jobs.length + '건을 계속 씁니다.' : file)); last = why; return jobs; }
    last = now;
    const r = loadJobs(text, { openOnly, day: day || undefined });
    r.problems.forEach(p => log('확인 필요 - ' + p));
    (r.warnings || []).forEach(w => log('참고 - ' + w));
    if (!r.jobs.length) { log('새 공고 표에 쓸 수 있는 공고가 없습니다.' + (jobs.length ? ' 전에 읽은 공고 ' + jobs.length + '건을 계속 씁니다.' : '')); return jobs; }
    jobs = r.jobs;
    const old = needCheck(jobs, today(), stale);
    log('공고 ' + jobs.length + '건을 읽었습니다.' + (r.excluded?.length ? ' 마감된 공고 ' + r.excluded.length + '건은 뺐습니다(' + r.excluded.join(', ') + ').' : '') + (old.length ? ' 다시 확인할 공고 ' + old.length + '건: ' + old.join(', ') : ''));
    return jobs;
  };
}

/* ---------- 오래된 공고: 확인한 지 며칠이 지나면 표시하고, 더 지나면 추천에서 뺀다 ---------- */
export const STALE = { recheck: 7, hide: 14 };
const daysSince = (date, day) => Math.round((Date.parse(day) - Date.parse(date)) / 86400e3);
const closed = (job, day) => !!job.deadline && job.deadline !== '상시' && job.deadline < day;
/* 확인 날짜가 앞날이면 잘못 적은 것이므로 다시 확인하게 한다 */
const isOld = (job, day, stale) => { const n = daysSince(job.checkedOn, day); return n < 0 || n >= Math.min(stale.recheck, stale.hide); };
export const needCheck = (jobs, day = today(), stale = STALE) => jobs.filter(j => !closed(j, day) && isOld(j, day, stale)).map(j => j.id);

/* ---------- 추천: AI 없이 규칙으로만 비교한다 ---------- */
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const topikText = n => (n ? 'TOPIK ' + n + '급' : 'TOPIK 없음');

export function match(job, s, day = today(), stale = STALE) {
  const good = [], lacking = [], ask = [], blocked = [];
  const onD = s.visa.startsWith('D'), e7 = job.visas.includes('E-7');
  const junior = s.degree.startsWith('전문학사'), rank = s.degree.startsWith('석사') ? 4 : junior ? 2 : 3;

  if (closed(job, day)) blocked.push('마감된 공고');
  if (daysSince(job.checkedOn, day) >= stale.hide) blocked.push('확인한 지 오래된 공고');
  if (!job.deadline && !job.untilFilled) ask.push('마감일이 언제인가요?');
  if (s.wantedJobs.includes(job.category)) good.push('희망 직무: ' + job.category); else blocked.push('희망 직무가 아님');

  if (job.career === '경력') { if (s.workYears) { good.push('회사 경력 ' + s.workYears + '년이 있음'); ask.push('필요한 경력의 기간과 분야가 맞나요?'); } else blocked.push('경력직 공고'); }
  else if (job.career) good.push('신입도 지원 가능');
  else ask.push('신입도 지원할 수 있나요?');

  const need = { 전문학사: 2, 학사: 3, 석사: 4 }[job.degree] || 0;
  if (!job.degree) ask.push('필요한 학력이 있나요?');
  else if (rank < need) blocked.push(job.degree + ' 이상 필요');
  else if (need) { good.push('학력 조건: ' + job.degree); if (rank === need && s.degree.endsWith('예정')) ask.push('졸업 예정자도 지원할 수 있나요?'); }

  if (job.koreanOnly) blocked.push('대한민국 국적자만 지원 가능');
  else if (job.visas.includes(s.visa)) good.push('공고에 ' + s.visa + ' 표시가 있음');
  else if (e7 || job.moreVisas || !job.visas.length) ask.push(s.visa + ' 비자도 지원할 수 있나요?');
  else blocked.push('공고에 ' + s.visa + ' 표시가 없음');
  /* 국적: 학생이 국적을 고르지 않았으면 막지 않고 물어볼 것으로 보낸다 */
  const nat = s.nationality || '';
  if (job.requiredNationalities?.length) {
    const names = job.requiredNationalities.join(', ');
    if (!nat) ask.push('국적 조건(' + names + ')이 있습니다. 내 국적이 해당되나요?');
    else if (job.requiredNationalities.includes(nat)) good.push('국적 조건: ' + nat);
    else blocked.push('국적 조건(' + names + ')에 맞지 않음');
  }
  if (nat && job.preferredNationalities?.includes(nat)) good.push('우대 국적: ' + nat);
  if (onD && !job.koreanOnly) {
    if (e7) { good.push('공고에 E-7 표시가 있음'); ask.push('어떤 E-7 직종으로 채용할 계획인가요?'); } else ask.push('졸업한 뒤 E-7 비자 변경을 지원하나요?');
    if (junior) ask.push('전문학사 전공(' + (s.major || '전공') + ')이 이 직무와 관련 있다고 보나요?');
    if (!/\d/.test(job.salary || '')) ask.push('연봉이 얼마인가요? E-7 비자에는 임금 기준이 있습니다.');
  }

  if (job.requiredLanguages.length) {
    const l = job.requiredLanguages.filter(x => s.languages.includes(x));
    if (l.length) good.push('필요한 언어: ' + l.join(', ')); else blocked.push(job.requiredLanguages.join(' 또는 ') + ' 필요');
  }
  if (job.preferredLanguages.length) {
    const l = job.preferredLanguages.filter(x => s.languages.includes(x));
    if (l.length) good.push('우대 언어: ' + l.join(', ')); else lacking.push('우대 언어(' + job.preferredLanguages.join(', ') + ')가 없음');
  }
  /* TOPIK이나 사회통합프로그램 단계가 적혀 있으면 둘 중 하나만 맞아도 된다. 말로 적힌 조건은 막지 않고 수준을 짐작해 비교한다 */
  const kn = parseKorean(job.korean), kiip = s.kiip || 0;
  if (kn && (kn.topik || kn.kiip !== null)) {
    const label = [kn.topik && 'TOPIK ' + kn.topik + '급', kn.kiip !== null && '사회통합프로그램 ' + kn.kiip + '단계'].filter(Boolean).join(' 또는 ');
    if ((kn.topik && s.topik >= kn.topik) || (kn.kiip !== null && kiip >= kn.kiip)) good.push(label + ' 조건에 맞음'); else blocked.push(label + ' 필요');
  } else if (!kn) ask.push('한국어를 어느 정도 해야 하나요?');
  else if (!kn.level) ask.push('공고의 한국어 조건 "' + kn.text + '"은(는) 어느 정도를 말하나요?');
  else if (s.topik >= KOREAN[kn.level]) good.push('한국어 "' + kn.text + '" 수준에 맞을 것으로 봄');
  else { lacking.push('공고의 한국어 수준은 "' + kn.text + '"인데 지금은 ' + topikText(s.topik)); ask.push(topikText(s.topik) + '도 지원할 수 있나요?'); }
  return { job, good, lacking, ask, blocked, recheck: isOld(job, day, stale) };
}

export function recommend(jobs, s, day = today(), stale = STALE) {
  const all = jobs.map(j => match(j, s, day, stale)), score = m => m.good.length * 2 - m.ask.length - m.lacking.length * 2;
  const end = m => (/^\d/.test(m.job.deadline || '') ? m.job.deadline : '9');
  /* 경험에서 자동으로 더한 직무(autoJobs)의 공고는 학생이 직접 고른 직무의 공고 뒤에 둔다 */
  const added = m => Number((s.autoJobs || []).includes(m.job.category));
  const fit = all.filter(m => !m.blocked.length).sort((a, b) => added(a) - added(b) || score(b) - score(a) || end(a).localeCompare(end(b)));
  return {
    top: fit.slice(0, 3), rest: fit.slice(3), fit: fit.length, total: jobs.length,
    near: all.filter(m => m.blocked.length === 1 && !/마감|희망|경력|확인한 지|국적/.test(m.blocked[0]))
  };
}

export const jobText = j => [
  j.company + ' ' + j.title, j.duties && '업무: ' + j.duties, j.area && '근무지: ' + j.area, j.employment && '고용 형태: ' + j.employment,
  j.requiredLanguages.length && '필요한 언어: ' + j.requiredLanguages.join(' 또는 '), j.preferredLanguages.length && '우대 언어: ' + j.preferredLanguages.join(', '),
  j.korean && '한국어: ' + j.korean
].filter(Boolean).join('\n');

/* 붙여 넣은 공고에서 비자, 한국어(TOPIK, 사회통합프로그램, 말로 적은 수준), 국적 조건을 찾아 학생 조건과 비교한다.
   공고 표와 같은 규칙을 쓰되, 글에 적힌 것만 본다. 적히지 않은 조건은 짐작해 만들지 않는다. 결과는 경고뿐이고 막지는 않는다 */
const REQUIRED = /이상|필수|수료|이수|한정|only/i, PREFERRED = /우대|선호|preferred/i;
const NATION_RE = new RegExp('(' + NATIONALITIES.join('|') + ')', 'g');
const kiipText = n => (n ? '사회통합프로그램 ' + n + '단계' : '사회통합프로그램 없음');
export function postingWarnings(text, s) {
  const out = [], lines = text.split('\n'), kiip = s.kiip || 0;
  const visas = new Set([...text.matchAll(/(?<![A-Za-z0-9])([DEFH])\s?-?\s?(10|[1-9])(?![0-9A-Za-z])/g)].map(m => m[1] + '-' + m[2]).filter(x => /^(D-(2|4|10)|E-[1-9]|F-[2-6]|H-[12])$/.test(x)));
  if (visas.size && !visas.has(s.visa)) out.push('공고에 적힌 비자(' + [...visas].join(', ') + ')에 내 비자 ' + s.visa + '가 없습니다. 지원할 수 있는지 먼저 확인하세요.');

  /* 한국어: 한 줄에 TOPIK과 사회통합프로그램이 같이 있으면 둘 중 하나만 맞아도 된다. "우대"만 있는 줄은 조건으로 보지 않는다 */
  const topikOnly = [], both = [];
  for (const line of lines) {
    const t = Number(/TOPIK[^\d\n]{0,25}([1-6])\s*급/i.exec(line)?.[1] || 0), km = /(?:사회통합프로그램|KIIP)[^\d\n]{0,25}([0-5])\s*(?:단계|급)/i.exec(line), k = km ? Number(km[1]) : null;
    if ((!t && k === null) || !REQUIRED.test(line) || (PREFERRED.test(line) && !/필수/.test(line))) continue;
    if (k === null) topikOnly.push(t); else both.push({ t, k });
  }
  if (topikOnly.length && s.topik < Math.min(...topikOnly)) out.push('공고는 TOPIK ' + Math.min(...topikOnly) + '급 이상을 요구합니다. 지금은 ' + (s.topik ? s.topik + '급' : '급수가 없음') + '입니다.');
  for (const { t, k } of both) if (!((t && s.topik >= t) || kiip >= k)) out.push('공고는 ' + [t && 'TOPIK ' + t + '급', '사회통합프로그램 ' + k + '단계'].filter(Boolean).join(' 또는 ') + ' 이상을 요구합니다. 지금은 ' + (s.topik ? 'TOPIK ' + s.topik + '급' : 'TOPIK 없음') + ', ' + kiipText(kiip) + '입니다.');

  /* 한국어를 말로만 적은 줄: 공고 표와 같은 낱말로 수준을 짐작하고, 학생이 낮을 때만 알린다 [가정] */
  if (!topikOnly.length && !both.length) {
    for (const line of lines) {
      if (!/한국어/.test(line) || /TOPIK|사회통합|KIIP/i.test(line) || PREFERRED.test(line)) continue;
      const w = KOREAN_WORDS.find(([re]) => re.test(line.replace(/한국어/g, '')));
      if (w && s.topik < KOREAN[w[1]]) { out.push('공고는 한국어 조건을 "' + line.trim().slice(0, 40) + '"(이)라고 적었습니다. 임시 기준으로 TOPIK ' + KOREAN[w[1]] + '급 정도로 짐작하는데, 지금은 ' + (s.topik ? s.topik + '급' : '급수가 없음') + '입니다. 지원할 수 있는지 확인하세요.'); break; }
    }
  }

  /* 국적: "국적"이 들어간 줄에 나라 이름과 "만/한정/필수" 같은 말이 함께 있을 때만 조건으로 본다 */
  for (const line of lines) {
    if (!/국적/.test(line) || PREFERRED.test(line)) continue;
    if (/(대한민국|한국)\s*국적/.test(line) && !/아닌|외국|무관/.test(line)) { out.push('공고는 대한민국 국적자만 받는다고 적었습니다. 외국인 유학생은 지원하기 어려울 수 있으니 먼저 확인하세요.'); continue; }
    const names = [...new Set([...line.matchAll(NATION_RE)].map(m => m[1]))];
    if (!names.length || !/만|한정|필수|only|국적자/i.test(line) || /무관/.test(line)) continue;
    if (!s.nationality) out.push('공고에 국적 조건(' + names.join(', ') + ')이 있습니다. 내 국적이 해당되는지 확인하세요.');
    else if (!names.includes(s.nationality)) out.push('공고는 ' + names.join(', ') + ' 국적만 받는다고 적었습니다. 내 국적(' + s.nationality + ')으로 지원할 수 있는지 먼저 확인하세요.');
  }
  return out;
}
