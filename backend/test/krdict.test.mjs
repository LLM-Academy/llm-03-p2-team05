import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KRDICT_ENDPOINT, NUM_MIN, NUM_MAX, clampNum, buildSearchUrl, parseSearchXml, pickEntry, toExplanation,
  findTerms, createKrdict, KrdictError,
} from '../src/krdict.js';
import { run, parseArgs } from '../scripts/krdict-check.mjs';
import { redactKey, plainKey } from '../src/api-cache.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = name => fs.readFileSync(path.join(here, 'fixtures', 'krdict', name), 'utf8');
const KEY = 'TESTKEY0123456789abcdef0123456789'; // 가짜 키
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'krdict-'));

/* 요청을 기록하고 정해 둔 응답을 돌려주는 가짜 fetch */
function fakeFetch(bodies, { status = 200 } = {}) {
  const calls = [];
  const fn = async url => {
    calls.push(new URL(String(url)));
    const body = typeof bodies === 'function' ? bodies(new URL(String(url))) : bodies;
    return { ok: status >= 200 && status < 300, status, text: async () => body };
  };
  fn.calls = calls;
  return fn;
}
const noSleep = async () => {};

test('num은 10~100으로 맞춘다 (3을 넣으면 103 오류가 나는 규칙)', () => {
  assert.equal(NUM_MIN, 10);
  assert.equal(NUM_MAX, 100);
  assert.equal(clampNum(3), 10);
  assert.equal(clampNum(0), 10);
  assert.equal(clampNum(-5), 10);
  assert.equal(clampNum(10), 10);
  assert.equal(clampNum(55.9), 55);
  assert.equal(clampNum(100), 100);
  assert.equal(clampNum(500), 100);
  assert.equal(clampNum('abc'), 10);
  assert.equal(clampNum(undefined), 10);
});

test('검색 주소에 num 범위, 번역 옵션, 검색어가 들어간다', () => {
  const u = buildSearchUrl(KEY, '결격 사유', { num: 3 });
  assert.equal(u.origin + u.pathname, KRDICT_ENDPOINT);
  assert.equal(u.searchParams.get('num'), '10');
  assert.equal(u.searchParams.get('q'), '결격 사유');
  assert.equal(u.searchParams.get('translated'), 'y');
  assert.equal(u.searchParams.get('trans_lang'), '1');
  assert.equal(u.searchParams.get('part'), 'word');
  assert.equal(u.searchParams.get('key'), KEY);
  assert.equal(buildSearchUrl(KEY, 'x', { num: 250 }).searchParams.get('num'), '100');
  assert.equal(buildSearchUrl(KEY, 'x', { translated: false }).searchParams.has('trans_lang'), false);
});

test('응답 XML에서 표제어, 등급, 뜻풀이, 영어 번역을 읽는다', () => {
  const r = parseSearchXml(fx('search-found.xml'));
  assert.equal(r.total, 2);
  assert.equal(r.num, 10);
  assert.equal(r.items.length, 2);
  const [first] = r.items;
  assert.equal(first.word, '우대');
  assert.equal(first.grade, '고급');
  assert.equal(first.pos, '명사');
  assert.equal(first.senses.length, 2);
  assert.equal(first.senses[0].order, 1, 'sense_order 순으로 정렬');
  assert.equal(first.senses[0].definition, '(테스트용) 특별히 잘 대해 줌 & 더 낫게 봄.');
  assert.equal(first.senses[0].translations[0].word, 'preferential treatment (test)');
  assert.equal(r.items[1].senses[0].translations.length, 0);
  assert.deepEqual(parseSearchXml(fx('search-empty.xml')).items, []);
});

test('오류 XML(103)은 코드와 함께 KrdictError로 던진다', () => {
  assert.throws(() => parseSearchXml(fx('error-103.xml')), e => e instanceof KrdictError && e.code === '103' && /103/.test(e.message));
  assert.throws(() => parseSearchXml('<html>점검 중</html>'), e => e.code === 'BAD_RESPONSE');
});

test('검색어와 똑같은 표제어만 고르고, 비슷한 말은 고르지 않는다', () => {
  const { items } = parseSearchXml(fx('search-found.xml'));
  assert.equal(pickEntry(items, '우대').targetCode, '900001');
  assert.equal(pickEntry(items, '우대권').targetCode, '900002', '접사 표시(-)는 지우고 비교');
  assert.equal(pickEntry(items, '우대하다'), null);
  const ex = toExplanation('우대', pickEntry(items, '우대'));
  assert.equal(ex.found, true);
  assert.equal(ex.meaningKo, '(테스트용) 특별히 잘 대해 줌 & 더 낫게 봄.');
  assert.equal(ex.wordEn, 'preferential treatment (test)');
  assert.equal(ex.otherMeanings, 1);
  const none = toExplanation('육아휴직대체', null);
  assert.equal(none.found, false);
  assert.equal(none.wordEn, undefined, '사전에 없으면 번역을 지어내지 않는다');
});

test('공고 글에서 업무 용어를 처음 나온 순서대로 찾고, 긴 말 안의 짧은 말은 뺀다', () => {
  const text = '2027년도 계약직(육아휴직대체) 채용공고 — 비정규직, 결격사유가 없는 자, 우대';
  const terms = findTerms(text);
  assert.deepEqual(terms.slice(0, 3), ['계약직', '육아휴직', '대체']);
  assert.ok(terms.includes('비정규직'));
  assert.ok(!terms.includes('정규직'), '비정규직 안의 정규직은 따로 세지 않는다');
  assert.ok(terms.includes('결격') && terms.includes('우대'));
  assert.deepEqual(findTerms('관련 없는 글'), []);
});

test('lookup: 실제 요청 num은 10 이상이고, 같은 말은 캐시에서 꺼낸다', async () => {
  const dir = tmpDir(), file = path.join(dir, 'krdict.json');
  const f = fakeFetch(fx('search-found.xml'));
  const dict = createKrdict({ key: KEY, fetchImpl: f, cacheFile: file, num: 3, sleep: noSleep });
  const a = await dict.lookup('우대');
  assert.equal(a.found, true);
  assert.equal(a.cached, false);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].searchParams.get('num'), '10');
  const b = await dict.lookup(' 우대 ');
  assert.equal(b.cached, true);
  assert.equal(f.calls.length, 1, '두 번째는 API를 부르지 않는다');
  dict.save();
  const saved = fs.readFileSync(file, 'utf8');
  assert.ok(!saved.includes(KEY), '캐시 파일에 키가 없다');

  const f2 = fakeFetch(fx('search-found.xml'));
  const again = createKrdict({ key: KEY, fetchImpl: f2, cacheFile: file, sleep: noSleep });
  assert.equal((await again.lookup('우대')).cached, true);
  assert.equal(f2.calls.length, 0, '저장한 캐시를 다시 읽는다');
});

test('캐시는 기한이 지나면 다시 부른다', async () => {
  let t = Date.UTC(2026, 11, 29);
  const f = fakeFetch(fx('search-found.xml'));
  const dict = createKrdict({ key: KEY, fetchImpl: f, ttlDays: 1, now: () => t, sleep: noSleep });
  await dict.lookup('우대');
  t += 2 * 24 * 60 * 60 * 1000;
  await dict.lookup('우대');
  assert.equal(f.calls.length, 2);
});

test('사전에 없는 말도 캐시해서 다시 부르지 않는다', async () => {
  const f = fakeFetch(fx('search-empty.xml'));
  const dict = createKrdict({ key: KEY, fetchImpl: f, sleep: noSleep });
  assert.equal((await dict.lookup('육아휴직대체')).found, false);
  assert.equal((await dict.lookup('육아휴직대체')).cached, true);
  assert.equal(f.calls.length, 1);
});

test('키가 없으면 부르지 않고, 오류·HTTP 실패 메시지에 키가 남지 않는다', async () => {
  const f = fakeFetch(fx('search-found.xml'));
  await assert.rejects(createKrdict({ key: '', fetchImpl: f }).lookup('우대'), e => e.code === 'NO_KEY');
  assert.equal(f.calls.length, 0);

  const err = createKrdict({ key: KEY, fetchImpl: fakeFetch(fx('error-103.xml')), sleep: noSleep });
  await assert.rejects(err.lookup('우대'), e => e.code === '103' && !e.message.includes(KEY));

  const echo = fakeFetch(url => `bad request for ${url}`, { status: 400 });
  const http = createKrdict({ key: KEY, fetchImpl: echo, sleep: noSleep });
  await assert.rejects(http.lookup('우대'), e => e.code === 'HTTP_400' && !e.message.includes(KEY) && e.message.includes('<REDACTED>'));

  const boom = async () => { throw new Error('connect failed key=' + KEY); };
  await assert.rejects(createKrdict({ key: KEY, fetchImpl: boom, sleep: noSleep }).lookup('우대'), e => e.code === 'NETWORK' && !e.message.includes(KEY));
});

test('호출 사이를 띄우고, 한도를 넘으면 멈춘다', async () => {
  const waits = [];
  let t = 0;
  const f = fakeFetch(fx('search-empty.xml'));
  const dict = createKrdict({ key: KEY, fetchImpl: f, minIntervalMs: 250, maxCalls: 2, now: () => t, sleep: async ms => { waits.push(ms); t += ms; } });
  await dict.lookup('가');
  await dict.lookup('나');
  await assert.rejects(dict.lookup('다'), e => e.code === 'CALL_LIMIT');
  assert.deepEqual(waits, [250]);
  assert.equal(f.calls.length, 2);
});

test('explain: 공고 글의 용어를 풀이하고, 실패한 용어는 표시만 하고 넘어간다', async () => {
  const f = fakeFetch(url => (url.searchParams.get('q') === '우대' ? fx('search-found.xml') : fx('search-empty.xml')));
  const dict = createKrdict({ key: KEY, fetchImpl: f, sleep: noSleep });
  const out = await dict.explain('어학 우대, 결격 사유 없음');
  assert.deepEqual(out.map(x => [x.term, x.found]), [['우대', true], ['결격', false], ['사유', false]]);
});

test('인증키 지우기: 원래 값, 인코딩한 값, key= 뒤의 값', () => {
  const enc = 'abc%2Bdef%3D%3D';
  assert.equal(plainKey(enc), 'abc+def==');
  assert.equal(redactKey(`x key=${KEY}&q=1`, KEY), 'x key=<REDACTED>&q=1');
  assert.equal(redactKey(`raw ${KEY}`, KEY), 'raw <REDACTED>');
  assert.equal(redactKey('url serviceKey=abc%2Bdef%3D%3D&a=1', enc), 'url serviceKey=<REDACTED>&a=1');
});

test('CLI: 키 없이 실행하면 안내만 하고, 결과에 키를 찍지 않는다', async () => {
  const logs = [], errs = [];
  const io = { log: m => logs.push(String(m)), error: m => errs.push(String(m)) };
  assert.equal(await run(['우대'], { env: {}, ...io, fetchImpl: fakeFetch('') }), 1);
  assert.match(errs.join('\n'), /KR_DICT_API_KEY/);

  logs.length = 0; errs.length = 0;
  const code = await run(['우대', '육아휴직대체', '--num', '3', '--no-cache'], {
    env: { KR_DICT_API_KEY: KEY }, ...io, sleep: noSleep,
    fetchImpl: fakeFetch(url => (url.searchParams.get('q') === '우대' ? fx('search-found.xml') : fx('search-empty.xml'))),
  });
  assert.equal(code, 0);
  const out = logs.join('\n');
  assert.match(out, /우대 \[고급, 명사\]/);
  assert.match(out, /English: preferential treatment \(test\)/);
  assert.match(out, /육아휴직대체: 사전에 없음/);
  assert.ok(!out.includes(KEY) && !errs.join('').includes(KEY));
  assert.equal(parseArgs(['--num', '3', 'x']).num, 10);
});
