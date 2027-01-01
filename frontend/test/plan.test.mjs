import test from 'node:test';
import assert from 'node:assert/strict';
import { alarmsFor, daysLeft, dayStrip, dorisMood, googleCalendar, icsFile, planSteps, today } from '../src/plan.js';

test('남은 날은 한국 날짜로 센다', () => {
  assert.equal(today(new Date('2026-12-31T15:30:00Z')), '2027-01-01', '한국은 이미 1월 1일');
  assert.equal(daysLeft('2027-01-14', '2027-01-05'), 9);
  assert.equal(daysLeft('2027-01-05', '2027-01-05'), 0);
  assert.equal(daysLeft('2027-01-01', '2026-12-31'), 1, '해가 바뀌어도');
  assert.equal(daysLeft('2026-12-30', '2026-12-31'), -1);
  for (const d of ['상시', '', null, undefined, '2027-1-5', '채용 시까지']) assert.equal(daysLeft(d, '2027-01-05'), null, String(d));
});
test('날짜 칸은 2주 안일 때만 보여 준다', () => {
  assert.deepEqual(dayStrip('2027-01-14', '2027-01-05'), [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual(dayStrip('2027-01-02', '2026-12-30'), [30, 31, 1, 2], '달이 바뀌어도');
  assert.equal(dayStrip('2027-01-18', '2027-01-05').length, 14);
  for (const d of ['2027-01-19', '2027-01-05', '2027-01-04', '상시', '']) assert.deepEqual(dayStrip(d, '2027-01-05'), [], d);
});
test('지금 할 일은 아직 안 한 것 가운데 첫 번째 하나다', () => {
  assert.equal(planSteps({ talk: true }).find(s => s.now).key, 'read');
  assert.equal(planSteps({ talk: true, letter: true }).find(s => s.now).key, 'read', '건너뛴 일로 돌아간다');
  assert.equal(planSteps({ talk: true, read: true, letter: true, resume: true, apply: true }).filter(s => s.now).length, 0);
});
test('도리는 급한 것부터 말한다', () => {
  const m = (o = {}) => dorisMood({ deadline: '2027-01-14', left: 9, finished: 1, applied: false, back: false, ...o });
  assert.equal(m(), 'start'); assert.equal(m({ finished: 2 }), 'going'); assert.equal(m({ back: true }), 'back');
  assert.equal(m({ left: 2, back: true }), 'soon'); assert.equal(m({ left: 0 }), 'today'); assert.equal(m({ left: -1 }), 'past');
  assert.equal(m({ left: -1, applied: true }), 'applied');
  assert.equal(m({ untilFilled: true }), 'filling', '채용되면 닫히는 공고는 마감까지 나눠 하자고 하지 않는다');
  assert.equal(m({ untilFilled: true, left: null, deadline: null }), 'filling'); assert.equal(m({ untilFilled: true, left: -1 }), 'past');
  assert.equal(m({ untilFilled: true, left: 3, back: true }), 'filling'); assert.equal(m({ untilFilled: true, left: 0 }), 'today');
  assert.equal(m({ left: null, deadline: '상시' }), 'always'); assert.equal(m({ left: null, deadline: null }), 'nodate');
});
test('캘린더 파일: 하루 일정과 아직 안 지난 알림만 넣는다', () => {
  const now = new Date('2027-01-05T03:00:00Z');
  const job = { id: 'real01', deadline: '2027-01-14', title: '지원 마감: 해외 마케팅, 신입; 부산', note: '원래 공고를 다시 확인하세요.', url: 'https://example.com/job?a=1' };
  const s = icsFile(job, now), flat = s.replace(/\r\n /g, '');
  assert.match(s, /^BEGIN:VCALENDAR\r\n/); assert.match(s, /END:VCALENDAR\r\n$/);
  assert.match(flat, /DTSTART;VALUE=DATE:20270114\r\nDTEND;VALUE=DATE:20270115\r\n/);
  assert.match(flat, /DTSTAMP:20270105T030000Z/);
  assert.ok(flat.includes('SUMMARY:지원 마감: 해외 마케팅\\, 신입\\; 부산'));
  assert.deepEqual([...flat.matchAll(/TRIGGER:(\S+)/g)].map(m => m[1]), ['-PT63H', '-PT15H'], '3일 전, 하루 전 아침 9시');
  assert.ok(s.split('\r\n').every(l => Buffer.byteLength(l) <= 75), '한 줄은 75바이트까지');
  assert.ok(!s.includes('\uFFFD'));
  assert.deepEqual(alarmsFor(3), [1]); assert.deepEqual(alarmsFor(1), []);
  assert.equal((icsFile({ ...job, deadline: '2027-01-05' }, now).match(/VALARM/g) || []).length, 0);
  assert.equal(icsFile({ ...job, deadline: '2027-01-04' }, now), ''); assert.equal(icsFile({ ...job, deadline: '상시' }, now), '');
  /* 공고 글에 줄바꿈이나 캘린더 명령이 섞여도 새 줄이 생기지 않는다 */
  const bad = icsFile({ ...job, title: 'a\r\nBEGIN:VALARM', url: 'https://x.kr/\r\nATTACH:1' }, now);
  assert.ok(!/\r\n(BEGIN:VALARM\r\nEND|ATTACH)/.test(bad)); assert.equal(bad.match(/\r\nBEGIN:VALARM/g).length, 2);
});
test('구글 캘린더 주소', () => {
  const u = new URL(googleCalendar({ deadline: '2027-01-31', title: '지원 마감 & 확인', url: 'https://example.com' }));
  assert.equal(u.hostname, 'calendar.google.com'); assert.equal(u.searchParams.get('dates'), '20270131/20270201'); assert.equal(u.searchParams.get('text'), '지원 마감 & 확인');
  assert.equal(googleCalendar({ deadline: '상시', title: 'x' }), '');
});
