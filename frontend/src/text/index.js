/* 화면 문구. 한국어가 기준이고, 다른 언어는 이 폴더의 파일에서 한국어 문구로 찾는다.
   언어를 더하려면 파일을 하나 만들고 아래 두 곳에 넣는다. */
import vi from './vi.js';
import zh from './zh.js';
import en from './en.js';

export const TEXT = { vi, zh, en };
export const LANGS = [['vi', 'Tiếng Việt'], ['zh', '简体中文'], ['en', 'English'], ['ko', '한국어']];

/* 문구 찾기. 숫자가 든 글은 숫자를 #로 바꿔 찾은 뒤 $1, $2 자리에 넣는다. 없으면 한국어를 보여 준다.
   '공고|메뉴'처럼 | 뒤에 쓴 말은 번역을 가르는 데만 쓰고 화면에는 나오지 않는다 */
export function tr(lang, ko) {
  const T = TEXT[lang], plain = String(ko).replace(/\|.*$/, '');
  if (!T) return plain;
  if (Object.hasOwn(T, ko)) return T[ko];
  const nums = [], key = String(ko).replace(/\d+/g, n => (nums.push(n), '#'));
  if (nums.length && Object.hasOwn(T, key)) return T[key].replace(/\$(\d)/g, (_, i) => nums[i - 1]);
  if (import.meta.env?.DEV) console.warn('번역 없음', lang, ko);
  return plain;
}
