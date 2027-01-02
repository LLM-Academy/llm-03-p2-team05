/* 이력서에서 학생이 실제로 한 일이 기간 때문에 빠지던 문제와, 모국어로 적은 전공이 그대로 들어가던 문제. 학생과 공고는 모두 가상이다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { koWord, makeAgent, yearOf } from '../src/agent.js';
import { fakeAI } from '../src/ai.js';
import { students } from './helper.js';

const student = { ...students[0].student, major: 'Quản trị kinh doanh', skills: '' };
const facts = [{ id: 'F1', answer: 1, ko: '화장품 가게에서 8개월 동안 아르바이트를 했습니다.', native: '', quote: 'q' }, { id: 'F2', answer: 1, ko: '손님이 쉽게 고를 수 있게 베트남어로 제품 설명판을 썼습니다.', native: '', quote: 'q' }, { id: 'F3', answer: 1, ko: '베트남어로 제품을 상담했습니다.', native: '', quote: 'q' }];
const posting = { key: 'x1', text: '가상 회사 해외 마케팅' };
const group = { title: '화장품 가게 아르바이트', period: '8개월', refs: ['F1'], items: [{ ko: '베트남어 제품 설명판 작성', native: '', refs: ['F2'] }, { ko: '베트남어로 제품 상담', native: '', refs: ['F3'] }] };
/* judge(문장)이 참이면 근거에 없다고 답하는 대조 AI */
const withAI = (judge, resume = {}) => { const seen = [], systems = []; return { seen, systems, agent: makeAgent(async (task, x, s) => {
  if (task === 'resume') { systems.push(x.system); return { groups: [group], major_ko: '', skills_ko: '', ...resume }; }
  if (task === 'verify') { seen.push(x.user); return { results: x.input.sentences.map(({ i, ko }) => ({ i, ok: !judge(ko), opinion: false, problem: judge(ko) ? '없음' : '', problem_native: '' })) }; }
  return fakeAI(task, x, s);
}) }; };
const write = a => a.write({ type: 'resume', student, facts, posting });
const row = r => r.sentences.map(s => [s.ko, s.status, s.period]);

test('기간은 항목에 붙이지 않고 묶음의 말로 따로 대조한다', async () => {
  /* 한 가지 일만 8개월 했다고 읽히면 근거 없음으로 보는 AI */
  const { seen, agent } = withAI(ko => /작성.*8개월/.test(ko)), r = await write(agent);
  assert.deepEqual(row(r), [['베트남어 제품 설명판 작성', 'ok', '8개월'], ['베트남어로 제품 상담', 'ok', '']]);
  assert.match(seen[0], /화장품 가게 아르바이트 \(기간: 8개월\)/); assert.equal(seen.length, 1, 'AI를 더 부르지 않는다');
  assert.deepEqual(r.sentences[0].refs, ['F2', 'F1', 'F3'], '기간의 근거도 보여 준다');
  assert.ok(r.sentences.every(s => !('group' in s)) && r.sentences.length === 2, '따로 대조한 기간은 문장으로 나가지 않는다');
});
test('첫 항목이 빠져도 기간은 다음 항목에 남고, 기간이 근거에 없으면 기간만 비운다', async () => {
  assert.deepEqual(row(await write(withAI(ko => /설명판/.test(ko)).agent)), [['베트남어 제품 설명판 작성', 'bad', ''], ['베트남어로 제품 상담', 'ok', '8개월']]);
  assert.deepEqual(row(await write(withAI(ko => /기간/.test(ko)).agent)), [['베트남어 제품 설명판 작성', 'ok', ''], ['베트남어로 제품 상담', 'ok', '']]);
});
test('다시 확인할 때 학생이 적은 기간 때문에 근거가 좁아지지 않는다', async () => {
  const { seen, agent } = withAI(() => false), ask = (ko, period) => agent.verifySentences({ student, facts, posting, sentences: [{ section: 's', ko, kind: 'fact', refs: [], period }] });
  assert.equal((await ask('베트남어 제품 설명판 작성', '8개월')).sentences[0].status, 'ok'); assert.match(seen[0], /제품 설명판을 썼습니다/);
  assert.equal((await ask('베트남어 제품 설명판 작성', '2026년 3월부터 5개월')).sentences[0].status, 'ok');
  assert.equal((await ask('9개월 동안 제품 설명판 작성', '')).sentences[0].status, 'bad', '문장에 적은 숫자는 그대로 대조한다');
});
test('모국어로 적은 전공은 한국어로 바꿔 넣고, 뜻을 더한 번역은 쓰지 않는다', async () => {
  const { systems, agent } = withAI(() => false, { major_ko: '경영학' }), r = await write(agent);
  assert.equal(r.words.major, '경영학'); assert.match(r.profile[0].value, /^경영학 · /); assert.match(systems[0], /경영학/);
  const ko = withAI(() => false, { major_ko: '무역학' }), same = await ko.agent.write({ type: 'resume', student: { ...student, major: '경영학' }, facts, posting });
  assert.equal(same.words, undefined, '이미 한국어면 바꾸지 않는다'); assert.match(same.profile[0].value, /^경영학 · /);
  assert.equal(koWord('Business', '경영학 석사'), ''); assert.equal(koWord('IELTS 6.0', 'IELTS 7.0 점수'), ''); assert.equal(koWord('Bằng lái xe', '운전면허, 지게차 면허'), '');
  assert.equal(koWord('Quản trị kinh doanh', 'Business'), ''); assert.equal(koWord('工商管理', '경영학'), '경영학'); assert.equal(koWord('', '경영학'), ''); assert.equal(koWord(undefined, undefined), '');
});
test('이력서 기간의 "작년"은 연도로 바꾼다', async () => {
  const of = p => yearOf(p, '2027-01-02');
  assert.deepEqual(['작년, 3개월', '재작년 여름', '올해 3월부터', '지난해 2학기', '지지난해', '6개월, 주 2일', '작년(2026년)', ''].map(of), ['2026년, 3개월', '2025년 여름', '2027년 3월부터', '2026년 2학기', '2025년', '6개월, 주 2일', '작년(2026년)', '']);
  const { agent } = withAI(() => false, { groups: [{ ...group, period: '작년' }] }), said = [{ ...facts[0], ko: '작년에 화장품 가게에서 8개월 동안 아르바이트를 했습니다.' }, ...facts.slice(1)];
  assert.equal((await agent.write({ type: 'resume', student, facts: said, posting }, undefined, '2027-01-02')).sentences[0].period, '2026년');
});
test('자기소개서에 쓴 전공 이름을 돌려줘 이력서와 같게 한다', async () => {
  const letter = (ko, major_ko, major = student.major) => makeAgent(async (task, x, s) => (task === 'letter' ? { major_ko, sections: [{ title: '관련 경험', sentences: [{ ko, native: '', kind: 'fact', refs: ['S1'] }] }] } : fakeAI(task, x, s))).write({ type: 'letter', student: { ...student, major }, facts, posting });
  assert.deepEqual((await letter('전공은 정보기술입니다.', '정보기술')).words, { major: '정보기술' });
  assert.equal((await letter('전공은 정보기술학입니다.', '정보기술')).words, undefined, '글과 다른 이름은 쓰지 않는다');
  assert.equal((await letter('전공은 경영학입니다.', '경영학', '경영학')).words, undefined, '이미 한국어면 바꾸지 않는다');
});
