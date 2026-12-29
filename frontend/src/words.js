/* 화면 여러 곳에서 쓰는 이름. 번역은 text 폴더에 있다 */
export const RETRY = new Set(['ai_busy', 'ai_failed', 'server_error', 'network']);
export const STEPS = ['조건', '대화', '확인', '공고|메뉴', '서류'];
/* 화면 → 단계 칸. 시작 화면은 단계가 없다 */
export const STEP_OF = { start: -1, profile: 0, chat: 1, experience: 2, jobs: 3, fit: 4, documents: 4 };
export const STATUS = { ok: '근거 있음', ask: '직접 확인', bad: '근거 없음', mine: '내가 확인함', edited: '고친 문장' };
export const LEVEL = { have: ['ok', '있음'], near: ['ask', '비슷함'], none: ['bad', '아직 없음'] };
