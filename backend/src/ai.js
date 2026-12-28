/* AI를 부르는 곳은 이 파일뿐이다. ai(task, { system, user, schema, input }, signal) → 형식에 맞는 객체 */
export class AIError extends Error { constructor(code, detail) { super(detail || code); this.code = code; } }

/* 실제 AI. client는 공식 SDK(@anthropic-ai/sdk)의 new Anthropic() */
export function claudeAI(client, { model = 'claude-opus-5-6', log = console.log } = {}) {
  return async (task, { system, user, schema }, signal) => {
    let r;
    try {
      r = await client.beta.messages.create({
        model, max_tokens: 16000, system, messages: [{ role: 'user', content: user }],
        output_config: { effort: task === 'question' || task === 'posting' ? 'low' : 'medium', format: { type: 'json_schema', schema } },
        /* 안전 장치가 잘못 거절하면 다른 모델이 이어서 답한다. Haiku는 이 기능이 없다 */
        ...(model.includes('haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      }, { signal, timeout: 90_000, maxRetries: 1 });
    } catch (e) { throw new AIError(e?.status === 429 || e?.status === 529 ? 'ai_busy' : 'ai_failed', `${e?.name || 'Error'} ${e?.status || ''}`.trim()); }
    log(`ai ${task} ${r.model} 입력 ${r.usage?.input_tokens} 출력 ${r.usage?.output_tokens}`);
    if (r.stop_reason !== 'end_turn') throw new AIError('ai_failed', 'stop_reason ' + r.stop_reason);
    try { return JSON.parse(r.content.filter(b => b.type === 'text').at(-1).text); } catch { throw new AIError('ai_failed', '답의 형식이 맞지 않음'); }
  };
}

/* 가짜 AI: 키 없이 화면을 만들 때 쓴다. 근거 없음과 직접 확인 상태도 볼 수 있게 일부러 섞는다 */
export async function fakeAI(task, { input }) {
  const vi = input.student?.language === 'vi', ko = s => ({ ko: s, native: vi ? '(bản dịch mẫu) ' + s : s });
  const first = s => s.split(/(?<=[.!?])\s/)[0];
  if (task === 'question') return input.qa.length > 2 ? { done: true, question: '', question_ko: '' } : { done: false, question: vi ? 'Lúc đó bạn phụ trách việc gì?' : '그때 어떤 일을 맡았나요?', question_ko: '그때 어떤 일을 맡았나요?' };
  if (task === 'posting') return { done: false, about: '고객 문의 정리', question: vi ? 'Bạn đã từng giúp ai giải đáp thắc mắc chưa? Nếu chưa có, bạn cứ nói là chưa có.' : '다른 사람의 질문에 답해 준 경험이 있나요? 없으면 없다고 해도 됩니다.', question_ko: '다른 사람의 질문에 답해 준 경험이 있나요? 없으면 없다고 해도 됩니다.' };
  if (task === 'facts') return { facts: input.qa.map((x, i) => ({ native: first(x.answer), ko: vi ? '(예시 번역) 답변 ' + (i + 1) + '의 내용을 했습니다.' : first(x.answer), answer: i + 1, quote: first(x.answer) })) };
  if (task === 'link') return { results: input.jobs.map((j, i) => ({ id: j.id, ko: i ? '' : '말한 경험이 이 직무와 이어집니다.', native: i ? '' : '(mẫu) Trải nghiệm này liên quan đến công việc.', refs: i ? [] : [input.facts[0].id] })) };
  if (task === 'verify') return { results: input.sentences.map(s => { const ok = !/총괄|대표|수상/.test(s.ko); return { i: s.i, ok, opinion: false, problem: ok ? '' : '근거보다 역할을 크게 말함' }; }) };
  const f = input.facts.map(x => x.id), p = Object.keys(input.src).filter(k => k[0] === 'P');
  if (task === 'fit') return { needs: [['have', '맡은 업무', p[1] || p[0]], ['near', '고객 의견 정리', p[1] || p[0]], ['none', '사무 프로그램 쓰기', p[0]]].map(([level, need, source], i) => ({ need, need_native: ko(need).native, source, level, refs: level === 'none' ? [] : [f[i] || f[0]], ...(level === 'none' ? { ko: '', native: '' } : ko('말한 경험이 이 일과 이어집니다.')) })), main: [f[0]] };
  if (task === 'answers') return { answers: input.questions.map((q, i) => ({ n: i + 1, sentences: i === 1 ? [] : [{ ...ko('이 일을 하고 싶어 지원했습니다.'), kind: 'fact', refs: [f.at(-1), p[0]] }, { ...ko('경험에서 맡은 일을 끝까지 했습니다.'), kind: 'fact', refs: [f[0]] }], ...(i === 1 ? { ask: '다른 사람과 의견이 달랐던 때가 있나요?', ask_native: ko('다른 사람과 의견이 달랐던 때가 있나요?').native } : { ask: '', ask_native: '' }) })) };
  if (task === 'resume') return { items: f.slice(0, 3).map(id => ({ ...ko('예시 경험 항목 ' + id), period: id === 'F3' ? '하루' : '', refs: [id] })).map(x => ({ ...x, ko: x.ko.replace(/ F\d+$/, '') })) };
  if (task === 'letter') return { sections: [
    { title: '지원 동기', sentences: [{ ...ko('이 일을 하고 싶어 지원했습니다.'), kind: 'fact', refs: [f.at(-1), p[0]] }, { ...ko('공고에 적힌 업무를 배우고 싶습니다.'), kind: 'wish', refs: [p[1] || p[0]] }] },
    { title: '관련 경험', sentences: [{ ...ko('경험에서 맡은 일을 끝까지 했습니다.'), kind: 'fact', refs: [f[0]] }, { ...ko('행사 전체를 총괄했습니다.'), kind: 'fact', refs: [f[0]] }, { ...ko('매출을 30% 높였습니다.'), kind: 'fact', refs: [f[0]] }] },
    { title: '입사 후 할 일', sentences: [{ ...ko('제 경험을 살려 고객에게 쉽게 설명하겠습니다.'), kind: 'wish', refs: [f[0], p[0]] }] }
  ] };
  throw new AIError('ai_failed', '모르는 작업 ' + task);
}

/* 하루에 부를 수 있는 횟수를 넘으면 멈춘다 (비용 상한) */
export function withDailyLimit(ai, limit, now = () => new Date().toDateString()) {
  let day = '', n = 0;
  return (...a) => {
    if (day !== now()) { day = now(); n = 0; }
    if (++n > limit) throw new AIError('ai_limit');
    return ai(...a);
  };
}
