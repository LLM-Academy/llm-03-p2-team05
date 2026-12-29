import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV, loadJobs, COLUMNS } from '../src/jobs.js';
import { run, ENDPOINTS, parseArgs, detailPathFor } from '../scripts/fetch-jobs.mjs';
import {
  MOEF_DETAIL_ENDPOINT, DETAIL_COLUMNS, parseMoefDetail, foreignSentences, fileNames, stepNames, buildDetails,
} from '../scripts/job-details.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, 'fixtures', 'fetch-jobs');
const readFixture = name => fs.readFileSync(path.join(fixtures, name), 'utf8');
const NOW = new Date('2026-12-29T03:00:00+09:00');
const KEY = 'FAKE_DETAIL_KEY_0123456789abcdefghij'; // 가짜 키
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'job-details-'));
const quiet = () => { const logs = [], errs = []; return { logs, errs, log: m => logs.push(String(m)), error: m => errs.push(String(m)) }; };
const noSleep = async () => {};
const table = file => {
  const [head, ...rows] = parseCSV(fs.readFileSync(file, 'utf8'));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};

/* 목록 3종은 fixture, 상세는 번호마다 다르게 답하는 가짜 fetch */
function fakeApi({ detail = sn => readFixture(path.join('moef-detail', `${sn}.json`)), detailStatus = () => 200 } = {}) {
  const calls = [];
  const fn = async url => {
    const u = new URL(String(url));
    calls.push(u);
    const base = u.origin + u.pathname;
    let body = '', status = 200;
    if (base === ENDPOINTS.moef) body = readFixture('moef.json');
    else if (base === ENDPOINTS.local) body = readFixture('local.xml');
    else if (base === ENDPOINTS.tour) body = readFixture('tour.json');
    else if (base === MOEF_DETAIL_ENDPOINT) {
      const sn = u.searchParams.get('sn');
      status = detailStatus(sn, u);
      try { body = status === 200 ? detail(sn) : `error for ${u}`; } catch { status = 404; body = 'not found'; }
    }
    return { ok: status === 200, status, text: async () => body };
  };
  fn.calls = calls;
  return fn;
}

test('외국인 관련 낱말이 든 문장만 원문 그대로 옮긴다', () => {
  const s = foreignSentences(['만 18세 이상인 자.\n대한민국 국적을 가진 자', '외국인은 체류자격이 있는 자에 한함. 자격증 우대']);
  assert.deepEqual(s, ['대한민국 국적을 가진 자', '외국인은 체류자격이 있는 자에 한함.']);
  assert.deepEqual(foreignSentences(['학력 제한 없음', '']), []);
  assert.equal(foreignSentences(['TOPIK 4급 이상 '.repeat(30)])[0].length, 200);
});

test('첨부 파일과 전형 단계는 칸 이름이 달라도 이름처럼 보이는 값을 고른다', () => {
  assert.deepEqual(fileNames([{ atchFileNm: '공고.pdf', url: 'https://a.example/x.pdf' }, { fileNm: '지원서.hwp' }, 'raw.txt', null]), ['공고.pdf https://a.example/x.pdf', '지원서.hwp', 'raw.txt']);
  assert.deepEqual(fileNames('[]'), []);
  assert.deepEqual(fileNames('not json'), []);
  assert.equal(stepNames([{ recrutStepNm: '서류' }, { stepNm: '면접' }]), '서류 → 면접');
  assert.equal(stepNames('[]'), '');
});

test('상세 응답: result가 객체든 배열이든 읽고, 오류는 코드와 함께 던진다', () => {
  assert.equal(parseMoefDetail(readFixture('moef-detail/308405.json')).instNm, '한국주택금융공사');
  assert.equal(parseMoefDetail(readFixture('moef-detail/308356.json')).ncsCdNmLst, '건설');
  assert.throws(() => parseMoefDetail('{"resultCode":500,"resultMsg":"ERR"}'), /resultCode=500 ERR/);
  assert.throws(() => parseMoefDetail('<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>'), /30 SERVICE_KEY_IS_NOT_REGISTERED_ERROR/);
  assert.throws(() => parseMoefDetail('{"resultCode":200}'), /result가 없습니다/);
});

test('--detail 옵션과 검토 파일 경로', () => {
  assert.equal(parseArgs(['--detail']).detail, true);
  const o = parseArgs(['--detail-out', 'x.csv']);
  assert.equal(o.detail, true);
  assert.equal(o.detailOut, 'x.csv');
  assert.match(parseArgs(['--detail-out']).error, /경로가 필요/);
  assert.equal(detailPathFor('/a/jobs.draft.csv'), '/a/jobs.draft.detail.csv');
});

test('--detail: 상세 API로 원문을 모은 검토 파일을 따로 쓰고, 초안 표는 그대로 서버가 읽을 수 있다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv'), cacheFile = path.join(dir, 'cache.json');
  const f = fakeApi(), q = quiet();
  const code = await run(['--out', out, '--detail'], { env: { PUBLIC_DATA_API_KEY: KEY }, now: NOW, fetchImpl: f, sleep: noSleep, detailCacheFile: cacheFile, ...q });
  assert.equal(code, 0, q.errs.join('\n'));

  const detailCalls = f.calls.filter(u => u.origin + u.pathname === MOEF_DETAIL_ENDPOINT);
  assert.deepEqual(detailCalls.map(u => u.searchParams.get('sn')), ['308405', '308356', '308339']);
  for (const u of detailCalls) assert.equal(u.searchParams.get('resultType'), 'json');

  const rows = table(detailPathFor(out));
  assert.deepEqual(Object.keys(rows[0]), DETAIL_COLUMNS);
  assert.equal(rows.length, 7, '초안의 모든 줄(재정경제부 3 + 지방 3 + 관광인 1)');
  const hf = rows.find(r => r['번호'] === 'moef-308405');
  assert.equal(hf['상세 결과'], '상세 받음');
  assert.equal(hf['직무 분야(API 원문)'], '경영.회계.사무,금융.보험');
  assert.equal(hf['모집 인원'], '41');
  assert.match(hf['지원 자격(원문)'], /만 18세 이상/);
  assert.match(hf['전형 방법(원문)'], /서류전형 → 면접전형/);
  assert.match(hf['첨부 파일'], /채용공고문\.pdf https:\/\/example\.com\/test-notice\.pdf \| .*입사지원서\.hwp/);
  assert.match(hf['외국인 관련 문장(원문)'], /대한민국 국적.*체류자격/);
  const road = rows.find(r => r['번호'] === 'moef-308356');
  assert.equal(road['결격 사유(원문)'], '', '"None"은 빈 값');
  assert.equal(road['외국인 관련 문장(원문)'], '');
  assert.match(rows.find(r => r['번호'] === 'moef-308339')['상세 결과'], /^상세 실패: HTTP 404/);
  const local = rows.find(r => r['번호'] === 'local-82482');
  assert.equal(local['상세 결과'], '목록 응답');
  assert.equal(local['직무 분야(API 원문)'], '경영·회계·사무');
  assert.match(local['첨부 파일'], /모집 공고문\.pdf/);
  assert.match(rows.find(r => r['번호'] === 'tour-withtrip_1')['직무 분야(API 원문)'], /^J1 > J107 > J10701$/);

  /* 초안 표는 헤더가 그대로이고, 사람이 채울 칸은 여전히 비어 있다(비자·한국어를 지어내지 않음) */
  assert.ok(fs.readFileSync(detailPathFor(out), 'utf8').startsWith('\uFEFF'));
  const draft = parseCSV(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(draft[0], COLUMNS);
  for (const r of table(out)) for (const c of ['비자', '한국어', '필수 언어', '우대 언어', '직무 분야', '업무 내용']) assert.equal(r[c], '', `${r['번호']} ${c}`);
  assert.equal(loadJobs(fs.readFileSync(out, 'utf8')).problems.filter(p => !/비어 있습니다/.test(p)).length, 0);

  const all = fs.readFileSync(out, 'utf8') + fs.readFileSync(detailPathFor(out), 'utf8') + fs.readFileSync(cacheFile, 'utf8') + q.logs.join('') + q.errs.join('');
  assert.ok(!all.includes(KEY), '파일·캐시·출력에 키가 없다');
  assert.match(q.logs.join('\n'), /상세: 재정경제부 상세 2건 받음, 실패 1건/);
  assert.match(q.logs.join('\n'), /외국인 관련 낱말이 든 공고: 2건/); // 주택금융공사 자격 문장 + 관광인 제목의 "외국인 인바운드"

  /* 다시 돌리면 받은 상세는 캐시에서 꺼낸다(실패한 1건만 다시 부름) */
  const f2 = fakeApi();
  assert.equal(await run(['--out', out, '--detail'], { env: { PUBLIC_DATA_API_KEY: KEY }, now: NOW, fetchImpl: f2, sleep: noSleep, detailCacheFile: cacheFile, ...quiet() }), 0);
  assert.deepEqual(f2.calls.filter(u => u.origin + u.pathname === MOEF_DETAIL_ENDPOINT).map(u => u.searchParams.get('sn')), ['308339']);
});

test('--detail 없이 돌리면 상세 API를 부르지 않고 검토 파일도 쓰지 않는다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv');
  const f = fakeApi();
  assert.equal(await run(['--out', out], { env: { PUBLIC_DATA_API_KEY: KEY }, now: NOW, fetchImpl: f, ...quiet() }), 0);
  assert.equal(f.calls.filter(u => u.origin + u.pathname === MOEF_DETAIL_ENDPOINT).length, 0);
  assert.equal(fs.existsSync(detailPathFor(out)), false);
});

test('--input-dir와 함께 쓰면 저장해 둔 상세 응답(moef-detail/<번호>.json)을 읽는다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv');
  assert.equal(await run(['--input-dir', fixtures, '--out', out, '--detail'], { env: {}, now: NOW, ...quiet() }), 0);
  const rows = table(detailPathFor(out));
  assert.equal(rows.find(r => r['번호'] === 'moef-308405')['상세 결과'], '상세 받음');
  assert.equal(rows.find(r => r['번호'] === 'moef-308339')['상세 결과'], '상세 실패: 저장된 상세 응답 없음');
});

test('상세 실패 메시지에 키가 남지 않고, 호출 한도에 닿으면 남은 공고는 건너뛴다', async () => {
  const rows = [{ 번호: 'moef-1', 회사: 'A', 직무: 'a' }, { 번호: 'moef-2', 회사: 'B', 직무: 'b' }, { 번호: 'moef-3', 회사: 'C', 직무: 'c' }];
  const raws = new Map(rows.map((r, i) => [r['번호'], { source: 'moef', item: { recrutPblntSn: i + 1 } }]));
  const echo = async url => ({ ok: false, status: 401, text: async () => `denied ${url}` });
  const waits = [];
  let t = 0;
  const d = await buildDetails(rows, raws, { key: KEY, fetchImpl: echo, today: '2026-12-29', maxCalls: 2, delayMs: 100, clock: () => t, sleep: async ms => { waits.push(ms); t += ms; } });
  assert.deepEqual([d.ok, d.failed, d.skipped, d.calls], [0, 2, 1, 2]);
  assert.deepEqual(waits, [100]);
  assert.match(d.rows[0]['상세 결과'], /HTTP 401/);
  assert.ok(!JSON.stringify(d.rows).includes(KEY));
  assert.match(d.rows[2]['상세 결과'], /호출 한도/);
});
