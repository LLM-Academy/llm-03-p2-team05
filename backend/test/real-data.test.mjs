/* 실제 공고 조사본(backend/data/real-busan-jobs-2026-12-30.csv)이 그대로 들어와도 읽히는지 확인한다.
   실제 공고는 칸마다 표기가 자유롭다("영업 (일반영업)", "학력무관 (졸업 예정자 지원 가능)", "2027-01-14 (인크루트 공고 기준...)" 등).
   줄이 빠지거나 undefined가 생기지 않고, 팀 표의 값과 화면의 '헷갈리는 표현 풀어 보기'까지 이어지는지 본다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadJobs, parseCSV, parseKorean, match, recommend, isOpen, COLUMNS } from '../src/jobs.js';
import { CATEGORIES, JOB_DEGREES, CAREERS } from '../src/options.js';
import { explainTerms, termsFields, TERM_GROUPS } from '../../frontend/src/jobTerms.js';
import { students } from './helper.js';

const realCsv = fs.readFileSync(new URL('../data/real-busan-jobs-2026-12-30.csv', import.meta.url), 'utf8');
const { jobs, problems, warnings } = loadJobs(realCsv);
const byId = id => jobs.find(j => j.id === id);
const DAY = '2026-12-30';
const REAL_IDS = Array.from({ length: 79 }, (_, i) => 'real' + String(i + 1).padStart(2, '0'));

test('실제 공고 79건이 문제 없이 모두 읽히고, 필수 칸과 상세 칸이 정의된 값으로 들어 있다', () => {
  assert.deepEqual(problems, []);
  assert.equal(jobs.length, 79);
  assert.deepEqual(jobs.map(j => j.id), REAL_IDS);
  const keys = ['id', 'company', 'title', 'category', 'duties', 'area', 'employment', 'degree', 'career', 'korean', 'salary', 'deadline', 'url', 'checkedOn',
    'documents', 'visas', 'moreVisas', 'requiredLanguages', 'preferredLanguages', 'benefits', 'process', 'workDays', 'workType', 'requirements', 'preferences'];
  for (const j of jobs) {
    for (const k of keys) {
      assert.ok(k in j, `${j.id}: ${k} 칸이 없습니다`);
      assert.notEqual(j[k], undefined, `${j.id}: ${k}가 undefined입니다`);
    }
    for (const k of ['id', 'company', 'title', 'category', 'duties', 'salary', 'employment', 'url', 'checkedOn']) assert.ok(typeof j[k] === 'string' && j[k].length > 0, `${j.id}: ${k}`);
    for (const k of ['area', 'degree', 'career', 'korean', 'deadline', 'documents', 'benefits', 'process', 'workDays', 'workType', 'requirements', 'preferences']) assert.ok(j[k] === null || typeof j[k] === 'string', `${j.id}: ${k}`);
    assert.ok(CATEGORIES.includes(j.category), `${j.id}: 직무 분야 ${j.category}`);
    assert.ok(j.degree === null || JOB_DEGREES.includes(j.degree), `${j.id}: 학력 ${j.degree}`);
    assert.ok(j.career === null || CAREERS.includes(j.career), `${j.id}: 경력 ${j.career}`);
    assert.ok(j.deadline === null || j.deadline === '상시' || /^\d{4}-\d{2}-\d{2}$/.test(j.deadline), `${j.id}: 마감일 ${j.deadline}`);
    for (const k of ['requiredLanguages', 'preferredLanguages', 'visas']) assert.ok(Array.isArray(j[k]), `${j.id}: ${k}`);
    assert.ok(typeof j.moreVisas === 'boolean', `${j.id}: moreVisas`);
  }
});

test('실제 공고의 자유로운 표기를 팀 표의 값으로 옮긴다', () => {
  const a = byId('real01');
  assert.equal(a.category, '사무·인사', '"사무·총무, 마케팅·광고" → 앞에 적힌 갈래');
  assert.equal(a.degree, '고졸', '4년제·2/3년제·고등학교 모두 되면 가장 낮은 학력');
  assert.equal(a.benefits, '4대보험, 식사·식대 제공');
  assert.equal(a.workDays, '월~금 09:00~17:00');
  assert.equal(a.process, null, '빈 칸은 null');
  assert.equal(a.deadline, '2027-02-09');
  assert.deepEqual(a.requiredLanguages, ['베트남어'], '"한국어, 베트남어"에서 한국어는 한국어 칸에서 따로 본다');
  assert.match(a.employment, /인턴직/);
  assert.match(a.salary, /최저시급/);

  const b = byId('real02');
  assert.equal(b.category, '통역');
  assert.equal(b.degree, '무관');
  assert.equal(b.career, '무관');
  assert.equal(b.deadline, '2027-01-14', '뒤에 붙은 설명은 떼고 날짜만 읽는다');
  assert.match(b.employment, /정규직 전환/);

  assert.equal(byId('real03').category, '판매·상담', '"영업 (일반영업)"');
  assert.match(byId('real03').process, /전화 안내/);
  assert.equal(byId('real04').category, '마케팅', '"마케팅·광고 (시장조사)"');
  assert.equal(byId('real04').degree, '무관', '학력무관이 섞여 있으면 무관');
  assert.equal(byId('real05').category, '사무·인사', '괄호 안 쉼표는 자르지 않는다');
  assert.equal(byId('real07').category, '생산');
  assert.equal(byId('real07').career, '신입');
  assert.equal(byId('real08').category, '교육');
  assert.deepEqual(byId('real08').requiredLanguages, ['영어'], '"영어 (Fluent)" → 영어');
  assert.equal(byId('real08').moreVisas, true, '"비자 상관없음"은 읽지 못했지만 다른 비자도 있는 것으로 본다');
  assert.match(byId('real08').documents, /얼굴 사진/);
  assert.equal(byId('real09').deadline, '2026-12-31');
  assert.equal(byId('real10').category, '생산', '"생산·기술 (자동제어)"');
  assert.equal(byId('real10').career, '경력', '"경력 3년 이상"');
  assert.equal(byId('real11').category, '사무·인사', '"사무직(...) / 기술직(...)" → 사무직');
  assert.equal(byId('real11').deadline, '2026-05-10');
  assert.equal(byId('real12').category, '판매·상담', '"호텔·관광·MICE"');
  assert.equal(byId('real13').workDays, null);
  assert.equal(byId('real14').benefits, null);
  assert.equal(byId('real15').category, 'IT');
  assert.equal(byId('real15').deadline, '2026-12-08', '"조기 마감"이면 앞에 적힌 날짜가 실제 마감일');
  assert.deepEqual(byId('real04').visas, ['D-10', 'E-7', 'F-2', 'F-4', 'F-5', 'F-6'], '괄호 설명을 떼고 E-7-1·F-2-R도 큰 갈래로 읽는다');
  assert.ok(warnings.some(w => w.includes('옮겼습니다')), '옮긴 값은 참고로 알려 준다');
});

test('한국어 칸: 빈 값, 자유로운 서술, "TOPIK 4급 이상" 모두 파싱과 추천을 깨지 않는다', () => {
  assert.equal(byId('real04').korean, null);
  assert.equal(parseKorean(byId('real04').korean), null);
  assert.equal(parseKorean('TOPIK 4급 이상').topik, 4);
  assert.deepEqual([parseKorean('TOPIK 4급 이상').kiip, parseKorean('TOPIK 4급 이상').guessed], [null, false]);
  const both = parseKorean('TOPIK 4급 이상 또는 KIIP 4단계 이상(사전평가 81점 이상)');
  assert.deepEqual([both.topik, both.kiip], [4, 4]);
  assert.equal(parseKorean('TOPIK 4급 이상 또는 KIIP 4급 이상 (또는 이에 준하는 한국어 능력)').kiip, 4, 'KIIP 4급도 4단계로 읽는다');
  const guess = parseKorean(byId('real01').korean);
  assert.equal(guess.level, '비즈니스');
  assert.equal(guess.guessed, true);
  const topikJobs = jobs.filter(j => j.korean && parseKorean(j.korean).topik);
  assert.ok(topikJobs.length >= 4, 'TOPIK 급수가 적힌 공고를 읽는다');

  const s = { ...students[0].student, visa: 'D-10', topik: 4, languages: ['베트남어'], wantedJobs: ['마케팅', '사무·인사', '판매·상담', '통역'] };
  for (const j of jobs) assert.doesNotThrow(() => match(j, s, DAY), j.id);
  const r = recommend(jobs, s, DAY);
  assert.equal(r.total, 79);
  assert.ok(r.top.length > 0 && r.top.length <= 3);
  assert.ok(r.top.every(m => !m.blocked.length));
  assert.ok(r.rest.length > 0 && r.rest.every(m => !m.blocked.length), '3개를 넘는 맞는 공고도 나머지로 준다');
  assert.equal(r.top.length + r.rest.length, r.fit, '화면에 보이는 전체 수와 실제로 볼 수 있는 공고 수가 같다');
  assert.equal(new Set([...r.top, ...r.rest].map(m => m.job.id)).size, r.fit, '같은 공고가 두 번 나오지 않는다');
});

test('칸 순서가 바뀌거나 모르는 칸이 더 붙거나 BOM이 있어도 실제 공고를 같은 값으로 읽는다', () => {
  const [head, ...body] = parseCSV(realCsv);
  const order = head.map((_, i) => i).reverse();
  const q = v => '"' + String(v || '').replace(/"/g, '""') + '"';
  const text = '\uFEFF' + [...order.map(i => q(head[i])), q('비고')].join(',') + '\n'
    + body.map(r => [...order.map(i => q(r[i])), q('참고')].join(',')).join('\n');
  const r = loadJobs(text);
  assert.deepEqual(r.problems, []);
  assert.equal(r.jobs.length, 79);
  assert.deepEqual(r.jobs, jobs);
});

test('상세 칸이 없는 예시 표에서는 benefits·process·workDays가 undefined가 아니라 null이다', () => {
  const csv = COLUMNS.join(',') + '\n' + COLUMNS.map(c => `"${{ 번호: 'x1', 회사: '가상', 직무: '사무', '직무 분야': '사무·인사', '원문 링크': 'https://example.com/x1', '확인 날짜': DAY }[c] || ''}"`).join(',');
  const r = loadJobs(csv);
  assert.deepEqual(r.problems, []);
  const j = r.jobs[0];
  for (const k of ['benefits', 'process', 'workDays', 'workType', 'requirements', 'preferences']) {
    assert.ok(k in j, k); assert.equal(j[k], null, k);
  }
});

test('화면의 헷갈리는 표현 풀어 보기가 실제 공고 문구를 집어낸다', () => {
  const shown = (id, group) => (explainTerms(byId(id)).find(g => g.id === group)?.items || []).map(i => i.id);
  assert.ok(shown('real01', 'contract').includes('probation'), '3개월 수습');
  assert.ok(shown('real01', 'insurance').includes('insurance4'), '4대보험');
  assert.ok(shown('real02', 'contract').includes('convert'), '정규직 전환');
  assert.ok(shown('real02', 'insurance').includes('insurance4'), '4대보험');
  assert.ok(shown('real11', 'contract').includes('pay_hourly'), '최저시급 기준 급여');
  assert.ok(shown('real03', 'apply').includes('phone_contact'), '전화 안내');
  assert.ok(shown('real07', 'apply').includes('shift'), '교대');
  assert.ok(shown('real08', 'apply').includes('photo'), '얼굴 사진');

  /* 한 묶음 3개 상한에 밀려 화면에 안 보여도 규칙 자체는 최저시급·면접 후 결정에 맞는다 */
  const rule = (group, id) => TERM_GROUPS.find(g => g.id === group).items.find(i => i.id === id);
  assert.equal(rule('contract', 'pay_rule').test(termsFields(byId('real01'))), true, '최저시급·면접 후 결정');

  for (const j of jobs) {
    const groups = explainTerms(j);
    assert.ok(groups.length <= 3, j.id);
    for (const g of groups) {
      assert.ok(g.items.length <= 3, `${j.id} ${g.id}`);
      for (const it of g.items) for (const l of ['ko', 'vi', 'zh', 'en']) assert.ok(typeof it[l] === 'string' && it[l].trim(), `${j.id} ${it.id} ${l}`);
    }
  }
});

test('2026-12-31 기준으로 거르면 모집 중 74건만 남고, 마감된 연습용 5건은 빠진다', () => {
  const r = loadJobs(realCsv, { openOnly: true, day: '2026-12-31' });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.jobs.map(j => j.id), ['real01', 'real02', 'real03', 'real04', 'real05', 'real06', 'real07', 'real08', 'real09', 'real10', 'real16', 'real17', 'real18', 'real19', 'real20', ...REAL_IDS.slice(20)]);
  assert.deepEqual(r.excluded, ['real11', 'real12', 'real13', 'real14', 'real15']);
  assert.equal(byId('real09').deadline, '2026-12-31', '마감일 당일은 아직 모집 중으로 본다');

  /* 날짜가 바뀌면 그날 기준으로 다시 거른다 */
  const next = loadJobs(realCsv, { openOnly: true, day: '2027-01-01' });
  assert.ok(!next.jobs.some(j => j.id === 'real09'), '마감일 다음 날부터는 빠진다');
  assert.equal(next.jobs.length, 73);
  assert.equal(loadJobs(realCsv, { openOnly: true, day: '2027-01-08' }).jobs.length, 72, 'real10(2027-01-07)도 다음 날부터 빠진다');
  assert.deepEqual(loadJobs(realCsv, { openOnly: true, day: '2027-02-22' }).jobs.map(j => j.id), ['real16', 'real17', 'real21', 'real25', 'real29', 'real34', 'real36', 'real55', 'real56', 'real76'], '2027-02-21이 지나면 마감일이 없거나(real16, real17, real56, real76) 상시(real21, real55)이거나 2월 27~28일까지인 공고만 남는다. 날짜가 없는 공고는 확인 날짜가 오래되면 추천에서 숨는다');

  /* 거르지 않으면 예전처럼 79건 그대로다 */
  assert.equal(loadJobs(realCsv).jobs.length, 79);
  assert.equal(loadJobs(realCsv).excluded, undefined);

  /* 채용되면 닫히는 공고 14건: 걸린 날짜가 있으면 그날까지만 보여 주되, 정해진 마감일이 아니라고 표시한다 */
  const filling = jobs.filter(j => j.untilFilled);
  assert.deepEqual(filling.map(j => j.id), ['real16', 'real17', 'real25', 'real29', 'real32', 'real33', 'real36', 'real37', 'real42', 'real44', 'real45', 'real46', 'real56', 'real76']);
  assert.deepEqual(filling.filter(j => !j.deadline).map(j => j.id), ['real16', 'real17', 'real56', 'real76']);
  assert.equal(byId('real25').deadline, '2027-02-27');

  assert.equal(isOpen({ deadline: '상시' }, '2099-01-01'), true, '상시 채용은 날짜가 지나도 남는다');
  assert.equal(isOpen({ deadline: null }, '2099-01-01'), true, '마감일이 비어 있으면 거르지 않는다');
  assert.equal(isOpen({ deadline: '2026-12-31' }, '2026-12-31'), true);
  assert.equal(isOpen({ deadline: '2026-12-31' }, '2027-01-01'), false);
});

test('D-10 베트남 학생과 시연 학생이 발표 날(2027-01-08)에도 공고를 충분히 받는다', () => {
  const day = '2027-01-08', open = loadJobs(realCsv, { openOnly: true, day }).jobs, stale = { recheck: 30, hide: 45 };
  const base = { nationality: '베트남', visa: 'D-10', topik: 4, kiip: null, degree: '4년제 졸업 예정', major: '경영정보학', languages: ['베트남어', '영어'], workYears: 0 };
  assert.ok(recommend(open, { ...base, languages: ['베트남어'], wantedJobs: CATEGORIES }, day, stale).fit >= 6);
  const ids = wantedJobs => recommend(open, { ...base, wantedJobs }, day, stale).top.map(m => m.job.id);
  assert.equal(ids(['마케팅', 'IT'])[0], 'real17', '마케팅과 IT를 함께 고르면 시연 공고 씨넷이 맨 앞에 나온다');
  assert.ok(ids(['마케팅']).includes('real16'), '마케팅만 고르면 시연 공고 픽쓰가 첫 3개 안에 나온다');
  assert.equal(ids(['IT'])[0], 'real17', 'IT만 고르면 씨넷이 맨 앞에 나온다');
  /* 어느 직무 분야를 골라도 추천이 비지 않는다 */
  for (const c of CATEGORIES) assert.ok(recommend(open, { ...base, wantedJobs: [c] }, day, stale).fit >= 2, c);
});

test('국적이 정해진 공고는 다른 나라 학생에게 추천하지 않고, 국적을 고르지 않은 학생에게는 물어보게 한다', () => {
  assert.deepEqual(jobs.filter(j => j.requiredNationalities).map(j => [j.id, j.requiredNationalities]), [['real01', ['베트남']], ['real04', ['네팔', '스리랑카']]]);
  const base = { visa: 'D-10', topik: 6, kiip: null, degree: '4년제 졸업', major: '무역학', languages: ['베트남어', '영어'], workYears: 0, wantedJobs: CATEGORIES };
  const why = (id, nationality) => match(byId(id), { ...base, nationality }, '2027-01-05').blocked;
  assert.deepEqual(why('real04', '네팔'), []);
  assert.match(why('real04', '베트남')[0], /국적/);
  assert.deepEqual(why('real01', '베트남'), []);
  assert.match(why('real01', '중국')[0], /국적/);
  const open = loadJobs(realCsv, { openOnly: true, day: '2027-01-05' }).jobs;
  for (const nationality of ['베트남', '중국', '몽골']) {
    const r = recommend(open, { ...base, nationality, wantedJobs: ['마케팅'] }, '2027-01-05');
    assert.ok(![...r.top.map(m => m.job.id), ...r.near.map(m => m.job.id)].includes('real04'), nationality + ' 학생에게 네팔·스리랑카 공고가 보이지 않는다');
  }
  const none = match(byId('real04'), { ...base, nationality: null }, '2027-01-05');
  assert.deepEqual(none.blocked, []);
  assert.ok(none.ask.some(x => /국적/.test(x)));
});

test('마케팅·사무·판매·통역 공고가 발표 날에도 30건이 넘고, 비자가 적혀 있지 않으면 막지 않고 회사에 물어보게 한다', () => {
  const day = '2027-01-08', open = loadJobs(realCsv, { openOnly: true, day }).jobs;
  const main = open.filter(j => ['마케팅', '사무·인사', '판매·상담', '통역'].includes(j.category));
  assert.ok(main.length >= 30, '네 분야 ' + main.length + '건');
  const s = { nationality: '베트남', visa: 'D-10', topik: 6, kiip: null, degree: '4년제 졸업', major: '무역학', languages: ['베트남어', '중국어', '영어', '일본어', '러시아어'], workYears: 0, wantedJobs: CATEGORIES };
  for (const j of open.filter(x => !x.visas.length && !x.moreVisas)) {
    const m = match(j, s, day);
    assert.ok(!m.blocked.some(x => /비자/.test(x)), j.id);
    /* 화면(jobparts.jsx의 asksVisa)이 이 문장으로 '비자는 회사에 물어보기' 표시를 붙인다 */
    assert.ok(m.ask.includes('D-10 비자도 지원할 수 있나요?'), j.id);
  }
});
