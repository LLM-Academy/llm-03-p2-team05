/* 서류 통합 스키마: 공통 뼈대 1개 + 8개 직무 프리셋(TRACK_PRESETS) + 일반(general) 안전망.
   기존 /api/documents 응답(sentences·sources·profile)은 그대로 두고, normalizeLegacyDocs로 새 3종 서류 묶음으로 바꾼다.
   설명 문서: docs/서류-통합-스키마.md. 의존 패키지 없음(ESM). */
import { skillsLabel } from './evidence.js';

/* 자기소개서 기본 세 부분 */
export const STANDARD_HEADINGS = ['지원 동기', '직무 관련 경험', '입사 후 포부'];
/* 포트폴리오 사례 카드에서 순서를 정할 수 있는 칸. 머리말(제목·기간·역할·도구 칩)은 항상 맨 위에 온다 */
export const BLOCK_IDS = ['domainFields', 'metrics', 'situation', 'actions', 'outcome', 'relevance', 'artifacts'];

/* 도구 이름은 이 목록에 있는 것이 학생이 확인한 글에 그대로 나올 때만 tools[]에 넣는다. 목록에 없으면 넣지 않는다 */
export const TOOL_CATALOG = [
  { label: 'Excel', keywords: ['excel', '엑셀'] },
  { label: 'PowerPoint', keywords: ['powerpoint', '파워포인트'] },
  { label: 'Word', keywords: ['microsoft word', 'ms word'] },
  { label: 'HWP', keywords: ['hwp', '한글과컴퓨터'] },
  { label: 'Canva', keywords: ['canva', '캔바'] },
  { label: 'Photoshop', keywords: ['photoshop', '포토샵'] },
  { label: 'Illustrator', keywords: ['illustrator', '일러스트레이터'] },
  { label: 'Premiere', keywords: ['premiere', '프리미어'] },
  { label: 'Figma', keywords: ['figma', '피그마'] },
  { label: 'Notion', keywords: ['notion', '노션'] },
  { label: 'Slack', keywords: ['slack', '슬랙'] },
  { label: 'Instagram', keywords: ['instagram', '인스타그램', '인스타'] },
  { label: 'YouTube', keywords: ['youtube', '유튜브'] },
  { label: 'TikTok', keywords: ['tiktok', '틱톡'] },
  { label: 'Google Analytics', keywords: ['google analytics', 'ga4'] },
  { label: 'Meta Ads', keywords: ['meta ads', 'facebook ads', '페이스북 광고'] },
  { label: 'Python', keywords: ['python', '파이썬'] },
  { label: 'JavaScript', keywords: ['javascript', '자바스크립트'] },
  { label: 'TypeScript', keywords: ['typescript', '타입스크립트'] },
  { label: 'Java', keywords: ['java', '자바'] },
  { label: 'React', keywords: ['react', 'react.js', '리액트'] },
  { label: 'Node.js', keywords: ['node.js', 'nodejs'] },
  { label: 'HTML', keywords: ['html'] },
  { label: 'CSS', keywords: ['css'] },
  { label: 'SQL', keywords: ['sql'] },
  { label: 'GitHub', keywords: ['github'] },
  { label: 'Git', keywords: ['git'] },
  { label: 'Docker', keywords: ['docker'] },
  { label: 'AWS', keywords: ['aws', '아마존 웹 서비스'] },
  { label: 'Firebase', keywords: ['firebase', '파이어베이스'] },
  { label: 'Flutter', keywords: ['flutter', '플러터'] },
  { label: 'Kotlin', keywords: ['kotlin', '코틀린'] },
  { label: 'Swift', keywords: ['swift'] },
  { label: 'CAD', keywords: ['autocad', 'cad', '오토캐드', '캐드'] },
  { label: 'SolidWorks', keywords: ['solidworks', '솔리드웍스'] },
  { label: 'MATLAB', keywords: ['matlab', '매트랩'] },
  { label: 'Tableau', keywords: ['tableau', '태블로'] },
  { label: 'Power BI', keywords: ['power bi', 'powerbi'] },
  { label: 'ERP', keywords: ['erp'] },
  { label: 'POS', keywords: ['pos', '포스기'] },
  { label: 'SNS', keywords: ['sns'] }
];

const field = (key, label) => ({ key, label });
const preset = (id, jobCategory, label, aliases, domainFields, displayPriority) => ({ id, jobCategory, label, aliases, domainFields, displayPriority });

/* 8개 직무 + general. jobCategory는 options.CATEGORIES·jobs.csv의 "직무 분야"와 글자 그대로 같다.
   domainFields는 무슨 값이 오는지 모를 때는 null로 두는 빈 칸(scaffold)이다. 값을 지어내지 않는다.
   displayPriority는 포트폴리오 사례 카드에서 BLOCK_IDS 가운데 보여 줄 칸의 순서다 */
export const TRACK_PRESETS = {
  it: preset('it', 'IT', 'IT·개발',
    ['IT', 'it', '개발', '개발자', '웹 개발', '앱 개발', '소프트웨어', '프로그래밍', '프로그래머', 'developer', 'software', 'web', '데이터'],
    [field('stack', '기술 스택'), field('architecture', '구조·설계'), field('repoUrl', '저장소·배포 링크'), field('users', '사용자 규모'), field('performance', '성능·개선 수치')],
    ['domainFields', 'metrics', 'situation', 'actions', 'outcome', 'relevance', 'artifacts']),
  marketing: preset('marketing', '마케팅', '마케팅',
    ['마케팅', 'marketing', '콘텐츠', '홍보', '광고', '브랜딩', 'SNS 운영'],
    [field('channel', '운영 채널'), field('target', '대상 고객'), field('campaign', '캠페인·콘텐츠'), field('reach', '도달·반응'), field('conversion', '전환·매출')],
    ['metrics', 'outcome', 'domainFields', 'situation', 'actions', 'relevance', 'artifacts']),
  sales: preset('sales', '판매·상담', '판매·상담',
    ['판매·상담', '판매', 'sales', '상담', '고객 상담', '면세점', '매장', '카운터', '영업', '응대'],
    [field('store', '근무 매장'), field('customers', '응대 고객'), field('languages', '응대 언어'), field('sales', '판매·실적'), field('issues', '응대 상황·클레임')],
    ['situation', 'actions', 'outcome', 'metrics', 'domainFields', 'relevance', 'artifacts']),
  office: preset('office', '사무·인사', '사무·인사',
    ['사무·인사', '사무', 'office', '인사', '총무', '회계', '경리', '비서', '무역', '수출', '행정'],
    [field('documents', '작성 문서'), field('tools', '업무 도구'), field('process', '업무 절차'), field('accuracy', '정확도·처리량'), field('coordination', '협업 부서')],
    ['domainFields', 'situation', 'actions', 'outcome', 'metrics', 'relevance', 'artifacts']),
  interpretation: preset('interpretation', '통역', '통역',
    ['통역', 'interpretation', '번역', 'interpreter', 'translation', '관광 안내'],
    [field('languages', '언어 쌍'), field('setting', '통역 현장'), field('mode', '통역 방식'), field('topics', '전문 분야'), field('volume', '통역 분량')],
    ['domainFields', 'situation', 'actions', 'outcome', 'relevance', 'metrics', 'artifacts']),
  engineering: preset('engineering', '기술·설계', '기술·설계',
    ['기술·설계', 'engineering', '설계', '기계', '도면', 'CAD', '엔지니어', '시공'],
    [field('cadTools', '설계 도구'), field('drawings', '도면·시방'), field('specs', '규격·표준'), field('tolerance', '치수·공차'), field('revisions', '수정·검증')],
    ['domainFields', 'metrics', 'situation', 'actions', 'outcome', 'relevance', 'artifacts']),
  production: preset('production', '생산', '생산',
    ['생산', 'production', '제조', '품질', '검사', '공정', '라인', '포장', '물류'],
    [field('lineProcess', '공정·라인'), field('equipment', '설비·장비'), field('inspection', '검사 항목'), field('safety', '안전·품질 규칙'), field('defectRate', '불량·생산량')],
    ['domainFields', 'metrics', 'situation', 'actions', 'outcome', 'relevance', 'artifacts']),
  education: preset('education', '교육', '교육',
    ['교육', 'education', '교사', '강사', '튜터', '교수', '수업', 'teaching', 'tutor'],
    [field('subject', '교육 과목'), field('learners', '대상·인원'), field('materials', '교재·자료'), field('method', '수업 방식'), field('result', '평가·피드백')],
    ['domainFields', 'situation', 'actions', 'outcome', 'metrics', 'relevance', 'artifacts']),
  general: preset('general', '', '공통',
    [],
    [],
    ['situation', 'actions', 'outcome', 'metrics', 'domainFields', 'relevance', 'artifacts'])
};

/* 트랙 목록은 TRACK_PRESETS에서 만든다. 9번째 직무는 TRACK_PRESETS에 한 줄만 더하면 표·검사·화면에 함께 붙는다 */
export const TRACK_IDS = Object.keys(TRACK_PRESETS);
export const JOB_TRACK_IDS = TRACK_IDS.filter(id => id !== 'general');

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const textOf = v => (v === null || v === undefined ? '' : String(v).trim());
const uniq = xs => [...new Set(xs)];
const ASCII_WORD = /^[A-Za-z0-9.\s+-]+$/;

function hasAlias(raw, alias) {
  if (!alias) return false;
  const lower = raw.toLowerCase(), a = alias.toLowerCase();
  if (ASCII_WORD.test(alias) && /[a-z]/i.test(alias)) {
    const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^A-Za-z0-9])' + esc + '(?![A-Za-z0-9])', 'i').test(raw);
  }
  return lower.includes(a);
}

/* 직무 분야(한국어), 트랙 id('it'), 직무 이름('웹 개발자'), 공고 객체({ category, title }) 어느 것을 넣어도 트랙 id로 바꾼다. 모르면 general */
export function resolveTrack(value) {
  if (isObj(value)) {
    for (const x of [value.track, value.category, value.jobCategory, value.role, value.title, value.company]) {
      if (textOf(x)) { const id = resolveTrack(x); if (id !== 'general') return id; }
    }
    return 'general';
  }
  const raw = textOf(value);
  if (!raw) return 'general';
  const lower = raw.toLowerCase();
  if (Object.hasOwn(TRACK_PRESETS, raw)) return raw;
  if (Object.hasOwn(TRACK_PRESETS, lower)) return lower;
  for (const id of JOB_TRACK_IDS) {
    const p = TRACK_PRESETS[id];
    if (raw === p.jobCategory || raw === p.label) return id;
    if (p.aliases.some(a => a.toLowerCase() === lower)) return id;
  }
  for (const id of JOB_TRACK_IDS) if (TRACK_PRESETS[id].aliases.some(a => hasAlias(raw, a))) return id;
  return 'general';
}

/* ---------- 통합 스키마 검사 ---------- */
const isStrArray = v => Array.isArray(v) && v.every(x => typeof x === 'string');
const isNullableStr = v => v === null || typeof v === 'string';

export function validateDocBundle(bundle) {
  const errors = [];
  const err = m => errors.push(m);
  if (!isObj(bundle)) return { valid: false, errors: ['묶음은 객체여야 합니다.'] };

  const evidence = (holder, path) => {
    if (!isObj(holder) || !Object.hasOwn(holder, 'evidenceIds')) { err(path + ': evidenceIds 배열이 없습니다.'); return; }
    if (!isStrArray(holder.evidenceIds)) err(path + '.evidenceIds: 문자열 배열이어야 합니다.');
  };
  const keysOf = (holder, path, allowed) => {
    if (!isObj(holder)) return;
    for (const k of Object.keys(holder)) if (!allowed.includes(k)) err(path + '.' + k + ': 스키마에 없는 칸입니다.');
  };

  /* 최상위 track */
  if (typeof bundle.track !== 'string' || !TRACK_IDS.includes(bundle.track)) {
    err('track: 알 수 없는 직무 트랙입니다(' + String(bundle.track) + '). ' + TRACK_IDS.join(', ') + ' 중 하나여야 합니다.');
  }

  /* ① 자기소개서 */
  const cl = bundle.coverLetter;
  if (!isObj(cl)) err('coverLetter: 객체가 없습니다.');
  else {
    keysOf(cl, 'coverLetter', ['company', 'role', 'sections', 'evidenceIds']);
    if (!Object.hasOwn(cl, 'company') || !isNullableStr(cl.company)) err('coverLetter.company: 문자열 또는 null이어야 합니다.');
    if (!Object.hasOwn(cl, 'role') || !isNullableStr(cl.role)) err('coverLetter.role: 문자열 또는 null이어야 합니다.');
    evidence(cl, 'coverLetter');
    if (!Array.isArray(cl.sections)) err('coverLetter.sections: 배열이어야 합니다.');
    else cl.sections.forEach((s, i) => {
      const p = 'coverLetter.sections[' + i + ']';
      if (!isObj(s)) { err(p + ': 객체여야 합니다.'); return; }
      keysOf(s, p, ['heading', 'paragraphs', 'evidenceIds']);
      if (typeof s.heading !== 'string' || !s.heading.trim()) err(p + '.heading: 비어 있지 않은 문자열이어야 합니다.');
      if (!isStrArray(s.paragraphs)) err(p + '.paragraphs: 문자열 배열이어야 합니다.');
      evidence(s, p);
    });
  }

  /* ② 이력서 */
  const rv = bundle.resume;
  if (!isObj(rv)) err('resume: 객체가 없습니다.');
  else {
    keysOf(rv, 'resume', ['profile', 'experiences', 'evidenceIds']);
    evidence(rv, 'resume');
    if (!isObj(rv.profile)) err('resume.profile: 객체여야 합니다.');
    else {
      const pr = rv.profile, pp = 'resume.profile';
      keysOf(pr, pp, ['photoSlot', 'degree', 'koreanLevel', 'languages', 'skillsLabel', 'skills', 'workYears']);
      if (typeof pr.photoSlot !== 'boolean') err(pp + '.photoSlot: true 또는 false여야 합니다.');
      if (!Object.hasOwn(pr, 'degree') || !isNullableStr(pr.degree)) err(pp + '.degree: 문자열 또는 null이어야 합니다.');
      if (!Object.hasOwn(pr, 'koreanLevel') || !isNullableStr(pr.koreanLevel)) err(pp + '.koreanLevel: 문자열 또는 null이어야 합니다.');
      if (!isStrArray(pr.languages)) err(pp + '.languages: 문자열 배열이어야 합니다.');
      if (!Object.hasOwn(pr, 'skillsLabel') || !isNullableStr(pr.skillsLabel)) err(pp + '.skillsLabel: 문자열 또는 null이어야 합니다.');
      if (!isStrArray(pr.skills)) err(pp + '.skills: 문자열 배열이어야 합니다.');
      if (Object.hasOwn(pr, 'workYears') && !isNullableStr(pr.workYears)) err(pp + '.workYears: 문자열 또는 null이어야 합니다.');
    }
    if (!Array.isArray(rv.experiences)) err('resume.experiences: 배열이어야 합니다.');
    else rv.experiences.forEach((e, i) => {
      const p = 'resume.experiences[' + i + ']';
      if (!isObj(e)) { err(p + ': 객체여야 합니다.'); return; }
      keysOf(e, p, ['title', 'period', 'role', 'highlights', 'evidenceIds']);
      if (typeof e.title !== 'string' || !e.title.trim()) err(p + '.title: 비어 있지 않은 문자열이어야 합니다.');
      if (!Object.hasOwn(e, 'period') || !isNullableStr(e.period)) err(p + '.period: 문자열 또는 null이어야 합니다.');
      if (!Object.hasOwn(e, 'role') || !isNullableStr(e.role)) err(p + '.role: 문자열 또는 null이어야 합니다.');
      if (!isStrArray(e.highlights)) err(p + '.highlights: 문자열 배열이어야 합니다.');
      evidence(e, p);
    });
  }

  /* ③ 포트폴리오 */
  const pf = bundle.portfolio;
  if (!isObj(pf)) err('portfolio: 객체가 없습니다.');
  else {
    keysOf(pf, 'portfolio', ['track', 'cases', 'evidenceIds']);
    evidence(pf, 'portfolio');
    if (typeof pf.track !== 'string' || !TRACK_IDS.includes(pf.track)) err('portfolio.track: 알 수 없는 직무 트랙입니다(' + String(pf.track) + ').');
    else if (bundle.track && pf.track !== bundle.track) err('portfolio.track: 최상위 track(' + bundle.track + ')과 같아야 합니다.');
    const trackPreset = TRACK_PRESETS[TRACK_IDS.includes(pf.track) ? pf.track : 'general'];
    const domainKeys = trackPreset.domainFields.map(f => f.key);
    if (!Array.isArray(pf.cases)) err('portfolio.cases: 배열이어야 합니다.');
    else pf.cases.forEach((c, i) => {
      const p = 'portfolio.cases[' + i + ']';
      if (!isObj(c)) { err(p + ': 객체여야 합니다.'); return; }
      keysOf(c, p, ['id', 'title', 'period', 'role', 'summary', 'situation', 'actions', 'outcome', 'relevance', 'tools', 'metrics', 'artifacts', 'evidenceIds', 'domainFields']);
      if (typeof c.id !== 'string' || !c.id.trim()) err(p + '.id: 비어 있지 않은 문자열이어야 합니다.');
      if (typeof c.title !== 'string' || !c.title.trim()) err(p + '.title: 비어 있지 않은 문자열이어야 합니다.');
      for (const k of ['period', 'role', 'summary', 'situation', 'outcome', 'relevance']) if (!Object.hasOwn(c, k) || !isNullableStr(c[k])) err(p + '.' + k + ': 문자열 또는 null이어야 합니다.');
      for (const k of ['actions', 'tools']) if (!isStrArray(c[k])) err(p + '.' + k + ': 문자열 배열이어야 합니다.');
      if (!Array.isArray(c.metrics)) err(p + '.metrics: 배열이어야 합니다.');
      else c.metrics.forEach((m, j) => { if (!isObj(m) || typeof m.label !== 'string' || typeof m.value !== 'string') err(p + '.metrics[' + j + ']: { label, value } 문자열 객체여야 합니다.'); });
      if (!Array.isArray(c.artifacts)) err(p + '.artifacts: 배열이어야 합니다.');
      else c.artifacts.forEach((a, j) => { if (!isObj(a) || typeof a.label !== 'string' || typeof a.url !== 'string') err(p + '.artifacts[' + j + ']: { label, url } 문자열 객체여야 합니다.'); });
      evidence(c, p);
      if (!isObj(c.domainFields)) err(p + '.domainFields: 객체여야 합니다.');
      else for (const [k, v] of Object.entries(c.domainFields)) {
        if (!domainKeys.includes(k)) err(p + '.domainFields.' + k + ': ' + pf.track + ' 트랙에 없는 칸입니다.');
        else if (!(v === null || typeof v === 'string' || isStrArray(v))) err(p + '.domainFields.' + k + ': null, 문자열, 문자열 배열 중 하나여야 합니다.');
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

/* ---------- 기존 응답 → 통합 스키마 ---------- */
const isKept = s => isObj(s) && (s.keep === true || (s.keep === undefined && (s.status === undefined || s.status === 'ok')));
const refsOf = s => (Array.isArray(s?.refs) ? s.refs.map(String) : []);
const sentencesOf = doc => (Array.isArray(doc) ? doc : isObj(doc) && Array.isArray(doc.sentences) ? doc.sentences : []);
const docOf = doc => (Array.isArray(doc) ? { sentences: doc } : isObj(doc) ? doc : { sentences: [] });

/* 승인된 문장을 문단으로 묶는다. 빈 줄(\n\n)이 있으면 거기서 나누고, 없으면 3문장까지 한 문단으로 묶는다 */
export function paragraphsOf(sentences, max = 3) {
  const out = [];
  let buf = [], n = 0;
  const flush = () => { if (buf.length) { out.push(buf.join(' ')); buf = []; n = 0; } };
  for (const s of sentences) {
    const raw = textOf(isObj(s) ? s.ko : s);
    if (!raw) continue;
    const pieces = raw.split(/\n\s*\n+/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    if (pieces.length > 1) flush();
    for (const piece of pieces) { buf.push(piece); if (++n >= max || pieces.length > 1) flush(); }
  }
  flush();
  return out;
}

const HEADING_MAP = { '지원 동기': '지원 동기', '지원동기': '지원 동기', '관련 경험': '직무 관련 경험', '직무 관련 경험': '직무 관련 경험', '입사 후 할 일': '입사 후 포부', '입사 후 포부': '입사 후 포부' };
function headingFor(section, questions) {
  const t = textOf(section) || '직무 관련 경험';
  if (HEADING_MAP[t]) return HEADING_MAP[t];
  const m = /^문항\s*(\d+)$/.exec(t);
  if (m) { const q = questions[Number(m[1]) - 1]; const qText = textOf(q?.text); if (qText) return qText; }
  return t;
}

function buildCoverLetter(raw, job) {
  const doc = docOf(raw), questions = Array.isArray(doc.questions) ? doc.questions : [];
  const groups = new Map();
  for (const s of sentencesOf(doc).filter(isKept)) {
    const heading = headingFor(s.section, questions);
    if (!groups.has(heading)) groups.set(heading, []);
    groups.get(heading).push(s);
  }
  const sections = [...groups.entries()].map(([heading, rows]) => ({
    heading, paragraphs: paragraphsOf(rows), evidenceIds: uniq(rows.flatMap(refsOf))
  })).filter(x => x.paragraphs.length);
  return { company: job.company, role: job.role, sections, evidenceIds: uniq(sections.flatMap(x => x.evidenceIds)) };
}

const splitValues = v => (Array.isArray(v) ? v : String(v ?? '').split(/[,/]/)).map(textOf).filter(Boolean);

/* profile은 기존 이력서 응답의 [{label, value}] 배열이나 학생 조건 객체 어느 쪽이든 받는다 */
export function normalizeProfile(input) {
  if (Array.isArray(input)) {
    const row = re => { const r = input.find(x => isObj(x) && re.test(textOf(x.label))); return r ? textOf(r.value) : ''; };
    const skillsRow = input.find(x => isObj(x) && /^(사용 기술|자격과 도구)$/.test(textOf(x.label)));
    return {
      photoSlot: true,
      degree: row(/^학력$/) || null,
      koreanLevel: row(/^한국어$/) || null,
      languages: splitValues(row(/^언어$/)),
      skillsLabel: skillsRow ? textOf(skillsRow.label) : null,
      skills: skillsRow ? splitValues(skillsRow.value) : [],
      workYears: row(/^회사 경력$/) || null
    };
  }
  const s = isObj(input) ? input : {};
  const degree = [textOf(s.major), textOf(s.degree)].filter(Boolean).join(' · ') || null;
  const koreanLevel = [s.topik ? 'TOPIK ' + s.topik + '급' : '', s.kiip ? '사회통합프로그램 ' + s.kiip + '단계' : ''].filter(Boolean).join(', ') || null;
  const skillText = textOf(s.skills);
  return {
    photoSlot: true,
    degree,
    koreanLevel,
    languages: splitValues(s.languages),
    skillsLabel: skillText ? skillsLabel(skillText) : null,
    skills: splitValues(skillText),
    workYears: s.workYears ? s.workYears + '년' : null
  };
}

function buildResume(raw, profileInput) {
  const doc = docOf(raw);
  const groups = new Map();
  for (const s of sentencesOf(doc).filter(isKept)) {
    const title = textOf(s.section) || '경험';
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(s);
  }
  const experiences = [...groups.entries()].map(([title, rows]) => ({
    title,
    period: rows.map(r => textOf(r.period)).find(Boolean) || null,
    role: null,
    highlights: rows.map(r => textOf(r.ko)).filter(Boolean),
    evidenceIds: uniq(rows.flatMap(refsOf))
  })).filter(x => x.highlights.length);
  return { profile: normalizeProfile(profileInput ?? doc.profile), experiences, evidenceIds: uniq(experiences.flatMap(x => x.evidenceIds)) };
}

/* 도구 이름은 글에 그대로 나올 때만 찾는다. 앞뒤에 영문자가 붙으면 다른 낱말로 본다(Java는 JavaScript 안에서 찾지 않는다) */
export function extractTools(text) {
  const s = String(text ?? '');
  if (!s.trim()) return [];
  const out = [];
  for (const tool of TOOL_CATALOG) {
    if (out.includes(tool.label)) continue;
    const hit = tool.keywords.some(k => (ASCII_WORD.test(k) && /[A-Za-z]/.test(k)
      ? new RegExp('(^|[^A-Za-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])', 'i').test(s)
      : s.toLowerCase().includes(k.toLowerCase())));
    if (hit) out.push(tool.label);
  }
  return out;
}

const PART_MAP = { '상황': 'situation', '한 일': 'actions', '결과': 'outcome', '이어지는 점': 'relevance', '직무 연결': 'relevance' };

function buildPortfolio(raw, trackId, sources) {
  const doc = docOf(raw), trackPreset = TRACK_PRESETS[trackId] || TRACK_PRESETS.general;
  const groups = new Map();
  for (const s of sentencesOf(doc).filter(isKept)) {
    const title = textOf(s.section) || '경험';
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(s);
  }
  const cases = [];
  for (const [title, rows] of groups.entries()) {
    const take = key => rows.filter(r => (PART_MAP[textOf(r.part)] || 'actions') === key).map(r => textOf(r.ko)).filter(Boolean);
    const situation = take('situation'), actions = take('actions'), outcome = take('outcome'), relevance = take('relevance');
    if (!situation.length && !actions.length && !outcome.length && !relevance.length) continue;
    const refs = uniq(rows.flatMap(refsOf));
    /* 도구는 학생이 확인한 문장과 그 문장이 근거로 단 F·S 글에서만 찾는다. 공고(P)에만 있는 도구는 넣지 않는다 */
    const sourceText = uniq([
      ...rows.map(r => textOf(r.ko)),
      ...refs.filter(k => /^[FS]/.test(k)).map(k => textOf(sources?.[k]?.text))
    ]).filter(Boolean).join('\n');
    cases.push({
      id: 'case-' + (cases.length + 1),
      title,
      period: null,
      role: null,
      summary: null,
      situation: situation.length ? situation.join(' ') : null,
      actions,
      outcome: outcome.length ? outcome.join(' ') : null,
      relevance: relevance.length ? relevance.join(' ') : null,
      tools: extractTools(sourceText),
      metrics: [],
      artifacts: [],
      evidenceIds: refs,
      domainFields: Object.fromEntries(trackPreset.domainFields.map(f => [f.key, null]))
    });
  }
  return { track: trackId, cases, evidenceIds: uniq(cases.flatMap(c => c.evidenceIds)) };
}

function jobInfo(job) {
  if (typeof job === 'string') { const t = textOf(job); return { company: null, role: t || null, title: t || null, category: null }; }
  if (!isObj(job)) return { company: null, role: null, title: null, category: null };
  const title = textOf(job.title) || textOf(job.role) || null;
  return { company: textOf(job.company) || null, role: title, title, category: textOf(job.category) || textOf(job.jobCategory) || null };
}

/* 기존 /api/documents·agent.write 응답을 통합 스키마 묶음으로 바꾼다. 원문 문장과 근거 번호는 그대로 옮기고, 없는 값은 만들지 않는다 */
export function normalizeLegacyDocs({ job, profile, coverLetter, resume, portfolio } = {}) {
  const info = jobInfo(job), pDoc = docOf(portfolio);
  const trackId = resolveTrack(pDoc.track || info.category || info.role || info.title || info.company || '');
  const cover = buildCoverLetter(coverLetter, info);
  const cv = buildResume(resume, profile ?? docOf(resume).profile);
  const port = buildPortfolio(pDoc, trackId, pDoc.sources);
  return { track: trackId, coverLetter: cover, resume: cv, portfolio: port };
}
