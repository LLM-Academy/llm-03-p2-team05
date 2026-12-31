/* 서버 없이 화면을 돌려 볼 때 쓰는 가짜 서버(npm run mock).
   답은 backend/examples의 예시 응답이고, 받은 값에 맞춰 번호만 맞춘다. 실제 서버 규칙을 흉내 낼 뿐 같지 않다. */
import E from './examples.json';
import { TEXT } from '../text/index.js';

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
  await wait(p === 'documents' ? 3500 : p === 'documents/one-pager' ? 900 : 500, sig);
  if (p !== 'postings/check' && p !== 'jobs/recommend' && b.consent !== true) return fail(403, 'no_consent', 'AI로 보내는 데 먼저 동의해야 합니다.');
  if (PRIVATE.test(JSON.stringify(b.qa || []))) return fail(422, 'private_info', '전화번호로 보이는 내용이 있습니다. 지우고 다시 보내 주세요.');
  const lang = b.student?.language || 'vi', Q = q => (lang === 'ko' ? { ...q, text: q.ko, lang } : TEXT[lang]?.[q.ko] ? { ...q, text: TEXT[lang][q.ko], lang } : q), facts = b.facts || [], first = facts.find(f => !f.posting)?.id || 'F1';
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
      r.source = 'demo';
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
    case 'documents/one-pager': {
      /* 회사별 '입사 전 제안 · 아이디어 1장'. 실제 서버(fakeAI)와 같은 모양으로, 지어낸 숫자·직함 없이 돌려준다 */
      const src = sources(E.fit.sources, facts), fs = facts.filter(x => !x.posting).map(x => x.id), f1 = fs[0] || 'F1', f2 = fs[1] || f1, f3 = fs[2] || f1;
      const rec = E.rec.jobs.find(j => j.job.id === b.job?.id)?.job || {};
      const company = b.job?.company || rec.company || '가상회사', role = b.job?.title || rec.title || '지원 직무';
      const where = (b.profile?.languages || []).join(' ') + ' ' + (b.profile?.nationality || '') + ' ' + (rec.preferredLanguages || []).join(' ');
      const lang = b.lang && b.lang !== 'ko' ? b.lang : /베트남/.test(where) ? 'vi' : '';
      const eg = lang === 'vi'
        ? { ko: '안녕하세요. 저희 제품을 소개해 드리겠습니다. 피부에 편안하게 쓰는 화장품이에요.', native: 'Xin chào. Tôi xin giới thiệu sản phẩm của chúng tôi. Đây là mỹ phẩm dùng thoải mái cho da.' }
        : lang ? { ko: '안녕하세요. 저희 제품을 소개해 드리겠습니다.', native: '(' + lang + ' 예시 초안) 안녕하세요. 저희 제품을 소개해 드리겠습니다.' } : null;
      return reply(200, {
        badge: '입사 전 제안 · 아이디어 1장',
        title: company + ' ' + role + ' 입사 전 아이디어 제안',
        whyMe: [
          { ko: '아르바이트에서 손님에게 메뉴를 직접 설명한 경험을 살려, 고객에게 제품을 소개하는 일을 해 보고 싶습니다.', refs: [f1] },
          { ko: '손님 질문을 정리해 전달한 경험은 고객 문의를 정리해 팀에 전달하는 이 공고의 업무와 이어집니다.', refs: [f2, 'P2'] },
          { ko: '행사 일정을 안내한 경험으로 콘텐츠를 꾸준히 올리는 일정 관리도 차분히 해낼 수 있습니다.', refs: [f3, 'P2'] }
        ],
        ideas: [
          { step: '1주차', title: '회사 제품과 고객 질문 정리', what: '공고에 적힌 업무를 기준으로 회사 제품의 특징과 고객이 자주 묻는 질문을 하나씩 정리해 봅니다.', output: '자주 묻는 질문 정리 노트 한 장' },
          { step: '2주차', title: '고객에게 보여 줄 예시 초안 만들기', what: '제품을 소개하는 짧은 SNS 게시물을 한국어와 상대 언어로 한 편씩 써 보고, 댓글에 답하는 문장도 함께 연습합니다.', output: '게시물 예시 초안 두 편' },
          { step: '3~4주차', title: '피드백 반영해 다시 다듬기', what: '만든 초안을 주변 사람이나 현직자에게 보여 주고 고칠 점을 반영해 다시 정리한 뒤, 고객 의견을 팀에 전달하는 한 장 보고서를 씁니다.', output: '고친 초안과 짧은 회고' }
        ],
        bilingualSample: eg ? { label: '예시 초안', language: lang, ...eg } : null,
        disclaimer: '실제 경력이 아니라 지원 회사를 위해 미리 구상해 본 입사 전 아이디어입니다.',
        sources: src
      });
    }
    case 'documents/verify': {
      const s = b.sentences[0], said = JSON.stringify(facts), num = (s.ko.match(/\d+/g) || []).find(n => !said.includes(n));
      const [status, reason] = num ? ['bad', '근거에 없는 숫자가 있습니다: ' + num] : /총괄|책임|리더|팀장/.test(s.ko) ? ['bad', '근거에 없는 내용: 근거보다 역할을 크게 말함'] : /싶|겠/.test(s.ko) ? ['ask', '말한 적 없는 생각입니다. 내 생각과 같은지 확인하세요.'] : ['ok', ''];
      return reply(200, { sentences: [{ ...s, refs: [], status, reason }], sources: sources(E.fit.sources, facts) });
    }
    default: return fail(404, 'not_found', '없는 주소입니다.');
  }
}
