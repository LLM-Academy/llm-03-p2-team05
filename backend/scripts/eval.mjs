#!/usr/bin/env node
/* 품질 평가를 돌리고 점수표를 eval/results/에 남긴다.
   AI=claude면 실제 AI로, 아니면 가짜 AI로 돈다. 키는 .env에서만 읽고 어디에도 적지 않는다.
   사용: npm run eval            (모든 가상 학생)
        npm run eval -- --only p1-vi
        npm run eval -- --how      (첫 경험 뒤 "어떻게 했나요, 결과는요?" 질문과 답을 넣고 돌린다)
   같은 설정으로 돌린 지난 점수표가 결과 폴더에 있으면 자동으로 나란히 비교한다. --compare 파일, --no-compare로 바꿀 수 있다. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadJobs } from '../src/jobs.js';
import { claudeAI, fakeAI, withDailyLimit } from '../src/ai.js';
import { runEval, toMarkdown, summaryLines, compareRows } from '../src/eval.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = '사용: npm run eval [-- --only p1-vi] [--how] [--compare eval/results/지난결과.json | --no-compare] [--out eval/results]';

export function parseArgs(argv) {
  const o = { only: '', out: path.join(root, 'eval', 'results'), how: false, compare: '', noCompare: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') o.only = argv[++i] || '';
    else if (a === '--out') o.out = path.resolve(argv[++i] || o.out);
    else if (a === '--how') o.how = true;
    else if (a === '--compare') o.compare = path.resolve(argv[++i] || '');
    else if (a === '--no-compare') o.noCompare = true;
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
  const card = await runEval({ ai: counted, jobs, personas, common, only: o.only, mode, now, how: o.how, log: m => log('  ' + m) });
  card.calls = calls;
  fs.mkdirSync(o.out, { recursive: true });
  const stamp = now.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-'), kind = '-' + mode + (o.how ? '-how' : '') + (o.only ? '-' + o.only : ''), base = path.join(o.out, stamp + kind);
  const prev = o.noCompare ? '' : o.compare || previousCard(o.out, kind, stamp);
  if (prev) {
    const old = JSON.parse(fs.readFileSync(prev, 'utf8'));
    card.compare = { file: path.relative(root, prev), sameInput: !!old.how === !!card.how, rows: compareRows(old, card) };
  }
  fs.writeFileSync(base + '.json', JSON.stringify(card, null, 2) + '\n');
  fs.writeFileSync(base + '.md', toMarkdown(card) + '\n');
  log('');
  for (const line of summaryLines(card)) log(line);
  log('AI 호출 ' + calls + '회. 점수표: ' + path.relative(root, base) + '.md');
  return { card, file: base + '.md' };
}

/* 같은 설정(모드, 되묻기, 학생)으로 돌린 가장 최근의 다른 점수표. 파일 이름이 "날짜-시각-설정.json"이다 */
export function previousCard(dir, kind, stamp) {
  if (!fs.existsSync(dir)) return '';
  const same = fs.readdirSync(dir).filter(f => /^\d{8}-\d{4}-/.test(f) && f.slice(14) === kind.slice(1) + '.json' && f.slice(0, 13) !== stamp).sort();
  return same.length ? path.join(dir, same.at(-1)) : '';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
