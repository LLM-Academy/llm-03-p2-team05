import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadJobs, match, recommend, COLUMNS, NATIONALITY_ONLY, parseCSV } from '../src/jobs.js';
import { exampleJobs, students, DAY } from './helper.js';

const students3 = students.map(s => s.student);
const csv = (...rows) => COLUMNS.join(',') + '\n' + rows.map(row => COLUMNS.map(c => `"${{ 번호: 'n1', 회사: '가상', 직무: '사무', '직무 분야': '사무·인사', 경력: '신입', '원문 링크': 'https://example.com', '확인 날짜': DAY, ...row }[c] || ''}"`).join(',')).join('\n');

test('비자 칸의 "국적 제한"은 오류 없이 읽고, 비자 목록은 비운다', () => {
  const { jobs, problems } = loadJobs(csv({ 비자: NATIONALITY_ONLY }));
  assert.deepEqual(problems, []);
  assert.equal(jobs[0].koreanOnly, true);
  assert.deepEqual(jobs[0].visas, []);
  assert.ok(!('koreanOnly' in loadJobs(csv({ 비자: 'D-10' })).jobs[0]), '국적 제한이 아닌 공고의 응답 모양은 그대로다');
});

test('"국적 제한"을 다른 비자와 섞어 적으면 그 줄을 빼고 알려 준다', () => {
  const { jobs, problems } = loadJobs(csv({ 비자: 'D-10, 국적 제한' }));
  assert.equal(jobs.length, 0);
  assert.match(problems[0], /혼자 적습니다/);
});

test('국적 제한 공고는 어느 학생에게도 추천하지 않고, "조금만 더" 목록에도 넣지 않는다', () => {
  const extra = loadJobs(csv({ 번호: 'kr1', 비자: NATIONALITY_ONLY, '직무 분야': '마케팅' })).jobs;
  const all = [...exampleJobs().jobs, ...extra];
  for (const s of students3) {
    const m = match(extra[0], { ...s, wantedJobs: ['마케팅'] }, DAY);
    assert.ok(m.blocked.includes('대한민국 국적자만 지원 가능'));
    assert.ok(!m.ask.some(a => /비자/.test(a)), '비자를 묻는 질문을 만들지 않는다');
    const r = recommend(all, { ...s, wantedJobs: ['마케팅'] }, DAY);
    assert.ok(!r.top.some(x => x.job.id === 'kr1'));
    assert.ok(!r.near.some(x => x.job.id === 'kr1'));
  }
});

test('검토표에서 국적 제한으로 표시한 6건은 원문 근거와 함께 지원 불가로 적혀 있다', () => {
  const [head, ...rows] = parseCSV(fs.readFileSync(new URL('../data/jobs.draft.review.csv', import.meta.url), 'utf8'));
  const col = n => head.indexOf(n), ids = ['moef-308140', 'moef-308139', 'moef-308138', 'moef-308136', 'moef-308092', 'moef-302097'];
  for (const id of ids) {
    const mine = rows.filter(r => r[0] === id);
    assert.ok(mine.some(r => r[col('항목')] === '비자' && r[col('값')] === NATIONALITY_ONLY && r[col('상태')] === '확인' && /국적/.test(r[col('근거')])), id);
    assert.ok(mine.some(r => r[col('항목')] === '외국인 지원' && r[col('값')] === '지원 불가'), id);
  }
  const marked = new Set(rows.filter(r => r[col('값')] === NATIONALITY_ONLY).map(r => r[0]));
  assert.deepEqual([...marked].sort(), [...ids].sort(), '다른 공고는 국적 제한으로 짐작해 적지 않는다');
});
