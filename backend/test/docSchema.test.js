import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACK_IDS, JOB_TRACK_IDS, TRACK_PRESETS, BLOCK_IDS, STANDARD_HEADINGS, TOOL_CATALOG,
  resolveTrack, validateDocBundle, normalizeLegacyDocs, normalizeProfile, extractTools, paragraphsOf
} from '../src/docSchema.js';
import { CATEGORIES } from '../src/options.js';
import { startApp, students, exampleJobs } from './helper.js';

const EXPECT = { 마케팅: 'marketing', '사무·인사': 'office', '판매·상담': 'sales', '통역': 'interpretation', IT: 'it', '기술·설계': 'engineering', '생산': 'production', '교육': 'education' };
const job = { id: 'ex01', company: '가상해운대화장품', title: '해외 마케팅 신입', category: '마케팅' };
const fact = (id, ko) => ({ id, ko, native: '', quote: ko, answer: 1 });

/* 기존 /api/documents 응답 모양의 예시 (fake AI와 같은 모양) */
const legacyLetter = {
  type: 'letter',
  sentences: [
    { section: '지원 동기', ko: '이 일을 하고 싶어 지원했습니다.', native: '', kind: 'fact', refs: ['F7', 'P1'], status: 'ok', reason: '' },
    { section: '지원 동기', ko: '공고에 적힌 업무를 배우고 싶습니다.', native: '', kind: 'wish', refs: ['P2'], status: 'ask', reason: '말한 적 없는 생각입니다.' },
    { section: '관련 경험', ko: '경험에서 맡은 일을 끝까지 했습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'ok', reason: '' },
    { section: '관련 경험', ko: '행사 전체를 총괄했습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'bad', reason: '근거에 없는 직함' },
    { section: '관련 경험', ko: '매출을 30% 높였습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'bad', reason: '근거에 없는 숫자' },
    { section: '관련 경험', ko: '맡은 일을 끝까지 한 경험을 공고의 업무에 살리고 싶습니다.', native: '', kind: 'wish', refs: ['F1', 'P1'], status: 'ok', reason: '' },
    { section: '입사 후 할 일', ko: '제 경험을 살려 고객에게 쉽게 설명하겠습니다.', native: '', kind: 'wish', refs: ['F1', 'P1'], status: 'ok', reason: '' }
  ],
  sources: { F1: { label: '내 답변 1', text: 'Excel로 정리했습니다.' }, P1: { label: '공고', text: '가상해운대화장품 해외 마케팅 신입' } }
};
const legacyResume = {
  type: 'resume',
  sentences: [
    { section: '서면 카페 아르바이트', ko: '베트남 관광객에게 메뉴를 베트남어로 설명', native: '', kind: 'fact', refs: ['F1'], period: '5개월', status: 'ok', reason: '' },
    { section: '서면 카페 아르바이트', ko: '매장 계산 업무', native: '', kind: 'fact', refs: ['F2'], period: '', status: 'ok', reason: '' },
    { section: '학생 동아리 웹사이트 조별 과제', ko: '로그인 폼 제작', native: '', kind: 'fact', refs: ['F3'], period: '', status: 'ask', reason: '직접 확인' }
  ],
  profile: [
    { label: '학력', value: '경영학 · 4년제 졸업' },
    { label: '한국어', value: 'TOPIK 4급' },
    { label: '언어', value: '베트남어' },
    { label: '사용 기술', value: 'Excel, Canva' }
  ],
  sources: { F1: { label: '내 답변 1', text: '카페에서 5개월 일했어요.' } }
};
const legacyPortfolio = {
  type: 'portfolio',
  sentences: [
    { section: '카페 주문 응대', part: '상황', ko: '서면 카페에서 아르바이트를 했습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'ok', reason: '' },
    { section: '카페 주문 응대', part: '한 일', ko: 'Excel로 주문 내역을 정리했습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'ok', reason: '' },
    { section: '카페 주문 응대', part: '한 일', ko: '외국인 손님에게 메뉴를 설명했습니다.', native: '', kind: 'fact', refs: ['F2'], status: 'ok', reason: '' },
    { section: '카페 주문 응대', part: '결과', ko: '팀장으로 프로젝트를 이끌었습니다.', native: '', kind: 'fact', refs: ['F1'], status: 'bad', reason: '근거에 없는 직함' },
    { section: '카페 주문 응대', part: '이어지는 점', ko: '이 경험을 공고의 고객 응대 업무에 살리고 싶습니다.', native: '', kind: 'wish', refs: ['F1', 'P1'], status: 'ok', reason: '' },
    { section: '동아리 웹사이트', part: '한 일', ko: 'Instagram 홍보 계정을 운영했습니다.', native: '', kind: 'fact', refs: ['F3'], status: 'ok', reason: '' }
  ],
  sources: {
    F1: { label: '내 답변 1', text: '카페에서 일했어요.' },
    P1: { label: '공고', text: 'CAD 도면 경험 우대' }
  }
};
const legacyBundle = { job, profile: legacyResume.profile, coverLetter: legacyLetter, resume: legacyResume, portfolio: legacyPortfolio };

/* ---------- TRACK_PRESETS ---------- */
test('TRACK_PRESETS: 8개 직무 + general, jobCategory는 기존 CATEGORIES와 글자 그대로 같다', () => {
  assert.deepEqual(JOB_TRACK_IDS, ['it', 'marketing', 'sales', 'office', 'interpretation', 'engineering', 'production', 'education']);
  assert.deepEqual(TRACK_IDS, [...JOB_TRACK_IDS, 'general']);
  assert.equal(TRACK_IDS.length, 9);
  const mapped = JOB_TRACK_IDS.map(id => TRACK_PRESETS[id].jobCategory).sort();
  assert.deepEqual(mapped, [...CATEGORIES].sort());
  assert.equal(TRACK_PRESETS.general.jobCategory, '');
  for (const id of TRACK_IDS) {
    const p = TRACK_PRESETS[id];
    assert.equal(p.id, id);
    assert.ok(p.label && p.label.length > 0, id);
    assert.ok(Array.isArray(p.aliases), id);
    const keys = p.domainFields.map(f => f.key);
    assert.equal(new Set(keys).size, keys.length, id + ' domainFields key 중복');
    for (const f of p.domainFields) assert.ok(f.key && f.label, id);
    assert.equal(new Set(p.displayPriority).size, p.displayPriority.length, id + ' displayPriority 중복');
    for (const b of p.displayPriority) assert.ok(BLOCK_IDS.includes(b), id + ' 알 수 없는 블록 ' + b);
    assert.deepEqual([...p.displayPriority].sort(), [...BLOCK_IDS].sort(), id + ' 모든 블록을 한 번씩 정해야 한다');
  }
  assert.equal(TRACK_PRESETS.general.domainFields.length, 0);
  assert.equal(new Set(TRACK_PRESETS.it.domainFields.map(f => f.key)).has('stack'), true);
  assert.equal(new Set(TRACK_PRESETS.marketing.domainFields.map(f => f.key)).has('channel'), true);
  assert.ok(TOOL_CATALOG.length > 10);
});

/* ---------- resolveTrack ---------- */
test('resolveTrack: 직무 분야 8개, 트랙 id, 직무 이름, 공고 객체를 모두 트랙 id로 바꾼다', () => {
  for (const [cat, id] of Object.entries(EXPECT)) {
    assert.equal(resolveTrack(cat), id, cat);
    assert.equal(resolveTrack(id), id, id);
    assert.equal(resolveTrack(TRACK_PRESETS[id].label), id, TRACK_PRESETS[id].label);
    assert.equal(resolveTrack({ category: cat, title: '무관한 제목' }), id, cat + ' object');
  }
  assert.equal(resolveTrack('웹 개발자'), 'it');
  assert.equal(resolveTrack('해외 마케팅 신입'), 'marketing');
  assert.equal(resolveTrack('면세점 판매'), 'sales');
  assert.equal(resolveTrack('관광 안내 통역'), 'interpretation');
  assert.equal(resolveTrack('기계 설계원'), 'engineering');
  assert.equal(resolveTrack('품질 검사원'), 'production');
  assert.equal(resolveTrack('무역 사무원'), 'office');
  assert.equal(resolveTrack('방과후 초등 교사'), 'education');
  for (const bad of ['', '   ', null, undefined, '우주비행사', {}, { category: '알 수 없음' }, 42]) assert.equal(resolveTrack(bad), 'general', String(bad));
  /* 영문 약어는 낱말로만 본다: 'IT'는 'with'나 'editing' 안에서 찾지 않는다 */
  assert.equal(resolveTrack('content editing'), 'general');
  assert.equal(resolveTrack('IT 지원'), 'it');
});

test('resolveTrack: 예시 공고 11건은 모두 자기 직무 분야의 트랙으로 간다', () => {
  const jobs = exampleJobs().jobs;
  assert.ok(jobs.length >= 11);
  for (const j of jobs) assert.equal(resolveTrack(j), EXPECT[j.category], j.id + ' ' + j.title);
});

/* ---------- validateDocBundle ---------- */
test('validateDocBundle: normalizeLegacyDocs 결과는 통과하고, 잘못된 묶음은 이유를 남긴다', () => {
  const bundle = normalizeLegacyDocs(legacyBundle);
  assert.deepEqual(validateDocBundle(bundle), { valid: true, errors: [] });

  const mutate = (fn) => { const b = structuredClone(bundle); fn(b); return validateDocBundle(b); };
  const hasErr = (r, re) => { assert.equal(r.valid, false, 'valid가 false여야 한다'); assert.ok(r.errors.some(e => re.test(e)), r.errors.join(' | ')); };

  hasErr(validateDocBundle(null), /객체/);
  hasErr(mutate(b => { b.track = 'design'; }), /track: 알 수 없는 직무 트랙/);
  hasErr(mutate(b => { delete b.track; }), /track: 알 수 없는 직무 트랙/);
  hasErr(mutate(b => { delete b.coverLetter; }), /coverLetter: 객체/);
  hasErr(mutate(b => { delete b.resume; }), /resume: 객체/);
  hasErr(mutate(b => { delete b.portfolio; }), /portfolio: 객체/);
  hasErr(mutate(b => { delete b.coverLetter.evidenceIds; }), /coverLetter: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { b.coverLetter.evidenceIds = 'F1'; }), /coverLetter\.evidenceIds: 문자열 배열/);
  hasErr(mutate(b => { delete b.coverLetter.sections[0].evidenceIds; }), /coverLetter\.sections\[0\]: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { delete b.resume.evidenceIds; }), /resume: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { delete b.resume.experiences[0].evidenceIds; }), /resume\.experiences\[0\]: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { delete b.portfolio.evidenceIds; }), /portfolio: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { delete b.portfolio.cases[0].evidenceIds; }), /portfolio\.cases\[0\]: evidenceIds 배열이 없습니다/);
  hasErr(mutate(b => { b.coverLetter.company = 7; }), /coverLetter\.company/);
  hasErr(mutate(b => { b.coverLetter.sections = 'x'; }), /coverLetter\.sections: 배열/);
  hasErr(mutate(b => { b.coverLetter.sections[0].paragraphs = [1]; }), /paragraphs: 문자열 배열/);
  hasErr(mutate(b => { b.resume.profile.photoSlot = 'yes'; }), /photoSlot: true 또는 false/);
  hasErr(mutate(b => { b.resume.profile.languages = 'vi'; }), /languages: 문자열 배열/);
  hasErr(mutate(b => { b.resume.experiences[0].highlights = 'x'; }), /highlights: 문자열 배열/);
  hasErr(mutate(b => { b.resume.experiences[0].period = 5; }), /period: 문자열 또는 null/);
  hasErr(mutate(b => { b.portfolio.track = 'unknown'; }), /portfolio\.track: 알 수 없는 직무 트랙/);
  hasErr(mutate(b => { b.portfolio.track = 'sales'; }), /portfolio\.track: 최상위 track/);
  hasErr(mutate(b => { b.portfolio.cases[0].metrics = ['30%']; }), /metrics\[0\]/);
  hasErr(mutate(b => { b.portfolio.cases[0].artifacts = [{ label: '링크' }]; }), /artifacts\[0\]/);
  hasErr(mutate(b => { b.portfolio.cases[0].domainFields.unknownField = 'x'; }), /domainFields\.unknownField: marketing 트랙에 없는 칸/);
  hasErr(mutate(b => { b.portfolio.cases[0].domainFields.channel = 3; }), /domainFields\.channel: null, 문자열/);
  hasErr(mutate(b => { b.portfolio.cases[0].extra = 'x'; }), /portfolio\.cases\[0\]\.extra: 스키마에 없는 칸/);
  /* 빈 배열과 null은 허용한다 */
  const empty = mutate(b => { b.portfolio.cases[0].actions = []; b.portfolio.cases[0].outcome = null; b.portfolio.cases[0].tools = []; b.portfolio.cases[0].metrics = []; b.portfolio.cases[0].artifacts = []; });
  assert.deepEqual(empty, { valid: true, errors: [] });
});

/* ---------- normalizeLegacyDocs: 자기소개서 ---------- */
test('자기소개서: 승인된 문장만 3개 기본 부분으로 옮기고, 문단으로 묶으며, 근거 번호를 그대로 지킨다', () => {
  const b = normalizeLegacyDocs(legacyBundle);
  assert.equal(b.track, 'marketing');
  assert.equal(b.coverLetter.company, '가상해운대화장품');
  assert.equal(b.coverLetter.role, '해외 마케팅 신입');
  assert.deepEqual(b.coverLetter.sections.map(s => s.heading), ['지원 동기', '직무 관련 경험', '입사 후 포부']);
  assert.deepEqual(STANDARD_HEADINGS, ['지원 동기', '직무 관련 경험', '입사 후 포부']);
  assert.deepEqual(b.coverLetter.sections[0], { heading: '지원 동기', paragraphs: ['이 일을 하고 싶어 지원했습니다.'], evidenceIds: ['F7', 'P1'] });
  assert.deepEqual(b.coverLetter.sections[1].paragraphs, ['경험에서 맡은 일을 끝까지 했습니다. 맡은 일을 끝까지 한 경험을 공고의 업무에 살리고 싶습니다.']);
  assert.deepEqual(b.coverLetter.sections[1].evidenceIds, ['F1', 'P1']);
  assert.deepEqual(b.coverLetter.sections[2].paragraphs, ['제 경험을 살려 고객에게 쉽게 설명하겠습니다.']);
  assert.deepEqual(b.coverLetter.evidenceIds, ['F7', 'P1', 'F1']);
  const all = JSON.stringify(b.coverLetter);
  assert.ok(!all.includes('총괄'), '근거 없는 문장은 빠진다');
  assert.ok(!all.includes('30%'), '근거 없는 숫자는 빠진다');
  assert.ok(!all.includes('배우고 싶습니다'), '직접 확인(ask) 문장은 넣지 않는다');
});

test('자기소개서: keep으로 학생이 넣고 뺀 것을 따르고, 회사 문항은 질문 글이 제목이 된다', () => {
  const letter = {
    sentences: [
      { section: '지원 동기', ko: '가', kind: 'fact', refs: ['F1'], status: 'ok', keep: false },
      { section: '지원 동기', ko: '나', kind: 'fact', refs: ['F2'], status: 'ask', keep: true },
      { section: '문항 1', ko: '다', kind: 'fact', refs: ['F3'], status: 'ok' },
      { section: '문항 2', ko: '라', kind: 'fact', refs: ['F3'], status: 'ok' }
    ],
    questions: [{ section: '문항 1', text: '지원한 이유를 적어 주세요.' }, { section: '문항 2', text: '' }]
  };
  const cl = normalizeLegacyDocs({ job, coverLetter: letter }).coverLetter;
  assert.deepEqual(cl.sections.map(s => s.heading), ['지원 동기', '지원한 이유를 적어 주세요.', '문항 2']);
  assert.deepEqual(cl.sections[0].paragraphs, ['나']);
  assert.deepEqual(cl.sections[1].paragraphs, ['다']);
  assert.equal(cl.sections[2].heading, '문항 2');
});

test('paragraphsOf: 빈 줄에서 나누고, 없으면 3문장까지 한 문단으로 묶는다', () => {
  assert.deepEqual(paragraphsOf(['a.', 'b.', 'c.', 'd.']), ['a. b. c.', 'd.']);
  assert.deepEqual(paragraphsOf(['첫 문단.\n\n둘째 문단.']), ['첫 문단.', '둘째 문단.']);
  assert.deepEqual(paragraphsOf([{ ko: '하나.' }, { ko: '' }, { ko: '둘.' }]), ['하나. 둘.']);
});

/* ---------- normalizeLegacyDocs: 이력서 ---------- */
test('이력서: 기존 profile 배열을 그대로 옮기고, 항목 글자는 한 글자도 바꾸지 않는다', () => {
  const b = normalizeLegacyDocs(legacyBundle);
  assert.deepEqual(b.resume.profile, { photoSlot: true, degree: '경영학 · 4년제 졸업', koreanLevel: 'TOPIK 4급', languages: ['베트남어'], skillsLabel: '사용 기술', skills: ['Excel', 'Canva'], workYears: null });
  assert.deepEqual(b.resume.experiences, [
    { title: '서면 카페 아르바이트', period: '5개월', role: null, highlights: ['베트남 관광객에게 메뉴를 베트남어로 설명', '매장 계산 업무'], evidenceIds: ['F1', 'F2'] }
  ]);
  assert.deepEqual(b.resume.evidenceIds, ['F1', 'F2']);
  /* 묶음 둘째 항목에 적힌 기간은 첫 항목 기간을 덮지 않는다 */
  const two = normalizeLegacyDocs({ job, resume: { sentences: [
    { section: '카페 일', ko: '주문 받기', refs: ['F1'], period: '5개월', status: 'ok' },
    { section: '카페 일', ko: '계산하기', refs: ['F2'], period: '2025년 3월', status: 'ok' }
  ] } }).resume;
  assert.equal(two.experiences[0].period, '5개월');
  assert.ok(!JSON.stringify(two).includes('2025'), '근거에 없는 기간을 만들지 않는다');
});

test('normalizeProfile: 학생 조건 객체의 skillsLabel은 기존 evidence.skillsLabel 규칙을 그대로 쓴다', () => {
  const p1 = normalizeProfile({ major: '경영학', degree: '4년제 졸업', topik: 4, kiip: 2, languages: ['베트남어', '영어'], skills: '컴퓨터활용능력 2급' });
  assert.deepEqual(p1, { photoSlot: true, degree: '경영학 · 4년제 졸업', koreanLevel: 'TOPIK 4급, 사회통합프로그램 2단계', languages: ['베트남어', '영어'], skillsLabel: '자격과 도구', skills: ['컴퓨터활용능력 2급'], workYears: null });
  const p2 = normalizeProfile({ major: '경영학', degree: '4년제 졸업', workYears: 2, skills: 'Excel, Photoshop' });
  assert.equal(p2.skillsLabel, '사용 기술');
  assert.deepEqual(p2.skills, ['Excel', 'Photoshop']);
  assert.equal(p2.workYears, '2년');
  assert.deepEqual(normalizeProfile(undefined), { photoSlot: true, degree: null, koreanLevel: null, languages: [], skillsLabel: null, skills: [], workYears: null });
});

/* ---------- normalizeLegacyDocs: 포트폴리오 ---------- */
test('포트폴리오: 사례 제목을 한 번만 쓰고, 상황·한 일·결과·직무 연결을 나눠 담으며, 없는 결과는 null로 둔다', () => {
  const b = normalizeLegacyDocs(legacyBundle);
  assert.equal(b.portfolio.track, 'marketing');
  assert.equal(b.portfolio.cases.length, 2);
  const [c1, c2] = b.portfolio.cases;
  assert.equal(c1.id, 'case-1');
  assert.equal(c1.title, '카페 주문 응대');
  assert.equal(c1.situation, '서면 카페에서 아르바이트를 했습니다.');
  assert.deepEqual(c1.actions, ['Excel로 주문 내역을 정리했습니다.', '외국인 손님에게 메뉴를 설명했습니다.']);
  assert.equal(c1.outcome, null, '승인된 결과 문장이 없으면 null이어야 한다. 지어내지 않는다');
  assert.equal(c1.relevance, '이 경험을 공고의 고객 응대 업무에 살리고 싶습니다.');
  assert.deepEqual(c1.evidenceIds, ['F1', 'F2', 'P1']);
  assert.deepEqual(c1.period, null);
  assert.deepEqual(c1.role, null);
  assert.deepEqual(c1.summary, null);
  assert.deepEqual(c1.tools, ['Excel']);
  assert.ok(!JSON.stringify(c1).includes('팀장'), '근거 없는 결과 문장은 빠진다');
  assert.ok(!JSON.stringify(c1).includes('CAD'), '공고(P)에만 있는 도구는 tools에 넣지 않는다');
  assert.deepEqual(b.portfolio.cases[1].tools, ['Instagram']);
  assert.deepEqual(b.portfolio.cases[1].situation, null);
  assert.deepEqual(b.portfolio.cases[1].actions, ['Instagram 홍보 계정을 운영했습니다.']);
  assert.deepEqual(b.portfolio.cases[1].outcome, null);
  assert.deepEqual(b.portfolio.cases[1].relevance, null);
  assert.deepEqual(b.portfolio.cases[1].evidenceIds, ['F3']);
  assert.deepEqual(b.portfolio.evidenceIds, ['F1', 'F2', 'P1', 'F3']);
  for (const c of b.portfolio.cases) {
    assert.deepEqual(c.metrics, [], '숫자 지표를 지어내지 않는다');
    assert.deepEqual(c.artifacts, [], '결과물 링크를 지어내지 않는다');
    assert.deepEqual(Object.keys(c.domainFields), TRACK_PRESETS.marketing.domainFields.map(f => f.key));
    assert.ok(Object.values(c.domainFields).every(v => v === null), 'domainFields는 빈 칸(scaffold)으로 시작한다');
  }
});

test('포트폴리오: 숫자·결과·도구는 원문에 있을 때만 옮긴다 (지어낸 값 0개)', () => {
  const b = normalizeLegacyDocs(legacyBundle);
  const source = [legacyLetter, legacyResume, legacyPortfolio].flatMap(d => d.sentences).filter(s => s.status === 'ok').map(s => s.ko).join(' ');
  const digits = str => (String(str).match(/\d+(?:[.,]\d+)*/g) || []);
  const outDigits = digits(JSON.stringify([b.coverLetter.sections.map(s => s.paragraphs), b.resume.experiences.map(e => e.highlights), b.portfolio.cases.map(c => [c.situation, c.actions, c.outcome, c.relevance])]));
  for (const d of outDigits) assert.ok(source.includes(d), '원문에 없는 숫자 ' + d);
  assert.equal(outDigits.length, 0, '이 예시 원문에는 숫자가 없다');
  /* 결과가 승인된 문장으로 있을 때만 outcome이 채워진다 */
  const withOutcome = structuredClone(legacyPortfolio);
  withOutcome.sentences.push({ section: '카페 주문 응대', part: '결과', ko: '하루에 손님 30명을 응대했습니다.', native: '', kind: 'fact', refs: ['F4'], status: 'ok', reason: '' });
  const c = normalizeLegacyDocs({ job, portfolio: withOutcome }).portfolio.cases[0];
  assert.equal(c.outcome, '하루에 손님 30명을 응대했습니다.');
  assert.ok(c.evidenceIds.includes('F4'));
});

test('extractTools: 글에 그대로 나온 도구만 찾고, Java를 JavaScript 안에서 찾지 않는다', () => {
  assert.deepEqual(extractTools('Excel과 Canva로 정리하고 Instagram에 올렸습니다.'), ['Excel', 'Canva', 'Instagram']);
  assert.deepEqual(extractTools('JavaScript와 React로 만들었습니다.'), ['JavaScript', 'React']);
  assert.deepEqual(extractTools('Java로 만들었습니다.'), ['Java']);
  assert.deepEqual(extractTools('editing, with, item'), []);
  assert.deepEqual(extractTools(''), []);
});

test('트랙 판정: 공고가 없으면 general, domainFields는 빈 객체다', () => {
  const b = normalizeLegacyDocs({ portfolio: legacyPortfolio });
  assert.equal(b.track, 'general');
  assert.equal(b.portfolio.track, 'general');
  assert.equal(b.coverLetter.company, null);
  assert.equal(b.coverLetter.role, null);
  assert.deepEqual(b.portfolio.cases[0].domainFields, {});
  assert.deepEqual(validateDocBundle(b), { valid: true, errors: [] });
});

/* ---------- 실제 서버 응답(fake AI)과 이어 붙이기 ---------- */
test('실제 /api/documents 응답 3종을 normalizeLegacyDocs로 바꾸면 검증을 통과하고 문장이 그대로 남는다', async () => {
  const app = await startApp();
  try {
    const { student } = students[0], posting = { id: 'ex01' };
    const facts = (await app.call('/api/facts', { consent: true, student, qa: [{ kind: 'basic', question: 'q', answer: 'Tôi đã bán 120 phần ở lễ hội.' }] })).body.facts.map(({ found, ...f }) => f);
    const jobObj = exampleJobs().jobs.find(j => j.id === 'ex01');
    const letter = (await app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting, main: ['F1'] })).body;
    const resume = (await app.call('/api/documents', { consent: true, type: 'resume', student, facts, posting, main: ['F1'] })).body;
    const portfolio = (await app.call('/api/documents', { consent: true, type: 'portfolio', student, facts, posting, main: ['F1'] })).body;

    const bundle = normalizeLegacyDocs({ job: jobObj, profile: resume.profile, coverLetter: letter, resume, portfolio });
    const checked = validateDocBundle(bundle);
    assert.deepEqual(checked, { valid: true, errors: [] });
    assert.equal(bundle.track, 'marketing');
    /* 승인된 문장 글자가 그대로 보존된다 */
    const okTexts = doc => doc.sentences.filter(s => s.status === 'ok').map(s => s.ko);
    for (const s of okTexts(letter)) assert.ok(JSON.stringify(bundle.coverLetter).includes(s), '자기소개서 문장 ' + s);
    for (const s of okTexts(resume)) assert.ok(JSON.stringify(bundle.resume).includes(s), '이력서 문장 ' + s);
    for (const s of okTexts(portfolio)) assert.ok(JSON.stringify(bundle.portfolio).includes(s), '포트폴리오 문장 ' + s);
    /* 근거 번호가 -1개도 사라지지 않는다 */
    const refsOf = doc => [...new Set(doc.sentences.filter(s => s.status === 'ok').flatMap(s => s.refs))];
    assert.deepEqual(bundle.coverLetter.evidenceIds, refsOf(letter));
    assert.deepEqual(bundle.resume.evidenceIds, refsOf(resume));
    assert.deepEqual(bundle.portfolio.evidenceIds, refsOf(portfolio));

    /* GET /api/doc-schema: 화면이 같은 프리셋을 받는다 */
    const sc = (await app.call('/api/doc-schema')).body;
    assert.deepEqual(sc.trackIds, TRACK_IDS);
    assert.deepEqual(sc.presets.marketing, TRACK_PRESETS.marketing);
    assert.deepEqual(sc.blockIds, BLOCK_IDS);
    assert.ok(sc.tools.some(t => t.label === 'Excel'));
  } finally { await app.close(); }
});
