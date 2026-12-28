import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSources, checkSentence, mask, privateInfo, quoteFound } from '../src/evidence.js';
import { students } from './helper.js';

const src = buildSources(students[0].student, [{ id: 'F1', answer: 1, ko: '하루에 120인분을 팔았습니다.', native: 'bán 120 phần', quote: 'bán hết 120 phần' }], '마케팅 신입\n매출 30% 성장');
const check = (ko, refs, kind = 'fact') => checkSentence({ ko, refs, kind }, src).status;
test('문장마다 근거를 검사한다', () => {
  assert.equal(check('120인분을 팔았습니다.', ['F1']), 'ok');
  assert.equal(check('열심히 했습니다.', []), 'bad');
  assert.equal(check('팔았습니다.', ['F1', 'F9']), 'bad');
  assert.equal(check('매출을 30% 높였습니다.', ['F1']), 'bad');
  assert.equal(check('매출이 30% 성장했습니다.', ['P2']), 'bad');
  assert.equal(check('이 일을 배우고 싶습니다.', ['P1'], 'wish'), 'ask');
  assert.equal(check('판매했습니다.', ['toString']), 'bad');
});
test('개인정보를 찾고 공고의 연락처를 지운다', () => {
  assert.equal(privateInfo('제 번호는 010 1234 5678'), '전화번호'); assert.equal(privateInfo('990101-5123456'), '외국인등록번호'); assert.equal(privateInfo('a@b.com'), '이메일');
  assert.equal(privateInfo('하루에 120인분, 2025-2026년'), '');
  assert.ok(!/\d{4}|@/.test(mask('문의 051-123-4567, hr@example.com')));
});
test('인용이 답변에 있는지 확인한다', () => { assert.ok(quoteFound('Bán hết 120 phần', 'Chúng tôi bán hết 120 phần.')); assert.ok(!quoteFound('200 phần', 'bán hết 120 phần')); assert.ok(!quoteFound('.', 'a.')); });
