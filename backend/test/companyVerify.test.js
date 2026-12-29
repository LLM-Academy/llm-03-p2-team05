import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyCompany, NTS_STATUS_URL, NPS_SEARCH_URL, NPS_DETAIL_URL } from '../src/companyVerify.js';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

const NTS_ACTIVE = { status_code: 'OK', match_cnt: 1, request_cnt: 1, data: [{ b_no: '1234567890', b_stt: '계속사업자', b_stt_cd: '01', tax_type: '부가가치세 일반과세자', tax_type_cd: '01', end_dt: '', utcc_yn: 'N' }] };
const NTS_CLOSED = { status_code: 'OK', match_cnt: 1, request_cnt: 1, data: [{ b_no: '1234567890', b_stt: '폐업자', b_stt_cd: '03', tax_type: '부가가치세 일반과세자', end_dt: '20240131' }] };
const NTS_UNKNOWN = { status_code: 'OK', match_cnt: 1, request_cnt: 1, data: [{ b_no: '1234567890', b_stt: '', b_stt_cd: '', tax_type: '국세청에 등록되지 않은 사업자등록번호입니다' }] };
const NPS_SEARCH = (item = {}) => ({
  response: {
    header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' },
    body: { pageNo: 1, numOfRows: 100, totalCount: 1, items: { item: [{ seq: 101, wkplNm: '(주)가상해운대화장품', bzowrRgstNo: '123456****', wkplJnngStcd: 1, dataCrtYm: 202609, ldongAddrMgplDgCd: 26, ...item }] } }
  }
});
const NPS_DETAIL = { response: { header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' }, body: { pageNo: 1, numOfRows: 10, totalCount: 1, items: { item: [{ seq: 101, wkplNm: '(주)가상해운대화장품', jnngpCnt: 42, wkplJnngStcd: 1 }] } } } };
const NPS_EMPTY = { response: { header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' }, body: { pageNo: 1, numOfRows: 100, totalCount: 0, items: '' } } };

test('키가 없으면 네트워크를 부르지 않고 확인 불가(missing_key)를 돌려준다', async () => {
  let called = 0;
  const r = await verifyCompany({ bizNo: '123-45-67890', companyName: '가상', apiKey: '', fetchImpl: async () => { called++; throw new Error('불리면 안 됨'); } });
  assert.equal(called, 0);
  assert.equal(r.status, 'unverified'); assert.equal(r.reason, 'missing_key');
  assert.equal(r.nts.status, 'unverified'); assert.equal(r.nts.reason, 'missing_key');
  assert.equal(r.nps.matched, false); assert.equal(r.nps.reason, 'missing_key');
});

test('키는 있어도 사업자번호·회사명이 없으면 missing_identifier', async () => {
  let called = 0;
  const r = await verifyCompany({ apiKey: 'KEY', fetchImpl: async () => { called++; return json(NTS_ACTIVE); } });
  assert.equal(called, 0); assert.equal(r.status, 'unverified'); assert.equal(r.reason, 'missing_identifier');
});

test('국세청 상태조회: 계속사업자를 읽고 POST 본문에 번호 10자리를 넣는다', async () => {
  let seen;
  const r = await verifyCompany({
    bizNo: '123-45-67890', apiKey: 'SECRET_KEY_123',
    fetchImpl: async (url, init) => { seen = { url: new URL(String(url)), init }; return json(NTS_ACTIVE); }
  });
  assert.equal(r.status, 'verified'); assert.equal(r.reason, '');
  assert.equal(r.nts.status, 'active'); assert.equal(r.nts.label, '계속사업자'); assert.equal(r.nts.b_stt_cd, '01'); assert.equal(r.nts.taxType, '부가가치세 일반과세자');
  assert.equal(r.nps.status, 'unverified'); assert.equal(r.nps.reason, 'missing_identifier');
  assert.equal(seen.url.origin + seen.url.pathname, NTS_STATUS_URL);
  assert.equal(seen.url.searchParams.get('serviceKey'), 'SECRET_KEY_123');
  assert.equal(seen.init.method, 'POST'); assert.deepEqual(JSON.parse(seen.init.body), { b_no: ['1234567890'] });
  assert.ok(!JSON.stringify(r).includes('SECRET_KEY_123'), '키가 결과에 남으면 안 된다');
});

test('국세청 상태조회: 폐업자는 closed·폐업일, 미등록 번호는 not_registered', async () => {
  const closed = await verifyCompany({ bizNo: '1234567890', apiKey: 'KEY', fetchImpl: async () => json(NTS_CLOSED) });
  assert.equal(closed.status, 'verified'); assert.equal(closed.nts.status, 'closed'); assert.equal(closed.nts.label, '폐업자'); assert.equal(closed.nts.endDate, '2024-01-31');
  const unknown = await verifyCompany({ bizNo: '1234567890', apiKey: 'KEY', fetchImpl: async () => json(NTS_UNKNOWN) });
  assert.equal(unknown.nts.status, 'not_registered'); assert.equal(unknown.nts.label, '국세청에 등록되지 않은 사업자');
});

test('국민연금: 부산(26)·회사명으로 찾고 상세의 가입자수(jnngpCnt)를 돌려준다', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    const u = new URL(String(url)); calls.push(u);
    if (u.origin + u.pathname === NPS_SEARCH_URL) return json(NPS_SEARCH());
    if (u.origin + u.pathname === NPS_DETAIL_URL) return json(NPS_DETAIL);
    throw new Error('예상하지 못한 주소: ' + u.origin + u.pathname);
  };
  const r = await verifyCompany({ companyName: '(주)가상해운대화장품', apiKey: 'KEY', fetchImpl });
  assert.equal(r.status, 'verified');
  assert.equal(r.nts.status, 'unverified'); assert.equal(r.nts.reason, 'missing_identifier');
  assert.equal(r.nps.matched, true); assert.equal(r.nps.status, 'enrolled'); assert.equal(r.nps.subscriberCount, 42);
  assert.equal(r.nps.workplaceName, '(주)가상해운대화장품'); assert.equal(r.nps.asOf, '2026-09'); assert.equal(r.nps.reason, '');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].searchParams.get('ldongAddrMgplDgCd'), '26');
  assert.equal(calls[0].searchParams.get('wkplNm'), '가상해운대화장품', '(주) 표기를 빼고 찾는다');
  assert.equal(calls[0].searchParams.get('dataType'), 'JSON');
  assert.equal(calls[1].searchParams.get('seq'), '101');
});

test('국민연금: 검색 결과에 가입자 수가 있으면 상세를 부르지 않고, 없으면 not_found', async () => {
  let calls = 0;
  const direct = await verifyCompany({ companyName: '가상해운대화장품', apiKey: 'KEY', fetchImpl: async (url) => { calls++; return json(NPS_SEARCH({ jnngpCnt: '17' })); } });
  assert.equal(calls, 1); assert.equal(direct.nps.subscriberCount, 17); assert.equal(direct.nps.status, 'enrolled');

  const none = await verifyCompany({ companyName: '없는회사', apiKey: 'KEY', fetchImpl: async () => json(NPS_EMPTY) });
  assert.equal(none.status, 'unverified'); assert.equal(none.reason, 'not_found'); assert.equal(none.nps.status, 'not_found');
  assert.equal(none.nps.matched, false);
});

test('국민연금: 사업자번호 앞 6자리로도 거르고, 탈퇴 사업장은 withdrawn', async () => {
  const urls = [];
  const r = await verifyCompany({
    companyName: '가상해운대화장품', bizNo: '123-45-67890', apiKey: 'KEY',
    fetchImpl: async (url) => {
      const u = new URL(String(url)); urls.push(u);
      if (u.origin + u.pathname === NTS_STATUS_URL) return json(NTS_ACTIVE);
      if (u.pathname.endsWith('/getBassInfoSearchV2')) return json(NPS_SEARCH({ wkplJnngStcd: 2 }));
      if (u.pathname.endsWith('/getDetailInfoSearchV2')) return json(NPS_DETAIL);
      throw new Error('unexpected');
    }
  });
  assert.equal(r.status, 'verified');
  assert.equal(r.nts.status, 'active');
  assert.equal(r.nps.status, 'withdrawn');
  const search = urls.find(u => u.pathname.endsWith('/getBassInfoSearchV2'));
  assert.ok(search, '국민연금 검색을 불렀다');
  assert.equal(search.searchParams.get('bzowrRgstNo'), '123456');
});

test('API 오류·HTTP 401·타임아웃에도 던지지 않고 확인 불가로 돌려준다', async () => {
  const boom = await verifyCompany({ bizNo: '1234567890', apiKey: 'KEY', fetchImpl: async () => { throw new Error('network down ' + 'KEY'); } });
  assert.equal(boom.status, 'unverified'); assert.equal(boom.reason, 'api_error'); assert.equal(boom.nts.reason, 'api_error');
  assert.ok(!JSON.stringify(boom).includes('network down'));

  const unauthorized = await verifyCompany({ bizNo: '1234567890', apiKey: 'KEY', fetchImpl: async () => json({ code: -4, msg: '등록되지 않은 인증키 입니다.' }, 401) });
  assert.equal(unauthorized.status, 'unverified'); assert.equal(unauthorized.nts.reason, 'auth_error');

  const slow = await verifyCompany({ bizNo: '1234567890', apiKey: 'KEY', timeoutMs: 20, fetchImpl: () => new Promise(() => {}) });
  assert.equal(slow.status, 'unverified'); assert.equal(slow.reason, 'timeout'); assert.equal(slow.nts.reason, 'timeout');

  const gateway = await verifyCompany({ companyName: '가상', apiKey: 'KEY', fetchImpl: async () => json({ OpenAPI_ServiceResponse: { cmmMsgHeader: { returnReasonCode: '30', returnAuthMsg: 'SERVICE_KEY_IS_NOT_REGISTERED_ERROR' } } }) });
  assert.equal(gateway.status, 'unverified'); assert.equal(gateway.nps.reason, 'auth_error');
});
