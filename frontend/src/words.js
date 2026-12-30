/* 화면 여러 곳에서 쓰는 이름. 번역은 text 폴더에 있다 */
export const RETRY = new Set(['ai_busy', 'ai_failed', 'server_error', 'network']);
export const STEPS = ['조건', '대화', '확인', '공고|메뉴', '서류'];
/* 화면 → 단계 칸. 시작 화면은 단계가 없다. 두 공고 비교(#compare)는 공고 단계에 둔다 */
export const STEP_OF = { start: -1, profile: 0, chat: 1, experience: 2, jobs: 3, compare: 3, fit: 4, documents: 4 };
export const STATUS = { ok: '근거 있음', ask: '직접 확인', bad: '근거 없음', mine: '내가 확인함', edited: '고친 문장' };
export const LEVEL = { have: ['ok', '있음'], near: ['ask', '비슷함'], none: ['bad', '아직 없음'] };
/* 대화 답변에 나온 낱말로, 아직 고르지 않은 희망 직무를 찾는다. job은 프로필 칩 값(categories), label은 안내에 쓰는 이름 */
export const JOB_HINTS = [
  { job: 'IT', label: 'IT·개발', re: /개발|코딩|프로그래|React|JavaScript|TypeScript|Python|Java|웹|앱|프론트|백엔드|데이터|IT/i },
  { job: '마케팅', label: '마케팅', re: /마케팅|홍보|SNS|콘텐츠|인스타|광고|브랜드/i }
];
