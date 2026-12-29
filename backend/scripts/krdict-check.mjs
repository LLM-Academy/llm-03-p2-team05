#!/usr/bin/env node
/*
 * 한국어기초사전 API를 실제로 불러 용어 풀이를 확인한다.
 *
 *   node --env-file=.env scripts/krdict-check.mjs 결격 우대 기간제
 *   node --env-file=.env scripts/krdict-check.mjs --jobs data/jobs.draft.csv --limit 10
 *
 * - 키는 KR_DICT_API_KEY 환경변수로만 받고 화면에 찍지 않는다.
 * - 결과는 data/.cache/krdict.json에 담아 두고, 같은 말은 다시 부르지 않는다(--no-cache로 끈다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createKrdict, findTerms, NUM_MIN, clampNum } from '../src/krdict.js';
import { parseCSV } from '../src/jobs.js';
import { redactKey } from '../src/api-cache.js';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_CACHE = path.join(BACKEND_ROOT, 'data', '.cache', 'krdict.json');

export const USAGE = `한국어기초사전 용어 풀이 확인

사용법:
  node --env-file=.env scripts/krdict-check.mjs [옵션] 용어...

옵션:
  --jobs <CSV>     공고 표의 직무·업무 내용에서 업무 용어를 찾아 풀이한다
  --limit <수>     --jobs로 찾을 용어 수 (기본 10)
  --num <수>       한 번에 받을 검색 결과 수. 10~100으로 맞춘다 (기본 10)
  --no-cache       캐시를 쓰지 않는다
  --help, -h       이 안내
`;

export function parseArgs(argv) {
  const o = { terms: [], jobs: null, limit: 10, num: NUM_MIN, cache: true, help: false, error: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) o.error = `${a} 뒤에 값이 필요합니다`; return v; };
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--jobs') o.jobs = next();
    else if (a === '--limit') o.limit = Math.max(1, Number(next()) || 10);
    else if (a === '--num') o.num = clampNum(next());
    else if (a === '--no-cache') o.cache = false;
    else if (a.startsWith('--')) o.error = `모르는 옵션: ${a}`;
    else o.terms.push(a);
  }
  if (!o.error && !o.help && !o.terms.length && !o.jobs) o.error = '찾을 용어나 --jobs를 주세요';
  return o;
}

function termsFromJobs(file, limit) {
  const [head = [], ...rows] = parseCSV(fs.readFileSync(file, 'utf8'));
  const cols = ['직무', '업무 내용'].map(c => head.indexOf(c)).filter(i => i >= 0);
  const text = rows.map(r => cols.map(i => r[i] || '').join(' ')).join('\n');
  return findTerms(text).slice(0, limit);
}

export async function run(argv = process.argv.slice(2), {
  env = process.env, log = console.log, error = console.error, fetchImpl = globalThis.fetch, cacheFile = DEFAULT_CACHE, sleep,
} = {}) {
  const o = parseArgs(argv);
  if (o.help) { log(USAGE); return 0; }
  if (o.error) { error(o.error); error(USAGE); return 1; }
  const key = String(env.KR_DICT_API_KEY || '').trim();
  if (!key) { error('KR_DICT_API_KEY 환경변수가 없습니다. backend/.env에 적고 node --env-file=.env 로 실행하세요.'); return 1; }

  let terms = o.terms;
  if (o.jobs) {
    try { terms = [...terms, ...termsFromJobs(path.resolve(o.jobs), o.limit)]; }
    catch (e) { error(`${o.jobs}를 읽지 못했습니다 (${e.code || e.message})`); return 1; }
  }
  terms = [...new Set(terms)];
  const dict = createKrdict({ key, fetchImpl, cacheFile: o.cache ? cacheFile : null, num: o.num, sleep });

  let failed = 0;
  for (const t of terms) {
    try {
      const r = await dict.lookup(t);
      if (!r.found) { log(`- ${t}: 사전에 없음${r.cached ? ' (캐시)' : ''}`); continue; }
      const en = [r.wordEn, r.meaningEn].filter(Boolean).join(' — ');
      log(`- ${t} [${r.grade || '등급 없음'}${r.pos ? ', ' + r.pos : ''}]${r.cached ? ' (캐시)' : ''}`);
      log(`  쉬운 뜻: ${r.meaningKo || '(뜻풀이 없음)'}`);
      log(`  English: ${en || '(번역 없음)'}`);
    } catch (e) {
      failed++;
      error(`- ${t}: 실패 — ${redactKey(e.message, key)}`);
      if (e.code === 'CALL_LIMIT' || e.code === 'NO_KEY') break;
    }
  }
  if (o.cache) dict.save();
  log(`API 호출 ${dict.calls}회, 용어 ${terms.length}개, 실패 ${failed}개`);
  return failed ? 1 : 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) run().then(code => { process.exitCode = code; });
