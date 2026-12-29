/*
 * 외부 API(한국어기초사전, 국민연금, 국세청) 응답을 파일에 잠시 담아 두는 캐시와 호출 간격 조절기.
 * - 캐시 파일에는 응답에서 뽑은 값만 넣는다. 인증키는 넣지 않는다.
 * - 캐시 폴더(data/.cache/)는 .gitignore에 있다.
 */
import fs from 'node:fs';
import path from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;

/* file이 없으면 메모리에만 둔다. ttlDays가 지나면 없는 것으로 본다 */
export function createFileCache({ file = null, ttlDays = 7, now = () => Date.now() } = {}) {
  let entries = {};
  if (file) {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (data && data.version === 1 && data.entries && typeof data.entries === 'object') entries = data.entries;
    } catch { /* 처음이거나 망가진 파일이면 비우고 시작한다 */ }
  }
  const fresh = e => e && typeof e.at === 'number' && now() - e.at <= ttlDays * DAY_MS;
  return {
    get(key) { const e = entries[key]; return fresh(e) ? e.value : undefined; },
    has(key) { return fresh(entries[key]); },
    set(key, value) { entries[key] = { at: now(), value }; },
    size() { return Object.keys(entries).length; },
    save() {
      if (!file) return;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, entries }, null, 1), 'utf8');
      fs.renameSync(tmp, file);
    },
  };
}

export class CallLimitError extends Error {
  constructor(max) {
    super(`이번 실행의 API 호출 한도(${max}회)에 닿았습니다. 나머지는 다음에 다시 돌리세요.`);
    this.code = 'CALL_LIMIT';
  }
}

/* 호출 사이에 minIntervalMs만큼 쉬고, 한 번 실행에 maxCalls번을 넘기지 않는다 */
export function createLimiter({ minIntervalMs = 300, maxCalls = 300, sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => Date.now() } = {}) {
  let last = null, calls = 0;
  return {
    get calls() { return calls; },
    async wait() {
      if (calls >= maxCalls) throw new CallLimitError(maxCalls);
      if (last !== null) {
        const left = minIntervalMs - (now() - last);
        if (left > 0) await sleep(left);
      }
      calls++;
      last = now();
    },
  };
}

/* 공공데이터포털 키는 "인코딩 키"(%가 들어 있음)로 넣는 사람도 있다. URL에 다시 넣을 때 두 번 인코딩되지 않게 풀어 둔다 */
export function plainKey(key) {
  const s = String(key ?? '').trim();
  if (!/%[0-9A-Fa-f]{2}/.test(s)) return s;
  try { return decodeURIComponent(s); } catch { return s; }
}

/* 메시지에서 인증키를 지운다(원래 값, 인코딩한 값, serviceKey=/key= 뒤의 값) */
export function redactKey(text, key = '') {
  let s = String(text ?? '');
  s = s.replace(/((?:serviceKey|key)(?:=|%3D))[^&\s"'<>]*/gi, '$1<REDACTED>');
  for (const k of [key, plainKey(key), key && encodeURIComponent(plainKey(key))]) {
    if (k && k.length >= 6) s = s.split(k).join('<REDACTED>');
  }
  return s;
}
