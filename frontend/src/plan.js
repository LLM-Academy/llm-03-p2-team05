/* 지원 준비 화면(#plan)의 계산: 남은 날, 날짜 칸, 할 일 다섯 개, 도리가 할 말, 캘린더 파일.
   화면과 저장소를 부르지 않는 순수한 함수만 둔다(test/plan.test.mjs가 그대로 부른다) */

/* 공고 마감은 한국 날짜다. 다른 나라에서 열어도 하루가 어긋나지 않게 한국 시간으로 센다 */
export const today = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);
const DAY = 24 * 60 * 60 * 1000;
const at = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; };
const iso = ms => new Date(ms).toISOString().slice(0, 10);
/* 마감까지 남은 날. 0이면 오늘, 음수면 지남. 날짜가 아니면(상시, 빈칸) null */
export function daysLeft(deadline, day = today()) {
  const n = (at(deadline) - at(day)) / DAY;
  return Number.isFinite(n) ? Math.round(n) : null;
}
/* 날짜 칸: 오늘부터 마감까지 2주 안일 때만. 더 멀면 칸이 너무 작아져 남은 날 수만 보여 준다 */
export const STRIP = 14;
export function dayStrip(deadline, day = today()) {
  const n = daysLeft(deadline, day);
  if (n === null || n < 1 || n >= STRIP) return [];
  return Array.from({ length: n + 1 }, (_, i) => Number(iso(at(day) + i * DAY).slice(8)));
}

/* 할 일 다섯 개. 서비스에서 하는 순서 그대로: 경험은 공고를 고르기 전에 이미 말했다 */
export const STEPS = ['talk', 'read', 'letter', 'resume', 'apply'];
export function planSteps(done) {
  const now = STEPS.find(k => !done[k]) || null;
  return STEPS.map(key => ({ key, done: !!done[key], now: key === now }));
}
/* 도리가 할 말의 종류. 급한 것부터 고른다. back: 다른 날에 다시 들어왔는지 */
export function dorisMood({ deadline, untilFilled, left, finished, applied, back }) {
  if (applied) return 'applied';
  if (left !== null && left < 0) return 'past';
  if (left === 0) return 'today';
  if (left !== null && left <= 3) return untilFilled ? 'filling' : 'soon';
  if (back) return 'back';
  if (finished >= 2) return 'going';
  if (untilFilled) return 'filling';
  if (left !== null) return 'start';
  return deadline === '상시' ? 'always' : 'nodate';
}

/* ---------- 캘린더 ---------- */
/* 알림: 마감 3일 전과 하루 전 아침 9시. 이미 지난 알림은 넣지 않는다 */
export const alarmsFor = left => [3, 1].filter(d => left > d);
const flat = d => d.replaceAll('-', '');
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/([,;])/g, '\\$1');
/* 한 줄은 75바이트까지(RFC 5545). 한글이 가운데에서 잘리지 않게 글자 단위로 나눈다 */
function fold(line) {
  const size = new TextEncoder(), out = [];
  let cur = '', n = 0;
  for (const ch of line) {
    const b = size.encode(ch).length;
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
    cur += ch; n += b;
  }
  return [...out, cur].join('\r\n ');
}
/* 하루 종일 일정 하나. title과 note는 화면 언어로 받는다 */
export function icsFile({ id, deadline, title, note = '', url = '' }, now = new Date()) {
  const left = daysLeft(deadline, today(now));
  if (left === null || left < 0) return '';
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OhMyJob//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + String(id).replace(/[^\w-]/g, '') + '@ohmyjob', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + flat(deadline), 'DTEND;VALUE=DATE:' + flat(iso(at(deadline) + DAY)),
    'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc([note, url].filter(Boolean).join('\n')), ...(/^https?:\/\/\S+$/.test(url) ? ['URL:' + url] : []), 'TRANSP:TRANSPARENT',
    /* 마감일 0시보다 (d일 - 9시간) 앞이면 d일 전 아침 9시다 */
    ...alarmsFor(left).flatMap(d => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:-PT' + (d * 24 - 9) + 'H', 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
/* 구글 캘린더에 일정을 채워 여는 주소. 알림은 주소로 정할 수 없다 */
export function googleCalendar({ deadline, title, note = '', url = '' }) {
  if (Number.isNaN(at(deadline))) return '';
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: title, dates: flat(deadline) + '/' + flat(iso(at(deadline) + DAY)), details: [note, url].filter(Boolean).join('\n') });
}
