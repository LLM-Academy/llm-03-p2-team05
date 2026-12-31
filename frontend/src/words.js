/* 화면 여러 곳에서 쓰는 이름. 번역은 text 폴더에 있다 */
export const RETRY = new Set(['ai_busy', 'ai_failed', 'server_error', 'network']);
export const STEPS = ['조건', '대화', '확인', '공고|메뉴', '서류'];
/* 화면 → 단계 칸. 시작 화면은 단계가 없다. 지원 준비(#plan), 두 공고 비교(#compare), 맞춰 보기(#fit)는 아직 서류를 쓰기 전이라 공고 단계에 둔다 */
export const STEP_OF = { start: -1, profile: 0, chat: 1, experience: 2, jobs: 3, plan: 3, compare: 3, fit: 3, documents: 4 };
/* 급여 표시: '3,000만원'처럼 금액만 적힌 칸에만 '연봉 '을 붙인다.
   '시급 12,000원', '급여 면접 후 결정', '회사 내규', '월 250만 원'처럼 지급 기준이 이미 적혀 있으면 그대로 보여 준다 */
const PAY_WORD = /시급|월급|주급|일급|연봉|급여|면접|내규|협의|시간당|건당|건별|초봉|연\s*\d|월\s*\d|일\s*\d/;
export function payText(salary) {
  const v = String(salary ?? '').trim();
  if (!v) return '';
  return PAY_WORD.test(v) ? v : '연봉 ' + v;
}
export const STATUS = { ok: '근거 있음', ask: '직접 확인', bad: '근거 없음', mine: '내가 확인함', edited: '고친 문장' };
export const LEVEL = { have: ['ok', '있음'], near: ['ask', '비슷함'], none: ['bad', '아직 없음'] };
/* 응원 한 마디: 대화 언어(S.lang)를 따르고, 한국어면 국적·할 수 있는 언어를 본다. 모르면 한국어 */
export const CHEER = { vi: 'Cố lên!', zh: '加油!', en: "You've got this!", ko: '화이팅!' };
const CHEER_BY_PLACE = { '베트남': 'vi', '중국': 'zh', '미국': 'en' };
const CHEER_BY_LANG = { '베트남어': 'vi', '중국어': 'zh', '영어': 'en' };
export function cheerFor(S = {}) {
  const lang = (S.lang && S.lang !== 'ko' && CHEER[S.lang] ? S.lang : '') || CHEER_BY_PLACE[S.nationality] || (S.langs || []).map(x => CHEER_BY_LANG[x]).find(Boolean) || (S.lang && CHEER[S.lang] ? S.lang : 'ko');
  const key = CHEER[lang] ? lang : 'ko';
  return { lang: key, text: CHEER[key] };
}
/* 공고 카드에 쓰는 짧은 지역: '부산 해운대구 (센텀중앙로 97 …)' → '부산 해운대구'. 전체 주소는 공고 상세에 있다 */
export const nearArea = s => String(s || '').replace(/\s*\(.*$/, '').trim();
/* 카드의 고용 형태·급여가 길면 괄호 안의 설명을 뺀다. 전체 글은 공고 상세에 있다 */
export const shortPay = s => (s.length > 40 ? s.replace(/\s*\([^)]*\)/g, '') : s);
/* 대화 답변에 나온 낱말로, 아직 고르지 않은 희망 직무를 찾는다. job은 프로필 칩 값(categories), label은 안내에 쓰는 이름 */
export const JOB_HINTS = [
  { job: 'IT', label: 'IT·개발', re: /개발|코딩|프로그래|React|JavaScript|TypeScript|Python|Java|웹|앱|프론트|백엔드|데이터|IT/i },
  { job: '마케팅', label: '마케팅', re: /마케팅|홍보|SNS|콘텐츠|인스타|광고|브랜드/i }
];
