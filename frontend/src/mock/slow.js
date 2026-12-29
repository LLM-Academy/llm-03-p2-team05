/* 개발할 때만: 가짜 AI는 바로 답하므로, 실제 AI처럼 느리거나 실패하는 상황을 만들어 본다. 배포용 빌드에는 들어가지 않는다.
   주소에 붙인다. 예: http://localhost:5173/?wait=25          서류는 25초, 나머지 AI 질문은 5초
                     http://localhost:5173/?wait=25&fail=ai_busy  부를 때마다 처음 한 번은 실패, 다시 하면 된다
   fail에 넣을 수 있는 것: ai_busy, ai_failed, ai_limit, network */
const Q = new URLSearchParams(globalThis.location?.search), SHOW = Q.get('show') === 'wait', WAIT = Number(Q.get('wait')) || (SHOW ? 30 : 0), FAIL = Q.get('fail');
const MSG = { ai_busy: [429, '지금은 AI를 쓰는 사람이 많습니다. 잠시 뒤에 다시 해 주세요.'], ai_limit: [429, '오늘 쓸 수 있는 AI 횟수를 모두 썼습니다.'], ai_failed: [502, 'AI의 답을 받지 못했습니다. 다시 해 주세요.'] };
const failed = new Set();

export const slowly = go => (!WAIT && !FAIL ? go : async (url, init) => {
  const path = url.replace(/^.*\/api\//, ''), sig = init?.signal;
  if (path === 'options' || path === 'health') return go(url, init);
  const sec = path === 'documents' ? WAIT : SHOW ? 0 : WAIT / 5;
  await new Promise((res, rej) => { const i = setTimeout(res, sec * 1000); sig?.addEventListener('abort', () => { clearTimeout(i); rej(new DOMException('aborted', 'AbortError')); }); });
  if (FAIL && !failed.delete(path)) {
    failed.add(path);
    if (!MSG[FAIL]) throw new TypeError('network');
    const [status, message] = MSG[FAIL];
    return new Response(JSON.stringify({ error: { code: FAIL, message } }), { status });
  }
  return go(url, init);
});
