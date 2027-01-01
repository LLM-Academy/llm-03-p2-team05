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
  /* 유학생이 적을 만한 번호: 국제 전화, 베트남 휴대폰, 유선, 여권, 계좌 */
  for (const x of ['+84 912 345 678', '+82 10-1234-5678', '+84912345678', '0912 345 678', '0912345678', '051-123-4567', '０１０-１２３４-５６７８']) assert.equal(privateInfo('연락처는 ' + x + '입니다'), '전화번호', x);
  for (const x of ['여권 C1234567', 'Hộ chiếu: B12345678', 'EA1234567', 'M123A4567', '여권번호는 c1234567']) assert.equal(privateInfo(x), '여권번호', x);
  for (const x of ['110-123-456789', '계좌 1101 2345 6789', 'số tài khoản 0071000123456', '1234-5678-9012-3456']) assert.equal(privateInfo(x), '계좌번호', x);
  /* 경험에 흔히 나오는 숫자는 막지 않는다 */
  for (const x of ['2025-03-02부터 2025-08-31까지', '2024-03-2025-02', '2024.03.01-2024.05.01', '매출 1,200,000원, 손님 300명', 'TOPIK 5급, ISO 9001', '2023년 3월 ~ 2024년 12월', '학점 3.85/4.5', '하루 200~300잔, 09:00-18:00', 'Excel 2019, Python 3.12', '팔로워 12000명 늘었고 조회수 35000000회']) assert.equal(privateInfo(x), '', x);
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
