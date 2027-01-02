import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadJobs, jobsFile, needCheck, match, recommend, postingWarnings, COLUMNS, parseCSV } from '../src/jobs.js';
import { exampleJobs, students, DAY } from './helper.js';

const { jobs, problems } = exampleJobs(), job = id => jobs.find(j => j.id === id), [lin, min, dev] = students.map(s => s.student);
const csv = row => COLUMNS.join(',') + '\n' + COLUMNS.map(c => `"${{ 번호: 'a1', 회사: '가상', 직무: '사무', '직무 분야': '사무·인사', '원문 링크': 'https://example.com', '확인 날짜': DAY, ...row }[c] || ''}"`).join(',');

test('예시 공고 표에 잘못된 줄이 없다', () => { assert.deepEqual(problems, []); assert.equal(jobs.length, 11); });
test('CSV: 따옴표, 칸 안의 쉼표와 줄바꿈, 엑셀 BOM을 읽는다', () => assert.deepEqual(parseCSV('\uFEFFa,"b,""c""\nd"\r\n1,2\r\n\r\n'), [['a', 'b,"c"\nd'], ['1', '2']]));
test('잘못 적힌 줄은 빼고 무엇이 틀렸는지 알려 준다', () => {
  /* 직무 분야는 8개 갈래로 옮길 수 있는 실제 표기("영업 (일반영업)" 등)만 읽고, 어느 갈래에도 맞지 않는 값은 줄을 뺀다 */
  for (const [row, word] of [[{ 마감일: '1월 5일' }, '마감일'], [{ 마감일: '2027-02-30' }, '마감일'], [{ 비자: 'D-10, 국적 제한' }, '비자'], [{ '직무 분야': '농업' }, '직무 분야'], [{ 회사: ' ' }, '회사'], [{ '원문 링크': 'www.a.com' }, '원문 링크']]) {
    const r = loadJobs(csv(row)); assert.equal(r.jobs.length, 0, word); assert.match(r.problems[0], new RegExp(word));
  }
  assert.match(loadJobs('번호,회사\n1,a').problems[0], /첫 줄에 없는 항목/);
});
test('"안 적혀 있음"은 빈 값, 비자 끝의 "외"는 다른 비자도 있다는 뜻', () => {
  const [j] = loadJobs(csv({ 연봉: '안 적혀 있음', 비자: 'F-4, D-2 외' })).jobs;
  assert.equal(j.salary, null); assert.deepEqual(j.visas, ['F-4', 'D-2']); assert.equal(j.moreVisas, true);
});
test('막는 조건: 마감, 경력직, 학력, 비자, 필수 언어, TOPIK, 희망 직무', () => {
  const b = (id, s) => match(job(id), s, DAY).blocked;
  assert.deepEqual(b('ex11', lin), ['마감된 공고']);
  assert.ok(b('ex09', lin).includes('경력직 공고'));
  assert.ok(b('ex01', { ...dev, wantedJobs: ['마케팅'] }).includes('학사 이상 필요'));
  assert.ok(b('ex10', lin).includes('공고에 D-10 표시가 없음'));
  assert.ok(b('ex04', lin).includes('중국어 필요'));
  assert.ok(b('ex07', { ...lin, topik: 3 }).includes('TOPIK 4급 필요'));
  assert.ok(b('ex06', lin).includes('희망 직무가 아님'));
});
test('마감일 당일은 아직 지원할 수 있다', () => assert.ok(!match(job('ex11'), lin, '2026-12-01').blocked.length));
test('적히지 않은 조건은 추측하지 않고 물어볼 것으로 보낸다', () => {
  const m = match(job('ex07'), lin, DAY); assert.equal(m.blocked.length, 0);
  for (const w of ['마감일', '신입', '학력', 'D-10 비자', '연봉']) assert.ok(m.ask.some(a => a.includes(w)), w);
});
test('낮은 한국어와 없는 우대 언어는 부족한 점으로 보여 준다', () => {
  assert.ok(match(job('ex05'), { ...lin, topik: 2, wantedJobs: ['기술·설계'], visa: 'E-7' }, DAY).lacking[0].includes('일상'));
  assert.ok(match(job('ex03'), min, DAY).lacking[0].includes('중국어'));
});
test('추천은 최대 3개이고 막힌 공고는 들어가지 않는다', () => {
  for (const s of [lin, min, dev]) { const r = recommend(jobs, s, DAY); assert.ok(r.top.length > 0 && r.top.length <= 3); assert.ok(r.top.every(m => !m.blocked.length)); }
  assert.equal(recommend(jobs, lin, DAY).top[0].job.id, 'ex01'); assert.deepEqual(recommend(jobs, dev, DAY).top.map(m => m.job.id), ['ex04', 'ex06']); // 점수가 같으면 마감이 빠른 공고가 먼저
  assert.equal(recommend(jobs, { ...lin, wantedJobs: ['교육'] }, DAY).top.length, 0);
});
test('붙여 넣은 공고의 비자와 TOPIK 조건', () => {
  assert.equal(postingWarnings('지원 가능: F-2, F 4\nTOPIK 5급 이상', lin).length, 2);
  assert.equal(postingWarnings('D-10 가능, TOPIK(한국어) 4급 이상', lin).length, 0);
  assert.equal(postingWarnings('모델 E-700, 3층 F-4동', lin).filter(w => w.includes('E-7')).length, 0);
  assert.equal(postingWarnings('TOPIK 6급 우대', lin).length, 0);
});
test('회사 경력이 있으면 경력직 공고를 막지 않고 기간과 분야를 물어보게 한다', () => {
  const m = match(job('ex09'), { ...lin, workYears: 2, topik: 6 }, DAY); assert.deepEqual(m.blocked, []); assert.ok(m.ask.some(a => a.includes('경력')));
});
test('확인한 지 7일이면 다시 확인 표시, 14일이면 추천에서 뺀다', () => {
  const at = day => { const m = match(job('ex01'), lin, day); return [m.recheck, m.blocked]; };
  assert.deepEqual(at('2027-01-03'), [false, []]); assert.deepEqual(at('2027-01-04'), [true, []]);
  assert.deepEqual(at('2027-01-10'), [true, []]); assert.deepEqual(at('2027-01-11'), [true, ['확인한 지 오래된 공고']]);
  assert.equal(at('2026-12-27')[0], true, '확인 날짜가 앞날');
  const r = recommend(jobs, lin, '2027-01-11'); assert.equal(r.fit, 0); assert.ok(r.near.every(m => !/확인한 지/.test(m.blocked[0])));
  assert.ok(recommend(jobs, lin, '2027-01-11', { recheck: 7, hide: Infinity }).fit > 0);
  assert.deepEqual(needCheck(jobs, DAY), []); const old = needCheck(jobs, '2027-01-04'); assert.ok(old.includes('ex01')); assert.ok(!old.includes('ex11'), '마감된 공고는 다시 확인하지 않는다');
});
test('공고 표를 바꾸면 다시 읽고, 못 쓰는 표면 전에 읽은 공고를 쓴다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobs-')), file = path.join(dir, 'jobs.csv'), logs = [], get = jobsFile(file, { log: m => logs.push(m) }), ids = () => get().map(j => j.id);
  let n = 0; const put = t => { fs.writeFileSync(file, t); fs.utimesSync(file, ++n, n); };
  try {
    assert.deepEqual(ids(), []);
    put(csv({})); assert.deepEqual(ids(), ['a1']); const same = get(); assert.equal(get(), same, '안 바뀌면 다시 읽지 않는다');
    put(csv({ 번호: 'a2' })); assert.deepEqual(ids(), ['a2']);
    put('망가진 표'); assert.deepEqual(ids(), ['a2']); assert.match(logs.at(-1), /계속 씁니다/);
    fs.rmSync(file); assert.deepEqual(ids(), ['a2']); const before = logs.length; get(); assert.equal(logs.length, before, '같은 오류를 되풀이해 적지 않는다');
    put(csv({ 번호: 'a3' })); assert.deepEqual(ids(), ['a3']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('경험에서 자동으로 더한 직무의 공고는 학생이 고른 직무의 공고 뒤에 온다', () => {
  const base = jobs[0], of = (id, category, more = {}) => ({ ...base, id, category, requiredLanguages: [], preferredLanguages: [], ...more });
  const list = [of('a', '사무·인사', { preferredLanguages: ['베트남어'] }), of('b', 'IT'), of('c', '사무·인사'), of('d', 'IT')], ids = s => { const r = recommend(list, s, DAY); return [...r.top, ...r.rest].map(m => m.job.id); };
  const s = { ...lin, languages: ['베트남어'], wantedJobs: ['IT', '사무·인사'] };
  assert.equal(ids(s)[0], 'a', '둘 다 직접 골랐으면 잘 맞는 순서 그대로');
  assert.deepEqual(ids({ ...s, autoJobs: ['사무·인사'] }), ['b', 'd', 'a', 'c']);
});
