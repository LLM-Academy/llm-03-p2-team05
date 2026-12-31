/* 화면 문구. 한국어가 기준이고, 다른 언어는 이 폴더의 파일에서 한국어 문구로 찾는다.
   언어를 더하려면 파일을 하나 만들고 아래 두 곳에 넣는다. */
import vi from './vi.js';
import zh from './zh.js';
import en from './en.js';

export const TEXT = { vi, zh, en };
export const LANGS = [['vi', 'Tiếng Việt'], ['zh', '简体中文'], ['en', 'English'], ['ko', '한국어']];
/* 좁은 화면(≤560px)에서 헤더 언어 메뉴에 쓰는 짧은 이름. 박스가 로고보다 커지지 않게 한다 */
export const LANGS_SHORT = [['vi', 'VI'], ['zh', '中文'], ['en', 'EN'], ['ko', '한국']];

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
/* 학생이 쓴 글의 언어. 대화 언어와 다르게 중국어로 쓰면 중국어 줄바꿈과 글꼴을 쓴다 */
export const written = (lang, text) => (/\p{Script=Han}/u.test(text) && !/\p{Script=Hangul}/u.test(text) ? 'zh-CN' : lang);
