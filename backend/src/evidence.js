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
/* 근거에 없으면 바로 지어낸 것으로 보는 직함과 역할.
   직함은 낱말(띄어쓰기로 나뉜 토막) 안에서만 찾는다. 띄어쓰기를 지우고 찾으면 "시간과 장소"가 "시간과장소"가 되어 '과장'으로 잘못 걸린다.
   "주차장"(차장), "대리석"(대리)처럼 직함 글자가 들어 있을 뿐인 낱말도 뺀다 */
const TITLES = /팀장|부장|과장|(?<!주)차장|실장|사장|점장|회장|대표(?!적)|총괄|리더(?!십)|매니저|책임자|관리자|주임|대리(?!석)/g;
export const titles = s => [...new Set(String(s).split(/\s+/).flatMap(w => w.match(TITLES) || []))];
export const quoteFound = (quote, answer) => { const q = norm(quote); return q.length > 1 && norm(answer).includes(q); };
/* 사실 문장이 아닌 제안 글(제목·아이디어·예시 초안)에도 근거에 없는 숫자와 직함이 있으면 이유를 돌려준다.
   있으면 "숫자 20%" 나 "직함 팀장" 처럼, 없으면 빈 글이다. 지어낸 성과 수치(매출 20% 상승, CTR, 팔로워)도 숫자 대조에서 걸린다 */
export function ungrounded(s, src) {
  const ev = Object.values(src).map(v => v.all || v.text).join(' ');
  const have = quantities(ev), missing = quantities(s).filter(q => !have.some(h => h.n === q.n && (!q.unit || h.unit === q.unit))).map(q => q.text);
  if (missing.length) return '숫자 ' + [...new Set(missing)].join(', ');
  const said = new Set(titles(ev)), made = titles(s).filter(t => !said.has(t));
  if (made.length) return '직함 ' + made.join(', ');
  return '';
}

/* 국제 전화(+84, +82 …), 한국 휴대폰·유선, 베트남 휴대폰(0으로 시작하는 10자리) */
const INTL = /\+\s?\d(?:[\s().-]?\d){7,13}(?!\d)/;
const PHONES = [INTL, /01\d[\s-]?\d{3,4}[\s-]?\d{4}/, /(?<!\d)0\d{1,2}[)-]\s?\d{3,4}-\d{4}(?!\d)/, /(?<!\d)0[35789]\d{1,2}[\s.-]?\d{3}[\s.-]?\d{3,4}(?!\d)/];
/* 여권번호: 영문 1~2자와 숫자 7~8자(베트남, 중국, 한국 옛 번호), 한국 새 번호 M123A4567. 소문자는 앞에 여권이라는 말이 있을 때만 본다 */
const PASSPORTS = [/(?<![A-Za-z0-9])(?:[A-Z]{1,2}\d{7,8}|[A-Z]\d{3}[A-Z]\d{4})(?![A-Za-z0-9])/, /(?:여권|passport|hộ chiếu|护照)[^\d\n]{0,20}\d{7,9}(?!\d)/i];
/* 계좌·카드번호: 계좌라는 말 뒤의 긴 숫자, 또는 줄표로 이은 11자리 이상. 2024-03-01-2024-05-01 같은 기간은 뺀다 */
const ACCOUNT_WORD = /(?:계좌|account\s*(?:no|number)|số tài khoản|stk|账号|账户)[^\d\n]{0,20}\d[\d\s-]{7,}\d/i;
const DASHED = /(?<![\d-])\d{2,6}(?:-\d{2,8}){2,3}(?![\d-])/g;
const account = s => ACCOUNT_WORD.test(s) || (s.match(DASHED) || []).some(x => !/^(?:19|20)\d\d-/.test(x) && x.replace(/-/g, '').length >= 11);
export function privateInfo(v) {
  /* 전각 숫자(０１０)도 잡는다 */
  const s = String(v).normalize('NFKC');
  if (/\d{6}\s*-?\s*[1-8]\d{6}/.test(s)) return '외국인등록번호';
  if (PHONES.some(r => r.test(s))) return '전화번호';
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(s)) return '이메일';
  if (PASSPORTS.some(r => r.test(s))) return '여권번호';
  if (account(s)) return '계좌번호';
  return '';
}
export const mask = s => s.replace(/\d{6}\s*-?\s*[1-8]\d{6}/g, '(지움)').replace(new RegExp(INTL, 'g'), '(연락처 지움)').replace(/0\d{1,2}[\s)-]?\d{3,4}[\s-]?\d{4}/g, '(연락처 지움)').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '(이메일 지움)');

/* 학생 조건 S5의 이름. 자격증 이름이 있으면 "자격과 도구", 도구·기술만 있으면 "사용 기술" */
const CERT = /(기사|기능사|기능장|산업기사|자격증|면허|자격|컴퓨터활용능력|컴활|워드프로세서|한국사능력검정|TOEIC|토익|OPIc|오픽|토플|TOEFL|IELTS|MOS)/i;
export const skillsLabel = s => { const v = String(s || '').trim(); return !v ? '' : (CERT.test(v) ? '자격과 도구' : '사용 기술'); };

/* S 학생 조건, F 확인한 경험, P 공고. S 번호가 바뀌지 않게 새 조건은 목록 끝에 붙인다 */
export function buildSources(student, facts = [], posting = '') {
  const m = {};
  [['전공', student.major], ['학위', student.degree], ['한국어', student.topik ? 'TOPIK ' + student.topik + '급' : ''], ['할 수 있는 언어', student.languages.join(', ')], [skillsLabel(student.skills), student.skills], ['회사 경력', student.workYears ? student.workYears + '년' : ''], ['사회통합프로그램', student.kiip ? student.kiip + '단계' : '']]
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
    const said = new Set(titles(refs.filter(r => r[0] !== 'P').map(evidence).join(' '))), made = titles(s.ko).filter(t => !said.has(t));
    if (made.length) return { status: 'bad', reason: '근거에 없는 직함이나 역할이 있습니다: ' + made.join(', ') };
  }
  if (!mine && s.kind !== 'wish') return { status: 'bad', reason: '내 경험이라고 썼지만 공고만 근거로 댔습니다.' };
  if (!mine) return { status: 'ask', reason: '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.' };
  return { status: 'ok', reason: '' };
}

/* 근거 번호 없이 온 문장(학생이 고친 문장, 지어낸 문장 시험)의 근거를 고른다.
   숫자는 경험 하나 안에서 모두 찾아야 한다. 다른 경험이나 조건의 숫자를 빌려 통과하지 못하게 한다.
   학생 조건(S)의 숫자는 문장이 그 조건을 말할 때만 쓴다. 예: "회사 경력: 2년"은 문장에 경력·회사가 있을 때만 */
const ABOUT = { 전공: /전공/, 학위: /학위|졸업|학사|석사/, 한국어: /topik|토픽|한국어/i, '할 수 있는 언어': /언어|어를|어로|어가|어와/, '회사 경력': /경력|회사|직장|근무/, 사회통합프로그램: /사회통합|kiip|한국어/i };
function about(source, ko) {
  const [label, value = ''] = source.text.split(/:\s*(.*)/s);
  if (ABOUT[label]) return ABOUT[label].test(ko);
  /* 사용 기술·자격과 도구: 그 값의 낱말(2글자 이상)이 문장에 있을 때 */
  return value.split(/[,\s]+/).some(w => w.length > 1 && ko.includes(w));
}
export function refsForClaim(ko, src) {
  const keys = Object.keys(src).filter(k => k[0] !== 'P'), F = keys.filter(k => k[0] === 'F'), qs = quantities(ko);
  if (!qs.length) return keys;
  const has = (k, q) => quantities(src[k].all || src[k].text).some(h => h.n === q.n && (!q.unit || h.unit === q.unit));
  const S = keys.filter(k => k[0] === 'S' && about(src[k], ko)), rest = qs.filter(q => !S.some(k => has(k, q)));
  if (!rest.length) return [...S, ...F];
  /* 남은 숫자를 가장 많이 가진 경험 하나만 근거로 삼는다. 모자란 숫자는 다음 검사에서 근거 없음이 된다 */
  const best = F.map(k => [k, rest.filter(q => has(k, q)).length]).sort((a, b) => b[1] - a[1])[0];
  return [...S, ...(best ? [best[0]] : F)];
}
