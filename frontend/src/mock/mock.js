/* 서버 없이 화면을 돌려 볼 때 쓰는 가짜 서버(npm run mock).
   답은 backend/examples의 예시 응답이고, 받은 값에 맞춰 번호만 맞춘다. 실제 서버 규칙을 흉내 낼 뿐 같지 않다. */
import E from './examples.json';

const clone = x => JSON.parse(JSON.stringify(x));
const PRIVATE = /(01[016789][- ]?\d{3,4}[- ]?\d{4})|([\w.+-]+@[\w-]+\.[\w.]+)|(\d{6}[- ]?[5-8]\d{6})/;
const wait = (ms, signal) => new Promise((res, rej) => {
  const t = setTimeout(res, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('aborted', 'AbortError')); });
});
const reply = (status, v) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
const fail = (status, code, message) => reply(status, { error: { code, message } });
const sources = (base, facts) => { const s = clone(base); facts.forEach(f => { s[f.id] = { label: '내 답변 ' + f.answer, text: f.quote }; }); return s; };
const plan = id => ({ kind: 'plan', text: 'Nếu được nhận vào công ty này, bạn muốn thử làm việc gì?', ko: '이 회사에 들어가면 어떤 일을 해 보고 싶나요?', about: '', posting: id });
/* 서버 evidence.profileOf와 같은 모양: 이력서 기본 칸([{ label, value }]) */
const CERT = /(기사|기능사|기능장|산업기사|자격증|면허|자격|컴퓨터활용능력|컴활|워드프로세서|한국사능력검정|TOEIC|토익|OPIc|오픽|토플|TOEFL|IELTS|MOS)/i;
const profileOf = s => {
  const skills = String(s?.skills || '').trim(), label = !skills ? '' : (CERT.test(skills) ? '자격과 도구' : '사용 기술');
  return [
    ['학력', [s?.major, s?.degree].filter(Boolean).join(' · ')],
    ['한국어', [s?.topik ? 'TOPIK ' + s.topik + '급' : '', s?.kiip ? '사회통합프로그램 ' + s.kiip + '단계' : ''].filter(Boolean).join(', ')],
    ['언어', (s?.languages || []).join(', ')], [label, skills], ['회사 경력', s?.workYears ? s.workYears + '년' : '']
  ].filter(x => x[1]).map(([label, value]) => ({ label, value }));
};

export async function mockFetch(url, init = {}) {
  const p = url.replace(/^.*\/api\//, ''), b = init.body ? JSON.parse(init.body) : {}, sig = init.signal;
  if (p === 'options') return reply(200, E.options);
  if (p === 'doc-schema') return reply(200, E.docSchema);
  if (p === 'health') return reply(200, { ok: true, ai: 'mock', jobs: E.rec.total, recheck: [] });
  await wait(p === 'documents' ? 3500 : 500, sig);
  if (p !== 'postings/check' && p !== 'jobs/recommend' && b.consent !== true) return fail(403, 'no_consent', 'AI로 보내는 데 먼저 동의해야 합니다.');
  if (PRIVATE.test(JSON.stringify(b.qa || []))) return fail(422, 'private_info', '전화번호로 보이는 내용이 있습니다. 지우고 다시 보내 주세요.');
  const ko = b.student?.language === 'ko', Q = q => (ko ? { ...q, text: q.ko } : q), facts = b.facts || [], first = facts.find(f => !f.posting)?.id || 'F1';
  switch (p) {
    case 'interview/next': {
      if (!b.posting) { const n = b.qa.filter(x => !x.posting).length; return reply(200, n >= 3 ? { done: true } : { done: false, question: Q(n ? E.q2 : E.q1) }); }
      const id = b.posting.id, k = b.qa.filter(x => x.posting === id).map(x => x.kind);
      const q = k.filter(x => x === 'posting').length < 2 ? { ...E.qp, posting: id } : !k.includes('why') ? { ...E.qw, posting: id } : !k.includes('plan') ? plan(id) : null;
      return reply(200, q ? { done: false, question: Q(q) } : { done: true });
    }
    case 'facts':
      return reply(200, { facts: b.qa.map((x, i) => ({ id: 'F' + (i + 1), native: x.answer, ko: '(예시 번역) 답변 ' + (i + 1) + '의 내용을 했습니다.', answer: i + 1, quote: x.answer, found: !/\?$/.test(x.answer.trim()), posting: x.kind === 'why' || x.kind === 'plan' ? x.posting : '' })) });
    case 'jobs/recommend': {
      const r = clone(E.rec);
      if (!facts.length) { r.link = 'skipped'; r.jobs.forEach(j => { j.link = null; }); } else r.jobs.forEach(j => j.link && (j.link.refs = [first]));
      return reply(200, r);
    }
    case 'postings/check': {
      const warn = /F-2|F-4/.test(b.text) && !/D-10/.test(b.text) ? clone(E.check.warnings) : [];
      return reply(200, { id: 'text-mock', text: b.text.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, '(연락처 지움)').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(연락처 지움)'), warnings: warn });
    }
    case 'fit': {
      const r = clone(E.fit), ids = facts.filter(f => !f.posting).map(f => f.id);
      r.sources = sources(r.sources, facts); r.needs.forEach((n, i) => { n.refs = n.refs.length ? [ids[i] || first] : []; }); r.main = ids.slice(0, 1);
      return reply(200, r);
    }
    case 'documents': {
      const src = sources(E.fit.sources, facts), fix = s => ({ ...s, refs: s.refs.map(r => (r[0] === 'F' ? first : r)) });
      if (b.type === 'resume') return reply(200, { type: 'resume', sentences: facts.filter(f => !f.posting).map((f, i) => ({ section: '예시 활동', ko: '예시 경험 항목 (' + f.id + ')', native: '(bản dịch mẫu) ' + f.native, kind: 'fact', refs: [f.id], period: i ? '' : '6개월', status: 'ok', reason: '' })), profile: profileOf(b.student), sources: src });
      if (b.type === 'portfolio') {
        const keep = facts.filter(f => !f.posting), use = keep.length ? keep : [{ id: 'F1' }];
        const sentences = use.slice(0, 2).flatMap((f, i) => {
          const section = '예시 경험 ' + (i + 1), base = { section, kind: 'fact', refs: [f.id], status: 'ok', reason: '' };
          return [
            { ...base, part: '상황', ko: '카페에서 6개월 동안 아르바이트를 하며 손님 주문을 받았습니다.', native: '(bản dịch mẫu) 상황 문장입니다.' },
            { ...base, part: '한 일', ko: 'Excel로 주문 내역을 정리해 동료에게 전달했습니다.', native: '(bản dịch mẫu) 한 일 문장입니다.' },
            ...(i ? [] : [{ ...base, part: '결과', ko: '주문이 빨라져 손님이 기다리는 시간이 줄었습니다.', native: '(bản dịch mẫu) 결과 문장입니다.' }]),
            { ...base, part: '이어지는 점', kind: 'wish', status: 'ask', reason: '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.', ko: '이 경험을 공고의 업무에 살리고 싶습니다.', native: '(bản dịch mẫu) 이어지는 점 문장입니다.' }
          ];
        });
        return reply(200, { type: 'portfolio', sentences, sources: src });
      }
      if (b.questions?.length) {
        const questions = b.questions.map((q, i) => ({ section: '문항 ' + (i + 1), text: q.text, limit: q.limit, ask: i ? E.qs.questions[1].ask : '', askNative: i ? E.qs.questions[1].askNative : '' }));
        return reply(200, { type: 'letter', sentences: E.qs.sentences.map(fix), questions, sources: src });
      }
      return reply(200, { type: 'letter', sentences: E.letter.sentences.map(fix), sources: src });
    }
    case 'documents/verify': {
      const s = b.sentences[0], said = JSON.stringify(facts), num = (s.ko.match(/\d+/g) || []).find(n => !said.includes(n));
      const [status, reason] = num ? ['bad', '근거에 없는 숫자가 있습니다: ' + num] : /총괄|책임|리더|팀장/.test(s.ko) ? ['bad', '근거에 없는 내용: 근거보다 역할을 크게 말함'] : /싶|겠/.test(s.ko) ? ['ask', '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.'] : ['ok', ''];
      return reply(200, { sentences: [{ ...s, refs: [], status, reason }], sources: sources(E.fit.sources, facts) });
    }
    default: return fail(404, 'not_found', '없는 주소입니다.');
  }
}
