/* 대화 중 화면 언어를 바꿨을 때, 이미 나온 질문을 무슨 글로 보여 줄지 고른다. AI를 다시 부르지 않는다.
   show는 메뉴에서 고른 언어, lang은 질문이 처음 나온 언어다. 메뉴를 바꾼 적이 없으면 show가 없다 */
import { TEXT } from './text/index.js';
export function shown(x, lang) {
  const own = x.lang || lang, to = x.show || own;
  if (to === own) return { text: x.question, lang: own };
  if (to === 'ko' && x.ko) return { text: x.ko, lang: 'ko' };
  const key = x.ko || x.question;
  if (TEXT[to] && Object.hasOwn(TEXT[to], key)) return { text: TEXT[to][key], lang: to };
  return { text: x.question, lang: own, late: true };
}
