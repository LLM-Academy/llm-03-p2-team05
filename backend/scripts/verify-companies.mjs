#!/usr/bin/env node
/*
 * 공고 회사가 실제로 있는지, 영업 중인지 공공데이터 API 2종으로 교차 확인한다.
 *
 *   node --env-file=.env scripts/verify-companies.mjs [--jobs data/jobs.draft.csv] [--bno-file data/company-ids.csv]
 *
 * - 국민연금공단 가입 사업장(V2): 회사 이름으로 사업장을 찾는다. 이름이 비슷한 다른 사업장일 수 있어 "후보"로만 적는다.
 * - 국세청 사업자 상태조회: 사업자등록번호가 있어야 한다(API에 이름 검색이 없음). 번호는 --bno-file에 사람이 적는다.
 * - 키는 PUBLIC_DATA_API_KEY 환경변수로만 받고, 출력·오류·캐시에 남기지 않는다.
 * - 응답은 data/.cache/company-check.json에 담아 두고(기본 7일), 호출 사이를 띄우고 한 번에 부르는 횟수를 제한한다.
 * - 결과 data/company-check.csv와 번호 파일 data/company-ids.csv는 .gitignore에 있다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseCSV } from '../src/jobs.js';
import { createFileCache, createLimiter, plainKey, redactKey, CallLimitError } from '../src/api-cache.js';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULTS = {
  jobs: path.join(BACKEND_ROOT, 'data', 'jobs.draft.csv'),
  out: path.join(BACKEND_ROOT, 'data', 'company-check.csv'),
  cache: path.join(BACKEND_ROOT, 'data', '.cache', 'company-check.json'),
  cacheDays: 7,
  delayMs: 300,
  maxCalls: 200,
};
export const ENDPOINTS = {
  npsList: 'https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2/getBassInfoSearchV2',
  npsDetail: 'https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2/getDetailInfoSearchV2',
  ntsStatus: 'https://api.odcloud.kr/api/nts-businessman/v1/status',
};
export const BUSAN_CODE = '26'; // 국민연금 ldongAddrMgplDgCd: 부산 (2026-12-29 실측 문서)
const NTS_BATCH = 100; // 국세청 1회 최대 100건
const TIMEOUT_MS = 30_000;
const USER_AGENT = 'BusanJobBuddy-verifyCompanies/1.0';

export const OUT_COLUMNS = [
  '회사', '검색 이름', '국민연금 결과', '국민연금 후보 수', '국민연금 등록 후보 수', '국민연금 후보 예시', '가입자 수',
  '사업자등록번호', '번호 앞6자리 일치', '국세청 상태', '과세 유형', '판정', '메모', '확인 날짜',
];

export const USAGE = `공고 회사 교차 검증 (국민연금 가입 사업장 + 국세청 사업자 상태)

사용법:
  node --env-file=.env scripts/verify-companies.mjs [옵션]

옵션:
  --jobs <CSV>         공고 표 (기본 data/jobs.draft.csv)
  --bno-file <CSV>     회사,사업자등록번호 두 칸 표. 있으면 국세청 상태도 본다
  --out <CSV>          결과 파일 (기본 data/company-check.csv)
  --all-regions        국민연금에서 부산으로 좁히지 않고 전국에서 찾는다
  --detail             국민연금 등록 후보 1곳의 가입자 수를 더 부른다 (회사마다 1회 더)
  --delay-ms <ms>      호출 사이 쉬는 시간 (기본 300)
  --max-calls <수>     이번 실행의 최대 호출 수 (기본 200)
  --cache-days <일>    캐시 기한 (기본 7, 0이면 캐시 안 씀)
  --dry-run            API를 부르지 않고 할 일과 예상 호출 수만 보여 준다
  --help, -h           이 안내
`;

/* ---------- 작은 도우미 ---------- */

const collapse = v => String(v ?? '').replace(/\s+/g, ' ').trim();
export const todayKst = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);

/* "(주)벡스코", "한국남부발전(주)", "(재)우체국물류지원단" → 법인 표시를 빼고 검색할 이름 */
export function searchName(company) {
  return collapse(company)
    .replace(/\((주|재|사|유|합|株)\)|㈜|㈔|㈐/g, ' ')
    .replace(/주식회사|재단법인|사단법인|유한회사|합자회사|유한책임회사/g, ' ')
    .replace(/\s+/g, '')
    .trim();
}

/* 사업자등록번호 10자리와 검증 숫자를 확인한다. 하이픈은 지운다 */
export function normalizeBno(v) {
  const d = String(v ?? '').replace(/[^0-9]/g, '');
  return d.length === 10 ? d : '';
}
export function isValidBno(v) {
  const d = normalizeBno(v);
  if (!d) return false;
  const n = [...d].map(Number), w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = w.reduce((s, x, i) => s + x * n[i], 0);
  sum += Math.floor((n[8] * 5) / 10);
  return (10 - (sum % 10)) % 10 === n[9];
}

/* ---------- 응답 읽기 ---------- */

/* 공공데이터포털 게이트웨이 오류는 dataType=json이어도 XML로 올 때가 있다 */
function gatewayError(text) {
  const t = String(text).trim();
  if (!t.startsWith('<')) return null;
  const pick = tag => (new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(t)?.[1] || '').trim();
  const code = pick('returnReasonCode') || pick('resultCode');
  const msg = pick('returnAuthMsg') || pick('errMsg') || pick('resultMsg');
  return `API 오류 ${code} ${msg}`.trim();
}

export function parseNpsList(text) {
  const g = gatewayError(text);
  if (g) throw new Error(g);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('국민연금 응답(JSON)을 읽지 못했습니다: ' + collapse(text).slice(0, 80)); }
  const header = data?.response?.header || {};
  if (String(header.resultCode ?? '') !== '00') throw new Error(`국민연금 API 오류 ${header.resultCode ?? ''} ${header.resultMsg ?? ''}`.trim());
  const body = data.response.body || {};
  const raw = body?.items?.item;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return {
    total: Number(body.totalCount) || 0,
    items: items.map(i => ({
      seq: String(i.seq ?? ''),
      name: collapse(i.wkplNm),
      bnoPrefix: String(i.bzowrRgstNo ?? '').replace(/[^0-9]/g, '').slice(0, 6),
      registered: String(i.wkplJnngStcd) === '1',
      corp: String(i.wkplStylDvcd) === '1',
      address: collapse(i.wkplRoadNmDtlAddr),
      dataMonth: String(i.dataCrtYm ?? ''),
    })),
  };
}

export function parseNpsDetail(text) {
  const g = gatewayError(text);
  if (g) throw new Error(g);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('국민연금 상세 응답(JSON)을 읽지 못했습니다'); }
  const header = data?.response?.header || {};
  if (String(header.resultCode ?? '') !== '00') throw new Error(`국민연금 상세 API 오류 ${header.resultCode ?? ''} ${header.resultMsg ?? ''}`.trim());
  const raw = data.response.body?.item ?? data.response.body?.items?.item;
  const item = Array.isArray(raw) ? raw[0] : raw;
  return { members: item && item.jnngpCnt !== undefined ? Number(item.jnngpCnt) : null };
}

export function parseNtsStatus(text) {
  const g = gatewayError(text);
  if (g) throw new Error(g);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('국세청 응답(JSON)을 읽지 못했습니다: ' + collapse(text).slice(0, 80)); }
  if (data?.status_code !== 'OK') throw new Error(`국세청 API 오류 ${data?.status_code ?? data?.code ?? ''} ${data?.msg ?? data?.message ?? ''}`.trim());
  const out = {};
  for (const d of data.data || []) {
    out[normalizeBno(d.b_no)] = {
      state: d.b_stt || '',
      stateCode: d.b_stt_cd || '',
      taxType: d.tax_type || '',
      endDate: d.end_dt || '',
    };
  }
  return out;
}

/* ---------- 판정 ---------- */

/* 국세청 상태를 먼저 보고, 없으면 국민연금 후보만으로 "부분 확인"까지만 말한다 */
export function verdict({ nps, nts, bno, bnoValid }) {
  const memo = [];
  if (nps?.error) memo.push('국민연금 조회 실패: ' + nps.error);
  if (nts?.error) memo.push('국세청 조회 실패: ' + nts.error);
  if (bno && !bnoValid) memo.push('사업자등록번호 검증 숫자가 맞지 않음(오타 확인)');
  if (nps && !nps.error && nps.total > 0) memo.push('국민연금 후보는 이름이 비슷한 사업장이라 같은 회사인지 사람이 확인해야 함');

  let label = '확인 못 함';
  if (nts?.stateCode === '01') label = '영업 중(국세청)';
  else if (nts?.stateCode === '02') label = '주의: 휴업(국세청)';
  else if (nts?.stateCode === '03') label = '주의: 폐업(국세청)';
  else if (nts && !nts.error && nts.state === '' && nts.taxType) label = '주의: 국세청 미등록 번호';
  else if (nps && !nps.error && nps.registeredCount > 0) label = '부분 확인(국민연금 등록 후보만)';
  else if (nps && !nps.error && nps.total > 0) label = '주의: 국민연금 후보가 모두 탈퇴';
  if (!bno) memo.push('사업자등록번호가 없어 국세청 상태는 보지 않음');
  return { label, memo: memo.join(' / ') };
}

/* ---------- 인자 ---------- */

export function parseArgs(argv) {
  const o = { jobs: DEFAULTS.jobs, bnoFile: null, out: DEFAULTS.out, allRegions: false, detail: false, delayMs: DEFAULTS.delayMs, maxCalls: DEFAULTS.maxCalls, cacheDays: DEFAULTS.cacheDays, dryRun: false, help: false, error: null };
  const num = (a, v, min) => { const n = Number(v); if (!Number.isFinite(n) || n < min) { o.error = `${a}에는 ${min} 이상의 숫자를 줍니다`; return null; } return Math.trunc(n); };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v === undefined || v.startsWith('--')) o.error = `${a} 뒤에 값이 필요합니다`; return v; };
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--jobs') o.jobs = next();
    else if (a === '--bno-file') o.bnoFile = next();
    else if (a === '--out') o.out = next();
    else if (a === '--all-regions') o.allRegions = true;
    else if (a === '--detail') o.detail = true;
    else if (a === '--dry-run') o.dryRun = true;
    else if (a === '--delay-ms') o.delayMs = num(a, next(), 0) ?? o.delayMs;
    else if (a === '--max-calls') o.maxCalls = num(a, next(), 1) ?? o.maxCalls;
    else if (a === '--cache-days') o.cacheDays = num(a, next(), 0) ?? o.cacheDays;
    else o.error = `모르는 옵션: ${a}`;
  }
  return o;
}

function readTable(file) {
  const [head = [], ...rows] = parseCSV(fs.readFileSync(file, 'utf8'));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/* 공고 표에서 회사 이름을 겹치지 않게 뽑는다(처음 나온 순서) */
export function companiesFromJobs(rows) {
  const seen = new Set(), out = [];
  for (const r of rows) {
    const c = collapse(r['회사']);
    if (c && !seen.has(c)) { seen.add(c); out.push(c); }
  }
  return out;
}

export function readBnoFile(rows) {
  const map = new Map();
  for (const r of rows) {
    const c = collapse(r['회사']), b = normalizeBno(r['사업자등록번호']);
    if (c && b) map.set(c, b);
  }
  return map;
}

/* ---------- 부르기 ---------- */

export function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCsv = rows => [OUT_COLUMNS.join(','), ...rows.map(r => OUT_COLUMNS.map(c => csvCell(r[c])).join(','))].join('\n') + '\n';

export async function run(argv = process.argv.slice(2), {
  env = process.env, log = console.log, error = console.error, fetchImpl = globalThis.fetch, now = new Date(), sleep, cacheFile = DEFAULTS.cache,
  clock = () => Date.now(),
} = {}) {
  const o = parseArgs(argv);
  if (o.help) { log(USAGE); return 0; }
  if (o.error) { error(o.error); error(USAGE); return 1; }

  let companies, bnos = new Map();
  try { companies = companiesFromJobs(readTable(path.resolve(o.jobs))); }
  catch (e) { error(`${o.jobs}를 읽지 못했습니다 (${e.code || e.message})`); return 1; }
  if (o.bnoFile) {
    try { bnos = readBnoFile(readTable(path.resolve(o.bnoFile))); }
    catch (e) { error(`${o.bnoFile}를 읽지 못했습니다 (${e.code || e.message})`); return 1; }
  }

  const ntsNeeded = companies.filter(c => bnos.has(c)).length;
  const estimate = companies.length * (o.allRegions ? 1 : 2) + (o.detail ? companies.length : 0) + Math.ceil(ntsNeeded / NTS_BATCH);
  log(`회사 ${companies.length}곳, 사업자등록번호 있는 곳 ${ntsNeeded}곳. 예상 최대 호출 ${estimate}회 (캐시에 있으면 줄어듦, 한도 ${o.maxCalls}회)`);
  if (o.dryRun) { for (const c of companies) log(`- ${c} → "${searchName(c)}"${bnos.has(c) ? ' (번호 있음)' : ''}`); log('--dry-run: API를 부르지 않았습니다.'); return 0; }

  const key = plainKey(env.PUBLIC_DATA_API_KEY || '');
  if (!key) {
    error('PUBLIC_DATA_API_KEY 환경변수가 없습니다. backend/.env에 적고 node --env-file=.env 로 실행하세요.');
    return 1;
  }

  const cache = createFileCache({ file: o.cacheDays > 0 ? cacheFile : null, ttlDays: o.cacheDays, now: clock });
  const limiter = createLimiter({ minIntervalMs: o.delayMs, maxCalls: o.maxCalls, sleep, now: clock });
  const safe = e => redactKey(e?.message || String(e), key).replace(/\s+/g, ' ').slice(0, 160);

  async function call(url, init) {
    await limiter.wait();
    let res, text;
    try {
      res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      text = await res.text();
    } catch (e) { throw new Error('연결 실패: ' + (e?.message || e)); }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${collapse(text).slice(0, 100)}`);
    return text;
  }

  async function npsSearch(name, region) {
    const ck = `nps|${region || 'all'}|${name}`;
    if (cache.has(ck)) return cache.get(ck);
    const u = new URL(ENDPOINTS.npsList);
    u.searchParams.set('serviceKey', key);
    u.searchParams.set('dataType', 'json');
    u.searchParams.set('pageNo', '1');
    u.searchParams.set('numOfRows', '100');
    u.searchParams.set('wkplNm', name);
    if (region) u.searchParams.set('ldongAddrMgplDgCd', region);
    const r = parseNpsList(await call(u, { headers: { accept: 'application/json', 'user-agent': USER_AGENT } }));
    cache.set(ck, r);
    return r;
  }

  async function npsMembers(seq) {
    const ck = `npsDetail|${seq}`;
    if (cache.has(ck)) return cache.get(ck);
    const u = new URL(ENDPOINTS.npsDetail);
    u.searchParams.set('serviceKey', key);
    u.searchParams.set('dataType', 'json');
    u.searchParams.set('seq', seq);
    const r = parseNpsDetail(await call(u, { headers: { accept: 'application/json', 'user-agent': USER_AGENT } }));
    cache.set(ck, r);
    return r;
  }

  /* 국세청은 100건씩 묶어 부른다. 캐시에 있는 번호는 빼고 부른다 */
  const ntsResult = new Map();
  const ntsTodo = [...new Set([...bnos.values()])].filter(b => {
    const hit = cache.get(`nts|${b}`);
    if (hit) ntsResult.set(b, hit);
    return !hit;
  });
  let ntsError = null;
  for (let i = 0; i < ntsTodo.length && !ntsError; i += NTS_BATCH) {
    const batch = ntsTodo.slice(i, i + NTS_BATCH);
    try {
      const u = new URL(ENDPOINTS.ntsStatus);
      u.searchParams.set('serviceKey', key);
      u.searchParams.set('returnType', 'JSON');
      const r = parseNtsStatus(await call(u, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': USER_AGENT },
        body: JSON.stringify({ b_no: batch }),
      }));
      for (const b of batch) if (r[b]) { ntsResult.set(b, r[b]); cache.set(`nts|${b}`, r[b]); }
    } catch (e) { ntsError = safe(e); }
  }

  const rows = [], today = todayKst(now);
  let stopped = false;
  for (const company of companies) {
    const name = searchName(company), bno = bnos.get(company) || '';
    let nps = null;
    if (stopped) nps = { error: '호출 한도로 건너뜀' };
    else {
      try {
        let r = await npsSearch(name, o.allRegions ? null : BUSAN_CODE);
        let scope = o.allRegions ? '전국' : '부산';
        if (!o.allRegions && r.total === 0) { r = await npsSearch(name, null); scope = '전국(부산에 없음)'; }
        const reg = r.items.filter(i => i.registered);
        nps = { ...r, scope, registeredCount: reg.length, sample: (reg.length ? reg : r.items).slice(0, 3).map(i => i.name).join(' | ') };
        if (bno) nps.prefixMatch = r.items.some(i => i.bnoPrefix && i.bnoPrefix === bno.slice(0, 6));
        if (o.detail && reg[0]?.seq) {
          try { nps.members = (await npsMembers(reg[0].seq)).members; }
          catch (e) { if (e instanceof CallLimitError) stopped = true; nps.detailError = safe(e); }
        }
      } catch (e) {
        if (e instanceof CallLimitError) stopped = true;
        nps = { error: safe(e) };
      }
    }
    const nts = bno ? (ntsResult.get(bno) || (ntsError ? { error: ntsError } : { error: '응답에 없음' })) : null;
    const v = verdict({ nps, nts, bno, bnoValid: bno ? isValidBno(bno) : true });
    rows.push({
      '회사': company,
      '검색 이름': name,
      '국민연금 결과': nps?.error ? '실패' : (nps.total ? `후보 ${nps.total}곳 (${nps.scope})` : `없음 (${nps.scope})`),
      '국민연금 후보 수': nps?.error ? '' : nps.total,
      '국민연금 등록 후보 수': nps?.error ? '' : nps.registeredCount,
      '국민연금 후보 예시': nps?.error ? '' : nps.sample,
      '가입자 수': nps?.members ?? '',
      '사업자등록번호': bno,
      '번호 앞6자리 일치': bno && nps && !nps.error ? (nps.prefixMatch ? '예' : '아니오') : '',
      '국세청 상태': nts ? (nts.error ? '실패' : nts.state || nts.taxType) : '',
      '과세 유형': nts && !nts.error ? nts.taxType : '',
      '판정': v.label,
      '메모': v.memo,
      '확인 날짜': today,
    });
  }

  if (o.cacheDays > 0) cache.save();
  const out = path.resolve(o.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, '\uFEFF' + toCsv(rows), 'utf8');

  const count = l => rows.filter(r => r['판정'].startsWith(l)).length;
  log(`API 호출 ${limiter.calls}회. 영업 중 ${count('영업 중')}곳, 부분 확인 ${count('부분 확인')}곳, 주의 ${count('주의')}곳, 확인 못 함 ${count('확인 못 함')}곳`);
  if (ntsError) error('국세청 조회 실패: ' + ntsError);
  if (stopped) error('호출 한도에 닿아 일부 회사를 건너뛰었습니다. --max-calls를 늘리거나 캐시가 남은 상태로 다시 돌리세요.');
  log(`결과 파일: ${out}`);
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) run().then(code => { process.exitCode = code; });
