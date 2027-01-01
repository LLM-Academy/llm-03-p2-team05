import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('보안 설정: 끼워 넣기를 막고, index.html이 쓰는 글꼴 주소를 모두 허락한다', () => {
  const head = read('public/_headers'), html = read('index.html'), csp = /Content-Security-Policy: (.+)/.exec(head)[1];
  assert.match(csp, /frame-ancestors 'none'/); assert.match(head, /X-Frame-Options: DENY/);
  const style = /style-src ([^;]+)/.exec(csp)[1];
  for (const [, origin] of html.matchAll(/<link rel="stylesheet"[^>]*href="(https:\/\/[^/"]+)/g)) assert.ok(style.includes(origin), origin);
  assert.ok(!/<[^>]+\son\w+=/.test(html), '태그 안의 onload 같은 코드는 보안 설정이 막는다');
});
test('동의 칸은 국외 이전에 알려야 하는 다섯 가지를 모두 보여 준다', () => {
  const src = read('src/components/Privacy.jsx');
  for (const k of ['보내는 것', '받는 곳', '언제, 어떻게', '쓰는 목적과 보관 기간', '동의하지 않으면']) assert.ok(src.includes("t('" + k + "')"), k);
  assert.match(read('src/screens/Profile.jsx'), /<AbroadList \/>/);
});
