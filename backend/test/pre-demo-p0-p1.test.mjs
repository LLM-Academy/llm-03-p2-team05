import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, students } from './helper.js';
import { fakeAI, withDailyLimit, withIPLimit, readCount, requestMeta, clientIP, AIError } from '../src/ai.js';
import { makeAgent } from '../src/agent.js';

const { student } = students[0];
const qa = [{ kind: 'basic', question: 'q', answer: 'Tôi bán 120 phần.' }];
const facts = [{ id: 'F1', answer: 1, ko: '120인분을 팔았습니다.', native: 'x', quote: 'bán 120 phần' }];

test('AI_DAILY_LIMIT=0은 "기본값으로 떨어지지" 않고 AI를 한 번도 부르지 않는다', async () => {
  assert.equal(readCount('0', 500), 0);
  assert.equal(readCount('200', 500), 200);
  assert.equal(readCount('', 500), 500);
  assert.equal(readCount(undefined, 500), 500);
  assert.equal(readCount('-1', 500), null);
  assert.equal(readCount('abc', 500), null);
  assert.equal(readCount('1.5', 500), null);
  const never = withDailyLimit(fakeAI, 0, () => '2026-12-29');
  assert.throws(() => never(), { code: 'ai_limit' });
  const app = await startApp({ ai: never });
  try {
    const r = await app.call('/api/facts', { consent: true, student, qa });
    assert.equal(r.status, 429); assert.equal(r.body.error.code, 'ai_limit');
  } finally { await app.close(); }
});

test('같은 IP에서 1분·하루 횟수를 넘으면 거절하고, 다른 IP는 그대로 쓸 수 있다', async () => {
  let t = new Date(2026, 11, 29, 10, 0, 10).getTime();
  const ai = withIPLimit(fakeAI, { perMin: 2, perDay: 3, now: () => t });
  const call = ip => requestMeta.run({ ip }, async () => { try { await ai('question', { input: { qa: [] } }); return 'ok'; } catch (e) { return e.code; } });
  assert.deepEqual([await call('a'), await call('a'), await call('a')], ['ok', 'ok', 'ai_limit'], '분당 2번 뒤 3번째는 거절');
  t += 60_000;
  assert.deepEqual([await call('a'), await call('a')], ['ok', 'ai_limit'], '다음 분에는 1번 더 되고, 하루 3번을 채워 거절');
  assert.equal(await call('b'), 'ok', '다른 IP는 영향받지 않는다');
  t += 24 * 60 * 60 * 1000;
  assert.equal(await call('a'), 'ok', '다음 날에는 다시 된다');
});

test('IP 제한에 걸린 요청은 서버 전체의 하루 한도를 쓰지 않는다 (X-Forwarded-For 첫 IP 기준)', async () => {
  const t = new Date(2026, 11, 29, 10, 0, 10).getTime();
  const ai = withIPLimit(withDailyLimit(fakeAI, 2, () => '2026-12-29'), { perMin: 1, perDay: 10, now: () => t }), logs = [];
  const app = await startApp({ ai, log: m => logs.push(String(m)) });
  const go = ip => app.call('/api/facts', { consent: true, student, qa }, { 'x-forwarded-for': ip });
  try {
    assert.equal((await go('203.0.113.7, 10.0.0.1')).status, 200);
    const blocked = await go('203.0.113.7, 10.0.0.2');
    assert.equal(blocked.status, 429); assert.equal(blocked.body.error.code, 'ai_limit');
    assert.equal((await go('203.0.113.7')).status, 429);
    /* 거절된 요청이 하루 한도(2)를 먹었다면 여기서 429가 난다 */
    assert.equal((await go('203.0.113.8, 10.0.0.1')).status, 200);
    /* 서버 기록에 IP를 남기지 않는다 */
    assert.ok(logs.some(l => l.includes('같은 IP 1분 제한')) && !logs.join('\n').includes('203.0.113'));
  } finally { await app.close(); }
  assert.equal(clientIP({ 'x-forwarded-for': ' 203.0.113.7 , 10.0.0.1' }, { remoteAddress: '10.0.0.9' }), '203.0.113.7');
  assert.equal(clientIP({}, { remoteAddress: '::ffff:127.0.0.1' }), '127.0.0.1');
  assert.equal(clientIP({}, {}), 'unknown');
  /* Cloudflare가 적은 주소를 먼저 쓴다 */
  assert.equal(clientIP({ 'cf-connecting-ip': '198.51.100.4', 'x-forwarded-for': '203.0.113.9' }, {}), '198.51.100.4');
  assert.equal(clientIP({ 'cf-connecting-ip': 'abc', 'x-forwarded-for': '203.0.113.9' }, {}), '203.0.113.9');
});

test('모르는 AIError 코드가 와도 서버가 죽지 않고 500으로 돌려준다', async () => {
  const app = await startApp({ ai: async () => { throw new AIError('logic_limit', '알 수 없는 몇 가지'); } });
  try {
    const r = await app.call('/api/facts', { consent: true, student, qa });
    assert.equal(r.status, 500); assert.equal(r.body.error.code, 'server_error'); assert.ok(r.body.error.message);
    assert.equal((await app.call('/api/health')).body.ok, true, '서버는 계속 돈다');
    assert.equal((await app.call('/api/jobs/recommend', { consent: true, student, facts })).status, 200, 'AI를 부르지 않는 길은 그대로 된다');
  } finally { await app.close(); }
});

test('되묻기 지시문은 부산 장면을 자연스럽게 묻고, 부산과 상관없으면 억지로 넣지 않는다', async () => {
  const calls = [], ai = (t, x, s) => { calls.push({ t, system: x.system }); return fakeAI(t, x, s); };
  const agent = makeAgent(ai), first = { kind: 'basic', question: 'q', answer: '카페에서 일했어요.' };
  await agent.nextQuestion({ student: { ...student, language: 'ko' }, qa: [first, { kind: 'basic', question: '그때 어떤 일을 맡았나요?', answer: '주문을 받았어요.' }] });
  const question = calls.find(c => c.t === 'question').system;
  assert.match(question, /부산의 구체적인 장면/); assert.match(question, /억지로 넣지 않는다/);
  calls.length = 0;
  await agent.nextQuestion({ student, qa: [first], posting: { key: 'ex01', text: '해운대 매장 판매 담당' } });
  const posting = calls.find(c => c.t === 'posting').system;
  assert.match(posting, /부산의 구체적인 장면/); assert.match(posting, /억지로 끼워 넣지 않는다/);
  assert.match(posting, /직접 어떻게 했는지나 결과가 빠졌으면/, '기존 지시는 그대로 남는다');
});
