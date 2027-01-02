import { AsyncLocalStorage } from 'node:async_hooks';
import net from 'node:net';
import { guessLang, validLang } from './lang.js';

/* AI를 부르는 곳은 이 파일뿐이다. ai(task, { system, user, schema, input }, signal) → 형식에 맞는 객체 */
export class AIError extends Error { constructor(code, detail) { super(detail || code); this.code = code; } }

/* 요청마다 IP를 담아 둔다. app.js가 요청을 받을 때 여기에 IP를 넣고, withIPLimit이 읽는다 */
export const requestMeta = new AsyncLocalStorage();
/* 배포한 서버(Render)는 Cloudflare 뒤에 있다. Cf-Connecting-Ip는 Cloudflare가 적으므로 이것을 먼저 쓴다.
   X-Forwarded-For는 Cf-Connecting-Ip가 없을 때만 본다. 둘 다 없으면 소켓 주소 */
export function clientIP(headers = {}, socket) {
  const cf = String(headers['cf-connecting-ip'] || '').trim();
  if (net.isIP(cf)) return cf;
  const first = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (first || socket?.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}
/* 환경 변수의 횟수 읽기. 빈 값이면 기본값, 0 이상의 정수만 받는다. 잘못된 값이면 null */
export function readCount(value, basic) {
  if (value === undefined || value === null || String(value).trim() === '') return basic;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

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
/* 가짜 AI의 언어: 화면이 알려 준 값, 없으면 답변의 글자로 어림한다. 질문 표에 없는 언어는 영어로 묻는다 */
const FAKE_Q = { ko: '그때 어떤 일을 맡았나요?', vi: 'Lúc đó bạn phụ trách việc gì?', zh: '那时你负责什么工作？', en: 'What was your role at that time?' };
const FAKE_P = { ko: '다른 사람의 질문에 답해 준 경험이 있나요? 없으면 없다고 해도 됩니다.', vi: 'Bạn đã từng giúp ai giải đáp thắc mắc chưa? Nếu chưa có, bạn cứ nói là chưa có.', zh: '你有过回答别人问题的经历吗？没有的话直接说没有也可以。', en: 'Have you ever answered other people\'s questions? If not, just say so.' };
export async function fakeAI(task, { input }) {
  const said = [...(input.qa || []).map(x => x.answer), ...(input.facts || []).map(f => f.quote || '')].join(' ');
  const lang = validLang(input.student?.language) || guessLang(said), other = lang && lang !== 'ko';
  const ko = s => ({ ko: s, native: other ? '(' + lang + ' 예시 번역) ' + s : s }), pick = t => t[lang] || t.en;
  const first = s => s.split(/(?<=[.!?])\s/)[0];
  if (task === 'question') return input.qa.length > 2 ? { done: true, lang, question: '', question_ko: '' } : { done: false, lang, question: pick(FAKE_Q), question_ko: FAKE_Q.ko };
  if (task === 'posting') return { done: false, lang, about: '고객 문의 정리', question: pick(FAKE_P), question_ko: FAKE_P.ko };
  if (task === 'translate') return { text: '(' + input.lang + ' 예시 번역) ' + input.text };
  /* 한국어가 아닌 답변은 실제 번역 대신 원문 앞에 표시만 붙인다. 숫자와 단위는 그대로 남는다 */
  if (task === 'facts') return { lang, facts: input.qa.map((x, i) => ({ native: first(x.answer), ko: guessLang(x.answer) === 'ko' ? first(x.answer) : '(예시 번역) ' + first(x.answer), answer: i + 1, quote: first(x.answer) })) };
  if (task === 'link') return { results: input.jobs.map((j, i) => ({ id: j.id, ko: i ? '' : '말한 경험이 이 직무와 이어집니다.', native: i ? '' : (other ? '(' + lang + ' 예시 번역) ' : '') + '말한 경험이 이 직무와 이어집니다.', refs: i ? [] : [input.facts[0].id] })) };
  if (task === 'verify') return { results: input.sentences.map(s => { const ok = !/총괄|대표|수상/.test(s.ko); return { i: s.i, ok, opinion: false, problem: ok ? '' : '근거보다 역할을 크게 말함', problem_native: ok ? '' : ko('근거보다 역할을 크게 말함').native }; }) };
  if (task === 'fidelity') return { results: input.facts.map((x, i) => ({ i, back: x.native || x.quote, same: true, problem: '' })) };
  /* 빠진 문장 뒤의 "이 경험을"을 근거에 있는 말로 바꾼 것처럼 돌려준다 */
  if (task === 'repair') return { results: input.idx.map(i => { const x = input.sentences[i]; return { i, drop: false, ko: x.ko.replace(/^이 경험을/, '맡은 일을 끝까지 한 경험을'), native: x.native, refs: x.refs }; }) };
  if (task === 'quality') return { docs: input.docs.map(d => ({ type: d.type, natural: 3, posting_match: 3, awkward: [], comment: '가짜 AI 점수라 의미 없음' })) };
  /* 회사별 한 장 작업물: 숫자·성과 수치 없이, 학생이 실제로 한 경험(facts)을 공고 업무와 잇는다 */
  if (task === 'onepager') {
    const f = input.facts.map(x => x.id), p = Object.keys(input.src || {}).filter(k => k[0] === 'P');
    const job = input.job || {}, company = job.company || '지원 회사', role = job.title || '', target = input.targetLang || '';
    const ko = '안녕하세요. 저희 제품을 소개해 드리겠습니다.';
    return {
      title: [company, role, '입사 전 아이디어 제안'].filter(Boolean).join(' '),
      whyMe: [
        { ko: '말한 경험에서 맡은 일을 끝까지 했습니다.', refs: [f[0]] },
        { ko: '이 경험을 공고의 업무에 이어서 해 보고 싶습니다.', refs: [f[0], p[0]].filter(Boolean) }
      ],
      ideas: [
        { title: '회사와 공고 업무 정리', what: '공고에 적힌 업무를 기준으로 회사 제품과 고객을 정리해 봅니다.', output: '업무 정리 노트 한 장' },
        { title: '고객에게 보여 줄 예시 초안 만들기', what: '말한 경험을 살려 고객에게 제품을 소개하는 예시 초안을 써 봅니다.', output: '소개 예시 초안 한 장' },
        { title: '피드백 반영해 다시 다듬기', what: '만든 초안을 보여 주고 고칠 점을 반영해 다시 정리합니다.', output: '고친 초안과 회고 한 장' }
      ],
      bilingualSample: target ? { ko, native: '(' + target + ' 예시 초안) ' + ko } : { ko: '', native: '' }
    };
  }
  const f = input.facts.map(x => x.id), p = Object.keys(input.src).filter(k => k[0] === 'P');
  if (task === 'fit') return { needs: [['have', '맡은 업무', p[1] || p[0]], ['near', '고객 의견 정리', p[1] || p[0]], ['none', '사무 프로그램 쓰기', p[0]]].map(([level, need, source], i) => ({ need, need_native: ko(need).native, source, level, refs: level === 'none' ? [] : [f[i] || f[0]], ...(level === 'none' ? { ko: '', native: '' } : ko('말한 경험이 이 일과 이어집니다.')) })), main: [f[0]] };
  if (task === 'answers') return { answers: input.questions.map((q, i) => ({ n: i + 1, sentences: i === 1 ? [] : [{ ...ko('이 일을 하고 싶어 지원했습니다.'), kind: 'fact', refs: [f.at(-1), p[0]] }, { ...ko('경험에서 맡은 일을 끝까지 했습니다.'), kind: 'fact', refs: [f[0]] }], ...(i === 1 ? { ask: '다른 사람과 의견이 달랐던 때가 있나요?', ask_native: ko('다른 사람과 의견이 달랐던 때가 있나요?').native } : { ask: '', ask_native: '' }) })) };
  if (task === 'resume') return { major_ko: '예시 전공', skills_ko: '예시 자격', groups: [{ title: '예시 활동', period: '', refs: [f[0]], items: f.slice(0, 2).map(id => ({ ...ko('예시 경험 항목'), refs: [id] })) }, ...(f[2] ? [{ title: '예시 활동 2', period: f[2] === 'F3' ? '하루' : '', refs: [f[2]], items: [{ ...ko('예시 경험 항목'), refs: [f[2]] }] }] : [])] };
  if (task === 'portfolio') return { cases: f.filter(id => !(input.facts.find(x => x.id === id)?.posting)).slice(0, 2).map((id, i) => ({ title: '예시 경험 ' + (i + 1), sentences: [
    { part: '상황', ...ko('예시 상황을 적은 문장입니다.'), kind: 'fact', refs: [id] }, { part: '한 일', ...ko('맡은 일을 끝까지 했습니다.'), kind: 'fact', refs: [id] },
    ...(i ? [] : [{ part: '결과', ...ko('팀장으로 프로젝트를 이끌었습니다.'), kind: 'fact', refs: [id] }]), { part: '이어지는 점', ...ko('이 경험을 공고의 업무에 살리고 싶습니다.'), kind: 'wish', refs: [id, p[0]] }] })) };
  if (task === 'letter') return { sections: [
    { title: '지원 동기', sentences: [{ ...ko('이 일을 하고 싶어 지원했습니다.'), kind: 'fact', refs: [f.at(-1), p[0]] }, { ...ko('공고에 적힌 업무를 배우고 싶습니다.'), kind: 'wish', refs: [p[1] || p[0]] }] },
    { title: '관련 경험', sentences: [{ ...ko('경험에서 맡은 일을 끝까지 했습니다.'), kind: 'fact', refs: [f[0]] }, { ...ko('행사 전체를 총괄했습니다.'), kind: 'fact', refs: [f[0]] }, { ...ko('매출을 30% 높였습니다.'), kind: 'fact', refs: [f[0]] }, { ...ko('이 경험을 공고의 업무에 살리고 싶습니다.'), kind: 'wish', refs: [f[0], p[0]] }] },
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

/* 같은 IP에서 AI를 1분·하루에 부를 수 있는 횟수를 넘으면 멈춘다 (한 사람이 하루 한도를 다 쓰지 못하게).
   이 제한은 withDailyLimit 바깥에 두어, 거절한 요청은 서버 전체의 하루 한도를 쓰지 않는다 */
export function withIPLimit(ai, { perMin = 20, perDay = 60, now = () => Date.now() } = {}) {
  const seen = new Map();
  let calls = 0;
  return async (...a) => {
    const ip = requestMeta.getStore()?.ip || 'local';
    const ms = now(), minute = Math.floor(ms / 60_000), day = new Date(ms).toDateString();
    let e = seen.get(ip);
    if (!e || e.day !== day) { e = { minute, minCount: 0, day, dayCount: 0 }; seen.set(ip, e); }
    if (e.minute !== minute) { e.minute = minute; e.minCount = 0; }
    /* 이 글은 서버 기록에 남으므로 IP를 적지 않는다 */
    if (e.minCount >= perMin) throw new AIError('ai_limit', '같은 IP 1분 제한');
    if (e.dayCount >= perDay) throw new AIError('ai_limit', '같은 IP 하루 제한');
    e.minCount++; e.dayCount++;
    if (++calls % 500 === 0) for (const [k, v] of seen) if (v.day !== day) seen.delete(k);
    return ai(...a);
  };
}
