import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, students } from './helper.js';
import { fakeAI } from '../src/ai.js';
import { buildSources, checkSentence, quantities } from '../src/evidence.js';
import { guessLang, langName } from '../src/lang.js';
import { HOW_KO, makeAgent } from '../src/agent.js';

const { language, ...noLang } = students[0].student;
const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };
const ask = (app, body) => app.call('/api/interview/next', { consent: true, ...body }).then(r => r.body);

test('언어를 고르지 않아도 된다: 첫 질문은 영어와 한국어, 그다음부터는 학생이 쓴 언어로 묻는다', using({}, async app => {
  const first = await ask(app, { student: noLang, qa: [] });
  assert.match(first.question.text, /any language/); assert.match(first.question.ko, /어떤 언어로 답해도/); assert.equal(first.question.lang, '');
  const en = await ask(app, { student: noLang, qa: [{ kind: 'basic', question: first.question.text, answer: 'I worked at a cafe near Seomyeon for 1 year and wrote Instagram posts in English.' }] });
  assert.equal(en.question.lang, 'en'); assert.match(en.question.text, /how exactly did you do it/);
  const vi = await ask(app, { student: noLang, qa: [{ kind: 'basic', question: 'q', answer: 'Mình làm thêm ở quán cà phê khoảng 1 năm.' }] });
  assert.equal(vi.question.lang, 'vi');
}));

test('영어로 말한 경험도 한국어 근거로 정리하고, 언어 코드를 돌려준다', using({}, async app => {
  const r = await app.call('/api/facts', { consent: true, student: noLang, qa: [{ kind: 'basic', question: 'q', answer: 'I worked at a cafe for 1 year.' }] });
  assert.equal(r.status, 200); assert.equal(r.body.lang, 'en'); assert.match(r.body.facts[0].ko, /1 year/);
}));

test('중국어(zh) 정해진 질문 5종은 AI 번역 호출 없이 중국어로 바로 나온다', async () => {
  const calls = [], ai = (t, x, s) => { calls.push(t); return t === 'question' ? { done: true, lang: 'zh', question: '', question_ko: '' } : fakeAI(t, x, s); };
  const agent = makeAgent(ai), zh = { ...students[0].student, language: 'zh' };
  const first = await agent.nextQuestion({ student: zh, qa: [] });
  assert.equal(first.question.kind, 'basic'); assert.equal(first.question.lang, 'zh'); assert.match(first.question.text, /最难忘/);
  /* 답변을 한국어로 적어도 화면에서 고른 대화 언어(zh)를 따른다 */
  const how = await agent.nextQuestion({ student: zh, qa: [{ kind: 'basic', question: first.question.text, answer: '카페에서 아르바이트를 했어요.' }] });
  assert.equal(how.question.ko, HOW_KO); assert.equal(how.question.lang, 'zh'); assert.match(how.question.text, /具体/);
  assert.deepEqual(calls, [], '첫 질문과 HOW는 표에서 바로 꺼내 AI를 부르지 않는다');
  /* 다른 경험도 있나요(OTHER) */
  const other = await agent.nextQuestion({ student: zh, qa: [{ kind: 'basic', question: 'q', answer: 'a' }, { kind: 'basic', question: HOW_KO, answer: 'b' }] });
  assert.equal(other.question.kind, 'basic'); assert.match(other.question.text, /其他经历/); assert.equal(other.question.lang, 'zh');
  assert.deepEqual(calls, ['question'], '되묻기 질문(AI) 뒤 done이면 OTHER를 zh 표에서 꺼낸다');
  /* 공고 질문을 마친 뒤 WHY → PLAN */
  const posting = { key: 'ex01', text: '해운대 매장 판매 담당' };
  const pqa = [{ kind: 'basic', question: 'q', answer: 'a', posting: '' }, { kind: 'posting', question: 'q', answer: 'a', posting: 'ex01' }, { kind: 'posting', question: 'q', answer: 'a', posting: 'ex01' }];
  const why = await agent.nextQuestion({ student: zh, qa: pqa, posting });
  assert.equal(why.question.kind, 'why'); assert.equal(why.question.lang, 'zh'); assert.match(why.question.text, /应聘/);
  const plan = await agent.nextQuestion({ student: zh, qa: [...pqa, { kind: 'why', question: 'q', answer: 'a', posting: 'ex01' }], posting });
  assert.equal(plan.question.kind, 'plan'); assert.equal(plan.question.lang, 'zh'); assert.match(plan.question.text, /进入这家公司/);
  assert.deepEqual(calls, ['question'], '고정 질문 5종은 zh 표에서 바로 나와 AI를 부르지 않는다');
});

test('student.language(ko·vi·en·zh)가 고정 질문에 정확히 반영된다', async () => {
  const expect = { ko: /학교, 아르바이트/, vi: /Hãy kể về/, en: /remember most/, zh: /最难忘/ };
  for (const lang of Object.keys(expect)) {
    const calls = [], ai = (t, x, s) => { calls.push(t); return fakeAI(t, x, s); };
    const agent = makeAgent(ai), student = { ...students[0].student, language: lang };
    const r = await agent.nextQuestion({ student, qa: [] });
    assert.equal(r.question.lang, lang); assert.match(r.question.text, expect[lang]); assert.equal(calls.length, 0, lang + ' 첫 질문은 AI 호출 0');
    /* 답변 언어와 상관없이 화면이 보낸 student.language를 따른다 */
    const h = await agent.nextQuestion({ student, qa: [{ kind: 'basic', question: r.question.text, answer: 'Tôi làm thêm ở quán cà phê.' }] });
    assert.equal(h.question.lang, lang); assert.equal(h.question.ko, HOW_KO); assert.match(h.question.text, lang === 'ko' ? /구체적으로/ : lang === 'vi' ? /cụ thể/ : lang === 'en' ? /how exactly/ : /具体/);
  }
});

test('중국어 대화 요청이 HTTP로도 고정 질문을 중국어로 돌려준다', async () => {
  const calls = [], ai = (t, x, s) => { calls.push(t); return fakeAI(t, x, s); };
  await using({ ai }, async app => {
    const r = await ask(app, { student: { ...students[0].student, language: 'zh' }, qa: [] });
    assert.equal(r.question.lang, 'zh'); assert.match(r.question.text, /最难忘/); assert.equal(calls.length, 0);
  })();
});

test('잘못된 언어 값은 돌려보내고, 빈 값은 받는다', using({}, async app => {
  const go = l => app.call('/api/facts', { consent: true, student: { ...noLang, language: l }, qa: [{ kind: 'basic', question: 'q', answer: 'a' }] }).then(r => r.status);
  assert.equal(await go('english!'), 400); assert.equal(await go(''), 200); assert.equal(await go('mn'), 200);
}));

test('AI에게 고른 언어로 물으라고 하고, 고르지 않았을 때만 답변 언어를 따르게 한다', async () => {
  const seen = [], agent = makeAgent((t, x) => { seen.push(x.system); return { done: false, lang: 'vi', about: '', question: 'q', question_ko: 'q' }; });
  const s = { wantedJobs: [], workYears: 0 }, a = { kind: 'basic', question: 'q', answer: 'Tôi viết bài cho câu lạc bộ.', posting: '' };
  for (const posting of [undefined, { key: 'ex01', text: '공고' }]) {
    const r = await agent.nextQuestion({ student: { ...s, language: 'en' }, qa: [a, a], posting });
    assert.equal(r.question.lang, 'en'); assert.match(seen.at(-1), /질문은 반드시 영어로 쓴다/); assert.ok(!/답변에 쓴 언어로 묻고/.test(seen.at(-1)));
    await agent.nextQuestion({ student: { ...s, language: '' }, qa: [a, a], posting });
    assert.match(seen.at(-1), /답변에 쓴 언어로 묻고/); assert.ok(!/질문은 반드시/.test(seen.at(-1)));
  }
});

test('표에 없는 언어의 정해진 질문은 AI가 옮긴다', async () => {
  const calls = [];
  await using({ ai: (t, x, s) => { calls.push(t); return t === 'question' ? { done: true, lang: 'mn', question: '', question_ko: '' } : fakeAI(t, x, s); } }, async app => {
    const r = await ask(app, { student: noLang, qa: [{ kind: 'basic', question: 'q', answer: 'Би кафед ажилласан өдөр' }] });
    assert.equal(r.question.kind, 'basic'); assert.equal(r.question.lang, 'mn'); assert.ok(calls.includes('translate')); assert.match(r.question.text, /^\(mn 예시 번역\)/);
  })();
});

test('언어 어림값', () => {
  assert.deepEqual(['I sold food', 'Tôi bán đồ ăn', '음식을 팔았어요', '我卖了食物', 'Би хоол зарсан өдөр'].map(guessLang), ['en', 'vi', 'ko', 'zh', 'mn']);
  assert.equal(langName('vi'), '베트남어'); assert.equal(langName(''), '학생이 답변에 쓴 언어');
});

test('숫자는 단위와 함께 본다: 다른 곳의 숫자 2로 "2년"이 통과하지 않는다', () => {
  assert.deepEqual(quantities('2년 동안 30%를 6달'), [{ n: '2', unit: '년', text: '2년' }, { n: '30', unit: '%', text: '30%' }, { n: '6', unit: '개월', text: '6달' }]);
  const src = buildSources(noLang, [{ id: 'F1', answer: 2, ko: '서면 카페에서 1년 동안 일했습니다. 답변 2에서 말했습니다.', native: '', quote: 'khoảng 1 năm' }]);
  const check = (ko, kind = 'fact') => checkSentence({ ko, refs: ['F1'], kind }, src);
  assert.equal(check('카페에서 1년 동안 일했습니다.').status, 'ok');
  assert.equal(check('카페에서 6개월 동안 일했습니다.').status, 'bad');
  assert.match(check('카페에서 2년 동안 일했습니다.').reason, /2년/);
});

test('근거에 없는 직함은 지어낸 것으로 본다', () => {
  const src = buildSources(noLang, [{ id: 'F1', answer: 1, ko: '카페에서 주문을 받았습니다.', native: '', quote: 'q' }, { id: 'F2', answer: 2, ko: '동아리에서 팀장을 맡았습니다.', native: '', quote: 'q' }]);
  const check = (ko, refs, kind = 'fact') => checkSentence({ ko, refs, kind }, src);
  assert.match(check('카페에서 매니저로 일했습니다.', ['F1']).reason, /매니저/);
  assert.equal(check('동아리 팀장으로 활동했습니다.', ['F2']).status, 'ok');
  assert.equal(check('대표적인 메뉴를 소개했습니다.', ['F1']).status, 'ok');
  assert.notEqual(check('입사하면 팀장처럼 책임감 있게 일하고 싶습니다.', ['F1'], 'wish').status, 'bad');
});

test('화면 테스트에서 통과했던 지어낸 문장 "2년 동안 마케팅 팀장"을 이제 걸러 낸다', using({}, async app => {
  const facts = [
    { id: 'F1', answer: 1, ko: '(예시 번역) Mình làm thêm ở một quán cà phê gần Seomyeon khoảng 1 năm.', native: '', quote: 'Mình làm thêm ở một quán cà phê gần Seomyeon khoảng 1 năm.' },
    { id: 'F2', answer: 2, ko: '(예시 번역) Mình phụ trách quầy gọi món và tài khoản Instagram tiếng Việt của quán.', native: '', quote: 'Mình phụ trách quầy gọi món và tài khoản Instagram tiếng Việt của quán.' }
  ];
  const r = await app.call('/api/documents/verify', { consent: true, student: noLang, facts, posting: { id: 'ex01' }, sentences: [{ ko: '베트남 화장품 회사에서 2년 동안 마케팅 팀장으로 일했습니다.', kind: 'fact', refs: [] }] });
  assert.equal(r.status, 200); assert.equal(r.body.sentences[0].status, 'bad'); assert.match(r.body.sentences[0].reason, /2년/);
}));
