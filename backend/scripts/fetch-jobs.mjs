#!/usr/bin/env node
/*
 * 공공데이터 API 3종에서 부산 공고를 받아 jobs.csv 초안(반자동)을 만든다.
 *
 *   PUBLIC_DATA_API_KEY=... node scripts/fetch-jobs.mjs [--out 경로] [--dry-run] [--input-dir 폴더]
 *
 * - 재정경제부 공공기관 채용정보(1순위) · 행안부 지방공공기관 채용정보(보조) · 한국관광공사 관광인 채용정보(보조)
 * - API가 주지 않는 칸(직무 분야, 업무 내용, 한국어, 필수/우대 언어, 비자 등)은 추측하지 않고 비워 둔다.
 * - 키는 환경변수 PUBLIC_DATA_API_KEY로만 받고, 출력·오류 메시지에서 serviceKey 값을 지운다.
 * - 인증키(.env)와 실제 표(jobs.csv)는 공개 저장소에 올리지 않는다(.gitignore 참고). 초안 jobs.draft.csv는 사람이 검토하려고 올려 둔다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COLUMNS } from '../src/jobs.js';
import { buildDetails, detailCsv } from './job-details.mjs';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(BACKEND_ROOT, 'data', 'jobs.draft.csv');
const DEFAULT_DETAIL_CACHE = path.join(BACKEND_ROOT, 'data', '.cache', 'moef-detail.json');
/* --out이 a/jobs.draft.csv면 검토 파일은 a/jobs.draft.detail.csv */
export const detailPathFor = out => out.replace(/\.csv$/i, '') + '.detail.csv';
const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const TIMEOUT_MS = 30_000;
const USER_AGENT = 'BusanJobBuddy-fetchJobs/1.0';

export const ENDPOINTS = {
  moef: 'https://apis.data.go.kr/1051000/recruitment/list',
  local: 'https://apis.data.go.kr/B551982/openApiEmployInfo/openXmlEmployInfo',
  tour: 'https://apis.data.go.kr/B551011/tursmService/syncList',
};

export const USAGE = `공고 초안 수집 스크립트 (공공데이터 API 3종)

사용법:
  PUBLIC_DATA_API_KEY=<공공데이터포털 인증키> node scripts/fetch-jobs.mjs [옵션]
  (.env에 적어 두었다면: node --env-file=.env scripts/fetch-jobs.mjs)

옵션:
  --out <경로>        초안 CSV를 쓸 곳 (기본: backend/data/jobs.draft.csv)
  --dry-run           API만 불러 결과 요약만 보고 파일은 쓰지 않는다
  --input-dir <폴더>  API를 부르지 않고 저장해 둔 응답(moef.json, local.xml, tour.json)으로 만든다
  --detail            공고마다 지원 자격·우대·결격 사유·전형·첨부 파일 원문을 모아 검토 파일을 따로 쓴다
                      (재정경제부 상세 API를 공고마다 1번 부름, 캐시 3일, 호출 간격 0.3초, 최대 120회)
  --detail-out <경로> 검토 파일을 쓸 곳 (기본: 초안 파일 이름에 .detail.csv)
  --help, -h          이 안내
`;

/* ---------- 작은 도우미 ---------- */

const collapse = v => String(v ?? '').replace(/\s+/g, ' ').trim();
/* API가 "null", "-" 같은 빈 값을 문자열로 줄 때가 있어 빈 칸으로 바꾼다 */
const blankish = v => {
  const s = collapse(v);
  return s === 'null' || s === 'NULL' || s === '-' ? '' : s;
};
const httpUrl = v => {
  const s = collapse(v);
  return /^https?:\/\//i.test(s) ? s : '';
};

export const todayKst = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);

/* 20270105 또는 2027-01-05를 2027-01-05로 바꾼다. 달력에 없는 날짜면 빈 값 */
export function isoDate(v) {
  const s = String(v ?? '').trim();
  let m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (!m) m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return '';
  const out = `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(out + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === out ? out : '';
}

/* 팀 학력 값: 무관 / 고졸 / 전문학사 / 학사 / 석사. 모르는 값이 섞이면 비워 둔다 */
const DEGREE_RANK = { 무관: 0, 고졸: 1, 전문학사: 2, 학사: 3, 석사: 4 };
const degreeToken = t => {
  const s = t.replace(/\s/g, '');
  if (s === '무관' || s.includes('학력무관')) return '무관';
  if (s.includes('전문대') || s.includes('초대졸') || s.includes('대졸(2~3년)') || s.includes('2~3년')) return '전문학사';
  if (s.includes('대졸(4년)') || s.includes('4년제') || s.includes('학사')) return '학사';
  if (s.includes('석사')) return '석사';
  if (s.includes('고졸') || s.includes('고등학교')) return '고졸';
  return '';
};
export function mapDegree(v) {
  const s = blankish(v);
  if (!s) return '';
  const parts = s.split(/[,/]/).map(x => x.trim()).filter(Boolean);
  const mapped = parts.map(degreeToken);
  if (!mapped.length || mapped.some(x => !x)) return '';
  if (mapped.includes('무관')) return '무관';
  /* "대졸(2~3년),대졸(4년)"처럼 둘 중 하나면 되는 경우는 낮은 학력으로 본다 */
  return mapped.sort((a, b) => DEGREE_RANK[a] - DEGREE_RANK[b])[0];
}

/* 팀 경력 값: 신입 / 신입·경력 / 무관 / 경력. 모르는 값이면 빈 값 */
export function mapCareer(v) {
  const s = blankish(v);
  if (!s) return '';
  if (s === '신입') return '신입';
  if (s === '경력') return '경력';
  if (s === '무관') return '무관';
  if (/^신입\s*[+·\/]\s*경력$/.test(s)) return '신입·경력';
  return '';
}

/* 오류 메시지에서 인증키를 지운다 */
export function redact(text, key = '') {
  let s = String(text ?? '');
  s = s.replace(/(serviceKey(?:=|%3D))[^&\s"'<>]*/gi, '$1<REDACTED>');
  if (key) s = s.split(key).join('<REDACTED>');
  return s;
}

/* ---------- 응답 읽기 ---------- */

export function parseXmlItems(xml) {
  const out = [];
  for (const m of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const obj = {};
    for (const f of m[1].matchAll(/<([A-Za-z0-9_]+)>([\s\S]*?)<\/\1>/g)) obj[f[1]] = decodeXml(f[2]).trim();
    out.push(obj);
  }
  return out;
}
function decodeXml(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, e) => {
    const named = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e];
    if (named) return named;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : '';
  });
}

const parseJson = text => {
  try { return JSON.parse(text); } catch { throw new Error('JSON을 읽지 못했습니다: ' + collapse(text).slice(0, 80)); }
};

export function parseMoefBody(text) {
  const data = parseJson(text);
  if (String(data?.resultCode) !== '200') throw new Error(`API 오류 resultCode=${data?.resultCode ?? ''} ${data?.resultMsg ?? ''}`.trim());
  return { total: Number(data.totalCount) || 0, items: Array.isArray(data.result) ? data.result : [] };
}

export function parseLocalXml(xml) {
  const code = (/<resultCode>\s*([^<]*?)\s*<\/resultCode>/.exec(xml) || [])[1] ?? '';
  const msg = (/<resultMsg>\s*([^<]*?)\s*<\/resultMsg>/.exec(xml) || [])[1] ?? '';
  if (code === '3') return []; // NONOTEXISTDATA_ERROR: 그 지역에 자료가 없음
  if (code !== '0') throw new Error(`API 오류 resultCode=${code} ${msg}`.trim());
  return parseXmlItems(xml);
}

export function parseTourBody(text) {
  const data = parseJson(text);
  const head = data?.response?.header;
  if (!head) throw new Error(`API 오류 resultCode=${data?.resultCode ?? ''} ${data?.resultMsg ?? ''}`.trim());
  if (String(head.resultCode) !== '0000') throw new Error(`API 오류 resultCode=${head.resultCode} ${head.resultMsg ?? ''}`.trim());
  const body = data.response.body || {};
  const raw = body?.items?.item;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return { total: Number(body.totalCount) || 0, items };
}

async function getText(url, params, key, fetchImpl) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  u.searchParams.set('serviceKey', key); // 키는 요청에만 쓰고 로그에 남기지 않는다
  const res = await fetchImpl(u, {
    headers: { accept: '*/*', 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${collapse(text).slice(0, 100)}`.trim());
  return text;
}

/* --input-dir: 저장해 둔 응답을 읽는다. api-probe처럼 {body: "..."} 껍데기면 안의 body를 쓴다 */
function readInput(dir, filename) {
  const file = path.join(dir, filename);
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (e) { throw new Error(`${filename} 파일을 읽지 못했습니다 (${e.code || 'error'})`); }
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('{')) {
    try { const j = JSON.parse(trimmed); if (j && typeof j.body === 'string') return j.body; } catch { /* 그대로 쓴다 */ }
  }
  return text;
}

/* ---------- API 3종 불러오기 ---------- */

async function loadMoef(key, { fetchImpl, inputDir }) {
  if (inputDir) return parseMoefBody(readInput(inputDir, 'moef.json')).items;
  const items = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const text = await getText(ENDPOINTS.moef, {
      resultType: 'json', workRgnLst: 'R3014', ongoingYn: 'Y', numOfRows: PAGE_SIZE, pageNo: page,
    }, key, fetchImpl);
    const { total, items: list } = parseMoefBody(text);
    items.push(...list);
    if (!list.length || list.length < PAGE_SIZE || items.length >= total) break;
  }
  return items;
}

async function loadLocal(key, { fetchImpl, inputDir }) {
  if (inputDir) return parseLocalXml(readInput(inputDir, 'local.xml'));
  /* pageNo/numOfRows는 보내도 이 API는 무시하고 부산 전체를 한 번에 준다 */
  const text = await getText(ENDPOINTS.local, { sidoCd: '007002', type: 'xml' }, key, fetchImpl);
  return parseLocalXml(text);
}

async function loadTour(key, { fetchImpl, inputDir }) {
  if (inputDir) return parseTourBody(readInput(inputDir, 'tour.json')).items;
  const items = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    /* ordtmEmpmnYn은 요청 파라미터로 넣으면 오류가 나는 응답 전용 필드라 보내지 않는다 */
    const text = await getText(ENDPOINTS.tour, {
      MobileOS: 'ETC', MobileApp: 'BusanJobBuddy', _type: 'json', regnCd: '6', showYn: 'Y', numOfRows: PAGE_SIZE, pageNo: page,
    }, key, fetchImpl);
    const { total, items: list } = parseTourBody(text);
    items.push(...list);
    if (!list.length || list.length < PAGE_SIZE || items.length >= total) break;
  }
  return items;
}

/* ---------- API 응답 → jobs.csv 한 줄 ---------- */

const emptyRow = () => Object.fromEntries(COLUMNS.map(c => [c, '']));

/* 재정경제부 공공기관 채용정보: 원문 링크·마감일·학력·고용형태·경력·직무분야 이름이 구조화돼 있다 */
export function moefRow(item, today) {
  const sn = blankish(item?.recrutPblntSn);
  if (!sn) return null;
  return {
    ...emptyRow(),
    '번호': `moef-${sn}`,
    '회사': collapse(item.instNm),
    '직무': collapse(item.recrutPbancTtl),
    /* 직무 분야·업무 내용은 팀 8분류에 맞춰 사람이 고르고 요약한다 (복사 금지) */
    '근무 지역': collapse(item.workRgnNmLst).replace(/\s*,\s*/g, ', '),
    '고용 형태': collapse(item.hireTypeNmLst),
    '학력': mapDegree(item.acbgCondNmLst),
    '경력': mapCareer(item.recrutSeNm),
    '마감일': isoDate(item.pbancEndYmd),
    '원문 링크': httpUrl(item.srcUrl),
    '확인 날짜': today,
  };
}

/* 행안부 지방공공기관 채용정보: 학력 칸이 없고, 근무지 주소·연봉·제출서류가 있다 */
export function localRow(item, today) {
  const no = blankish(item?.NO);
  if (!no) return null;
  return {
    ...emptyRow(),
    '번호': `local-${no}`,
    '회사': collapse(item.ENT_NAME),
    '직무': collapse(item.ENT_TITLE),
    '근무 지역': collapse(item.ADDRESS) || collapse(item.SIDO_CD),
    '고용 형태': collapse(item.JOB_TYPE),
    '경력': mapCareer(item.EMPLOY_GB),
    '연봉': blankish(item.YEARINCOME),
    '제출 서류': blankish(item.EXHIBIT),
    '마감일': isoDate(item.PUB_END_DATE),
    '원문 링크': httpUrl(item.URL),
    '확인 날짜': today,
  };
}

/* 관광인 급여: 실측 문서(docs/공공데이터_API_7종_실측결과.md)에서 JC0601은 연봉, JC0602는 월급으로 확인한 두 코드만 쓴다.
   다른 코드나 숫자가 아닌 금액은 비워 둔다 */
export function tourSalary(item) {
  const n = Number(String(item?.wageAmt ?? '').replace(/[^0-9]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return '';
  const won = x => x.toLocaleString('ko-KR');
  if (item.salStleCd === 'JC0601') return n % 10000 === 0 ? `${won(n / 10000)}만원` : `${won(n)}원`;
  if (item.salStleCd === 'JC0602') return `월 ${won(n)}원`;
  return '';
}

/* 한국관광공사 관광인 채용정보: 고용형태·학력·경력이 코드라서 코드표 없이는 비워 둔다. 원문 URL 필드도 없다 */
export function tourRow(item, today) {
  const id = blankish(item?.empmnInfoNo);
  if (!id) return null;
  return {
    ...emptyRow(),
    '번호': `tour-${id}`,
    '회사': collapse(item.corpoNm),
    '직무': collapse(item.empmnTtl),
    '근무 지역': collapse(item.wrkpAdres),
    '연봉': tourSalary(item),
    '마감일': isoDate(item.rcptDdlnDe),
    '확인 날짜': today,
  };
}

/* ---------- CSV 쓰기 (src/jobs.js의 parseCSV와 같은 규칙) ---------- */

export function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(rows) {
  return [COLUMNS.join(','), ...rows.map(r => COLUMNS.map(c => csvCell(r[c] ?? '')).join(','))].join('\n') + '\n';
}

/* ---------- 실행 ---------- */

export function parseArgs(argv) {
  const o = { out: null, dryRun: false, inputDir: null, help: false, detail: false, detailOut: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--dry-run') o.dryRun = true;
    else if (a === '--detail') o.detail = true;
    else if (a === '--out' || a === '--input-dir' || a === '--detail-out') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) return { ...o, error: `${a} 뒤에 경로가 필요합니다.` };
      if (a === '--out') o.out = v; else if (a === '--detail-out') { o.detailOut = v; o.detail = true; } else o.inputDir = v;
    } else if (a.startsWith('--out=')) o.out = a.slice('--out='.length);
    else if (a.startsWith('--input-dir=')) o.inputDir = a.slice('--input-dir='.length);
    else return { ...o, error: `모르는 옵션입니다: ${a}` };
  }
  return o;
}

const SOURCES = [
  { key: 'moef', label: '재정경제부 공공기관', load: loadMoef, map: moefRow },
  { key: 'local', label: '행안부 지방공공기관', load: loadLocal, map: localRow },
  { key: 'tour', label: '한국관광공사 관광인', load: loadTour, map: tourRow },
];

export async function run(argv = process.argv.slice(2), {
  env = process.env, log = console.log, error = console.error, fetchImpl = globalThis.fetch, now = new Date(),
  sleep, detailCacheFile = DEFAULT_DETAIL_CACHE,
} = {}) {
  const opts = parseArgs(argv);
  if (opts.help) { log(USAGE); return 0; }
  if (opts.error) { error(opts.error); error(USAGE); return 1; }

  const key = String(env.PUBLIC_DATA_API_KEY || '').trim();
  if (!opts.inputDir && !key) {
    error('PUBLIC_DATA_API_KEY 환경변수가 없습니다. 공공데이터포털(https://www.data.go.kr)에서 발급받은 인증키를 넣어 주세요.');
    error('  예) .env에  PUBLIC_DATA_API_KEY=...  를 적고  node --env-file=.env scripts/fetch-jobs.mjs');
    error('  API를 부르지 않고 저장된 응답으로 돌리려면 --input-dir <폴더>를 줍니다.');
    return 1;
  }

  const today = todayKst(now);
  const rows = [], seen = new Set(), summary = [], raws = new Map();

  for (const s of SOURCES) {
    try {
      const items = await s.load(key, { fetchImpl, inputDir: opts.inputDir });
      let count = 0, dup = 0;
      for (const it of items) {
        const row = s.map(it, today);
        if (!row) continue;
        if (seen.has(row['번호'])) { dup++; continue; }
        seen.add(row['번호']);
        raws.set(row['번호'], { source: s.key, item: it });
        rows.push(row);
        count++;
      }
      summary.push({ ...s, ok: true, count, dup });
    } catch (e) {
      summary.push({ ...s, ok: false, error: redact(e?.message || String(e), key).replace(/\s+/g, ' ').slice(0, 200) });
    }
  }

  const okCount = summary.filter(s => s.ok).length;
  log(`공고 초안 수집 (기준일 ${today})`);
  for (const s of summary) {
    log(s.ok
      ? `- ${s.label}: ${s.count}건` + (s.dup ? ` (번호가 겹쳐 뺀 것 ${s.dup}건)` : '')
      : `- ${s.label}: 실패 — ${s.error}`);
  }
  log(`합계: ${rows.length}건 (성공 ${okCount}곳 / 실패 ${summary.length - okCount}곳)`);

  const empties = COLUMNS
    .map(c => ({ c, n: rows.filter(r => !r[c]).length }))
    .filter(x => x.n > 0)
    .map(x => `${x.c} ${x.n}건`);
  if (rows.length && empties.length) log('빈 칸(사람이 확인해 채울 것): ' + empties.join(', '));

  if (!okCount && !opts.dryRun) error('모든 API에서 받지 못해 파일을 쓰지 않았습니다.');
  if (opts.dryRun) { log('--dry-run: 파일을 쓰지 않았습니다.'); return okCount ? 0 : 1; }
  if (!rows.length) return 1;

  const out = opts.out ? path.resolve(opts.out) : DEFAULT_OUT;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, '\uFEFF' + toCsv(rows), 'utf8');
  log(`초안 파일: ${out}`);

  if (opts.detail) {
    const d = await buildDetails(rows, raws, { key, fetchImpl, today, inputDir: opts.inputDir, cacheFile: opts.inputDir ? null : detailCacheFile, sleep });
    const detailOut = opts.detailOut ? path.resolve(opts.detailOut) : detailPathFor(out);
    fs.mkdirSync(path.dirname(detailOut), { recursive: true });
    fs.writeFileSync(detailOut, '\uFEFF' + detailCsv(d.rows), 'utf8');
    log(`상세: 재정경제부 상세 ${d.ok}건 받음, 실패 ${d.failed}건, 한도로 건너뜀 ${d.skipped}건 (API 호출 ${d.calls}회)`);
    const foreign = d.rows.filter(r => r['외국인 관련 문장(원문)']).length;
    log(`외국인 관련 낱말이 든 공고: ${foreign}건 (원문 문장만 옮김, 판단은 사람이 함)`);
    log(`검토 파일: ${detailOut}`);
  }
  log('이 파일에는 실제 공고가 들어가니 공개 저장소에 올리지 마세요. 빈 칸을 다 채운 뒤 data/jobs.csv로 옮기고 .env의 JOBS_FILE을 바꿉니다.');
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) run().then(code => { process.exitCode = code; });
