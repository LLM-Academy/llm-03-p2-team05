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

/* 대화의 '이전' 버튼을 눌렀을 때 바꿀 상태. 앞 질문을 다시 열고, 그때 쓴 답을 입력칸에 넣어 고칠 수 있게 한다.
   되돌아갈 질문이 없으면 이 질문을 열기 전 화면으로 간다 */
export function stepBack(S) {
  const last = S.qa.at(-1), clean = { err: null, talkDone: false };
  if (!last) return { ...clean, screen: 'profile' };
  const reopen = qa => ({ ...clean, qa: qa.map((x, i) => (i === qa.length - 1 ? { ...x, answer: '' } : x)), draft: qa.at(-1).answer, asking: !!qa.at(-1).posting });
  /* 마지막 답까지 보낸 뒤: 그 답을 다시 연다 */
  if (last.answer) return reopen(S.qa);
  const rest = S.qa.slice(0, -1), before = rest.at(-1);
  /* 첫 질문: 조건으로. 질문과 쓰던 글은 그대로 두어 다시 오면 이어진다 */
  if (!before) return { ...clean, screen: 'profile' };
  /* '더 말하기'로 연 질문: 열기 전으로 */
  if (last.extra) return { ...clean, qa: rest, draft: '', asking: false, ...(S.facts.length ? { screen: 'experience' } : { talkDone: true }) };
  /* 공고의 첫 질문: 앞의 경험 대화가 아니라 공고 목록으로 */
  if (last.posting && before.posting !== last.posting) return { ...clean, qa: rest, draft: '', asking: false, screen: 'jobs' };
  return reopen(rest);
}
