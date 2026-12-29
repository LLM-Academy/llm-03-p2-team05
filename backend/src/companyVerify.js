/* 회사 실체 확인: 국세청 사업자등록 상태조회(15081808) + 국민연금 가입 사업장(3046071)
   - 키는 process.env.PUBLIC_DATA_API_KEY 또는 인자로만 받는다. 코드·응답·로그에 키를 남기지 않는다.
   - 어떤 실패(키 없음, 번호 없음, 타임아웃, API 오류)에도 던지지 않고
     { status: "unverified", reason, nts, nps }를 돌려준다.
   - 테스트에서는 fetchImpl·apiKey·timeoutMs를 넣어 네트워크 없이 확인한다. */

export const NTS_STATUS_URL = 'https://api.odcloud.kr/api/nts-businessman/v1/status';
export const NPS_SEARCH_URL = 'https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2/getBassInfoSearchV2';
export const NPS_DETAIL_URL = 'https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2/getDetailInfoSearchV2';
export const BUSAN_SIDO_CODE = '26'; // 부산광역시 법정동 시도 코드
export const DEFAULT_TIMEOUT_MS = 6000;

const NTS_STATUS = { '01': ['active', '계속사업자'], '02': ['suspended', '휴업자'], '03': ['closed', '폐업자'] };
const NOT_REGISTERED = /국세청에\s*등록되지\s*않은/;

const onlyDigits = v => String(v ?? '').replace(/\D/g, '');
const bizNo10 = v => { const s = onlyDigits(v); return /^\d{10}$/.test(s) ? s : ''; };
const blankNts = reason => ({ status: 'unverified', label: '확인 불가', b_stt_cd: '', taxType: '', endDate: '', reason });
const blankNps = reason => ({ matched: false, status: 'unverified', workplaceName: '', subscriberCount: null, asOf: '', reason });

const fmtDate = v => { const s = onlyDigits(v); return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : ''; };
const fmtMonth = v => { const s = onlyDigits(v); return /^\d{6}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}` : ''; };
const toCount = v => { if (v === null || v === undefined || String(v).trim() === '') return null; const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

/* 회사명 비교용: (주)·주식회사 같은 표기와 공백을 뺀다 */
export const normCompanyName = s => String(s ?? '').normalize('NFC').toLowerCase()
  .replace(/\(주\)|㈜|주식회사|유한회사|\(유\)/g, '').replace(/\s+/g, '');

/* 국민연금 API에 넘길 검색어: 법인 표기를 빼고 앞뒤 공백만 정리한다 */
const npsQueryName = s => String(s ?? '').normalize('NFC').trim()
  .replace(/^\s*(?:\(주\)|㈜|주식회사|유한회사)\s*/u, '').replace(/\s*(?:\(주\)|㈜|주식회사|유한회사)\s*$/u, '').replace(/\s+/g, ' ').trim();

function failReason(e) {
  if (e && (e.name === 'TimeoutError' || e.name === 'AbortError' || e.code === 'ABORT_ERR' || e.code === 'TIMEOUT')) return 'timeout';
  return 'api_error';
}

/* fetchImpl을 아무리 망가뜨려도 timeoutMs 안에 끝난다 */
async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { controller.abort(); } catch {}
      reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    }, timeoutMs);
  });
  try {
    return await Promise.race([fetchImpl(url, { ...options, signal: controller.signal }), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

const readJson = async res => { try { return await res.json(); } catch { return null; } };
const httpFailReason = res => (res.status === 401 || res.status === 403 ? 'auth_error' : 'api_error');

/* ---------- 국세청 사업자등록 상태조회 ---------- */
async function checkNts(bizNo, apiKey, fetchImpl, timeoutMs) {
  const url = NTS_STATUS_URL + '?' + new URLSearchParams({ serviceKey: apiKey }).toString();
  let res;
  try {
    res = await fetchWithTimeout(fetchImpl, url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ b_no: [bizNo] })
    }, timeoutMs);
  } catch (e) { return blankNts(failReason(e)); }
  if (!res || !res.ok) return blankNts(res ? httpFailReason(res) : 'api_error');
  const data = await readJson(res);
  if (!data || typeof data !== 'object') return blankNts('bad_response');
  const rows = Array.isArray(data.data) ? data.data : [];
  if (!rows.length) return blankNts(data.status_code && data.status_code !== 'OK' ? 'api_error' : 'empty_response');
  const row = rows.find(x => bizNo10(x.b_no) === bizNo) || rows[0];
  const code = String(row.b_stt_cd ?? '').trim();
  const text = String(row.b_stt ?? '').trim();
  const taxType = String(row.tax_type ?? '').trim();
  const base = { b_stt_cd: code, taxType, endDate: fmtDate(row.end_dt), reason: '' };
  if (NTS_STATUS[code]) return { status: NTS_STATUS[code][0], label: NTS_STATUS[code][1], ...base };
  if (NOT_REGISTERED.test(taxType) || NOT_REGISTERED.test(text)) return { status: 'not_registered', label: '국세청에 등록되지 않은 사업자', ...base };
  if (text.includes('계속')) return { status: 'active', label: '계속사업자', ...base };
  if (text.includes('휴업')) return { status: 'suspended', label: '휴업자', ...base };
  if (text.includes('폐업')) return { status: 'closed', label: '폐업자', ...base };
  return { status: 'unknown', label: text || '확인 불가', ...base };
}

/* ---------- 국민연금 가입 사업장 ---------- */
function npsItems(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (payload.OpenAPI_ServiceResponse) {
    const code = String(payload.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnReasonCode ?? '');
    return { error: ['20', '30', '31'].includes(code) ? 'auth_error' : 'api_error' };
  }
  const header = payload.response?.header;
  const code = String(header?.resultCode ?? '00');
  if (header && code !== '00' && code !== '0') return { error: 'api_error' };
  const body = payload.response?.body;
  if (!body) return { error: 'bad_response' };
  let item = body.items && typeof body.items === 'object' && 'item' in body.items ? body.items.item : body.items;
  if (item === undefined || item === null || item === '') item = [];
  if (!Array.isArray(item)) item = [item];
  return { items: item.filter(x => x && typeof x === 'object') };
}

function pickNpsItem(items, queryName, bizPrefix) {
  const q = normCompanyName(queryName);
  const pool = bizPrefix ? items.filter(it => !it.bzowrRgstNo || onlyDigits(it.bzowrRgstNo).startsWith(bizPrefix)) : items;
  if (!pool.length) return null;
  const score = it => {
    const n = normCompanyName(it.wkplNm);
    let s = 0;
    if (q && n === q) s += 30; else if (q && (n.includes(q) || q.includes(n))) s += 10;
    if (String(it.wkplJnngStcd ?? '1') !== '2') s += 5; // 등록(1) 사업장을 탈퇴(2)보다 먼저
    return s;
  };
  return [...pool].sort((a, b) => score(b) - score(a) || (Number(b.dataCrtYm) || 0) - (Number(a.dataCrtYm) || 0))[0];
}

async function checkNps({ companyName, bizNo, apiKey, fetchImpl, timeoutMs }) {
  const queryName = npsQueryName(companyName);
  if (!queryName) return blankNps('missing_identifier');
  const bizPrefix = bizNo ? bizNo.slice(0, 6) : '';
  const params = new URLSearchParams({
    serviceKey: apiKey, ldongAddrMgplDgCd: BUSAN_SIDO_CODE, wkplNm: queryName,
    pageNo: '1', numOfRows: '100', dataType: 'JSON'
  });
  if (bizPrefix) params.set('bzowrRgstNo', bizPrefix);

  let res;
  try {
    res = await fetchWithTimeout(fetchImpl, NPS_SEARCH_URL + '?' + params.toString(), { method: 'GET', headers: { accept: 'application/json' } }, timeoutMs);
  } catch (e) { return blankNps(failReason(e)); }
  if (!res || !res.ok) return blankNps(res ? httpFailReason(res) : 'api_error');
  const parsed = npsItems(await readJson(res));
  if (!parsed) return blankNps('bad_response');
  if (parsed.error) return blankNps(parsed.error);
  const picked = pickNpsItem(parsed.items, queryName, bizPrefix);
  if (!picked) return { matched: false, status: 'not_found', workplaceName: '', subscriberCount: null, asOf: '', reason: '' };

  const base = {
    matched: true,
    status: String(picked.wkplJnngStcd ?? '1') === '2' ? 'withdrawn' : 'enrolled',
    workplaceName: String(picked.wkplNm ?? '').trim(),
    subscriberCount: toCount(picked.jnngpCnt),
    asOf: fmtMonth(picked.dataCrtYm),
    reason: ''
  };
  if (base.subscriberCount !== null) return base;

  /* 검색 결과에 가입자 수가 없으면 상세 정보(seq)에서 jnngpCnt를 읽는다 */
  const seq = String(picked.seq ?? '').trim();
  if (!seq) return { ...base, reason: 'subscriber_count_unavailable' };
  const detailParams = new URLSearchParams({ serviceKey: apiKey, seq, dataType: 'JSON' });
  let detailRes;
  try {
    detailRes = await fetchWithTimeout(fetchImpl, NPS_DETAIL_URL + '?' + detailParams.toString(), { method: 'GET', headers: { accept: 'application/json' } }, timeoutMs);
  } catch (e) { return { ...base, reason: failReason(e) }; }
  if (!detailRes || !detailRes.ok) return { ...base, reason: detailRes ? httpFailReason(detailRes) : 'api_error' };
  const detail = npsItems(await readJson(detailRes));
  if (!detail || detail.error) return { ...base, reason: detail?.error || 'bad_response' };
  const count = toCount(detail.items[0]?.jnngpCnt);
  return count === null ? { ...base, reason: 'subscriber_count_unavailable' } : { ...base, subscriberCount: count };
}

/* ---------- 두 조회를 합쳐 돌려준다 ---------- */
export async function verifyCompany({
  bizNo, companyName,
  apiKey = process.env.PUBLIC_DATA_API_KEY,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const no = bizNo10(bizNo);
  const name = String(companyName ?? '').trim();
  const key = String(apiKey ?? '').trim();

  if (!key) return { status: 'unverified', reason: 'missing_key', nts: blankNts('missing_key'), nps: blankNps('missing_key') };
  if (!no && !name) return { status: 'unverified', reason: 'missing_identifier', nts: blankNts('missing_identifier'), nps: blankNps('missing_identifier') };
  if (typeof fetchImpl !== 'function') return { status: 'unverified', reason: 'api_error', nts: blankNts('api_error'), nps: blankNps('api_error') };

  const [nts, nps] = await Promise.all([
    no ? checkNts(no, key, fetchImpl, Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS)) : Promise.resolve(blankNts('missing_identifier')),
    name ? checkNps({ companyName: name, bizNo: no, apiKey: key, fetchImpl, timeoutMs: Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS) }) : Promise.resolve(blankNps('missing_identifier'))
  ]);

  /* 국세청에서 사업 상태를 받았거나 국민연금 사업장이 매칭됐을 때만 '확인됨'으로 본다 */
  const found = ['active', 'suspended', 'closed'].includes(nts.status) || ['enrolled', 'withdrawn'].includes(nps.status);
  if (found) return { status: 'verified', reason: '', nts, nps };
  const reason = [nts.reason, nps.reason, nts.status === 'not_registered' ? 'not_registered' : '', nps.status === 'not_found' ? 'not_found' : '']
    .find(r => r && r !== 'missing_identifier') || [nts.reason, nps.reason].find(Boolean) || 'api_error';
  return { status: 'unverified', reason, nts, nps };
}
