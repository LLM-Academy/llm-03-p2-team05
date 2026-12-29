import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV } from '../src/jobs.js';
import {
  ENDPOINTS, BUSAN_CODE, OUT_COLUMNS, searchName, normalizeBno, isValidBno, parseNpsList, parseNpsDetail, parseNtsStatus,
  verdict, parseArgs, companiesFromJobs, run,
} from '../scripts/verify-companies.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = name => fs.readFileSync(path.join(here, 'fixtures', 'verify-companies', name), 'utf8');
const KEY = 'FAKEKEY_abcdefghijklmnopqrstuvwxyz0123456789'; // 가짜 키
const NOW = new Date('2026-12-29T03:00:00+09:00');
const noSleep = async () => {};
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'));
const quiet = () => { const logs = [], errs = []; return { logs, errs, log: m => logs.push(String(m)), error: m => errs.push(String(m)) }; };

function writeJobs(dir, companies) {
  const file = path.join(dir, 'jobs.csv');
  fs.writeFileSync(file, '번호,회사,직무\n' + companies.map((c, i) => `j${i},${c},직무${i}`).join('\n') + '\n');
  return file;
}
function writeBnos(dir, rows) {
  const file = path.join(dir, 'ids.csv');
  fs.writeFileSync(file, '회사,사업자등록번호\n' + rows.map(r => r.join(',')).join('\n') + '\n');
  return file;
}

/* 주소와 회사 이름에 따라 응답을 고르는 가짜 fetch */
function fakeApi(routes = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ u, init });
    const key = u.origin + u.pathname;
    let body = '';
    if (key === ENDPOINTS.npsList) body = (routes.nps || (() => fx('nps-empty.json')))(u);
    else if (key === ENDPOINTS.npsDetail) body = fx('nps-detail.json');
    else if (key === ENDPOINTS.ntsStatus) body = (routes.nts || (() => fx('nts-status.json')))(u, init);
    const status = routes.status ? routes.status(u) : 200;
    return { ok: status === 200, status, text: async () => body };
  };
  fn.calls = calls;
  return fn;
}

test('검색 이름은 법인 표시를 뺀다', () => {
  assert.equal(searchName('(주)벡스코'), '벡스코');
  assert.equal(searchName('한국남부발전(주)'), '한국남부발전');
  assert.equal(searchName('(재)우체국물류지원단'), '우체국물류지원단');
  assert.equal(searchName('주식회사 위드트립'), '위드트립');
  assert.equal(searchName('부산여성가족과 평생교육진흥원'), '부산여성가족과평생교육진흥원');
});

test('사업자등록번호는 10자리와 검증 숫자를 확인한다', () => {
  assert.equal(normalizeBno('124-81-00998'), '1248100998');
  assert.equal(normalizeBno('12481'), '');
  assert.equal(isValidBno('124-81-00998'), true);
  assert.equal(isValidBno('9999999997'), true);
  assert.equal(isValidBno('1234567890'), false);
  assert.equal(isValidBno(''), false);
});

test('국민연금 응답: 여러 건, 한 건, 0건, 게이트웨이 오류', () => {
  const many = parseNpsList(fx('nps-list.json'));
  assert.equal(many.total, 2);
  assert.equal(many.items[0].registered, true);
  assert.equal(many.items[1].registered, false);
  assert.equal(many.items[0].bnoPrefix, '605813');
  const one = parseNpsList(fx('nps-one.json'));
  assert.equal(one.items.length, 1);
  assert.equal(parseNpsList(fx('nps-empty.json')).items.length, 0);
  assert.throws(() => parseNpsList(fx('gateway-error.xml')), /30 SERVICE_KEY_IS_NOT_REGISTERED_ERROR/);
  assert.throws(() => parseNpsList('{"response":{"header":{"resultCode":"99","resultMsg":"ERR"}}}'), /99 ERR/);
  assert.equal(parseNpsDetail(fx('nps-detail.json')).members, 57);
});

test('국세청 응답: 계속사업자와 미등록 번호', () => {
  const r = parseNtsStatus(fx('nts-status.json'));
  assert.equal(r['1248100998'].stateCode, '01');
  assert.equal(r['9999999997'].state, '');
  assert.match(r['9999999997'].taxType, /등록되지 않은/);
  assert.throws(() => parseNtsStatus('{"code":-4,"msg":"등록되지 않은 인증키 입니다."}'), /-4/);
});

test('판정은 국세청을 먼저 보고, 국민연금만 있으면 부분 확인까지만 말한다', () => {
  assert.equal(verdict({ nts: { stateCode: '01' }, bno: '1248100998', bnoValid: true }).label, '영업 중(국세청)');
  assert.equal(verdict({ nts: { stateCode: '03' }, bno: '1', bnoValid: true }).label, '주의: 폐업(국세청)');
  assert.equal(verdict({ nts: { state: '', taxType: '국세청에 등록되지 않은...' }, bno: '1', bnoValid: true }).label, '주의: 국세청 미등록 번호');
  const partial = verdict({ nps: { total: 2, registeredCount: 1 }, bno: '' });
  assert.equal(partial.label, '부분 확인(국민연금 등록 후보만)');
  assert.match(partial.memo, /같은 회사인지 사람이 확인/);
  assert.match(partial.memo, /사업자등록번호가 없어/);
  assert.equal(verdict({ nps: { total: 1, registeredCount: 0 } }).label, '주의: 국민연금 후보가 모두 탈퇴');
  assert.equal(verdict({ nps: { total: 0, registeredCount: 0 } }).label, '확인 못 함');
  assert.match(verdict({ nps: { error: 'x' }, bno: '1', bnoValid: false }).memo, /검증 숫자/);
});

test('옵션 읽기와 공고 표의 회사 중복 제거', () => {
  const o = parseArgs(['--detail', '--delay-ms', '50', '--max-calls', '5', '--cache-days', '0']);
  assert.deepEqual([o.detail, o.delayMs, o.maxCalls, o.cacheDays], [true, 50, 5, 0]);
  assert.match(parseArgs(['--max-calls', '0']).error, /1 이상/);
  assert.match(parseArgs(['--what']).error, /모르는 옵션/);
  assert.deepEqual(companiesFromJobs([{ 회사: 'A' }, { 회사: ' A ' }, { 회사: 'B' }, { 회사: '' }]), ['A', 'B']);
});

test('키가 없으면 부르지 않고, --dry-run은 키 없이 예상 호출 수만 보여 준다', async () => {
  const dir = tmp(), jobs = writeJobs(dir, ['(주)벡스코', '테스트공단']);
  const f = fakeApi();
  const io = quiet();
  assert.equal(await run(['--jobs', jobs, '--out', path.join(dir, 'o.csv')], { env: {}, ...io, fetchImpl: f }), 1);
  assert.match(io.errs.join('\n'), /PUBLIC_DATA_API_KEY/);
  const io2 = quiet();
  assert.equal(await run(['--jobs', jobs, '--dry-run'], { env: {}, ...io2, fetchImpl: f }), 0);
  assert.match(io2.logs.join('\n'), /회사 2곳/);
  assert.match(io2.logs.join('\n'), /"벡스코"/);
  assert.equal(f.calls.length, 0);
});

test('전체 흐름: 부산에서 찾고, 없으면 전국에서 다시 찾고, 국세청은 묶어서 한 번 부른다', async () => {
  const dir = tmp();
  const jobs = writeJobs(dir, ['(주)테스트벡스코', '테스트공단', '없는회사']);
  const ids = writeBnos(dir, [['(주)테스트벡스코', '9999999997'], ['테스트공단', '124-81-00998']]);
  const out = path.join(dir, 'result.csv'), cacheFile = path.join(dir, 'cache.json');
  const f = fakeApi({
    nps: u => {
      const name = u.searchParams.get('wkplNm'), region = u.searchParams.get('ldongAddrMgplDgCd');
      if (name === '테스트벡스코' && region === BUSAN_CODE) return fx('nps-list.json');
      if (name === '테스트공단' && !region) return fx('nps-one.json');
      return fx('nps-empty.json');
    },
  });
  const io = quiet();
  const code = await run(['--jobs', jobs, '--bno-file', ids, '--out', out, '--detail'], { env: { PUBLIC_DATA_API_KEY: KEY }, ...io, fetchImpl: f, now: NOW, sleep: noSleep, cacheFile });
  assert.equal(code, 0, io.errs.join('\n'));

  const nts = f.calls.filter(c => c.u.href.startsWith(ENDPOINTS.ntsStatus));
  assert.equal(nts.length, 1);
  assert.equal(nts[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(nts[0].init.body).b_no.sort(), ['1248100998', '9999999997']);
  for (const c of f.calls) {
    assert.equal(c.u.searchParams.get('serviceKey'), KEY);
    if (c.u.href.startsWith(ENDPOINTS.npsList)) assert.equal(c.u.searchParams.get('dataType'), 'json');
  }

  const [head, ...rows] = parseCSV(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(head, OUT_COLUMNS);
  const byName = Object.fromEntries(rows.map(r => [r[0], Object.fromEntries(head.map((h, i) => [h, r[i]]))]));
  const bexco = byName['(주)테스트벡스코'];
  assert.equal(bexco['국민연금 결과'], '후보 2곳 (부산)');
  assert.equal(bexco['국민연금 등록 후보 수'], '1');
  assert.equal(bexco['가입자 수'], '57');
  assert.equal(bexco['번호 앞6자리 일치'], '아니오');
  assert.equal(bexco['판정'], '주의: 국세청 미등록 번호');
  const gong = byName['테스트공단'];
  assert.equal(gong['국민연금 결과'], '후보 1곳 (전국(부산에 없음))');
  assert.equal(gong['번호 앞6자리 일치'], '예');
  assert.equal(gong['국세청 상태'], '계속사업자');
  assert.equal(gong['판정'], '영업 중(국세청)');
  const none = byName['없는회사'];
  assert.equal(none['판정'], '확인 못 함');
  assert.match(none['메모'], /사업자등록번호가 없어/);
  assert.equal(none['확인 날짜'], '2026-12-29');

  const saved = fs.readFileSync(out, 'utf8') + fs.readFileSync(cacheFile, 'utf8') + io.logs.join('') + io.errs.join('');
  assert.ok(!saved.includes(KEY), '결과·캐시·출력에 키가 없다');

  /* 두 번째 실행은 캐시만 쓴다 */
  const f2 = fakeApi();
  const io2 = quiet();
  assert.equal(await run(['--jobs', jobs, '--bno-file', ids, '--out', out, '--detail'], { env: { PUBLIC_DATA_API_KEY: KEY }, ...io2, fetchImpl: f2, now: NOW, sleep: noSleep, cacheFile }), 0);
  assert.equal(f2.calls.filter(c => !c.u.href.includes('없는회사') && !decodeURIComponent(c.u.search).includes('없는회사')).length, 0);
  assert.match(io2.logs.join('\n'), /API 호출 0회/);
});

test('호출 한도에 닿으면 남은 회사는 건너뛰고, 호출 사이를 띄운다', async () => {
  const dir = tmp(), jobs = writeJobs(dir, ['가회사', '나회사', '다회사']);
  const waits = [];
  let t = 0;
  const io = quiet();
  const code = await run(['--jobs', jobs, '--out', path.join(dir, 'o.csv'), '--max-calls', '2', '--delay-ms', '100', '--all-regions', '--cache-days', '0'], {
    env: { PUBLIC_DATA_API_KEY: KEY }, ...io, fetchImpl: fakeApi(), now: NOW, clock: () => t, sleep: async ms => { waits.push(ms); t += ms; },
  });
  assert.equal(code, 0);
  assert.deepEqual(waits, [100]);
  const rows = parseCSV(fs.readFileSync(path.join(dir, 'o.csv'), 'utf8'));
  assert.equal(rows.length, 4);
  assert.match(rows[3].join(','), /호출 한도/);
  assert.match(io.errs.join('\n'), /호출 한도/);
});

test('API 오류 메시지에서 키를 지운다', async () => {
  const dir = tmp(), jobs = writeJobs(dir, ['가회사']);
  const echo = async url => ({ ok: false, status: 401, text: async () => `denied ${url}` });
  const out = path.join(dir, 'o.csv');
  const io = quiet();
  assert.equal(await run(['--jobs', jobs, '--out', out, '--cache-days', '0'], { env: { PUBLIC_DATA_API_KEY: KEY }, ...io, fetchImpl: echo, now: NOW, sleep: noSleep }), 0);
  const text = fs.readFileSync(out, 'utf8');
  assert.match(text, /HTTP 401/);
  assert.ok(!text.includes(KEY));
  assert.match(text, /<REDACTED>/);
});
