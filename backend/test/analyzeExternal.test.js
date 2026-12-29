import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helper.js';

const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };
const stubCompany = async ({ bizNo, companyName }) => ({
  status: bizNo || companyName ? 'verified' : 'unverified', reason: '',
  nts: { status: bizNo ? 'active' : 'unverified', label: bizNo ? '계속사업자' : '확인 불가', b_stt_cd: bizNo ? '01' : '', taxType: '', endDate: '', reason: bizNo ? '' : 'missing_identifier' },
  nps: { matched: !!companyName, status: companyName ? 'enrolled' : 'unverified', workplaceName: companyName || '', subscriberCount: companyName ? 42 : null, asOf: companyName ? '2026-09' : '', reason: companyName ? '' : 'missing_identifier' }
});

const RAW = `회사명: (주)가상해운대화장품
채용 직무: 해외 마케팅 신입
근무 지역: 부산 해운대구
사업자등록번호: 123-45-67890

지원 자격
- 학사 이상
- 한국어 가능자
- TOPIK 4급 이상

E-7 비자 지원 가능합니다.`;

test('붙여넣은 공고(rawText)에서 회사·직무·지역·자격을 뽑고 회사 확인·비자 신호를 합친다', using({ companyVerifier: stubCompany }, async app => {
  const r = await app.call('/api/jobs/analyze-external', { rawText: RAW });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true); assert.equal(r.body.source, 'rawText'); assert.equal(r.body.fetched, false); assert.equal(r.body.url, null);
  assert.equal(r.body.text, RAW);
  assert.equal(r.body.extracted.companyName, '가상해운대화장품');
  assert.equal(r.body.extracted.bizNo, '1234567890');
  assert.equal(r.body.extracted.role, '해외 마케팅 신입');
  assert.equal(r.body.extracted.region, '부산 해운대구');
  assert.equal(r.body.extracted.title, null);
  assert.ok(r.body.extracted.qualifications.includes('학사 이상'));
  assert.ok(r.body.extracted.qualifications.includes('TOPIK 4급 이상'));
  assert.ok(!r.body.extracted.qualifications.some(q => q.includes('비자')));
  assert.equal(r.body.company.status, 'verified');
  assert.equal(r.body.visaSignal.level, 'green');
  assert.equal(r.body.visaSignal.disclaimer, '출입국 확정 판정이 아니며 최종 확인은 회사·1345에 문의하세요.');
}));

test('키가 없으면 회사 확인은 unverified(missing_key)로 남고 분석은 계속된다', using({}, async app => {
  const r = await app.call('/api/jobs/analyze-external', { rawText: '회사명: 가상회사\n사업자등록번호: 123-45-67890\n간호사 채용' });
  assert.equal(r.status, 200);
  assert.equal(r.body.company.status, 'unverified'); assert.equal(r.body.company.reason, 'missing_key');
  assert.equal(r.body.company.nts.status, 'unverified'); assert.equal(r.body.company.nps.reason, 'missing_key');
  assert.equal(r.body.visaSignal.level, 'yellow');
  assert.ok(r.body.visaSignal.matchedOccupations.some(o => o.code === '2440'));
}));

test('url과 rawText가 같이 오면 rawText를 먼저 쓰고 주소를 부르지 않는다', using({ companyVerifier: stubCompany, externalFetch: async () => { throw new Error('불리면 안 됨'); } }, async app => {
  const r = await app.call('/api/jobs/analyze-external', { url: 'https://example.com/job/1', rawText: '회사명: 가상테스트\n모집 직무: 사무 보조' });
  assert.equal(r.status, 200); assert.equal(r.body.source, 'rawText'); assert.equal(r.body.fetched, false);
  assert.equal(r.body.url, 'https://example.com/job/1'); assert.equal(r.body.finalUrl, 'https://example.com/job/1');
  assert.equal(r.body.extracted.companyName, '가상테스트'); assert.equal(r.body.extracted.role, '사무 보조');
}));

test('주소만 보내면 로컬·사설 IP와 http/https 밖의 주소는 막고 rawText 붙여넣기를 안내한다', using({ companyVerifier: stubCompany }, async app => {
  const blocked = ['http://localhost:8787/admin', 'http://127.0.0.1/', 'http://127.1.2.3:8080/', 'http://10.0.0.1/x', 'http://172.16.0.1/', 'http://172.31.255.255/', 'http://192.168.0.1/', 'http://169.254.169.254/latest/meta-data', 'http://[::1]:8080/', 'http://[::ffff:127.0.0.1]/', 'http://0.0.0.0/', 'http://2130706433/', 'file:///etc/passwd', 'ftp://example.com/a', 'javascript:alert(1)'];
  for (const url of blocked) {
    const r = await app.call('/api/jobs/analyze-external', { url });
    assert.equal(r.status, 400, url);
    assert.equal(r.body.error.code, 'blocked_url', url);
    assert.match(r.body.error.message, /rawText|붙여넣/);
  }
  const bad = await app.call('/api/jobs/analyze-external', { url: 'not a url' });
  assert.equal(bad.status, 400); assert.equal(bad.body.error.code, 'bad_request');
}));

test('글자 수 제한을 넘거나 아무 입력이 없으면 400, 경계값 15000자는 받는다', using({ companyVerifier: stubCompany }, async app => {
  assert.equal((await app.call('/api/jobs/analyze-external', { rawText: '가'.repeat(15001) })).status, 400);
  assert.equal((await app.call('/api/jobs/analyze-external', { rawText: '가'.repeat(15000) })).status, 200);
  assert.equal((await app.call('/api/jobs/analyze-external', { url: 'https://example.com/' + 'a'.repeat(2000) })).status, 400);
  assert.equal((await app.call('/api/jobs/analyze-external', {})).status, 400);
  assert.equal((await app.call('/api/jobs/analyze-external', { rawText: '   ' })).status, 400);
  assert.equal((await app.call('/api/jobs/analyze-external', { rawText: 123 })).status, 400);
}));

test('주소를 불러오지 못하면(HTTP 오류·네트워크 오류) 던지지 않고 rawText 붙여넣기를 안내한다', async () => {
  for (const [externalFetch, fetchError] of [
    [async () => new Response('Forbidden', { status: 403, headers: { 'content-type': 'text/plain' } }), 'http_error'],
    [async () => new Response('Too many requests', { status: 429, headers: { 'content-type': 'text/plain' } }), 'http_error'],
    [async () => { throw new Error('network down'); }, 'fetch_failed']
  ]) await using({ companyVerifier: stubCompany, externalFetch }, async app => {
    const r = await app.call('/api/jobs/analyze-external', { url: 'https://example.com/job/1' });
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, false); assert.equal(r.body.fetched, false); assert.equal(r.body.fetchError, fetchError);
    assert.match(r.body.notice, /rawText|붙여넣/);
    assert.equal(r.body.extracted, null); assert.equal(r.body.visaSignal, null);
  })();
});

test('주소만 보내고 불러오면 HTML을 글자로 바꿔 분석한다', using({
  companyVerifier: stubCompany,
  externalFetch: async () => new Response(
    '<html><body><script>bad()</script><h1>(주)가상남포무역</h1><p>모집 직무: 무역 사무원</p><p>근무지: 부산 중구</p><p>&nbsp;</p><p>지원 자격</p><ul><li>학사 이상</li><li>TOPIK 4급 이상</li></ul><p>&nbsp;</p><p>비자 지원 불가</p></body></html>',
    { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
  )
}, async app => {
  const r = await app.call('/api/jobs/analyze-external', { url: 'https://example.com/job/1' });
  assert.equal(r.status, 200); assert.equal(r.body.ok, true); assert.equal(r.body.source, 'url'); assert.equal(r.body.fetched, true);
  assert.equal(r.body.finalUrl, 'https://example.com/job/1');
  assert.equal(r.body.extracted.companyName, '가상남포무역');
  assert.equal(r.body.extracted.role, '무역 사무원');
  assert.equal(r.body.extracted.region, '부산 중구');
  assert.ok(r.body.extracted.qualifications.includes('학사 이상'));
  assert.ok(!r.body.text.includes('bad()'), '스크립트는 버린다');
  assert.equal(r.body.visaSignal.level, 'yellow', '비자 지원 불가는 green이 아니다');
  assert.ok(r.body.visaSignal.reasons.some(x => x.includes('부정 표현')));
}));

test('외부 주소 불러오기는 하루 횟수 제한(429)이 있고 rawText 분석은 막지 않는다', using({
  companyVerifier: stubCompany,
  externalFetch: async () => new Response('<p>회사명: 가상</p><p>채용 직무: 사무</p>', { status: 200, headers: { 'content-type': 'text/html' } }),
  externalFetchLimit: 1, externalFetchDay: () => '2026-12-29'
}, async app => {
  assert.equal((await app.call('/api/jobs/analyze-external', { url: 'https://example.com/a' })).status, 200);
  const second = await app.call('/api/jobs/analyze-external', { url: 'https://example.com/b' });
  assert.equal(second.status, 429); assert.equal(second.body.error.code, 'rate_limit');
  assert.match(second.body.error.message, /rawText|붙여넣/);
  assert.equal((await app.call('/api/jobs/analyze-external', { rawText: '회사명: 가상\n채용 직무: 사무' })).status, 200);
}));
