import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { COLUMNS, loadJobs, parseCSV } from '../src/jobs.js';
import {
  ENDPOINTS, run, parseArgs, toCsv, csvCell, isoDate, mapDegree, mapCareer, redact,
  parseXmlItems, parseMoefBody, parseLocalXml, parseTourBody, moefRow, localRow, tourRow, tourSalary,
} from '../scripts/fetch-jobs.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');
const fixtures = path.join(here, 'fixtures', 'fetch-jobs');
/* Windows에서 CRLF로 받아도 같게 비교한다 (BOM과 줄 끝 \r을 뺀다) */
const exampleHead = fs.readFileSync(path.join(repo, 'data', 'jobs.example.csv'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0];
const NOW = new Date('2026-12-29T03:00:00+09:00'); // 기준일 2026-12-29 (KST)
const today = '2026-12-29';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fetch-jobs-'));
const quiet = () => {
  const logs = [], errs = [];
  return { logs, errs, log: m => logs.push(String(m)), error: m => errs.push(String(m)) };
};
const readFixture = name => fs.readFileSync(path.join(fixtures, name), 'utf8');

test('출력 헤더가 data/jobs.example.csv 첫 줄과 똑같다', () => {
  assert.equal(COLUMNS.join(','), exampleHead);
  assert.equal(toCsv([]).split('\n')[0], exampleHead);
});

test('날짜·학력·경력은 팀 표의 값으로만 바꾸고 모르면 비워 둔다', () => {
  assert.equal(isoDate('20270105'), '2027-01-05');
  assert.equal(isoDate('2027-01-06'), '2027-01-06');
  assert.equal(isoDate('20270230'), '');
  assert.equal(isoDate(''), '');
  assert.equal(mapDegree('학력무관,대졸(2~3년),대졸(4년)'), '무관');
  assert.equal(mapDegree('대졸(2~3년)'), '전문학사');
  assert.equal(mapDegree('대졸(4년)'), '학사');
  assert.equal(mapDegree('석사'), '석사');
  assert.equal(mapDegree('고졸'), '고졸');
  assert.equal(mapDegree('박사'), '');
  assert.equal(mapCareer('신입'), '신입');
  assert.equal(mapCareer('경력'), '경력');
  assert.equal(mapCareer('신입+경력'), '신입·경력');
  assert.equal(mapCareer('아르바이트'), '');
});

test('XML item을 읽고 특수문자를 되돌린다', () => {
  const items = parseXmlItems('<items><item><ENT_NAME>A &amp; B</ENT_NAME><ENT_TITLE>&lt;공고&gt;</ENT_TITLE></item><item><NO>2</NO></item></items>');
  assert.deepEqual(items, [{ ENT_NAME: 'A & B', ENT_TITLE: '<공고>' }, { NO: '2' }]);
});

test('재정경제부 응답을 jobs.csv 줄로 바꾸고, 없는 조건은 비워 둔다', () => {
  const items = parseMoefBody(readFixture('moef.json')).items;
  assert.equal(items.length, 3);

  const row = moefRow(items.find(x => x.recrutPblntSn === 308356), today);
  assert.equal(row['번호'], 'moef-308356');
  assert.equal(row['회사'], '한국도로교통공단');
  assert.equal(row['직무'], '[남부운전면허시험장] 실무계약직(환경관리) 채용 공고');
  assert.equal(row['근무 지역'], '부산');
  assert.equal(row['고용 형태'], '비정규직');
  assert.equal(row['학력'], '무관');
  assert.equal(row['경력'], '신입');
  assert.equal(row['마감일'], '2027-01-05');
  assert.match(row['원문 링크'], /^https:\/\//);
  assert.equal(row['확인 날짜'], today);
  for (const c of ['직무 분야', '업무 내용', '한국어', '필수 언어', '우대 언어', '연봉', '비자', '제출 서류', '확인한 사람']) {
    assert.equal(row[c], '', c);
  }

  const multi = moefRow(items.find(x => x.recrutPblntSn === 308405), today);
  assert.match(multi['근무 지역'], /^서울, 부산, 대구/);
  assert.equal(multi['마감일'], '2027-01-11');

  const intern = moefRow(items.find(x => x.recrutPblntSn === 308339), today);
  assert.equal(intern['학력'], '무관'); // "학력무관,대졸(2~3년),대졸(4년)"
  assert.equal(intern['고용 형태'], '청년인턴(체험형)');
  assert.equal(moefRow({}, today), null);
});

test('지방공공기관 XML 응답을 jobs.csv 줄로 바꾼다', () => {
  const items = parseLocalXml(readFixture('local.xml'));
  assert.deepEqual(items.map(x => x.NO), ['82482', '82860', '82859']);

  const a = localRow(items[0], today);
  assert.equal(a['번호'], 'local-82482');
  assert.equal(a['회사'], '부산도시공사');
  assert.equal(a['직무'], '부산도시공사 상임이사(건설이사) 모집 공고');
  assert.equal(a['근무 지역'], '부산광역시 부산진구 신천대로 156');
  assert.equal(a['고용 형태'], '일반계약직');
  assert.equal(a['경력'], '경력');
  assert.equal(a['연봉'], '8000만원 이상');
  assert.equal(a['제출 서류'], '첨부파일 참조');
  assert.equal(a['마감일'], '2026-12-29');
  assert.equal(a['원문 링크'], 'https://job.cleaneye.go.kr/user/ypCareersData.do?idx=82482');
  assert.equal(a['확인 날짜'], today);
  for (const c of ['직무 분야', '업무 내용', '학력', '한국어', '필수 언어', '우대 언어', '비자', '확인한 사람']) assert.equal(a[c], '', c);

  const b = localRow(items[1], today);
  assert.equal(b['경력'], '신입·경력'); // "신입+경력"
  assert.equal(b['고용 형태'], '기간제');
});

test('관광인 응답을 jobs.csv 줄로 바꾼다 (실측한 급여 코드만 쓰고, 고용형태 코드와 없는 링크는 비워 둔다)', () => {
  const { total, items } = parseTourBody(readFixture('tour.json'));
  assert.equal(total, 1);
  const row = tourRow(items[0], today);
  assert.equal(row['번호'], 'tour-withtrip_1');
  assert.equal(row['회사'], '주식회사 위드트립');
  assert.match(row['직무'], /^\[부산\]위드트립/);
  assert.equal(row['근무 지역'], '부산광역시 강서구 공항앞길85번길 25 (대저2동)');
  assert.equal(row['마감일'], ''); // rcptDdlnDe가 빈 값 → 상시로 추정하지 않는다
  assert.equal(row['원문 링크'], ''); // 응답에 원문 URL 필드가 없다
  assert.equal(row['연봉'], '2,800만원'); // salStleCd=JC0601(연봉), wageAmt=28000000 — 실측 문서 기준
  assert.equal(tourSalary({ salStleCd: 'JC0602', wageAmt: '2670000' }), '월 2,670,000원');
  assert.equal(tourSalary({ salStleCd: 'JC0699', wageAmt: '1000' }), '', '모르는 급여 코드는 비워 둔다');
  assert.equal(tourSalary({ salStleCd: 'JC0601', wageAmt: '' }), '');
  for (const c of ['직무 분야', '업무 내용', '고용 형태', '학력', '경력', '한국어', '필수 언어', '우대 언어', '비자', '제출 서류', '확인한 사람']) {
    assert.equal(row[c], '', c);
  }
});

test('--input-dir로 3개 응답을 읽어 헤더가 같은 초안 CSV를 쓴다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv'), q = quiet();
  const code = await run(['--input-dir', fixtures, '--out', out], { env: {}, now: NOW, ...q });
  assert.equal(code, 0);
  assert.deepEqual(q.errs, []);

  const table = parseCSV(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(table[0], COLUMNS);
  assert.equal(table[0].join(','), exampleHead);
  assert.equal(table.length - 1, 7);
  const ids = table.slice(1).map(r => r[0]);
  assert.deepEqual(ids.slice(0, 3), ['moef-308405', 'moef-308356', 'moef-308339']);
  assert.deepEqual(ids.slice(3, 6), ['local-82482', 'local-82860', 'local-82859']);
  assert.equal(ids[6], 'tour-withtrip_1');
  assert.ok(table.slice(1).every(r => r.length === COLUMNS.length));

  const logs = q.logs.join('\n');
  assert.match(logs, /기준일 2026-12-29/);
  assert.match(logs, /재정경제부 공공기관: 3건/);
  assert.match(logs, /행안부 지방공공기관: 3건/);
  assert.match(logs, /한국관광공사 관광인: 1건/);
  assert.match(logs, /합계: 7건 \(성공 3곳 \/ 실패 0곳\)/);
});

test('초안의 빈 칸은 직무 분야·원문 링크처럼 사람이 채울 칸뿐이고, 채우면 서버가 전부 읽는다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv'), q = quiet();
  await run(['--input-dir', fixtures, '--out', out], { env: {}, now: NOW, ...q });
  const text = fs.readFileSync(out, 'utf8');
  assert.ok(text.startsWith('\uFEFF'), '엑셀이 한글을 바로 읽도록 UTF-8 BOM으로 시작한다');

  const before = loadJobs(text);
  assert.equal(before.jobs.length, 0);
  assert.equal(before.problems.filter(p => p.includes('직무 분야')).length, 7);
  assert.equal(before.problems.filter(p => p.includes('원문 링크')).length, 1); // 관광인 1건
  assert.ok(before.problems.every(p => p.includes('직무 분야') || p.includes('원문 링크')));

  const table = parseCSV(text), head = table[0];
  const filled = table.slice(1).map(r => {
    const o = Object.fromEntries(head.map((c, i) => [c, r[i] ?? '']));
    if (!o['직무 분야']) o['직무 분야'] = '사무·인사';
    if (!o['원문 링크']) o['원문 링크'] = 'https://example.com/job';
    return o;
  });
  const after = loadJobs(toCsv(filled));
  assert.deepEqual(after.problems, []);
  assert.equal(after.jobs.length, 7);
});

test('--dry-run은 파일을 쓰지 않고 요약만 보여 준다', async () => {
  const dir = tmpDir(), out = path.join(dir, 'jobs.draft.csv'), q = quiet();
  const code = await run(['--input-dir', fixtures, '--out', out, '--dry-run'], { env: {}, now: NOW, ...q });
  assert.equal(code, 0);
  assert.equal(fs.existsSync(out), false);
  assert.ok(q.logs.some(l => l.includes('--dry-run')));
  assert.ok(q.logs.some(l => l.includes('합계: 7건')));
});

test('한 API가 실패해도 나머지를 써서 파일을 만들고 실패를 알려 준다', async () => {
  const dir = tmpDir(), input = path.join(dir, 'in'), out = path.join(dir, 'out.csv'), q = quiet();
  fs.mkdirSync(input);
  fs.copyFileSync(path.join(fixtures, 'local.xml'), path.join(input, 'local.xml'));
  fs.copyFileSync(path.join(fixtures, 'tour.json'), path.join(input, 'tour.json'));
  fs.writeFileSync(path.join(input, 'moef.json'), '{"resultCode":99,"resultMsg":"일시 오류"}');

  const code = await run(['--input-dir', input, '--out', out], { env: {}, now: NOW, ...q });
  assert.equal(code, 0);
  const text = q.logs.join('\n');
  assert.match(text, /재정경제부 공공기관: 실패 — API 오류 resultCode=99/);
  assert.match(text, /합계: 4건 \(성공 2곳 \/ 실패 1곳\)/);
  assert.equal(parseCSV(fs.readFileSync(out, 'utf8')).length - 1, 4);
});

test('모두 실패하면 파일을 쓰지 않고 1로 끝난다', async () => {
  const dir = tmpDir(), input = path.join(dir, 'in'), out = path.join(dir, 'out.csv'), q = quiet();
  fs.mkdirSync(input);
  const code = await run(['--input-dir', input, '--out', out], { env: {}, now: NOW, ...q });
  assert.equal(code, 1);
  assert.equal(fs.existsSync(out), false);
  assert.match(q.logs.join('\n'), /합계: 0건 \(성공 0곳 \/ 실패 3곳\)/);
  assert.match(q.errs.join('\n'), /모든 API에서 받지 못해/);
});

test('PUBLIC_DATA_API_KEY가 없으면 안내하고 1로 끝난다', async () => {
  const q = quiet();
  const code = await run([], {
    env: {}, ...q,
    fetchImpl: () => { throw new Error('키가 없으면 불러서는 안 된다'); },
  });
  assert.equal(code, 1);
  assert.match(q.errs.join('\n'), /PUBLIC_DATA_API_KEY/);
  assert.match(q.errs.join('\n'), /--env-file=\.env/);
});

test('요청이 실패해도 인증키 원문이 출력에 남지 않는다', async () => {
  const KEY = 'TEST_KEY_9f8e7d6c5b4a';
  const dir = tmpDir(), out = path.join(dir, 'out.csv'), q = quiet();
  const fetchImpl = async url => { throw new Error('connect failed ' + String(url)); };
  const code = await run(['--out', out], { env: { PUBLIC_DATA_API_KEY: KEY }, now: NOW, fetchImpl, ...q });
  assert.equal(code, 1);
  const text = [...q.logs, ...q.errs].join('\n');
  assert.equal(text.includes(KEY), false);
  assert.ok(text.includes('<REDACTED>'));
  assert.equal(fs.existsSync(out), false);
});

test('실제 API를 부를 때는 정해진 파라미터만 보낸다 (관광인에 ordtmEmpmnYn 없음)', async () => {
  const calls = [];
  const fetchImpl = async u => {
    calls.push(String(u));
    const p = new URL(u).pathname;
    const body = p.includes('/recruitment/') ? readFixture('moef.json')
      : p.includes('openXmlEmployInfo') ? readFixture('local.xml')
      : readFixture('tour.json');
    return new Response(body, { status: 200 });
  };
  const q = quiet();
  const code = await run(['--dry-run'], { env: { PUBLIC_DATA_API_KEY: 'KEY' }, now: NOW, fetchImpl, ...q });
  assert.equal(code, 0);
  assert.equal(calls.length, 3);
  const [moef, local, tour] = calls.map(x => new URL(x));

  assert.equal(moef.origin + moef.pathname, ENDPOINTS.moef);
  assert.equal(moef.searchParams.get('resultType'), 'json');
  assert.equal(moef.searchParams.get('workRgnLst'), 'R3014');
  assert.equal(moef.searchParams.get('ongoingYn'), 'Y');
  assert.equal(moef.searchParams.get('numOfRows'), '100');
  assert.equal(moef.searchParams.get('pageNo'), '1');
  assert.equal(moef.searchParams.get('serviceKey'), 'KEY');

  assert.equal(local.origin + local.pathname, ENDPOINTS.local);
  assert.equal(local.searchParams.get('sidoCd'), '007002');
  assert.equal(local.searchParams.get('type'), 'xml');

  assert.equal(tour.origin + tour.pathname, ENDPOINTS.tour);
  assert.equal(tour.searchParams.get('MobileOS'), 'ETC');
  assert.equal(tour.searchParams.get('MobileApp'), 'BusanJobBuddy');
  assert.equal(tour.searchParams.get('_type'), 'json');
  assert.equal(tour.searchParams.get('regnCd'), '6');
  assert.equal(tour.searchParams.get('showYn'), 'Y');
  assert.equal(tour.searchParams.has('ordtmEmpmnYn'), false);

  assert.match(q.logs.join('\n'), /합계: 7건 \(성공 3곳 \/ 실패 0곳\)/);
});

test('같은 번호가 두 번 오면 한 번만 쓴다', async () => {
  const dir = tmpDir(), input = path.join(dir, 'in'); fs.mkdirSync(input);
  const moef = JSON.parse(readFixture('moef.json'));
  moef.result.push(moef.result[0]); moef.totalCount = moef.result.length;
  fs.writeFileSync(path.join(input, 'moef.json'), JSON.stringify(moef));
  fs.copyFileSync(path.join(fixtures, 'local.xml'), path.join(input, 'local.xml'));
  fs.copyFileSync(path.join(fixtures, 'tour.json'), path.join(input, 'tour.json'));

  const out = path.join(dir, 'out.csv'), q = quiet();
  const code = await run(['--input-dir', input, '--out', out], { env: {}, now: NOW, ...q });
  assert.equal(code, 0);
  assert.match(q.logs.join('\n'), /재정경제부 공공기관: 3건 \(번호가 겹쳐 뺀 것 1건\)/);
  assert.equal(parseCSV(fs.readFileSync(out, 'utf8')).length - 1, 7);
});

test('redact는 serviceKey 값과 키 원문을 지운다', () => {
  assert.equal(redact('GET https://x?serviceKey=abc%2Fdef&a=1', 'abc%2Fdef'), 'GET https://x?serviceKey=<REDACTED>&a=1');
  assert.equal(redact('serviceKey%3Dabc%26x=1'), 'serviceKey%3D<REDACTED>');
  assert.equal(redact('key abc123 는 비밀', 'abc123'), 'key <REDACTED> 는 비밀');
});

test('모르는 옵션이나 경로가 빠진 옵션은 안내하고 1로 끝난다', async () => {
  const q = quiet();
  assert.equal(await run(['--nope'], { env: {}, ...q }), 1);
  assert.match(q.errs.join('\n'), /모르는 옵션입니다: --nope/);
  assert.match(q.errs.join('\n'), /사용법:/);
  assert.equal(await run(['--out'], { env: {}, ...quiet() }), 1);
  assert.equal(parseArgs(['--out=/tmp/a.csv', '--dry-run']).out, '/tmp/a.csv');
});

test('--help는 키 없이도 사용법을 보여 준다', async () => {
  const q = quiet();
  assert.equal(await run(['--help'], { env: {}, ...q }), 0);
  assert.match(q.logs.join('\n'), /--input-dir/);
  assert.deepEqual(q.errs, []);
});

test('CSV 칸에 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싼다', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.equal(csvCell('평범'), '평범');
  const row = { ...Object.fromEntries(COLUMNS.map(c => [c, ''])), '번호': 'x1', '회사': 'A,"B"', '직무': '일' };
  assert.equal(parseCSV(toCsv([row]))[1][1], 'A,"B"');
});

test('node scripts/fetch-jobs.mjs 를 직접 실행해도 같다', () => {
  const dir = tmpDir(), out = path.join(dir, 'cli.csv');
  const res = execFileSync(process.execPath, [
    path.join(repo, 'scripts', 'fetch-jobs.mjs'), '--input-dir', fixtures, '--out', out,
  ], { encoding: 'utf8' });
  assert.match(res, /합계: 7건/);
  assert.equal(parseCSV(fs.readFileSync(out, 'utf8')).length - 1, 7);
});
