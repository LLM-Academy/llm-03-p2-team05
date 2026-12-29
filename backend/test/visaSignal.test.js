import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { visaSignal, DISCLAIMER } from '../src/visaSignal.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/e7-occupations.json', import.meta.url), 'utf8'));

test('E-7 직종 자료: 법무부 출처·94개(67/10/14/3)·고유 코드가 맞다', () => {
  assert.equal(data.occupations.length, 94);
  const count = g => data.occupations.filter(o => o.subtype === g).length;
  assert.deepEqual(['E-7-1', 'E-7-2', 'E-7-3', 'E-7-4'].map(count), [67, 10, 14, 3]);
  assert.equal(new Set(data.occupations.map(o => o.code)).size, 94);
  assert.match(data.meta.source, /법무부/);
  assert.ok(data.meta.sourceUrls.some(u => u.includes('immigration.go.kr')));
  assert.equal(data.meta.verifiedOn, '2026-12-29');
  assert.ok(data.occupations.every(o => o.code && o.name && o.subtype && Array.isArray(o.keywords) && o.keywords.length));
  const dev = data.occupations.find(o => o.code === '2223');
  assert.equal(dev.name, '응용 소프트웨어 개발자'); assert.equal(dev.subtype, 'E-7-1');
  assert.deepEqual(data.occupations.find(o => o.code === '2241').altCodes, ['2231']);
});

test('결격 제외(red): 명시적 배제 문구를 찾고, "국적 제한 없음"은 red가 아니다', () => {
  for (const text of ['내국인만 지원 가능합니다.', '본 공고는 대한민국 국적자만 지원할 수 있습니다.', '병역필 또는 면제자 우대', '내국인 전용 공고', '국적 제한 있음', '외국인 지원 불가']) {
    const r = visaSignal(text);
    assert.equal(r.level, 'red', text); assert.equal(r.label, '결격 제외'); assert.ok(r.reasons.length); assert.equal(r.disclaimer, DISCLAIMER);
  }
  const ok = visaSignal('국적 제한 없음. 대한민국 국적이 아닌 외국인도 지원 가능');
  assert.notEqual(ok.level, 'red');
});

test('비자 명시(green): E-7·D-10·비자 지원·외국인 채용을 찾는다', () => {
  for (const text of ['E-7 비자 지원 가능합니다.', 'D-10 비자 소지자 환영합니다.', '비자 스폰서 가능', '외국인 채용 가능', '사증발급인정서 발급 지원', 'E-7-1 특정활동 채용']) {
    const r = visaSignal(text);
    assert.equal(r.level, 'green', text); assert.equal(r.label, '비자 명시'); assert.ok(r.reasons.length); assert.equal(r.disclaimer, DISCLAIMER);
  }
});

test('부정: "비자 지원 불가"는 green이 아니다', () => {
  for (const text of ['비자 지원 불가', 'E-7 비자 지원 불가합니다', 'D-10 비자 지원이 불가능합니다', '비자 스폰서 미지원']) {
    const r = visaSignal(text);
    assert.notEqual(r.level, 'green', text);
  }
  const r = visaSignal('비자 지원 불가');
  assert.equal(r.level, 'yellow'); assert.ok(r.reasons.some(x => x.includes('부정 표현'))); assert.equal(r.disclaimer, DISCLAIMER);
});

test('E-7 비자 소지자만 받는 공고는 green이 아니라 확인 필요다', () => {
  const r = visaSignal('E-7 비자 소지자만 지원 가능합니다.');
  assert.equal(r.level, 'yellow'); assert.ok(r.reasons.some(x => x.includes('소지자'))); assert.equal(r.disclaimer, DISCLAIMER);
});

test('확인 필요(yellow): 직종 코드·키워드가 맞으면 후보 직종과 2문장 문의 문장을 돌려준다', () => {
  const r = visaSignal('응용 소프트웨어 개발자 채용 (직종코드 2223)\n학사 이상, 개발 경력 2년');
  assert.equal(r.level, 'yellow'); assert.equal(r.label, '확인 필요');
  assert.ok(r.matchedOccupations.some(o => o.code === '2223' && o.name === '응용 소프트웨어 개발자' && o.subtype === 'E-7-1'));
  assert.ok(r.reasons.some(x => x.includes('E-7 허용 직종')));
  assert.equal(r.disclaimer, DISCLAIMER);
  assert.match(r.inquiryText, /D-10/); assert.match(r.inquiryText, /E-7/);
  assert.equal((r.inquiryText.match(/[.!?]/g) || []).length, 2, '두 문장이어야 한다');
});

test('확인 필요(yellow): 직종 키워드만 있어도 찾고, 안 맞아도 기본 문의 문장을 준다', () => {
  const nurse = visaSignal('간호사 채용 - 부산 대학병원');
  assert.equal(nurse.level, 'yellow'); assert.ok(nurse.matchedOccupations.some(o => o.code === '2440'));

  const none = visaSignal('물류 창고 단순 포장 작업원 모집\n시간제 가능');
  assert.equal(none.level, 'yellow'); assert.deepEqual(none.matchedOccupations, []);
  assert.ok(none.reasons.some(x => x.includes('일치하는 내용이 없어')));
  assert.ok(none.inquiryText.includes('D-10') && none.inquiryText.includes('E-7'));
  assert.equal((none.inquiryText.match(/[.!?]/g) || []).length, 2);
  assert.equal(none.disclaimer, DISCLAIMER);
});

test('빈 글·엉뚱한 입력에도 던지지 않고 disclaimer를 붙인다', () => {
  for (const input of ['', null, undefined, 123, '   ']) {
    const r = visaSignal(input);
    assert.equal(r.level, 'yellow'); assert.equal(r.disclaimer, DISCLAIMER); assert.ok(r.inquiryText.length > 10);
  }
});
