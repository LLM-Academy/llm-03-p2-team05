import { createApp } from './app.js';
import { jobsFile, STALE } from './jobs.js';
import { claudeAI, fakeAI, withDailyLimit, withIPLimit, readCount } from './ai.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const env = process.env, stop = m => { console.error(m); process.exit(1); };
/* 기본 공고 표: 실제 부산 공고 조사본(backend/data/real-busan-jobs-2026-12-30.csv). 서버가 켜진 날(한국 날짜) 기준 모집 중인 공고만 보여 준다 */
const BACKEND_DIR = fileURLToPath(new URL('..', import.meta.url));
const REAL_JOBS = fileURLToPath(new URL('../data/real-busan-jobs-2026-12-30.csv', import.meta.url));
/* 시연·시험용 가상 공고 30건. JOBS_FILE로 지정할 때 쓴다 */
const DEMO_JOBS = fileURLToPath(new URL('../../subin/2026-12-29-가상-공고-30건.csv', import.meta.url));
/* JOBS_FILE이 상대 경로면 지금 폴더(cwd)에서 먼저 찾고, 없으면 backend 폴더 기준으로 찾는다 (repo 루트에서 켜도 같은 파일) */
function resolveJobsFile(v) {
  if (!v) return REAL_JOBS;
  if (path.isAbsolute(v)) return v;
  const fromCwd = path.resolve(process.cwd(), v);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const fromBackend = path.resolve(BACKEND_DIR, v);
  return fs.existsSync(fromBackend) ? fromBackend : fromCwd;
}
const mode = env.AI || 'fake', file = resolveJobsFile(env.JOBS_FILE), port = Number(env.PORT) || 8787;

const days = (name, basic) => { const n = Number(env[name] || basic); if (!Number.isInteger(n) || n < 1) stop(name + '는 1 이상의 숫자여야 합니다.'); return n; };
/* 0도 받는 횟수 설정 (AI_DAILY_LIMIT=0이면 AI를 한 번도 부르지 않는다) */
const count = (name, basic) => { const n = readCount(env[name], basic); if (n === null) stop(name + '는 0 이상의 정수여야 합니다.'); return n; };
/* 예시·시연용 가상 공고는 날짜가 지나도 빼지 않고, 따로 정하지 않으면 '다시 확인 필요'도 30일 뒤부터 붙인다 (시연·수정 기간에 배지가 뜨지 않게) */
const demoFile = /jobs\.example\.csv$|가상-공고-30건\.csv$/.test(file);
/* 실제 공고 표는 오늘 기준 모집 중인 공고만 싣는다. 완전히 끄려면 JOBS_OPEN_ONLY=false */
const realFile = /real-busan-jobs-\d{4}-\d{2}-\d{2}\.csv$/.test(file), openOnly = realFile && env.JOBS_OPEN_ONLY !== 'false';
const stale = { recheck: days('JOBS_RECHECK_DAYS', demoFile ? 30 : STALE.recheck), hide: demoFile ? Infinity : days('JOBS_HIDE_DAYS', STALE.hide) };
const jobs = jobsFile(file, { stale, openOnly });
if (!jobs().length) stop('쓸 수 있는 공고가 없어서 서버를 켜지 않았습니다.');

let ai = fakeAI;
if (mode === 'claude') {
  const sdk = await import('@anthropic-ai/sdk').catch(() => stop('먼저 설치해 주세요: npm install @anthropic-ai/sdk'));
  const key = (env.ANTHROPIC_API_KEY || '').trim();
  if (!key && !env.ANTHROPIC_AUTH_TOKEN) stop('AI=claude를 쓰려면 ANTHROPIC_API_KEY가 필요합니다. backend/.env에 키를 넣어 주세요. (키 없이 화면만 보려면 AI=fake)');
  if (!key) delete env.ANTHROPIC_API_KEY; // 빈 값이면 ANTHROPIC_AUTH_TOKEN으로 인증한다
  let client;
  try { client = new sdk.default(); } catch (e) { stop('AI=claude 설정을 읽지 못했습니다: ' + (e?.message || e)); }
  const daily = count('AI_DAILY_LIMIT', 500), perMin = count('AI_IP_LIMIT_PER_MIN', 60), perDay = count('AI_IP_DAILY_LIMIT', 180);
  /* 배포한 곳에 설정이 빠져도 알 수 있게 실제로 쓰는 값을 남긴다 */
  console.log(`AI 제한: 전체 하루 ${daily}번, 같은 IP 하루 ${perDay}번, 1분 ${perMin}번`);
  /* IP 제한을 바깥에 두어, IP 제한에 걸린 요청은 서버 전체의 하루 한도를 쓰지 않는다 */
  ai = withIPLimit(withDailyLimit(claudeAI(client, { model: env.AI_MODEL || undefined }), daily), { perMin, perDay });
} else if (mode !== 'fake') stop('AI는 fake나 claude여야 합니다.');

const externalLimit = days('EXTERNAL_FETCH_DAILY_LIMIT', 100);

createApp({
  ai, jobs, mode, stale, origins: (env.ALLOW_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean), dataSource: realFile && !demoFile ? 'real' : 'demo',
  publicDataApiKey: env.PUBLIC_DATA_API_KEY || '', externalFetchLimit: externalLimit,
  serveLegacyUi: env.SERVE_LEGACY_UI === 'true', enableExternalAnalyze: env.ENABLE_EXTERNAL_ANALYZE === 'true'
})
  .listen(port, env.HOST || 'localhost', () => console.log(`서버 준비됨: http://localhost:${port} (AI: ${mode}, 공고 ${jobs().length}건)`));
