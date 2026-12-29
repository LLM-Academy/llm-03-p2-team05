#!/usr/bin/env node
/* 품질 평가를 돌리고 점수표를 eval/results/에 남긴다.
   AI=claude면 실제 AI로, 아니면 가짜 AI로 돈다. 키는 .env에서만 읽고 어디에도 적지 않는다.
   사용: npm run eval            (모든 가상 학생)
        npm run eval -- --only p1-vi */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadJobs } from '../src/jobs.js';
import { claudeAI, fakeAI, withDailyLimit } from '../src/ai.js';
import { runEval, toMarkdown, summaryLines } from '../src/eval.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = '사용: npm run eval [-- --only p1-vi] [--out eval/results]';

export function parseArgs(argv) {
  const o = { only: '', out: path.join(root, 'eval', 'results') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') o.only = argv[++i] || '';
    else if (a === '--out') o.out = path.resolve(argv[++i] || o.out);
    else if (a === '-h' || a === '--help') o.help = true;
    else throw new Error('모르는 옵션 ' + a + '\n' + USAGE);
  }
  return o;
}

export async function makeAI(env) {
  const mode = env.AI || 'fake';
  if (mode === 'fake') return { mode, ai: fakeAI };
  if (mode !== 'claude') throw new Error('AI는 fake나 claude여야 합니다.');
  const sdk = await import('@anthropic-ai/sdk').catch(() => { throw new Error('먼저 설치해 주세요: npm install @anthropic-ai/sdk'); });
  if (!env.ANTHROPIC_API_KEY) delete env.ANTHROPIC_API_KEY;
  return { mode, ai: withDailyLimit(claudeAI(new sdk.default(), { model: env.AI_MODEL || undefined, log() {} }), Number(env.EVAL_MAX_CALLS) || 150) };
}

export async function run(argv, { env = process.env, ai: given, log = console.log, now = new Date() } = {}) {
  const o = parseArgs(argv);
  if (o.help) { log(USAGE); return null; }
  const { mode, ai } = given ? { mode: env.AI || 'fake', ai: given } : await makeAI(env);
  const { jobs, problems } = loadJobs(fs.readFileSync(path.join(root, 'data', 'jobs.example.csv'), 'utf8'));
  if (problems.length) throw new Error('예시 공고 표에 잘못된 줄이 있습니다: ' + problems[0]);
  const { personas, common_planted: common } = JSON.parse(fs.readFileSync(path.join(root, 'eval', 'personas.json'), 'utf8'));
  let calls = 0; const counted = (...a) => { calls++; return ai(...a); };
  log('품질 평가 시작 (AI: ' + mode + '). 학생 한 명에 AI를 12번쯤 부릅니다.');
  const card = await runEval({ ai: counted, jobs, personas, common, only: o.only, mode, now, log: m => log('  ' + m) });
  card.calls = calls;
  fs.mkdirSync(o.out, { recursive: true });
  const stamp = now.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-'), base = path.join(o.out, stamp + '-' + mode + (o.only ? '-' + o.only : ''));
  fs.writeFileSync(base + '.json', JSON.stringify(card, null, 2) + '\n');
  fs.writeFileSync(base + '.md', toMarkdown(card) + '\n');
  log('');
  for (const line of summaryLines(card)) log(line);
  log('AI 호출 ' + calls + '회. 점수표: ' + path.relative(root, base) + '.md');
  return { card, file: base + '.md' };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
