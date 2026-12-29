/* 비교용(확정하면 이 파일을 지운다). 주소에 ?off=1,3 을 붙이면 그 번호만 고치기 전 모습으로 보인다. ?off=all 은 모두 전 모습.
   1 입력칸 커지기  2 질문 번호  3 그만 답하기 버튼  4 빠른 답 번역  5 공고를 위로 */
const OFF = (new URLSearchParams(globalThis.location?.search).get('off') || '').split(',');
export const on = n => !OFF.includes('all') && !OFF.includes(String(n));
