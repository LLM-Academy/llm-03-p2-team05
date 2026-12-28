/* 근거 검사: AI 없이 코드로 확인하는 부분 */
export const norm = s => String(s).normalize('NFC').toLowerCase().replace(/[\s"'“”‘’.,!?…]/g, '');
const nums = s => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map(n => n.replace(/,/g, ''));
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
  for (const f of facts) m[f.id] = { label: '내 답변 ' + f.answer, text: f.quote, all: f.quote + ' ' + f.ko + ' ' + f.native };
  posting.split('\n').map(x => x.trim()).filter(Boolean).forEach((x, i) => { m['P' + (i + 1)] = { label: '공고', text: x }; });
  return m;
}
export const publicSources = src => Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { label: v.label, text: v.text }]));

export function checkSentence(s, src) {
  const refs = s.refs.filter(r => Object.hasOwn(src, r));
  if (!refs.length) return { status: 'bad', reason: '연결된 근거가 없습니다.' };
  if (refs.length < s.refs.length) return { status: 'bad', reason: '확인하지 않은 내용을 근거로 썼습니다.' };
  const mine = refs.some(r => r[0] !== 'P'), have = new Set(refs.flatMap(r => nums(src[r].all || src[r].text)));
  const missing = nums(s.ko).filter(n => !have.has(n));
  if (missing.length) return { status: 'bad', reason: '근거에 없는 숫자가 있습니다: ' + missing.join(', ') };
  if (!mine && s.kind !== 'wish') return { status: 'bad', reason: '내 경험이라고 썼지만 공고만 근거로 댔습니다.' };
  if (!mine) return { status: 'ask', reason: '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.' };
  return { status: 'ok', reason: '' };
}
