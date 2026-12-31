import test from 'node:test';
import assert from 'node:assert/strict';
import { matchText } from '../src/matchText.js';
import { tr } from '../src/text/index.js';
import { jobsFile, match, recommend } from '../../backend/src/jobs.js';
import { readdirSync } from 'node:fs';

const vi = s => matchText(s, k => tr('vi', k));

test('서버가 준 말을 화면 언어로 옮긴다', () => {
  assert.equal(vi('우대 국적: 베트남'), 'Ưu tiên quốc tịch của bạn: Việt Nam');
  assert.equal(vi('TOPIK 4급 또는 사회통합프로그램 4단계 조건에 맞음'), 'Đạt điều kiện TOPIK 4 hoặc KIIP cấp 4');
  assert.equal(vi('졸업한 뒤 E-7 비자 변경을 지원하나요?'), 'Sau khi tốt nghiệp, công ty có hỗ trợ đổi sang visa E-7 không?');
  assert.equal(vi('처음 보는 말'), null);
});

test('실제 공고와 여러 조건에서 나오는 말에 빠진 틀이 없고, 따옴표 밖에 한국어가 남지 않는다', () => {
  const dir = new URL('../../backend/data/', import.meta.url), file = readdirSync(dir).filter(f => /^real-busan-jobs-.*\.csv$/.test(f)).sort().at(-1);
  const jobs = jobsFile(new URL(file, dir), { log() {} })(), seen = new Set(), left = [];
  for (const visa of ['D-2', 'D-10', 'E-7', 'F-4']) for (const topik of [0, 2, 4, 6]) for (const degree of ['전문학사 졸업 예정', '4년제 졸업 예정', '석사 이상']) for (const nationality of ['베트남', '중국', '']) for (const workYears of [0, 3]) {
    const s = { visa, topik, kiip: 0, degree, nationality, workYears, major: 'Marketing', languages: ['베트남어', '중국어', '영어'].slice(0, topik ? 1 : 3), wantedJobs: ['마케팅', '사무·인사', '판매·상담', '통역', 'IT', '생산', '교육', '기술·설계'] };
    for (const j of jobs) { const m = match(j, s, '2026-12-31'); for (const x of [...m.good, ...m.lacking, ...m.ask]) seen.add(x); }
    for (const m of recommend(jobs, s, '2026-12-31').near) seen.add(m.blocked[0]);
  }
  for (const x of seen) { const v = vi(x); if (!v || /[가-힣]/.test(v.replace(/".*"/g, ''))) left.push(x + ' → ' + v); }
  assert.ok(seen.size > 15, '문장 ' + seen.size + '개');
  assert.deepEqual(left, []);
});
