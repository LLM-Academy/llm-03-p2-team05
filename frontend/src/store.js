/* 화면 전체가 함께 쓰는 상태. 서버는 아무것도 저장하지 않으므로 화면이 들고 있다가 매번 보낸다.
   새로고침하면 지워진다(팀이 브라우저 저장을 정하면 여기서 sessionStorage에 넣으면 된다). */
import { useSyncExternalStore } from 'react';

const firstUi = () => (/^vi/i.test(globalThis.navigator?.language || '') ? 'vi' : 'ko');
export const fresh = (ui = firstUi()) => ({
  ui, screen: 'start',
  /* 내 조건 */
  agree: false, lang: 'vi', visa: 'D-10', topik: 4, degree: '4년제 졸업', major: '경영학', school: '', cert: '', years: 0, langs: ['베트남어'], jobs: ['마케팅', '판매·상담'],
  /* 대화와 경험 */
  qa: [], draft: '', gloss: true, asking: false, facts: [],
  /* 공고 */
  rec: null, pick: null, job: null, text: '', warn: [], sheet: null,
  /* 맞춰 보기와 서류 */
  fit: null, main: [], questions: [], refit: false, qs: null, sents: [], res: [], sources: {}, tab: 'letter', filter: 'all', trans: true, copied: '',
  /* 서버 부르는 중 */
  busy: null, long: false, started: 0, err: null
});

let S = fresh();
const subs = new Set();
export const get = () => S;
export function set(patch) {
  S = { ...S, ...(typeof patch === 'function' ? patch(S) : patch) };
  subs.forEach(f => f());
}
export function reset() { S = fresh(S.ui); subs.forEach(f => f()); }
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), get);
/* 화면 언어로 글 고르기: t('한국어', 'Tiếng Việt') */
export const useT = () => { const { ui } = useStore(); return (ko, vi) => (ui === 'vi' ? vi : ko); };
