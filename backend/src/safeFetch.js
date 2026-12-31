/* 사용자가 넣은 주소를 여는 안전한 fetch.
   - 주소 글자만 보면 "공개 이름 → 내부 IP"로 이어지는 도메인을 막지 못한다. 그래서 연결하는 순간에 풀린 IP를 검사하고, 검사한 그 IP로만 연결한다.
   - 기본 포트(80·443)만 열고, 정한 크기까지만 읽는다. */
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';

const blocked = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) blocked.addSubnet(ip, bits, 'ipv4');
/* IPv6는 공개 주소(2000::/3)만 받는다. 그 안에서도 IPv4를 감싼 주소(6to4, Teredo)와 예시 주소는 막는다 */
const publicV6 = new net.BlockList(), wrapped = new net.BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
for (const [ip, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]]) wrapped.addSubnet(ip, bits, 'ipv6');

export function isPublicIP(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return !blocked.check(ip, 'ipv4');
  if (kind === 6) return publicV6.check(ip, 'ipv6') && !wrapped.check(ip, 'ipv6');
  return false;
}
const refuse = () => Object.assign(new Error('blocked address'), { code: 'BLOCKED_ADDRESS' });

/* 풀린 주소 가운데 하나라도 내부 주소면 연결하지 않는다 */
export const guardedLookup = (resolve = dns.lookup) => (host, opts, cb) => resolve(host, { ...opts, all: true }, (err, list) => {
  if (err) return cb(err);
  if (!list?.length || list.some(a => !isPublicIP(a.address))) return cb(refuse());
  return opts?.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
});

/* 한국 사이트에는 아직 EUC-KR이 있다. 머리말이나 <meta>에 적힌 글자 방식으로 읽는다 */
export function decodeBody(buf, type = '') {
  const name = /charset\s*=\s*["']?([\w-]+)/i.exec(type)?.[1] || /<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString('latin1'))?.[1] || 'utf-8';
  try { return new TextDecoder(name).decode(buf); } catch { return new TextDecoder('utf-8').decode(buf); }
}

export const makeSafeFetch = ({ maxBytes = 1_500_000, resolve } = {}) => (href, { method = 'GET', headers = {}, signal } = {}) => new Promise((ok, no) => {
  const url = new URL(href), host = url.hostname.replace(/^\[|\]$/g, '');
  if (url.port || (net.isIP(host) && !isPublicIP(host))) return no(refuse());
  const req = (url.protocol === 'https:' ? https : http).request(url, { method, headers, signal, agent: false, lookup: guardedLookup(resolve) }, res => {
    const status = res.statusCode, get = k => res.headers[k.toLowerCase()] ?? null;
    const done = body => ok({ status, ok: status >= 200 && status < 300, headers: { get }, text: async () => body });
    if (status < 200 || status >= 300) { res.destroy(); return done(''); }
    const parts = []; let size = 0, ended = false;
    const finish = () => { if (ended) return; ended = true; done(decodeBody(Buffer.concat(parts).subarray(0, maxBytes), get('content-type') || '')); };
    res.on('data', c => { parts.push(c); if ((size += c.length) >= maxBytes) { finish(); res.destroy(); } });
    res.on('end', finish);
    res.on('error', e => { if (!ended) no(e); });
  });
  req.on('error', no);
  req.end();
});
