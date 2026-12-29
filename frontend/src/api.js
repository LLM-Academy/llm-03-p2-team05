/* 서버 부르기. 개발할 때는 vite가 /api를 backend로 넘긴다.
   따로 배포하면 VITE_API_BASE에 서버 주소를 넣고, 서버 .env의 ALLOW_ORIGIN에 이 화면의 주소를 넣는다. */
import { mockFetch } from './mock/mock.js';
import { slowly } from './mock/slow.js';

const BASE = import.meta.env.VITE_API_BASE || '';
const MOCK = !!import.meta.env.VITE_MOCK;
const plain = (url, init) => (MOCK ? mockFetch(url, init) : fetch(BASE + url, init));
const go = import.meta.env.DEV ? slowly(plain) : plain;

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export async function api(path, body, signal) {
  let r;
  try {
    r = await go('/api/' + path, body === undefined ? { signal } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    throw new ApiError('network', '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.');
  }
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(v.error?.code || 'server_error', v.error?.message || '서버에 문제가 생겼습니다. 다시 해 주세요.');
  return v;
}
export const isMock = MOCK;
