/* 가짜 AI로 처음부터 끝까지 한 번 돌려 examples/의 요청과 응답 예시를 만든다. test/examples.test.js가 예시가 낡지 않았는지 확인한다 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { startApp, students } from './helper.js';

export async function makeExamples() {
  const app = await startApp(), out = {}, { student, answers, why, plan } = students[0];
  const run = async (name, path, request) => { const { status, body } = await app.call(path, request); out[name] = { path: 'POST ' + path, request, status, response: body }; return body; };
  const qa = [], say = (q, answer) => qa.push({ ...q, question: q.text, answer });
  const ask = extra => app.call('/api/interview/next', { consent: true, student, qa, ...extra }).then(r => r.body);
  const first = await run('01-첫-질문', '/api/interview/next', { consent: true, student, qa: [] });
  say(first.question, answers[0]);
  const second = await run('02-다음-질문', '/api/interview/next', { consent: true, student, qa: structuredClone(qa).map(clean) });
  say(second.question, answers[1]);
  for (let r = await ask(); !r.done; r = await ask()) say(r.question, answers[2]);
  let { facts } = await run('03-경험-정리', '/api/facts', { consent: true, student, qa: qa.map(clean) });
  const rec = await run('04-공고-추천', '/api/jobs/recommend', { consent: true, student, facts: facts.map(fact) });
  const posting = { id: rec.jobs[0].job.id };
  const p1 = await run('05-공고에-맞는-질문', '/api/interview/next', { consent: true, student, qa: qa.map(clean), posting });
  say(p1.question, answers[1]); say((await ask({ posting })).question, answers[1]);
  const p2 = await run('06-지원-이유', '/api/interview/next', { consent: true, student, qa: qa.map(clean), posting });
  say(p2.question, why); say((await ask({ posting })).question, plan);
  ({ facts } = await run('07-경험-다시-정리', '/api/facts', { consent: true, student, qa: qa.map(clean) }));
  await run('08-붙여넣은-공고-확인', '/api/postings/check', { student, text: '가상 회사 고객 상담 직원\n지원 가능 비자: F-2, F-4\nTOPIK 5급 이상\n문의: 051-000-0000' });
  const { main } = await run('09-공고와-맞춰-보기', '/api/fit', { consent: true, student, facts: facts.map(fact), posting });
  await run('10-자기소개서', '/api/documents', { consent: true, type: 'letter', student, facts: facts.map(fact), posting, main });
  await run('11-이력서', '/api/documents', { consent: true, type: 'resume', student, facts: facts.map(fact), posting, main });
  await run('12-고친-문장-확인', '/api/documents/verify', { consent: true, student, facts: facts.map(fact), posting, sentences: [{ section: '관련 경험', ko: '행사를 총괄했습니다.', native: '', kind: 'fact', refs: [] }] });
  await run('13-동의-없음', '/api/facts', { student, qa: qa.map(clean) });
  await run('14-회사-문항', '/api/documents', { consent: true, type: 'letter', student, facts: facts.map(fact), posting, main, questions: [{ text: '지원한 이유를 적어 주세요.', limit: 500 }, { text: '다른 사람과 의견이 달랐던 경험을 적어 주세요.', limit: null }] });
  await app.close();
  return out;
}
const clean = ({ kind, question, answer, posting }) => ({ kind, question, answer, posting });
const fact = ({ found, ...f }) => f;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = new URL('../examples/', import.meta.url);
  for (const [name, x] of Object.entries(await makeExamples())) fs.writeFileSync(new URL(name + '.json', dir), JSON.stringify(x, null, 2) + '\n');
}
