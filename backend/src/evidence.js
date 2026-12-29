/* 근거 검사: AI 없이 코드로 확인하는 부분 */
export const norm = s => String(s).normalize('NFC').toLowerCase().replace(/[\s"'“”‘’.,!?…]/g, '');
/* 숫자는 단위와 함께 본다. "2년"은 근거에 "2년"이 있어야 하고, 다른 곳의 숫자 2로는 통과하지 않는다 */
const UNITS = ['개월', '인분', '시간', '퍼센트', '만원', '천원', '학년', '%', '년', '월', '달', '주', '일', '분', '명', '개', '회', '번', '원', '달러', '급', '위', '건', '곳', '배', '살', '세', '권', '점', '장', '쪽', '시'];
const SAME = { 달: '개월', 퍼센트: '%', 번: '회', 세: '살' };
export function quantities(s) {
  /* "1만 명", "3,000만원"처럼 만·천·억이 붙으면 숫자의 일부로 본다 */
  return [...String(s).matchAll(/(\d+(?:[.,]\d+)*)(\s*[만천억](?!큼))?\s*([^\s\d.,!?)"'“”]*)/g)].map(m => {
    const big = (m[2] || '').trim(), rest = m[3], unit = UNITS.find(u => rest.startsWith(u)) || '';
    return { n: m[1].replace(/,/g, '') + big, unit: SAME[unit] || unit, text: m[1] + big + unit };
  });
}
/* 근거에 없으면 바로 지어낸 것으로 보는 직함과 역할 */
const TITLES = /팀장|부장|과장|차장|실장|사장|점장|회장|대표(?!적)|총괄|리더(?!십)|매니저|책임자|관리자|주임|대리/g;
export const titles = s => [...new Set(String(s).replace(/\s/g, '').match(TITLES) || [])];
export const quoteFound = (quote, answer) => { const q = norm(quote); return q.length > 1 && norm(answer).includes(q); };

export function privateInfo(s) {
  if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(s)) return '외국인등록번호';
  if (/01\d[\s-]?\d{3,4}[\s-]?\d{4}/.test(s)) return '전화번호';
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(s)) return '이메일';
  return '';
}
export const mask = s => s.replace(/\d{6}\s*-?\s*[1-8]\d{6}/g, '(지움)').replace(/0\d{1,2}[\s)-]?\d{3,4}[\s-]?\d{4}/g, '(연락처 지움)').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '(이메일 지움)');

/* S 학생 조건, F 확인한 경험, P 공고 */
export function buildSources(student, facts = [], posting = '') {
  const m = {};
  [['전공', student.major], ['학위', student.degree], ['한국어', student.topik ? 'TOPIK ' + student.topik + '급' : ''], ['할 수 있는 언어', student.languages.join(', ')], ['자격과 도구', student.skills], ['회사 경력', student.workYears ? student.workYears + '년' : '']]
    .forEach(([k, v], i) => { if (v) m['S' + (i + 1)] = { label: '내 조건', text: k + ': ' + v }; });
  /* 경험의 근거는 학생이 확인한(고칠 수도 있는) 한국어 문장이다. 원래 답변(quote)은 보여 주기만 한다 */
  for (const f of facts) m[f.id] = { label: '내 답변 ' + f.answer, text: f.quote, all: f.ko };
  posting.split('\n').map(x => x.trim()).filter(Boolean).forEach((x, i) => { m['P' + (i + 1)] = { label: '공고', text: x }; });
  return m;
}
export const publicSources = src => Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { label: v.label, text: v.text }]));

export function checkSentence(s, src) {
  const refs = s.refs.filter(r => Object.hasOwn(src, r));
  if (!refs.length) return { status: 'bad', reason: '연결된 근거가 없습니다.' };
  if (refs.length < s.refs.length) return { status: 'bad', reason: '확인하지 않은 내용을 근거로 썼습니다.' };
  const mine = refs.some(r => r[0] !== 'P'), evidence = r => src[r].all || src[r].text, have = refs.flatMap(r => quantities(evidence(r)));
  const missing = quantities(s.ko).filter(q => !have.some(h => h.n === q.n && (!q.unit || h.unit === q.unit))).map(q => q.text);
  if (missing.length) return { status: 'bad', reason: '근거에 없는 숫자가 있습니다: ' + [...new Set(missing)].join(', ') };
  if (s.kind !== 'wish') {
    const said = refs.filter(r => r[0] !== 'P').map(evidence).join(' ').replace(/\s/g, ''), made = titles(s.ko).filter(t => !said.includes(t));
    if (made.length) return { status: 'bad', reason: '근거에 없는 직함이나 역할이 있습니다: ' + made.join(', ') };
  }
  if (!mine && s.kind !== 'wish') return { status: 'bad', reason: '내 경험이라고 썼지만 공고만 근거로 댔습니다.' };
  if (!mine) return { status: 'ask', reason: '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.' };
  return { status: 'ok', reason: '' };
}
