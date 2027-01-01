import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, students } from './helper.js';
import { fakeAI, claudeAI, withDailyLimit, AIError } from '../src/ai.js';

const { student } = students[0], qa = [{ kind: 'basic', question: 'q', answer: 'Tôi bán 120 phần.' }], facts = [{ id: 'F1', answer: 1, ko: '120인분을 팔았습니다.', native: 'x', quote: 'bán 120 phần' }], posting = { id: 'ex01' };
const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };

test('동의가 없으면 AI를 부르지 않는다', async () => {
  let n = 0;
  await using({ ai: (...a) => { n++; return fakeAI(...a); } }, async app => {
    for (const [p, b] of [['/api/interview/next', { student, qa }], ['/api/facts', { student, qa }], ['/api/jobs/recommend', { student, facts }], ['/api/fit', { student, facts, posting }], ['/api/documents', { type: 'letter', student, facts, posting }], ['/api/documents/verify', { student, facts, sentences: [{ ko: '가' }] }]]) {
      const r = await app.call(p, { ...b, consent: 'true' }); assert.equal(r.status, 403, p); assert.equal(r.body.error.code, 'no_consent');
    }
    assert.equal((await app.call('/api/jobs/recommend', { student })).status, 200);
    assert.equal(n, 0);
  })();
});
test('학교와 이름, 공고의 연락처는 AI로 가지 않고, 답변은 기록하지 않는다', async () => {
  const sent = [], logs = [];
  await using({ log: x => logs.push(x), ai: (t, x, s) => { sent.push(x.system + x.user); return fakeAI(t, x, s); } }, async app => {
    const s = { ...student, school: '비밀대학교', name: '비밀이름' };
    await app.call('/api/interview/next', { consent: true, student: s, qa });
    await app.call('/api/documents', { consent: true, type: 'letter', student: s, facts, posting: { text: '가상 공고\n문의 051-123-4567 hr@example.com' } });
    assert.ok(sent.length >= 3); assert.ok(!/비밀|4567|example\.com/.test(sent.join())); assert.ok(!/120|phần|비밀/.test(logs.join()));
  })();
});
test('답변에 전화번호가 있으면 돌려보낸다', using({}, async app => { const r = await app.call('/api/facts', { consent: true, student, qa: [{ ...qa[0], answer: '010-1234-5678로 연락 주세요' }] }); assert.equal(r.status, 422); assert.match(r.body.error.message, /전화번호/); }));
test('잘못된 요청은 이유를 알려 주고 서버는 계속 돈다', using({}, async app => {
  const bad = [['/api/facts', '{'], ['/api/facts', '[]'], ['/api/facts', {}], ['/api/facts', { consent: true, student, qa: [] }], ['/api/facts', { consent: true, student: { ...student, visa: 'X' }, qa }], ['/api/facts', { consent: true, student: { ...student, topik: '4' }, qa }], ['/api/facts', { consent: true, student: { ...student, wantedJobs: null }, qa }], ['/api/documents', { consent: true, type: 'letter', student, facts: [...facts, ...facts], posting }], ['/api/documents', { consent: true, type: 'letter', student, facts }]];
  for (const [p, b] of bad) { const r = await app.call(p, b); assert.equal(r.status, 400, JSON.stringify(b)); assert.ok(r.body.error.message); }
  assert.equal((await app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting: { id: 'none' } })).status, 404);
  assert.equal((await app.call('/api/none')).status, 404); assert.equal((await app.call('/api/facts')).status, 405);
  assert.equal((await app.call('/api/facts', 'x'.repeat(200_001))).status, 413); assert.equal((await app.call('/api/health')).body.ok, true);
}));
test('허용한 주소의 화면만 쓸 수 있다', using({}, async app => {
  assert.equal((await app.call('/api/health', undefined, { origin: 'http://localhost:3000' })).headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal((await app.call('/api/facts', { consent: true, student, qa }, { origin: 'https://evil.example' })).status, 403);
}));
test('공고를 고르기 전에는 되묻기 2~3번, 고른 뒤에는 공고 질문, 지원 이유, 하고 싶은 일 순서로 묻는다', async () => {
  for (const [done, follow, post] of [[true, 2, 0], [false, 3, 2]]) await using({ ai: async () => ({ done, question: done ? '' : '더?', question_ko: '더?' }) }, async app => {
    const all = []; let r;
    for (const p of [undefined, posting, { id: 'ex03' }]) while (!(r = (await app.call('/api/interview/next', { consent: true, student, qa: all, posting: p })).body).done) { all.push({ kind: r.question.kind, question: r.question.text, answer: 'a', posting: r.question.posting }); assert.ok(all.length < 20); }
    const after = [...Array(post).fill('posting'), 'why', 'plan'];
    assert.deepEqual(all.map(x => x.kind), [...Array(follow + 1).fill('basic'), ...after, ...after]);
    assert.ok(follow + 1 + after.length <= 8);
  })();
});
test('공고 질문은 공고마다 최대 2번', using({}, async app => {
  const next = q => app.call('/api/interview/next', { consent: true, student, qa: q, posting }).then(r => r.body), p = { kind: 'posting', question: 'q', answer: 'a', posting: 'ex01' };
  assert.equal((await next([...qa, p])).done, false); assert.equal((await next([...qa, p, p])).question.kind, 'why'); assert.equal((await next([...qa, { ...p, posting: 'ex03' }, p])).question.kind, 'posting');
}));
test('AI가 지어낸 인용은 found가 false다', using({ ai: async () => ({ facts: [{ native: '', ko: '상을 받았습니다.', answer: 1, quote: 'giải nhất' }, { native: '', ko: '팔았습니다.', answer: 9, quote: 'bán' }] }) }, async app => assert.deepEqual((await app.call('/api/facts', { consent: true, student, qa })).body.facts.map(f => f.found), [false, false])));
test('AI가 멈춰도 추천은 나오고, 대조를 못 한 문장은 직접 확인이 된다', using({ ai: (t, ...a) => { if (t === 'link' || t === 'verify') throw new AIError('ai_failed'); return fakeAI(t, ...a); } }, async app => {
  const r = await app.call('/api/jobs/recommend', { consent: true, student, facts }); assert.equal(r.body.link, 'failed'); assert.ok(r.body.jobs.length);
  const d = await app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting }); assert.equal(d.body.sentences.filter(s => s.status === 'ok').length, 0);
}));
test('지어낸 문장과 숫자를 걸러 낸다', using({}, async app => { const { sentences } = (await app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting })).body, of = w => sentences.find(s => s.ko.includes(w)).status; assert.equal(of('총괄'), 'bad'); assert.equal(of('30%'), 'bad'); assert.equal(of('살려'), 'ok'); assert.equal(of('배우고'), 'ask'); }));
test('하루 횟수를 넘으면 429, 다음 날 다시 된다', async () => {
  let day = 1; const ai = withDailyLimit(fakeAI, 1, () => day);
  await using({ ai }, async app => { const go = () => app.call('/api/facts', { consent: true, student, qa }).then(r => r.status); assert.equal(await go(), 200); assert.equal(await go(), 429); day++; assert.equal(await go(), 200); })();
});
test('실제 AI 연결: 형식을 보내고, 답이 끝나지 않았으면 쓰지 않는다', async () => {
  let sent; const reply = r => claudeAI({ beta: { messages: { create: async (x) => { sent = x; if (r instanceof Error) throw r; return { model: 'm', usage: {}, stop_reason: 'end_turn', content: [], ...r }; } } } }, { log() {} })('facts', { system: 's', user: 'u', schema: { type: 'object' } });
  assert.deepEqual(await reply({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"a":1}' }] }), { a: 1 });
  assert.equal(sent.model, 'claude-opus-5-6'); assert.equal(sent.output_config.format.type, 'json_schema');
  for (const stop_reason of ['refusal', 'max_tokens', 'schema_enforcement_failed']) await assert.rejects(reply({ stop_reason, content: [{ type: 'text', text: '{"a":1}' }] }), { code: 'ai_failed' });
  await assert.rejects(reply({ content: [] }), { code: 'ai_failed' });
  await assert.rejects(reply(Object.assign(new Error('x'), { status: 429 })), { code: 'ai_busy' });
});
test('지원 이유는 그 공고의 서류에만 쓴다', async () => {
  const sent = [], mine = { ...facts[0], id: 'F2', ko: '화장품이좋아서 지원하고 싶습니다.', quote: '화장품이좋아서', posting: 'ex01' };
  await using({ ai: (t, x, s) => { sent.push([t, x.user]); return fakeAI(t, x, s); } }, async app => {
    const f = (await app.call('/api/facts', { consent: true, student, qa: [...qa, { kind: 'why', question: 'q', answer: '좋아요.', posting: 'ex01' }] })).body.facts;
    assert.deepEqual(f.map(x => x.posting), ['', 'ex01']); sent.length = 0;
    for (const id of ['ex01', 'ex03']) await app.call('/api/documents', { consent: true, type: 'letter', student, facts: [...facts, mine], posting: { id } });
    await app.call('/api/jobs/recommend', { consent: true, student, facts: [...facts, mine] });
    /* 근거 대조(verify)와 빠진 문장 뒤 고치기(repair)는 쓴 서류마다 따로 부른다. 그 공고의 서류(ex01)에만 지원 이유가 들어가야 한다 */
    assert.deepEqual(sent.filter(x => !['verify', 'repair'].includes(x[0])).map(x => x[1].includes('화장품이좋아서')), [true, false, false]);
    assert.ok(sent.filter(x => x[0] === 'repair').every((x, i) => i === 0 ? x[1].includes('화장품이좋아서') : !x[1].includes('화장품이좋아서')));
  })();
});
test('이력서: 같은 곳의 일은 묶고, 묶음의 제목과 기간도 근거와 맞아야 한다', async () => {
  const f = [{ ...facts[0], ko: '카페에서 5개월 일했습니다.', quote: '카페 5개월' }];
  const g = (title, period) => ({ title, period, refs: ['F1'], items: [{ ko: '카페 주문 담당', native: '', refs: ['F1'] }, { ko: '카페 손님 응대', native: '', refs: ['F1'] }] });
  const ai = (t, ...a) => t === 'resume' ? { groups: [g('카페 일', '5개월'), g('카페 일', '2025년 3월'), g('카페 점장 근무', '')] } : fakeAI(t, ...a);
  await using({ ai }, async app => {
    const r = (await app.call('/api/documents', { consent: true, type: 'resume', student, facts: f, posting })).body;
    assert.deepEqual(r.sentences.map(s => [s.section, s.period, s.status]), [['카페 일', '5개월', 'ok'], ['카페 일', '', 'ok'], ['카페 일', '', 'ok'], ['카페 일', '', 'ok'], ['경험 3', '', 'ok'], ['경험 3', '', 'ok']]);
    assert.ok(!JSON.stringify(r).includes('2025'), '근거에 없는 기간은 어디에도 남지 않는다');
    assert.deepEqual(r.profile.map(x => x.label), ['학력', '한국어', '언어'], '학력·한국어·언어 칸은 AI 없이 조건으로 만든다');
  })();
});
test('기본으로는 옛 화면 대신 JSON 상태만 주고, 레거시 화면은 SERVE_LEGACY_UI로만 연다', async () => {
  await using({ enableExternalAnalyze: false }, async app => {
    const get = p => fetch(app.base + p); const r = await get('/'), body = await r.json();
    assert.equal(r.status, 200); assert.equal(body.ok, true); assert.equal(body.service, 'busan-job-buddy-api'); assert.match(r.headers.get('content-type'), /application\/json/);
    for (const p of ['/app.js', '/.env', '/src/ai.js', '/../package.json', '/%2e%2e/package.json', '/index.html']) assert.equal((await get(p)).status, 404, p);
    assert.equal((await app.call('/api/jobs/analyze-external', { rawText: '회사명: 가상' })).status, 404, '제외 기능은 기본으로 닫혀 있다');
  })();
  await using({ serveLegacyUi: true }, async app => {
    const get = p => fetch(app.base + p); const r = await get('/');
    assert.equal(r.status, 200); assert.match(await r.text(), /app\.js/); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); assert.equal((await get('/app.js')).status, 200);
  })();
});
test('맞춰 보기: 근거 없는 "있음"은 없음으로 바꾸고, 지원 이유는 경험으로 치지 않는다', async () => {
  const f = [...facts, { ...facts[0], id: 'F2', posting: 'ex01' }], n = (level, refs, ko = '팔았습니다.', source = 'P2') => ({ need: '일', need_native: '', source, level, refs, ko, native: 'n' });
  let main = ['F2', 'F9'];
  await using({ ai: async () => ({ needs: [n('have', ['F1']), n('have', []), n('near', ['F2']), n('near', ['F9']), n('have', ['P2']), n('have', ['F1'], '300인분을 팔았습니다.'), n('none', ['F1']), n('have', ['F1'], '가', 'P99')], main }) }, async app => {
    const call = async () => (await app.call('/api/fit', { consent: true, student, facts: f, posting })).body, r = await call();
    assert.deepEqual(r.needs.map(x => x.level), ['have', 'none', 'none', 'none', 'none', 'have']); assert.equal(r.needs[5].ko, '', '근거에 없는 숫자'); assert.equal(r.needs[1].ko, '');
    assert.deepEqual(r.main, ['F1'], '고를 수 없으면 가장 많이 이어진 경험'); main = ['F1']; assert.deepEqual((await call()).main, ['F1']);
  })();
});
test('고른 중심 경험이 서류 지시에 들어간다', async () => {
  const sent = [];
  await using({ ai: (t, x, s) => { sent.push([t, x.system]); return fakeAI(t, x, s); } }, async app => {
    const doc = main => app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting, main });
    await doc(['F1']); await doc(); const l = sent.filter(x => x[0] === 'letter').map(x => /중심 경험은 F1이다/.test(x[1])); assert.deepEqual(l, [true, false]);
    for (const m of [['F9'], ['F1', 'F2', 'F3'], 'F1']) assert.equal((await doc(m)).status, 400);
  })();
});
test('회사 문항: 글자 수를 넘으면 한 번 줄여 쓰고, 쓸 내용이 없으면 더 물어본다', async () => {
  const calls = [], s = ko => ({ ko, native: '', kind: 'fact', refs: ['F1'] }), long = '가'.repeat(120), short = '나'.repeat(80); let second = short;
  const ai = (t, x, sig) => { if (t !== 'answers') return fakeAI(t, x, sig); calls.push(x); return { answers: [{ n: 1, sentences: [s(calls.length % 2 ? long : second)], ask: '', ask_native: '' }, { n: 2, sentences: calls.length % 2 ? [] : [s('덮어쓰면 안 됨')], ask: '갈등?', ask_native: 'x' }] }; };
  await using({ ai }, async app => {
    const go = questions => app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting, questions }), qs = [{ text: '지원 이유', limit: 100 }, { text: '갈등 경험' }];
    let r = (await go(qs)).body; assert.equal(calls.length, 2); assert.match(calls[1].system, /문항 1은 120자\(최대 100자\)/); assert.match(calls[0].user, /문항 1 \(공백 포함 최대 100자\): 지원 이유/);
    assert.deepEqual(r.sentences.map(x => [x.section, x.ko]), [['문항 1', short]]); assert.deepEqual(r.questions[1], { section: '문항 2', text: '갈등 경험', limit: null, ask: '갈등?', askNative: 'x' });
    second = '다'.repeat(130); r = (await go(qs)).body; assert.equal(r.sentences[0].ko, long, '줄지 않았으면 처음 글을 둔다');
    for (const q of [[{ text: '' }], [{ text: 'a', limit: 50 }], [{ text: 'a', limit: '500' }], Array(6).fill({ text: 'a' }), 'a']) assert.equal((await go(q)).status, 400);
    assert.equal((await app.call('/api/documents', { consent: true, type: 'resume', student, facts, posting, questions: qs })).status, 400);
  })();
});
test('문항이 없으면 전처럼 세 부분으로 쓴다', using({}, async app => { const r = (await app.call('/api/documents', { consent: true, type: 'letter', student, facts, posting, questions: [] })).body; assert.equal(r.questions, undefined); assert.equal(new Set(r.sentences.map(s => s.section)).size, 3); }));
test('사실은 맞고 학생의 생각만 더한 문장은 직접 확인이 된다', using({ ai: async (t, x) => ({ results: x.input.sentences.map(s => ({ i: s.i, ok: false, opinion: s.ko.includes('강점'), problem: 'p', problem_native: 'pn' })) }) }, async app => {
  const r = (await app.call('/api/documents/verify', { consent: true, student, facts, posting, sentences: ['제 강점은 설명입니다.', '대회에서 상을 받았습니다.'].map(ko => ({ ko, refs: ['F1'] })) })).body; assert.deepEqual(r.sentences.map(s => s.status), ['ask', 'bad']);
  assert.deepEqual(r.sentences.map(s => s.reasonNative), [undefined, 'pn'], 'AI가 찾은 이유는 학생 언어로도 준다');
}));
