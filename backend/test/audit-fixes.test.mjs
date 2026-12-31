/* 2026-12-29 명세서 감사에서 찾은 문제 5개의 회귀 테스트 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fakeAI } from '../src/ai.js';
import { run } from '../scripts/eval.mjs';
import { buildSources, refsForClaim } from '../src/evidence.js';
import { startApp, students } from './helper.js';

const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };
const { student } = students[0], posting = { id: 'ex01' };

test('1. npm run eval은 예시 공고를 오래된 공고로 빼지 않는다(2027-01-12에 돌려도 추천이 나온다)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const { card } = await run(['--out', dir], { env: {}, ai: fakeAI, log() {}, now: new Date('2027-01-12T03:00:00Z') });
  assert.ok(card.personas.every(r => r.match.rank), JSON.stringify(card.personas.map(r => [r.id, r.match])));
});

test('2. "내 경험과 이어지는 점" 문장도 숫자와 직함을 근거와 대조한다', async () => {
  const facts = [{ id: 'F1', answer: 1, ko: '카페에서 1년 동안 주문을 받았습니다.', native: '', quote: 'q' }];
  for (const [ko, shown] of [['카페에서 3년 일한 경험이 이어집니다.', false], ['카페 매니저 경험이 이어집니다.', false], ['카페에서 1년 동안 주문을 받은 경험이 이어집니다.', true]]) {
    const ai = (t, x, s) => t === 'link' ? { results: x.input.jobs.map(j => ({ id: j.id, ko, native: '', refs: ['F1'] })) } : fakeAI(t, x, s);
    await using({ ai }, async app => {
      const r = (await app.call('/api/jobs/recommend', { consent: true, student, facts })).body;
      assert.equal(r.link, 'done'); assert.equal(r.jobs.every(j => !!j.link), shown, ko);
    })();
  }
});

test('3. 근거 번호 없이 온 문장의 숫자는 경험 하나 안에서 찾고, 조건의 숫자는 그 조건을 말할 때만 쓴다', async () => {
  const me = { ...student, workYears: 2, topik: 4 }, facts = [{ id: 'F1', answer: 1, ko: '카페에서 1년 동안 일했습니다.', native: '', quote: 'q' }, { id: 'F2', answer: 2, ko: '하루에 손님 30명을 상담했습니다.', native: '', quote: 'q' }];
  const src = buildSources(me, facts);
  assert.deepEqual(refsForClaim('카페에서 1년 동안 일했습니다.', src), ['F1']);
  assert.deepEqual(refsForClaim('회사에서 2년 동안 일했습니다.', src), ['S6', 'F1', 'F2']);
  await using({}, async app => {
    const check = async ko => (await app.call('/api/documents/verify', { consent: true, student: me, facts, posting, sentences: [{ ko, kind: 'fact', refs: [] }] })).body.sentences[0];
    assert.equal((await check('카페에서 2년 동안 일했습니다.')).status, 'bad', '회사 경력 2년을 빌려 쓰면 안 된다');
    assert.equal((await check('회사에서 2년 동안 일했습니다.')).status, 'ok');
    assert.equal((await check('TOPIK 4급을 땄습니다.')).status, 'ok');
    const mixed = await check('카페에서 1년 동안 하루 30명을 상담했습니다.');
    assert.equal(mixed.status, 'bad', '두 경험의 숫자를 섞으면 안 된다'); assert.match(mixed.reason, /숫자/);
    assert.equal((await check('카페에서 1년 동안 일했습니다.')).status, 'ok');
  })();
});

test('4. 긴 사례 제목의 문장도 고칠 수 있고, 60자가 넘는 제목은 "경험 1"로 바꾼다', async () => {
  const facts = [{ id: 'F1', answer: 1, ko: '카페에서 주문을 받았습니다.', native: '', quote: 'q' }];
  await using({}, async app => assert.equal((await app.call('/api/documents/verify', { consent: true, student, facts, posting, sentences: [{ section: '가'.repeat(150), ko: '주문을 받았습니다.', kind: 'fact', refs: ['F1'] }] })).status, 200))();
  const ai = (t, x, s) => t === 'portfolio' ? { cases: [{ title: '카페 주문 응대 '.repeat(8), sentences: [{ part: '한 일', ko: '주문을 받았습니다.', native: '', kind: 'fact', refs: ['F1'] }] }] } : fakeAI(t, x, s);
  await using({ ai }, async app => assert.equal((await app.call('/api/documents', { consent: true, type: 'portfolio', student, facts, posting })).body.sentences[0].section, '경험 1'))();
});

test('5. 공고 질문 단계에서도 고른 언어로 묻고, 고르지 않았으면 답변 언어를 따라간다', async () => {
  const qa = [{ kind: 'basic', question: 'q', answer: 'Tôi bán hàng.', posting: '' }, { kind: 'posting', question: 'q', answer: 'I helped customers in English.', posting: 'ex01' }];
  for (const done of [false, true]) {
    const ai = (t, x, s) => t === 'posting' ? { done, lang: 'en', about: '고객 응대', question: done ? '' : 'Have you explained products?', question_ko: '제품을 설명해 본 적이 있나요?' } : fakeAI(t, x, s);
    await using({ ai }, async app => {
      const go = async language => (await app.call('/api/interview/next', { consent: true, student: { ...student, language }, qa, posting })).body.question;
      const none = await go(''), en = await go('en'), vi = await go('vi');
      assert.equal(none.lang, 'en'); assert.equal(en.lang, 'en'); assert.equal(vi.lang, 'vi', '영어로 답했어도 고른 베트남어로 묻는다');
      if (done) { assert.equal(vi.kind, 'why'); assert.match(vi.text, /^Vì sao bạn muốn/); assert.match(none.text, /^Why do you want/); }
    })();
  }
});
