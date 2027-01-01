import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, students } from './helper.js';
import { fakeAI, AIError } from '../src/ai.js';
import { detectFields } from '../src/jobFields.js';
import { checkPastedUrl, applyAiFields, parsePastedFallback } from '../src/pastedJob.js';

const { student } = students[0];
const facts = [{ id: 'F1', answer: 1, ko: '카페에서 손님 주문을 정리했습니다.', native: 'x', quote: '카페 주문' }];
const using = (opt, f) => async () => { const app = await startApp(opt); try { await f(app); } finally { await app.close(); } };

const RAW = `(주)해운대푸드 채용 공고
채용 직무: 해외 마케팅 신입
근무 지역: 부산 해운대구
고용 형태: 정규직
급여: 연봉 3,000만원 ~ 3,500만원
마감일: 2027년 1월 14일

업무 내용
- 베트남 시장에 제품을 소개하는 SNS 콘텐츠를 기획합니다.
- 베트남 고객의 문의와 의견을 정리해 팀에 전달합니다.

지원 자격
- 4년제 대학 졸업자 또는 졸업 예정자
- TOPIK 4급 이상
- 베트남어 가능자 우대

제출 서류: 이력서, 자기소개서
복리 후생
- 4대보험
- 식대
문의: 051-123-4567 help@example.com`;

test('붙여넣은 공고를 공고 객체로 정리한다 (규칙, AI 없음)', using({}, async app => {
  const r = await app.call('/api/jobs/parse-external', { text: RAW, url: 'https://example.com/job/1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  const j = r.body.job;
  assert.match(j.id, /^pasted-[0-9a-f]{10}$/);
  assert.equal(j.source, 'pasted');
  assert.equal(j.company, '해운대푸드');
  assert.equal(j.title, '해외 마케팅 신입');
  assert.equal(j.category, '마케팅');
  assert.equal(j.location, '부산 해운대구'); assert.equal(j.area, '부산 해운대구');
  assert.equal(j.employment, '정규직');
  assert.equal(j.salary, '연봉 3,000만원 ~ 3,500만원');
  assert.equal(j.korean, 'TOPIK 4급 이상');
  assert.equal(j.deadline, '2027-01-14');
  assert.match(j.duties, /SNS 콘텐츠를 기획합니다/);
  assert.match(j.duties, /베트남 고객의 문의/);
  assert.match(j.requirements, /TOPIK 4급 이상/);
  assert.equal(j.documents, '이력서, 자기소개서');
  assert.match(j.benefits, /4대보험/);
  assert.equal(j.url, 'https://example.com/job/1');
  assert.equal(j.checkedOn, '2026-12-28');
  assert.ok(!JSON.stringify(j).includes('4567') && !JSON.stringify(j).includes('help@example.com'), '연락처는 지운다');
}));

test('AI=claude면 AI로 구조화하되, 글에 근거 없는 칸은 버리고 규칙 결과를 쓴다', async () => {
  let sent;
  const ai = (task, x, sig) => {
    if (task !== 'parse') return fakeAI(task, x, sig);
    sent = x;
    return {
      company: '해운대푸드', title: '해외 마케팅 신입', category: '금융', location: '부산 해운대구',
      employment: '정규직', salary: '연봉 9,999만원', korean: 'TOPIK 6급', deadline: '2027-02-01',
      duties: '매출을 30% 높이는 일을 합니다.', requirements: '4년제 대졸 이상\nTOPIK 4급 이상'
    };
  };
  await using({ mode: 'claude', ai }, async app => {
    assert.equal((await app.call('/api/jobs/parse-external', { text: RAW })).status, 403, 'AI를 쓸 때는 동의가 필요하다');
    const r = await app.call('/api/jobs/parse-external', { consent: true, text: RAW, language: 'vi' });
    assert.equal(r.status, 200);
    const j = r.body.job;
    assert.equal(j.company, '해운대푸드'); assert.equal(j.title, '해외 마케팅 신입'); assert.equal(j.location, '부산 해운대구');
    assert.equal(j.category, '마케팅', '목록에 없는 분야는 규칙 결과를 쓴다');
    assert.equal(j.salary, '연봉 3,000만원 ~ 3,500만원', '글에 없는 급여는 버린다');
    assert.equal(j.korean, 'TOPIK 4급 이상', '글에 없는 한국어 조건은 버린다');
    assert.equal(j.deadline, '2027-01-14', '글에 없는 마감일은 버린다');
    assert.match(j.duties, /SNS 콘텐츠/, '지어낸 숫자가 든 업무 내용은 버린다');
    assert.match(j.requirements, /4년제 대졸 이상/, '근거 있는 자격 요건은 AI 것을 쓴다');
    assert.equal(sent.user.includes('해운대푸드'), true);
  })();
});

test('AI가 실패해도 규칙 결과로 깨지지 않고 돌려준다', async () => {
  let called = 0;
  await using({ mode: 'claude', ai: (t, ...a) => { if (t === 'parse') { called++; throw new AIError('ai_failed'); } return fakeAI(t, ...a); } }, async app => {
    const r = await app.call('/api/jobs/parse-external', { consent: true, text: RAW });
    assert.equal(r.status, 200); assert.equal(called, 1);
    assert.equal(r.body.job.company, '해운대푸드'); assert.equal(r.body.job.category, '마케팅');
  })();
});

test('원문 링크는 https://만 받는다 (http·javascript·자격 증명·형식 오류 400)', using({}, async app => {
  for (const url of ['http://example.com/job', 'javascript:alert(1)', 'ftp://example.com/a', 'not a url', 'https://user:pass@example.com/a', 'https://']) {
    const r = await app.call('/api/jobs/parse-external', { text: RAW, url });
    assert.equal(r.status, 400, url); assert.equal(r.body.error.code, 'bad_url', url);
  }
  assert.equal((await app.call('/api/jobs/parse-external', { text: RAW, url: 'https://a.com/' + 'a'.repeat(2100) })).status, 400, '2000자를 넘는 링크');
  assert.equal((await app.call('/api/jobs/parse-external', { text: RAW, url: '' })).status, 200, '빈 링크는 링크 없음');
  const fromText = await app.call('/api/jobs/parse-external', { text: RAW + '\n자세히 보기: https://example.com/a?b=1).' });
  assert.equal(fromText.status, 200); assert.equal(fromText.body.job.url, 'https://example.com/a?b=1');
  const httpText = await app.call('/api/jobs/parse-external', { text: RAW + '\nhttp://example.com/a' });
  assert.equal(httpText.body.job.url, '');
  assert.equal(checkPastedUrl('https://example.com/job').ok, true);
}));

test('본문은 100자부터 12,000자까지 받는다', using({}, async app => {
  assert.equal((await app.call('/api/jobs/parse-external', { text: '가'.repeat(99) })).status, 400);
  assert.equal((await app.call('/api/jobs/parse-external', { text: '가'.repeat(100) })).status, 200);
  assert.equal((await app.call('/api/jobs/parse-external', { text: RAW + '가'.repeat(12000 - RAW.length) })).status, 200);
  assert.equal((await app.call('/api/jobs/parse-external', { text: RAW + '가'.repeat(12001 - RAW.length) })).status, 400);
  assert.equal((await app.call('/api/jobs/parse-external', {})).status, 400);
  assert.equal((await app.call('/api/jobs/parse-external', { text: 123 })).status, 400);
  assert.equal((await app.call('/api/jobs/parse-external', { text: RAW, language: '!!' })).status, 400);
}));

test('붙여넣은 공고 객체(source: pasted)로 맞춰 보기·서류·1장 제안이 오류 없이 동작한다', using({}, async app => {
  const job = (await app.call('/api/jobs/parse-external', { text: RAW, url: 'https://example.com/job/1' })).body.job;
  const fit = await app.call('/api/fit', { consent: true, student, facts, posting: job });
  assert.equal(fit.status, 200); assert.ok(fit.body.needs.length > 0);
  assert.ok(Object.keys(fit.body.sources).some(k => k[0] === 'P'), '공고 글이 근거 P로 들어간다');
  assert.match(fit.body.sources.P1.text, /해운대푸드 해외 마케팅 신입/);
  for (const type of ['letter', 'resume', 'portfolio']) {
    const d = await app.call('/api/documents', { consent: true, type, student, facts, posting: job });
    assert.equal(d.status, 200, type); assert.ok(d.body.sentences.length > 0, type);
  }
  const op = await app.call('/api/documents/one-pager', { consent: true, profile: { nationality: '베트남', language: 'vi', languages: ['베트남어'], major: '경영학', skills: '' }, job, facts, lang: 'vi' });
  assert.equal(op.status, 200); assert.match(op.body.title, /해운대푸드/);
  assert.equal((await app.call('/api/fit', { consent: true, student, facts, posting: { id: job.id, source: 'pasted' } })).status, 404, '내용 없는 붙여넣은 공고는 404');
  assert.equal((await app.call('/api/fit', { consent: true, student, facts, posting: { id: 'pasted-0000000000', text: '공고 글' } })).status, 200, 'id와 text로 보내도 된다');
}));

test('#chat 경험(facts)에서 직무 분야를 찾아 fields로 돌려준다', using({}, async app => {
  const s = { ...student, language: 'ko' };
  const r = await app.call('/api/facts', { consent: true, student: s, qa: [{ kind: 'basic', question: 'q', answer: '학교 축제 인스타그램을 운영했고 React로 웹 앱을 만들었어요.' }] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.fields, ['마케팅', 'IT']);
  const none = await app.call('/api/facts', { consent: true, student: s, qa: [{ kind: 'basic', question: 'q', answer: '매일 아침 일찍 일어났어요.' }] });
  assert.deepEqual(none.body.fields, []);
  assert.deepEqual(detectFields(''), []);
}));

test('AI 칸 검사: 근거 없는 값을 버리는 규칙', () => {
  const base = parsePastedFallback(RAW);
  const out = applyAiFields(base, { company: '없는회사', title: '해외 마케팅 신입', salary: '연봉 3,000만원', duties: '고객 문의를 정리합니다. 매출 500만원 달성.', korean: 'TOPIK 4급 이상' }, RAW);
  assert.equal(out.company, '해운대푸드'); assert.equal(out.title, '해외 마케팅 신입'); assert.equal(out.salary, '연봉 3,000만원');
  assert.match(out.duties, /SNS 콘텐츠/, '근거 없는 숫자가 든 문장은 통째로 버린다');
  assert.equal(out.korean, 'TOPIK 4급 이상');
});

test('마감일: 접수 기간이면 끝나는 날을 쓰고, 끝나는 날의 연도가 없거나 마감과 관계없는 날짜면 비워 둔다', () => {
  const of = line => parsePastedFallback('가상무역 해외영업 채용\n주요업무\n해외영업 업무와 서류 작업을 합니다. 고객사와 소통합니다.\n' + line).deadline;
  assert.equal(of('접수기간 : 2026-12-24 ~ 2027-01-23'), '2027-01-23');
  assert.equal(of('접수기간 : 2026.12.24(목) 11:00 ~ 2027.01.23(토) 24:00'), '2027-01-23');
  assert.equal(of('접수기간\n2026년 12월 24일 ~ 2027년 1월 23일'), '2027-01-23');
  assert.equal(of('마감일 : 2027-01-23'), '2027-01-23');
  assert.equal(of('접수기간 : 2026-12-24 ~ 01-23'), null, '끝나는 날의 연도를 짐작하지 않는다');
  assert.equal(of('접수기간 : 2026-12-24 ~ 채용시까지'), '상시');
  assert.equal(of('등록일 : 2026-12-20'), null);
  const filling = line => parsePastedFallback('가상무역 해외영업 채용\n주요업무\n해외영업 업무와 서류 작업을 합니다.\n' + line).untilFilled;
  for (const x of ['마감일 : 채용시 마감', '접수기간 : 2026-12-24 ~ 채용 시까지', '마감일 : 2027-02-27 (채용시까지)', '충원 시 마감', '채용 완료 시까지']) assert.equal(filling(x), true, x);
  for (const x of ['마감일 : 2027-01-23', '마감일 : 2027-01-23 (채용 시 마감될 수 있음)', '채용 시 조기 마감 가능', '상시 채용']) assert.equal(filling(x), undefined, x);
  const text = '가상무역 채용\n접수기간 : 2026-12-24 ~ 2027-01-23', base = parsePastedFallback(text);
  assert.equal(applyAiFields(base, { deadline: '2026-12-24' }, text).deadline, '2027-01-23', 'AI가 시작일을 줘도 바꾸지 않는다');
});
