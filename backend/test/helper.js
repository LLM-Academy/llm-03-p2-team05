import fs from 'node:fs';
import { createApp } from '../src/app.js';
import { fakeAI } from '../src/ai.js';
import { loadJobs } from '../src/jobs.js';

const root = new URL('../', import.meta.url), read = p => fs.readFileSync(new URL(p, root), 'utf8');
export const DAY = '2026-12-28';
export const exampleJobs = () => loadJobs(read('data/jobs.example.csv'));
export const students = JSON.parse(read('data/students.example.json'));
export async function startApp({ ai = fakeAI, log = () => {}, origins = ['http://localhost:3000'], ...rest } = {}) {
  /* 테스트에서는 외부 공고 분석 라우트를 기본으로 연다 (운영 기본값은 꺼짐) */
  const app = createApp({ ai, jobs: exampleJobs().jobs, origins, log, day: DAY, publicDataApiKey: '', enableExternalAnalyze: true, ...rest });
  await new Promise(r => app.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + app.address().port;
  const call = async (path, body, headers = {}) => {
    const r = await fetch(base + path, body === undefined ? { headers } : { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: r.status, headers: r.headers, body: await r.json() };
  };
  return { base, call, close: () => { app.closeAllConnections(); return new Promise(r => app.close(r)); } };
}
