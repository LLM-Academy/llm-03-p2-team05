/* 대화의 '이전' 버튼 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepBack } from '../src/questions.js';

const q = (answer, more = {}) => ({ kind: 'basic', question: 'q', answer, posting: '', ...more });
const S = (qa, more = {}) => ({ qa, facts: [], draft: '', ...more });

test('앞 질문을 다시 열고 그 답을 입력칸에 넣는다', () => {
  const r = stepBack(S([q('하나'), q('둘'), q('')]));
  assert.deepEqual(r.qa.map(x => x.answer), ['하나', '']);
  assert.equal(r.draft, '둘');
  assert.equal(r.screen, undefined);
});
test('첫 질문이면 질문을 지우지 않고 조건으로 간다', () => {
  const r = stepBack(S([q('')]));
  assert.equal(r.screen, 'profile');
  assert.equal(r.qa, undefined);
});
test('질문이 끝난 뒤에는 마지막 답을 다시 연다', () => {
  const r = stepBack(S([q('하나'), q('둘')], { talkDone: true }));
  assert.equal(r.qa.length, 2);
  assert.equal(r.draft, '둘');
  assert.equal(r.talkDone, false);
});
test('공고의 첫 질문이면 공고로, 둘째 질문이면 공고 첫 질문으로 간다', () => {
  const p = a => q(a, { kind: 'posting', posting: 'j1' });
  const first = stepBack(S([q('하나'), p('')]));
  assert.equal(first.screen, 'jobs');
  assert.deepEqual(first.qa.map(x => x.answer), ['하나']);
  const second = stepBack(S([q('하나'), p('공고 답'), p('')]));
  assert.equal(second.draft, '공고 답');
  assert.equal(second.asking, true);
});
test("'더 말하기'로 연 질문은 닫고 전 상태로 돌아간다", () => {
  const qa = [q('하나'), q('', { extra: true })];
  assert.equal(stepBack(S(qa)).talkDone, true);
  assert.equal(stepBack(S(qa, { facts: [{}] })).screen, 'experience');
});
