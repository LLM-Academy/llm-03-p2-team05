/* 외부 공고 URL·붙여넣은 글 처리 (AI 없음)
   - HTML을 글자로 바꾸고, 회사명·사업자등록번호·직무·지역·자격 요건을 규칙으로 뽑는다.
   - URL은 http/https만, localhost·사설 IP·link-local·file: 등은 막는다(SSRF 방지). */

export const MAX_RAW_TEXT = 15000;
export const MAX_URL = 2000;
export const MAX_FETCH_BYTES = 300_000;
export const FETCH_TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;

export const normalizeText = s => String(s ?? '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim();

/* 없는 글자 번호(&#x110000; 등)는 빈칸으로 바꾼다 */
const char = n => { try { return String.fromCodePoint(n); } catch { return ' '; } };
const NAMED = { middot: '·', bull: '•', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', rarr: '→' };
export const decodeEntities = s => s
  .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&([a-z]{3,6});/gi, (all, n) => NAMED[n.toLowerCase()] ?? all).replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => char(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => char(Number(n)));

/* 아주 단순한 HTML → 글자 변환. 스크립트·스타일은 버리고 블록 태그는 줄바꿈으로 바꾼다 */
export function cleanHtml(html) {
  const stripped = String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(?:p|div|li|tr|h[1-6]|section|article|ul|ol|table|dd|dt)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return normalizeText(decodeEntities(stripped)
    .replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n'));
}

/* ---------- URL 안전 검사 (SSRF 방지) ---------- */
export function parseExternalUrl(raw) {
  let url;
  try { url = new URL(String(raw ?? '').trim()); } catch { return { error: 'invalid_url' }; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'blocked_url' };
  if (url.username || url.password) return { error: 'blocked_url' };
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) return { error: 'blocked_url' };
  if (host === 'localhost' || host.endsWith('.localhost') || host === 'localhost.localdomain') return { error: 'blocked_url' };
  if (host === '::1' || host === '0:0:0:0:0:0:0:1' || host === '::' || host === '0.0.0.0') return { error: 'blocked_url' };
  /* IPv4-mapped IPv6 (::ffff:127.0.0.1 또는 ::ffff:7f00:1)도 점 표기로 바꿔 검사한다 */
  let ip = host;
  if (host.startsWith('::ffff:')) {
    const rest = host.slice(7);
    if (rest.includes('.')) ip = rest;
    else {
      const parts = rest.split(':');
      if (parts.length === 2) {
        const hi = parseInt(parts[0], 16), lo = parseInt(parts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo) && hi <= 0xffff && lo <= 0xffff) ip = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
      }
    }
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const nums = v4.slice(1).map(Number);
    if (nums.some(n => n > 255)) return { error: 'blocked_url' };
    const [a, b] = nums;
    if (a === 0 || a === 10 || a === 127) return { error: 'blocked_url' };
    if (a === 172 && b >= 16 && b <= 31) return { error: 'blocked_url' };
    if (a === 192 && b === 168) return { error: 'blocked_url' };
    if (a === 169 && b === 254) return { error: 'blocked_url' };
    if (a === 100 && b >= 64 && b <= 127) return { error: 'blocked_url' }; // 100.64/10 (통신사 사설)
    if (a >= 224) return { error: 'blocked_url' }; // 멀티캐스트·예약
  } else if (host.includes(':')) {
    /* IPv6 사설·link-local: fc00::/7, fe80::/10 */
    if (/^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f])(?::|$)/i.test(host)) return { error: 'blocked_url' };
  }
  return { url };
}

async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { controller.abort(); } catch {}
      reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    }, timeoutMs);
  });
  try { return await Promise.race([fetchImpl(url, { ...options, signal: controller.signal }), timedOut]); }
  finally { clearTimeout(timer); }
}

const failReason = e => e?.code === 'BLOCKED_ADDRESS' ? 'blocked_url' : (e && (e.name === 'TimeoutError' || e.name === 'AbortError' || e.code === 'ABORT_ERR')) ? 'timeout' : 'fetch_failed';

/* 공고 주소를 불러와 글자로 돌려준다. 실패해도 던지지 않고 { ok: false, reason }을 돌려준다.
   guard: 주소를 열기 전(옮겨 간 주소 포함)에 부른다. 막을 이유를 돌려주면 열지 않는다. toText: HTML을 글자로 바꾸는 방법 */
export async function fetchExternalText(rawUrl, { fetchImpl = globalThis.fetch, timeoutMs = FETCH_TIMEOUT_MS, maxBytes = MAX_FETCH_BYTES, toText = cleanHtml, guard } = {}) {
  let current = String(rawUrl ?? '').trim();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const checked = parseExternalUrl(current);
    if (checked.error) return { ok: false, reason: checked.error };
    const url = checked.url, stop = await guard?.(url);
    if (stop) return { ok: false, reason: stop };
    let res;
    try {
      res = await fetchWithTimeout(fetchImpl, url.href, {
        method: 'GET', redirect: 'manual',
        headers: { accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1', 'user-agent': 'Mozilla/5.0 (compatible; BusanJobBuddy/1.0)' }
      }, timeoutMs);
    } catch (e) { return { ok: false, reason: failReason(e) }; }
    if (!res) return { ok: false, reason: 'fetch_failed' };
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers?.get?.('location');
      if (!loc || hop === MAX_REDIRECTS) return { ok: false, reason: 'fetch_failed' };
      try { current = new URL(loc, url).href; } catch { return { ok: false, reason: 'fetch_failed' }; }
      continue;
    }
    if (!res.ok) return { ok: false, reason: 'http_error', status: res.status };
    const type = String(res.headers?.get?.('content-type') ?? '').toLowerCase();
    if (type && !/text\/html|application\/xhtml\+xml|text\/plain/.test(type)) return { ok: false, reason: 'unsupported_type' };
    let body;
    try {
      const len = Number(res.headers?.get?.('content-length') ?? 0);
      if (Number.isFinite(len) && len > maxBytes) return { ok: false, reason: 'too_large' };
      body = await res.text();
    } catch (e) { return { ok: false, reason: failReason(e) }; }
    if (typeof body !== 'string') return { ok: false, reason: 'fetch_failed' };
    const bounded = body.length > maxBytes ? body.slice(0, maxBytes) : body;
    const cleaned = /text\/plain/.test(type) ? normalizeText(bounded) : toText(bounded);
    if (!cleaned) return { ok: false, reason: 'empty' };
    return { ok: true, text: cleaned.slice(0, MAX_RAW_TEXT), finalUrl: url.href };
  }
  return { ok: false, reason: 'fetch_failed' };
}

/* ---------- 공고 글에서 구조 뽑기 ---------- */
const LABELED = /^[가-힣A-Za-z\s]{2,15}\s*[:：]/;
const BULLET = /^[\s\-•·*▶●○■□>]+/;
const SECTION_START = /^(?:지원\s*자격|자격\s*요건|응시\s*자격|지원\s*요건|자격\s*조건|필요\s*역량|요구\s*역량|우대\s*사항|우대\s*조건|지원\s*자격\s*(?:및|과)?\s*요건)\s*[:：]?\s*(.*)$/;
const OTHER_HEADING = /^(?:모집\s*분야|채용\s*직무|모집\s*직무|직무\s*내용|업무\s*내용|근무\s*조건|근무\s*지(?:역)?|근무지역|복리후생|전형\s*절차|제출\s*서류|접수\s*기간|마감일|지원\s*방법|문의\s*처?|회사\s*소개|채용\s*개요|공고\s*개요)\s*[:：]?/;

const stripCorp = s => String(s ?? '')
  .replace(/^\s*(?:\(주\)|㈜|주식회사|유한회사)\s*/u, '')
  .replace(/\s*(?:\(주\)|㈜|주식회사|유한회사)\s*$/u, '').trim();

function qualificationItems(rawLines) {
  const out = [];
  const push = s => { const v = String(s ?? '').replace(BULLET, '').trim(); if (v && v.length <= 300) out.push(v); };
  for (let i = 0; i < rawLines.length; i++) {
    const m = SECTION_START.exec(rawLines[i]);
    if (!m) continue;
    if (m[1]) push(m[1]);
    for (let j = i + 1; j < rawLines.length && out.length < 12; j++) {
      const next = rawLines[j];
      if (!next) { if (out.length) break; continue; }
      if (SECTION_START.test(next) || OTHER_HEADING.test(next) || LABELED.test(next)) break;
      push(next);
    }
    if (out.length) break;
  }
  if (out.length) return out;
  /* 제목이 없으면 자격·조건 말이 들어간 줄을 최대 5개 모은다 (비자 문구는 visaSignal이 따로 본다) */
  for (const raw of rawLines) {
    const line = raw.replace(BULLET, '').trim();
    if (!line || line.length > 200 || /[.!?]$|습니다$|합니다$/.test(line)) continue;
    if (/(?:학력|경력|자격증?|TOPIK|한국어|영어|우대|전공)/.test(line) && !/회사\s*소개|근무\s*조건/.test(line)) out.push(line);
    if (out.length >= 5) break;
  }
  return out;
}

export function extractPosting(rawText) {
  const text = normalizeText(rawText);
  const rawLines = text.split('\n').map(l => l.trim());
  const lines = rawLines.filter(Boolean);

  /* 사업자등록번호: 숫자 10자리 (하이픈 있어도 됨) */
  const bizMatch = /(?<!\d)(\d{3})\s*[-–—]?\s*(\d{2})\s*[-–—]?\s*(\d{5})(?!\d)/.exec(text);
  const bizNo = bizMatch ? bizMatch[1] + bizMatch[2] + bizMatch[3] : null;

  /* 회사명: 라벨 > (주)·주식회사 표기 > 첫 줄의 회사명처럼 보이는 한 낱말 */
  let companyName = '';
  let m = /(?:회사명|기업명|상호명?|법인명)\s*[:：]\s*([^\n]{2,60})/.exec(text);
  if (m) companyName = stripCorp(m[1]);
  if (!companyName) {
    m = /(?:\(주\)|㈜|주식회사|유한회사)\s*([^\n]{2,30})/u.exec(text);
    if (m) {
      const name = m[1].split(/[|｜,·/]/)[0].replace(/\s*(?:채용\s*공고|채용\s*안내|모집\s*공고|채용|모집)\s*$/u, '').trim();
      companyName = name.length >= 2 && name.length <= 25 ? name : m[1].trim().split(/\s+/)[0];
    }
  }
  if (!companyName) {
    m = /^([^\n]{2,25}?)\s*(?:\(주\)|㈜|주식회사|유한회사)\s*$/mu.exec(text);
    if (m) companyName = m[1].trim();
  }
  if (!companyName) {
    const first = lines.slice(0, 4).find(l => /^[가-힣A-Za-z0-9]{2,20}$/.test(l) && !/\d{4}년|\d{1,2}월|\d{1,2}일/.test(l) && !/^(?:채용|모집|공고|채용공고|모집공고|공지)$/.test(l));
    if (first) companyName = first;
  }

  /* 제목·직무 */
  const titleMatch = /(?:공고\s*제목|공고명|제목)\s*[:：]\s*([^\n]{2,120})/.exec(text);
  let title = titleMatch ? titleMatch[1].trim() : '';
  if (!title) {
    const line = lines.find(l => l.length <= 120 && !BULLET.test(l) && !LABELED.test(l) && !SECTION_START.test(l) && !OTHER_HEADING.test(l) && !/[.!?]$|습니다$|합니다$/.test(l));
    if (line) title = line;
  }
  const roleMatch = /(?:채용\s*직무|모집\s*직무|모집\s*분야|직무명?|포지션|직책|채용\s*포지션|지원\s*직무|모집\s*직종)\s*[:：]\s*([^\n]{1,100})/.exec(text);
  const role = roleMatch ? roleMatch[1].trim() : null;

  /* 근무 지역 */
  const regionMatch = /(?:근무\s*지(?:역)?|근무지역|근무처|근무\s*위치|지역|위치|소재지)\s*[:：]\s*([^\n]{1,60})/.exec(text);
  let region = regionMatch ? regionMatch[1].trim() : null;
  if (!region) {
    const r = /((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(?:광역시|특별시|특별자치시|도)?(?:\s*[가-힣]{1,4}(?:구|군|시))?)/.exec(text);
    if (r) region = r[1].trim();
  }

  return {
    companyName: companyName || null,
    bizNo,
    title: title || null,
    role,
    region,
    qualifications: qualificationItems(rawLines)
  };
}
