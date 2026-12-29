import { createApp } from './app.js';
import { jobsFile, STALE } from './jobs.js';
import { claudeAI, fakeAI, withDailyLimit } from './ai.js';
import { fileURLToPath } from 'node:url';

const env = process.env, stop = m => { console.error(m); process.exit(1); };
/* 기본 공고 표: 시연용 가상 공고 30건. backend 폴더 기준으로 찾아 어느 폴더에서 서버를 켜도 같은 파일을 읽는다 */
const DEMO_JOBS = fileURLToPath(new URL('../../subin/2026-12-29-가상-공고-30건.csv', import.meta.url));
const mode = env.AI || 'fake', file = env.JOBS_FILE || DEMO_JOBS, port = Number(env.PORT) || 8787;

const days = (name, basic) => { const n = Number(env[name] || basic); if (!Number.isInteger(n) || n < 1) stop(name + '는 1 이상의 숫자여야 합니다.'); return n; };
/* 예시·시연용 가상 공고는 날짜가 지나도 빼지 않는다 */
const stale = { recheck: days('JOBS_RECHECK_DAYS', STALE.recheck), hide: /jobs\.example\.csv$|가상-공고-30건\.csv$/.test(file) ? Infinity : days('JOBS_HIDE_DAYS', STALE.hide) };
const jobs = jobsFile(file, { stale });
if (!jobs().length) stop('쓸 수 있는 공고가 없어서 서버를 켜지 않았습니다.');

let ai = fakeAI;
if (mode === 'claude') {
  const sdk = await import('@anthropic-ai/sdk').catch(() => stop('먼저 설치해 주세요: npm install @anthropic-ai/sdk'));
  if (!env.ANTHROPIC_API_KEY) delete env.ANTHROPIC_API_KEY; // 빈 값이면 다른 로그인 방법을 찾게 둔다
  ai = withDailyLimit(claudeAI(new sdk.default(), { model: env.AI_MODEL || undefined }), Number(env.AI_DAILY_LIMIT) || 500);
} else if (mode !== 'fake') stop('AI는 fake나 claude여야 합니다.');

const externalLimit = days('EXTERNAL_FETCH_DAILY_LIMIT', 100);

createApp({
  ai, jobs, mode, stale, origins: (env.ALLOW_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean),
  publicDataApiKey: env.PUBLIC_DATA_API_KEY || '', externalFetchLimit: externalLimit
})
  .listen(port, env.HOST || 'localhost', () => console.log(`서버 준비됨: http://localhost:${port} (AI: ${mode}, 공고 ${jobs().length}건)`));
