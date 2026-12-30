import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSources, checkSentence, mask, privateInfo, quoteFound, titles } from '../src/evidence.js';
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

test('직함은 낱말 안에서만 찾는다: "시간과 장소"를 과장으로 잘못 읽지 않는다', () => {
  assert.deepEqual(titles('행사 일정을 정리하고 참가자에게 시간과 장소를 안내했습니다.'), []);
  assert.deepEqual(titles('주차장에서 손님을 안내했습니다.'), []);
  assert.deepEqual(titles('대리석 카운터를 닦았습니다.'), []);
  assert.deepEqual(titles('마케팅 과장으로 일하며 팀을 이끌었습니다.'), ['과장']);
  assert.deepEqual(titles('동아리 팀장으로 활동했습니다.'), ['팀장']);
  assert.deepEqual(titles('영업부장님과 대리님, 실장님, 차장님을 도왔습니다.'), ['부장', '대리', '실장', '차장']);
});

test('"시간과 장소"를 과장으로 잘못 걸러 내지 않고, 근거 없는 진짜 과장은 그대로 걸러 낸다', () => {
  const s = buildSources(students[0].student, [
    { id: 'F1', answer: 1, ko: '행사 일정을 정리하고 참가자에게 시간과 장소를 안내했습니다.', native: '', quote: 'q' },
    { id: 'F2', answer: 2, ko: '마케팅 과장으로 일하며 팀을 이끌었습니다.', native: '', quote: 'q' },
  ]);
  const c = (ko, refs) => checkSentence({ ko, refs, kind: 'fact' }, s);
  assert.equal(c('행사 일정을 정리하고 참가자에게 시간과 장소를 안내했습니다.', ['F1']).status, 'ok');
  assert.equal(c('참가자에게 시간과 장소를 안내했습니다.', ['F1']).status, 'ok');
  /* F1에 "시간과 장소"가 있어도 그것을 과장의 근거로 빌려 주지 않는다 */
  const fake = c('마케팅 과장으로 일하며 팀을 이끌었습니다.', ['F1']);
  assert.equal(fake.status, 'bad');
  assert.match(fake.reason, /과장/);
  assert.equal(c('마케팅 과장으로 일하며 팀을 이끌었습니다.', ['F2']).status, 'ok');
  assert.equal(c('행사에서 팀장으로 일했습니다.', ['F1']).status, 'bad');
});
