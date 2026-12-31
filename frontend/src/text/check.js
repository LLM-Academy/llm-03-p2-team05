/* 빠지거나 안 맞는 번역 찾기: npm run check:text */
import { readdirSync, readFileSync } from 'node:fs';
import vi from './vi.js';
import zh from './zh.js';
import en from './en.js';
import { KEYS as ALBA_KEYS } from '../alba.js';
import { KEYS as CHAT_KEYS } from '../chatExtras.js';
import { KEYS as FORM_KEYS } from '../formFields.js';
import { KEYS as MATCH_KEYS } from '../matchText.js';

const T = { vi, zh, en }, bad = [], src = new URL('../', import.meta.url);
/* 동적으로 찾는 문구(알바 규칙·문자 틀·경험 칩 문장 틀·지원서 칸)까지 4개 언어에 있는지 본다 */
const all = [...new Set([...Object.values(T).flatMap(Object.keys), ...ALBA_KEYS, ...CHAT_KEYS, ...FORM_KEYS, ...MATCH_KEYS])];
const marks = s => (s.match(/\$\d|\{\w+\}/g) || []).sort().join();
for (const k of all) for (const l in T) {
  if (!Object.hasOwn(T[l], k)) { bad.push(l + ' 없음: ' + k); continue; }
  if (l !== 'vi' && marks(T[l][k]) !== marks(vi[k] || '')) bad.push(l + ' 숫자 자리가 다름: ' + k);
  if (/[가-힣]/.test(T[l][k])) bad.push(l + ' 한국어가 남음: ' + k);
  if (/\s$/.test(k) && T[l][k] && !/[\s：。]$/.test(T[l][k])) bad.push(l + ' 끝 빈칸이 없음: ' + k);
}
/* 화면 코드에 바로 적힌 문구가 있는지 */
for (const f of readdirSync(src, { recursive: true }).map(String)) {
  if (!/\.jsx?$/.test(f) || /^(text|mock)/.test(f)) continue;
  for (const [, k] of readFileSync(new URL(f, src), 'utf8').matchAll(/\b(?:t|fail)\('((?:[^'\\]|\\.)*)'\)/g)) {
    const key = k.replace(/\\n/g, '\n');
    if (/[가-힣]/.test(key) && !Object.hasOwn(vi, key) && !Object.hasOwn(vi, key.replace(/\d+/g, '#'))) bad.push(f + ' 번역 없음: ' + key);
  }
}
console.log(bad.length ? bad.join('\n') : '문구 ' + all.length + '개, 언어 ' + Object.keys(T).length + '개 모두 있음');
process.exitCode = bad.length ? 1 : 0;
