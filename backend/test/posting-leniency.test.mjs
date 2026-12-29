/* 실제 공고 9건을 옮겨 보며 찾은 1순위 문제를 고친 뒤의 동작. 공고 원문은 쓰지 않고, 같은 모양의 가상 값으로 시험한다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadJobs, match, recommend, normVisa, parseKorean, COLUMNS, OPTIONAL_COLUMNS } from '../src/jobs.js';
import { fakeAI } from '../src/ai.js';
import { exampleJobs, students, startApp, DAY } from './helper.js';

const base = { 번호: 'r1', 회사: '가상회사', 직무: '무역 사무', '직무 분야': '사무·인사', '원문 링크': 'https://example.com/r1', '확인 날짜': DAY };
const csv = (row, extra = []) => { const head = [...COLUMNS, ...extra]; return head.join(',') + '\n' + head.map(c => `"${{ ...base, ...row }[c] || ''}"`).join(','); };
const one = (row, extra) => { const r = loadJobs(csv(row, extra)); assert.deepEqual(r.problems, []); assert.equal(r.jobs.length, 1); return { job: r.jobs[0], warnings: r.warnings }; };
const vi = { ...students[0].student, visa: 'D-10', topik: 4, kiip: 0, languages: ['베트남어'], wantedJobs: ['사무·인사'] };

test('비자 세부 코드와 붙여 쓴 코드는 큰 갈래로 맞춰 읽고, 그 줄을 빼지 않는다', () => {
  assert.equal(normVisa('E-7-1'), 'E-7'); assert.equal(normVisa('F-2-R'), 'F-2'); assert.equal(normVisa('d10'), 'D-10'); assert.equal(normVisa('귀화자'), null);
  const { job, warnings } = one({ 비자: 'D-10, E-7-1, F-2, F-2-R, F-4-R' });
  assert.deepEqual(job.visas, ['D-10', 'E-7', 'F-2', 'F-4']); assert.equal(job.moreVisas, false);
  assert.ok(warnings.some(w => w.includes('"E-7-1"') && w.includes('E-7')));
});
test('읽지 못한 비자 값은 알려 주고, 다른 비자도 있는 것으로 보아 막지 않고 물어본다', () => {
  const { job, warnings } = one({ 비자: 'F-2, F-5, 귀화자' });
  assert.equal(job.moreVisas, true); assert.ok(warnings.some(w => w.includes('귀화자')));
  const m = match(job, vi, DAY);
  assert.ok(!m.blocked.some(b => b.includes('D-10'))); assert.ok(m.ask.some(a => a.includes('D-10 비자도')));
});
test('목록에 없는 비자 갈래(E-9, H-2)도 읽는다. 학생 비자가 없으면 그대로 막는다', () => {
  const { job } = one({ 비자: 'H-2, F-2, F-4' });
  assert.deepEqual(job.visas, ['H-2', 'F-2', 'F-4']); assert.ok(match(job, vi, DAY).blocked.includes('공고에 D-10 표시가 없음'));
});
test('"국적 제한"을 다른 비자와 섞으면 여전히 그 줄을 뺀다', () => assert.match(loadJobs(csv({ 비자: 'D-10, 국적 제한' })).problems[0], /혼자 적습니다/));

test('목록에 없는 언어는 알려만 준다. 필수 언어면 막고, 우대 언어면 부족한 점으로 보인다', () => {
  const a = one({ '우대 언어': '일본어, 스페인어' });
  assert.ok(a.warnings.some(w => w.includes('스페인어'))); assert.deepEqual(a.job.preferredLanguages, ['일본어', '스페인어']);
  const b = one({ '필수 언어': '태국어' });
  assert.ok(match(b.job, vi, DAY).blocked.includes('태국어 필요'));
});

test('국적 칸은 없어도 된다. 예시 표와 칸이 더 붙은 표도 그대로 읽는다', () => {
  assert.deepEqual(OPTIONAL_COLUMNS, ['필수 국적', '우대 국적']);
  const { jobs, problems } = exampleJobs(); assert.deepEqual(problems, []); assert.ok(jobs.every(j => !('requiredNationalities' in j) && !('preferredNationalities' in j)));
  const { job } = one({ '근무 요일·시간': '월~금 09:00~18:00', '채용 절차': '서류, 면접' }, ['근무 요일·시간', '채용 절차']);
  assert.equal(job.id, 'r1');
});
test('필수 국적: 맞으면 좋은 점, 다르면 막고 "조금만 더"에도 넣지 않음, 국적을 안 골랐으면 물어본다', () => {
  const { job } = one({ 비자: 'D-10, E-7', '필수 국적': '베트남' }, ['필수 국적']);
  assert.deepEqual(job.requiredNationalities, ['베트남']);
  assert.ok(match(job, { ...vi, nationality: '베트남' }, DAY).good.includes('국적 조건: 베트남'));
  const mn = { ...vi, nationality: '몽골' };
  assert.ok(match(job, mn, DAY).blocked.includes('국적 조건(베트남)에 맞지 않음'));
  const r = recommend([job], mn, DAY); assert.equal(r.fit, 0); assert.equal(r.near.length, 0);
  const m = match(job, { ...vi, nationality: '' }, DAY); assert.equal(m.blocked.length, 0); assert.ok(m.ask.some(a => a.includes('국적 조건(베트남)')));
});
test('우대 국적은 맞을 때만 좋은 점이고, 다르면 감점하지 않는다', () => {
  const { job } = one({ 비자: 'D-10', '우대 국적': '네팔, 스리랑카' }, ['우대 국적']);
  assert.ok(match(job, { ...vi, nationality: '네팔' }, DAY).good.includes('우대 국적: 네팔'));
  const m = match(job, { ...vi, nationality: '베트남' }, DAY); assert.ok(!m.good.some(g => g.includes('우대 국적'))); assert.ok(!m.lacking.some(l => l.includes('국적')));
});

test('한국어: TOPIK과 사회통합프로그램 단계 중 하나만 맞아도 된다', () => {
  assert.deepEqual(parseKorean('TOPIK 4급 또는 사회통합프로그램 4단계 이상'), { text: 'TOPIK 4급 또는 사회통합프로그램 4단계 이상', topik: 4, kiip: 4, level: null, guessed: false });
  const { job } = one({ 한국어: 'TOPIK 4급 또는 사회통합프로그램 4단계' });
  assert.ok(match(job, { ...vi, topik: 3, kiip: 4 }, DAY).good.includes('TOPIK 4급 또는 사회통합프로그램 4단계 조건에 맞음'));
  assert.ok(match(job, { ...vi, topik: 3, kiip: 3 }, DAY).blocked.includes('TOPIK 4급 또는 사회통합프로그램 4단계 필요'));
  assert.ok(match(one({ 한국어: 'KIIP 3단계' }).job, { ...vi, topik: 0, kiip: 3 }, DAY).good.includes('사회통합프로그램 3단계 조건에 맞음'));
});
test('한국어: 말로 적힌 조건은 줄을 빼지 않고 수준을 짐작해 비교한다 [가정]', () => {
  const a = one({ 한국어: '한국어 소통 가능' });
  assert.ok(a.warnings.some(w => w.includes('"일상" 수준으로 짐작'))); assert.equal(parseKorean('한국어 소통 가능').guessed, true);
  assert.ok(match(a.job, { ...vi, topik: 3 }, DAY).good.includes('한국어 "한국어 소통 가능" 수준에 맞을 것으로 봄'));
  const b = one({ 한국어: '원활한 한국어 의사소통' });
  const m = match(b.job, { ...vi, topik: 4 }, DAY);
  assert.equal(m.blocked.length, 0); assert.ok(m.lacking.some(l => l.includes('원활한 한국어 의사소통')));
});
test('한국어: 수준을 알 수 없는 말은 알려 주고 회사에 물어볼 것으로 보낸다', () => {
  const { job, warnings } = one({ 한국어: '중급' });
  assert.ok(warnings.some(w => w.includes('"중급"') && w.includes('물어볼')));
  assert.ok(match(job, vi, DAY).ask.includes('공고의 한국어 조건 "중급"은(는) 어느 정도를 말하나요?'));
});
test('정해 둔 말과 TOPIK 표기는 전처럼 읽는다', () => {
  assert.deepEqual(parseKorean('일상'), { text: '일상', topik: 0, kiip: null, level: '일상', guessed: false });
  assert.equal(parseKorean('TOPIK 4급').topik, 4); assert.equal(parseKorean(''), null);
});

test('학생의 국적과 사회통합프로그램 단계를 받고, 국적은 AI로 보내지 않는다', async () => {
  const sent = [], app = await startApp({ ai: (t, x, s) => { sent.push(x.system + x.user); return fakeAI(t, x, s); } });
  try {
    const st = { ...students[0].student, nationality: '우즈베키스탄', kiip: 4 };
    assert.equal((await app.call('/api/jobs/recommend', { student: st })).status, 200);
    const qa = [{ kind: 'basic', question: 'q', answer: 'Tôi làm thêm ở quán cà phê.' }, { kind: 'basic', question: 'q', answer: 'Tôi giải thích thực đơn.' }];
    assert.equal((await app.call('/api/interview/next', { consent: true, student: st, qa })).status, 200);
    assert.ok(sent.length >= 1); assert.ok(!sent.join().includes('우즈베키스탄'));
    for (const bad of [{ nationality: '없는나라' }, { kiip: 6 }, { kiip: '4' }]) assert.equal((await app.call('/api/jobs/recommend', { student: { ...st, ...bad } })).status, 400, JSON.stringify(bad));
    const o = (await app.call('/api/options')).body; assert.ok(o.nationalities.includes('베트남')); assert.equal(o.kiipMax, 5);
  } finally { await app.close(); }
});
test('사회통합프로그램 단계는 학생 조건 근거 끝에 붙어, 이전 조건 번호는 그대로다', async () => {
  const { buildSources, checkSentence } = await import('../src/evidence.js');
  const st = { major: '경영학', degree: '4년제 졸업', topik: 4, kiip: 4, languages: ['베트남어'], skills: '엑셀', workYears: 2 };
  const src = buildSources(st);
  assert.equal(src.S3.text, '한국어: TOPIK 4급'); assert.equal(src.S7.text, '사회통합프로그램: 4단계');
  assert.equal(checkSentence({ ko: '사회통합프로그램 4단계를 마쳤습니다.', kind: 'fact', refs: ['S7'] }, src).status, 'ok');
  assert.equal(checkSentence({ ko: '사회통합프로그램 5단계를 마쳤습니다.', kind: 'fact', refs: ['S7'] }, src).status, 'bad');
});

/* 붙여 넣은 공고: 표와 같은 규칙을 글에서 찾는다. 공고는 모두 가상 문장이다 */
test('붙여 넣은 공고: TOPIK 또는 사회통합프로그램은 둘 중 하나만 맞아도 경고하지 않는다', async () => {
  const { postingWarnings } = await import('../src/jobs.js');
  const t = '자격 요건\nTOPIK 4급 또는 사회통합프로그램 4단계 이상';
  assert.deepEqual(postingWarnings(t, { ...vi, topik: 3, kiip: 4 }), []);
  assert.deepEqual(postingWarnings(t, { ...vi, topik: 4, kiip: 0 }), []);
  assert.deepEqual(postingWarnings(t, { ...vi, topik: 3, kiip: 3 }), ['공고는 TOPIK 4급 또는 사회통합프로그램 4단계 이상을 요구합니다. 지금은 TOPIK 3급, 사회통합프로그램 3단계입니다.']);
  assert.deepEqual(postingWarnings('TOPIK 또는 KIIP 4급 이상', { ...vi, topik: 0, kiip: 4 }), [], '숫자를 함께 쓴 표기');
  assert.deepEqual(postingWarnings('사회통합프로그램 3단계 이상 수료자', { ...vi, topik: 6, kiip: 2 }).length, 1, 'TOPIK이 높아도 사회통합프로그램만 적힌 줄은 그 단계를 본다');
  assert.deepEqual(postingWarnings('사회통합프로그램 5단계 우대', { ...vi, kiip: 0 }), [], '우대는 조건이 아니다');
});
test('붙여 넣은 공고: 한국어를 말로 적은 줄은 같은 낱말로 짐작하고, 낮을 때만 알린다', async () => {
  const { postingWarnings } = await import('../src/jobs.js');
  const t = '업무 설명\n원활한 한국어 의사소통 필요';
  const w = postingWarnings(t, { ...vi, topik: 3 });
  assert.equal(w.length, 1); assert.match(w[0], /원활한 한국어 의사소통 필요/); assert.match(w[0], /TOPIK 5급 정도로 짐작/);
  assert.deepEqual(postingWarnings(t, { ...vi, topik: 5 }), []);
  assert.deepEqual(postingWarnings('한국어 가능자 우대', { ...vi, topik: 0 }), [], '우대 줄은 보지 않는다');
  assert.deepEqual(postingWarnings('한국어 소통 가능\nTOPIK 2급 이상', { ...vi, topik: 2 }), [], 'TOPIK이 적혀 있으면 그것만 본다');
  assert.deepEqual(postingWarnings('한국어 교육을 제공합니다', { ...vi, topik: 0 }), [], '수준을 뜻하는 말이 없으면 만들지 않는다');
});
test('붙여 넣은 공고: 국적 조건은 글에 나라 이름과 "만·한정·필수"가 함께 있을 때만 본다', async () => {
  const { postingWarnings } = await import('../src/jobs.js');
  const t = '베트남 국적자만 지원 가능합니다';
  assert.deepEqual(postingWarnings(t, { ...vi, nationality: '베트남' }), []);
  assert.deepEqual(postingWarnings(t, { ...vi, nationality: '몽골' }), ['공고는 베트남 국적만 받는다고 적었습니다. 내 국적(몽골)으로 지원할 수 있는지 먼저 확인하세요.']);
  assert.deepEqual(postingWarnings(t, { ...vi, nationality: '' }), ['공고에 국적 조건(베트남)이 있습니다. 내 국적이 해당되는지 확인하세요.']);
  assert.deepEqual(postingWarnings('인도네시아 국적만', { ...vi, nationality: '인도' }).length, 1, '인도네시아를 인도로 읽지 않는다');
  for (const free of ['국적 무관', '네팔, 스리랑카 국적 우대', '베트남 고객 응대', '베트남어 가능자']) assert.deepEqual(postingWarnings(free, { ...vi, nationality: '몽골' }), [], free);
  assert.equal(postingWarnings('대한민국 국적을 가진 자', vi).length, 1);
  assert.deepEqual(postingWarnings('대한민국 국적이 아닌 외국인 대상', vi), []);
});
test('붙여 넣은 공고 확인 주소는 국적과 사회통합프로그램 단계를 받아 비교한다', async () => {
  const app = await startApp();
  try {
    const r = await app.call('/api/postings/check', { student: { ...students[0].student, nationality: '몽골', kiip: 4, topik: 3 }, text: '가상 무역회사 사무원\n베트남 국적자만 지원 가능\nTOPIK 4급 또는 사회통합프로그램 4단계 이상' });
    assert.equal(r.status, 200); assert.deepEqual(r.body.warnings, ['공고는 베트남 국적만 받는다고 적었습니다. 내 국적(몽골)으로 지원할 수 있는지 먼저 확인하세요.']);
  } finally { await app.close(); }
});
