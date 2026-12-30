/* 회사별 한 장 작업물: "입사 전 제안 · 아이디어 1장" (POST /api/documents/one-pager).
   학생과 공고는 모두 가상이고, AI는 부르지 않는다(가짜 AI 또는 지시문·응답만 확인) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helper.js';
import { fakeAI, withDailyLimit, withIPLimit, AIError } from '../src/ai.js';
import { ONE_PAGER_BADGE, ONE_PAGER_DISCLAIMER, ONE_PAGER_STEPS, onePagerTargetLang, onePagerFallbackTitle, onePagerFallbackIdeas } from '../src/agent.js';
import { ungrounded, buildSources, checkSentence } from '../src/evidence.js';
import { HUMAN_VOICE, AI_CLICHES } from '../src/prompts.js';

const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };

const profile = { nationality: '베트남', languages: ['베트남어'], major: '경영학', skills: '엑셀' };
const facts = [{ id: 'F1', ko: '서면 카페에서 아르바이트를 하며 베트남어로 메뉴를 설명했습니다.' }];
const job = { id: 'ex01' };
const body = { consent: true, profile, facts, job, lang: 'vi' };
const ex01 = { company: '가상해운대화장품', title: '해외 마케팅 신입', duties: '베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다. 베트남 고객의 문의와 의견을 정리해 팀에 전달합니다.' };

test('가짜 AI: 배지·면책·제목·whyMe·아이디어 3개·예시 초안이 형식대로 오고, 지어낸 성과 수치가 없다', using({}, async app => {
  const r = await app.call('/api/documents/one-pager', body);
  assert.equal(r.status, 200);
  const b = r.body;
  assert.equal(b.badge, '입사 전 제안 · 아이디어 1장');
  assert.equal(b.badge, ONE_PAGER_BADGE);
  assert.equal(b.disclaimer, '실제 경력이 아니라 지원 회사를 위해 미리 구상해 본 입사 전 아이디어입니다.');
  assert.equal(b.disclaimer, ONE_PAGER_DISCLAIMER);
  assert.match(b.title, /가상해운대화장품/);
  assert.ok(!/\n/.test(b.title) && b.title.length <= 120, '한 줄 제목');
  assert.ok(Array.isArray(b.whyMe) && b.whyMe.length >= 2 && b.whyMe.length <= 3);
  for (const w of b.whyMe) {
    assert.ok(w.ko && Array.isArray(w.refs) && w.refs.some(k => k.startsWith('F')), 'whyMe는 실제 경험(F)을 근거로 단다');
    assert.equal(checkSentence({ ko: w.ko, kind: 'fact', refs: w.refs }, b.sources).status, 'ok');
  }
  assert.deepEqual(b.ideas.map(x => x.step), ['1주차', '2주차', '3~4주차']);
  for (const x of b.ideas) for (const k of ['step', 'title', 'what', 'output']) assert.ok(typeof x[k] === 'string' && x[k].trim(), k);
  assert.equal(b.bilingualSample.label, '예시 초안');
  assert.equal(b.bilingualSample.language, 'vi');
  assert.ok(b.bilingualSample.ko.includes('안녕하세요'));
  assert.ok(b.bilingualSample.native.includes('예시 초안'));
  assert.ok(!/%|매출|CTR|팔로워|팀장|총괄|관리자/.test(JSON.stringify(b.ideas) + b.title + JSON.stringify(b.whyMe)), '지어낸 숫자·직함이 없다');
  assert.equal(b.sources.F1.label, '내 답변 1');
  assert.equal(b.sources.F1.all, undefined, '공개 근거에는 내부용 all이 없다');
  assert.match(b.sources.P1.text, /가상해운대화장품/);
  assert.equal(b.sources.P1.label, '공고');
}));

test('예시 초안: 요청 lang·프로필 국적·언어·공고 언어와 이어질 때만 돌려주고, 아니면 null이다', async () => {
  await using({}, async app => {
    const go = b => app.call('/api/documents/one-pager', b).then(r => r.body);
    assert.equal((await go({ ...body, lang: '' })).bilingualSample.language, 'vi', 'lang이 없어도 프로필 국적이 베트남이면 vi');
    assert.equal((await go({ ...body, profile: {}, lang: '', job: { id: 'ex01' } })).bilingualSample.language, 'vi', '공고의 우대 언어가 베트남어면 vi');
    assert.equal((await go({ consent: true, profile: { major: '경영학' }, facts, job: { company: '가상회사', title: '사무원', duties: '자료를 정리합니다.' }, lang: '' })).bilingualSample, null, '이어지는 언어가 없으면 null');
    assert.equal((await go({ ...body, profile: { languages: ['중국어'] }, lang: 'zh' })).bilingualSample.language, 'zh');
  });
  assert.equal(onePagerTargetLang('vi', {}, {}), 'vi');
  assert.equal(onePagerTargetLang('', { nationality: '베트남' }, {}), 'vi');
  assert.equal(onePagerTargetLang('ko', { nationality: '중국' }, {}), 'zh');
  assert.equal(onePagerTargetLang('', { languages: ['영어'] }, {}), 'en');
  assert.equal(onePagerTargetLang('', {}, { text: '우대 언어: 베트남어' }), 'vi');
  assert.equal(onePagerTargetLang('', {}, { text: '자료를 정리합니다.' }), '');
});

test('지원 공고는 표의 번호(id)나 company·title·duties로 보낼 수 있다', using({}, async app => {
  const go = j => app.call('/api/documents/one-pager', { ...body, job: j });
  let r = await go({ company: '가상해운대화장품', title: '해외 마케팅 신입', duties: '베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다.' });
  assert.equal(r.status, 200);
  assert.equal(r.body.sources.P1.text, '가상해운대화장품 해외 마케팅 신입');
  assert.equal(r.body.sources.P2.text, '업무: 베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다.');
  assert.match(r.body.title, /가상해운대화장품/);
  r = await go({ id: 'gone', company: '가상해운대화장품', title: '해외 마케팅 신입', duties: '콘텐츠를 기획합니다.' });
  assert.equal(r.status, 200, '표에 없는 번호여도 공고 내용이 있으면 그 내용으로 만든다');
  assert.equal((await go({ id: 'gone' })).status, 404);
}));

test('잘못된 요청은 400·403·404·422로 돌려보내고, AI를 부르지 않는다', async () => {
  let calls = 0;
  await using({ ai: (t, x, s) => { calls++; return fakeAI(t, x, s); } }, async app => {
    const go = b => app.call('/api/documents/one-pager', b);
    const noConsent = await go({ ...body, consent: undefined });
    assert.equal(noConsent.status, 403);
    assert.equal(noConsent.body.error.code, 'no_consent');
    const bad = [
      { ...body, job: undefined }, { ...body, job: 'ex01' }, { ...body, job: [] }, { ...body, job: {} }, { ...body, job: { company: '회사만' } },
      { ...body, facts: [] }, { ...body, facts: undefined }, { ...body, facts: 'x' },
      { ...body, facts: [{ id: 'F1', ko: 'a' }, { id: 'F1', ko: 'b' }] }, { ...body, facts: [{ id: 'X1', ko: 'a' }] }, { ...body, facts: [{ id: 'F1', ko: '' }] },
      { ...body, facts: [{ id: 'F1', ko: 'a'.repeat(1001) }] },
      { ...body, lang: 'vietnamese!' }, { ...body, profile: { languages: '베트남어' } }, { ...body, profile: { major: 123 } }, { ...body, profile: { language: '한국어' } },
      { ...body, job: { company: '회사', title: '직무', duties: '가'.repeat(3001) } }
    ];
    for (const b of bad) { const r = await go(b); assert.equal(r.status, 400, JSON.stringify(b).slice(0, 90)); assert.ok(r.body.error.message); }
    assert.equal((await go({ ...body, job: { id: 'none' } })).status, 404);
    const p = await go({ ...body, facts: [{ id: 'F1', ko: '010-1234-5678로 연락 주세요' }] });
    assert.equal(p.status, 422);
    assert.equal(p.body.error.code, 'private_info');
    assert.equal((await app.call('/api/documents/one-pager')).status, 405);
    assert.equal(calls, 0, '동의·검사에서 걸린 요청은 AI를 부르지 않는다');
  });
});

test('지어낸 숫자·직함을 걸러 낸다: 제목·아이디어·예시 초안은 기본 문구로 바뀌고 근거 없는 whyMe는 빠진다', async () => {
  const ai = (t, x, s) => {
    if (t !== 'onepager') return fakeAI(t, x, s);
    return {
      title: '매출 20% 상승을 이끄는 해외 마케팅 제안',
      whyMe: [
        { ko: '팀장으로 30% 매출을 올렸습니다.', refs: ['F1'] },
        { ko: '손님에게 메뉴를 설명한 경험이 이 업무와 이어집니다.', refs: ['F1', 'P2'] },
        { ko: '공고만 보고 쓴 문장입니다.', refs: ['P1'] }
      ],
      ideas: [
        { title: '매출 20% 상승 캠페인', what: '팔로워 1만 명을 모읍니다.', output: '성과 보고서' },
        { title: '자주 묻는 질문 정리', what: '베트남 고객이 많이 묻는 질문을 정리해 봅니다.', output: '질문과 답 목록' },
        { title: '팀장님께 보고하기', what: '초안을 정리합니다.', output: '중간 보고' }
      ],
      bilingualSample: { ko: '가격은 10,000원입니다.', native: 'Giá là 10.000 đồng.' }
    };
  };
  await using({ ai }, async app => {
    const b = (await app.call('/api/documents/one-pager', body)).body;
    assert.equal(b.title, onePagerFallbackTitle(ex01), '숫자가 든 제목은 기본 제목으로 바뀐다');
    assert.ok(!/%|20/.test(b.title));
    assert.ok(!b.whyMe.some(w => /30%|팀장|공고만 보고/.test(w.ko)), '지어낸 whyMe는 빠진다');
    assert.equal(b.whyMe.length, 2);
    assert.deepEqual(b.whyMe[0], { ko: '손님에게 메뉴를 설명한 경험이 이 업무와 이어집니다.', refs: ['F1', 'P2'] });
    assert.deepEqual(b.whyMe[1], { ko: facts[0].ko, refs: ['F1'] }, '모자라면 학생이 확인한 사실로 채운다');
    for (const w of b.whyMe) assert.equal(checkSentence({ ko: w.ko, kind: 'fact', refs: w.refs }, b.sources).status, 'ok');
    assert.deepEqual(b.ideas, [onePagerFallbackIdeas(ex01)[0], { step: '2주차', title: '자주 묻는 질문 정리', what: '베트남 고객이 많이 묻는 질문을 정리해 봅니다.', output: '질문과 답 목록' }, onePagerFallbackIdeas(ex01)[2]]);
    assert.ok(!/%|팔로워|팀장|1만/.test(JSON.stringify(b.ideas)));
    assert.equal(b.bilingualSample, null, '근거에 없는 가격이 든 예시 초안은 내보내지 않는다');
  });
});

test('AI에는 입사 전 제안 규칙·사람 말투(HUMAN_VOICE)·근거(F/P)가 가고, 이름·학교는 버린다', async () => {
  const calls = [];
  const ai = (t, x, s) => { calls.push({ task: t, ...x }); return fakeAI(t, x, s); };
  await using({ ai }, async app => {
    const r = await app.call('/api/documents/one-pager', { ...body, profile: { ...profile, name: '비밀이름', school: '비밀대학교' }, facts: [{ ...facts[0], quote: 'Tôi đã giải thích thực đơn.' }] });
    assert.equal(r.status, 200);
    assert.equal(calls.filter(c => c.task === 'onepager').length, 1, '한 장 작업물은 AI를 한 번만 부른다');
    const c = calls.find(x => x.task === 'onepager');
    for (const w of [
      '입사 전 제안 · 아이디어 1장', '이미 한 일(경력·성과)이 아니라', '과거 경력이나 성과를 지어낸 것처럼 쓰지 않는다',
      '학생이 실제로 한 경험(F)만', '근거 번호 refs', 'ideas: 정확히 3개', '1주차, 2주차, 3~4주차',
      '숫자·비율·금액·성과 수치를 쓰지 않는다', '매출 20% 상승', 'CTR 5%', '팔로워 1만',
      '거래처·사람 이름을 만들지 않는다', 'bilingualSample', '예시 초안', '(vi)'
    ]) assert.ok(c.system.includes(w), w);
    for (const cl of AI_CLICHES) assert.ok(c.system.includes('"' + cl + '"'), cl);
    assert.ok(c.system.includes(HUMAN_VOICE));
    assert.ok(c.system.includes('면접에서 바로 소리 내어 읽어도 어색하지 않은'));
    assert.deepEqual(Object.keys(c.schema.properties), ['title', 'whyMe', 'ideas', 'bilingualSample']);
    assert.deepEqual(Object.keys(c.schema.properties.whyMe.items.properties), ['ko', 'refs']);
    assert.deepEqual(Object.keys(c.schema.properties.ideas.items.properties), ['title', 'what', 'output']);
    assert.ok(c.user.includes('F1') && c.user.includes('서면 카페') && c.user.includes('베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다.'));
    assert.ok(!/비밀/.test(c.system + c.user), '이름·학교는 AI로 가지 않는다');
  });
});

test('AI가 실패하면 502, 빈 답이 와도 배지·면책·아이디어 3개·사실 whyMe로 채운다', async () => {
  await using({ ai: async t => { if (t === 'onepager') throw new AIError('ai_failed'); } }, async app => {
    const r = await app.call('/api/documents/one-pager', body);
    assert.equal(r.status, 502);
    assert.equal(r.body.error.code, 'ai_failed');
  });
  await using({ ai: async (t, x, s) => (t === 'onepager' ? {} : fakeAI(t, x, s)) }, async app => {
    const r = await app.call('/api/documents/one-pager', body);
    assert.equal(r.status, 200);
    const b = r.body;
    assert.equal(b.title, onePagerFallbackTitle(ex01));
    assert.equal(b.whyMe.length, 2);
    assert.deepEqual(b.whyMe[0], { ko: facts[0].ko, refs: ['F1'] });
    assert.match(b.whyMe[1].ko, /해외 마케팅 신입 업무에 이어서/);
    assert.ok(b.whyMe[1].refs.includes('F1') && b.whyMe[1].refs.includes('P1'));
    assert.deepEqual(b.ideas, onePagerFallbackIdeas(ex01));
    assert.deepEqual(b.ideas.map(x => x.step), ONE_PAGER_STEPS);
    assert.equal(b.bilingualSample, null);
    assert.equal(b.badge, ONE_PAGER_BADGE);
    assert.equal(b.disclaimer, ONE_PAGER_DISCLAIMER);
  });
});

test('하루 AI 횟수(withDailyLimit)와 IP 제한(withIPLimit)이 이 주소에도 걸린다', async () => {
  let day = 1;
  await using({ ai: withDailyLimit(fakeAI, 1, () => day) }, async app => {
    const go = () => app.call('/api/documents/one-pager', body);
    assert.equal((await go()).status, 200);
    const r = await go();
    assert.equal(r.status, 429);
    assert.equal(r.body.error.code, 'ai_limit');
    day++;
    assert.equal((await go()).status, 200, '다음 날에는 다시 된다');
  });
  await using({ ai: withIPLimit(withDailyLimit(fakeAI, 10, () => 1), { perMin: 1, perDay: 10 }) }, async app => {
    const go = () => app.call('/api/documents/one-pager', body);
    assert.equal((await go()).status, 200);
    const r = await go();
    assert.equal(r.status, 429);
    assert.equal(r.body.error.code, 'ai_limit');
  });
});

test('ungrounded: 근거에 있는 숫자·직함은 통과하고, 없는 숫자·직함만 잡는다', () => {
  const src = buildSources(
    { major: '경영학', degree: '', topik: 0, kiip: 0, workYears: 0, skills: '', languages: ['베트남어'] },
    [{ id: 'F1', answer: 1, ko: '카페에서 5개월 일하고 120인분을 팔았습니다.', quote: 'q' }],
    '업무: 콘텐츠를 기획합니다.'
  );
  assert.equal(ungrounded('5개월 동안 120인분을 팔았습니다.', src), '');
  assert.match(ungrounded('매출 20% 상승', src), /^숫자 20%/);
  assert.match(ungrounded('팔로워 1만 명을 모읍니다.', src), /^숫자 1만/);
  assert.match(ungrounded('팀장으로 일했습니다.', src), /^직함 팀장/);
  assert.match(ungrounded('관리자에게 보고합니다.', src), /^직함 관리자/);
});
