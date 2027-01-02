/* 이력서: 기간을 가진 문장을 빼도 기간이 남고, 모국어로 적은 전공은 한국어로 들어간다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBundle, fileTitle, holdPeriod, notKorean, resumeRows, resumeText, wordOf } from '../src/docRender.js';
import { formFields } from '../src/formFields.js';

const s = (ko, section, period, more = {}) => ({ ko, section, period, status: 'ok', refs: [], ...more });
test('뺀 문장의 기간은 같은 묶음에서 쓰는 첫 문장으로 옮긴다', () => {
  const of = list => holdPeriod(list).map(x => x.period);
  assert.deepEqual(of([s('a', '카페', '8개월', { keep: false }), s('b', '카페', ''), s('c', '식당', '')]), ['', '8개월', '']);
  assert.deepEqual(of([s('a', '카페', '8개월'), s('b', '카페', '')]), ['8개월', '']);
  assert.deepEqual(of([s('a', '카페', '8개월', { keep: false }), s('b', '카페', '3개월')]), ['8개월', '3개월'], '학생이 적은 기간을 덮지 않는다');
  assert.deepEqual(of([s('a', '카페', '8개월', { status: 'bad' })]), ['8개월'], '쓰는 문장이 없으면 그대로 둔다');
});
const S = { job: null, name: '', phone: '', email: '', visa: 'D-2', school: '', major: 'Quản trị kinh doanh', degree: '4년제 졸업 예정', topik: 4, kiip: 0, langs: [], cert: '', years: 0, sources: {}, sents: [], port: [], qs: null, res: [s('a', '카페', '')], words: { major: { of: 'Quản trị kinh doanh', ko: '경영학' } }, resumeProfile: [{ label: '학력', value: '경영학 · 4년제 졸업 예정' }] };
const degree = x => resumeRows(x).find(([k]) => k === '학력')[1], field = x => formFields(x).flatMap(g => g.fields).find(f => f.label === '전공').value;
test('한국어로 바꾼 전공이 이력서, 복사 글, 칸 채우기에 모두 들어간다', () => {
  for (const x of [S, { ...S, resumeProfile: null }]) assert.deepEqual([degree(x), field(x), buildBundle(x, null).resume.profile.degree], ['경영학 · 4년제 졸업 예정', '경영학', '경영학 · 4년제 졸업 예정']);
  assert.ok(!resumeText(S).includes('Quản'));
  const mine = { ...S, words: { major: { of: S.major, ko: '국제경영학' } } }; assert.match(degree(mine), /^국제경영학/, '학생이 고친 말을 쓴다');
  assert.equal(wordOf({ ...S, major: 'Marketing' }, 'major'), 'Marketing', '전공을 바꾸면 옛 번역을 쓰지 않는다');
  assert.equal(wordOf({ major: '무역학' }, 'major'), '무역학', '예전에 저장한 상태에는 words가 없다');
});
test('한글이 없는 글만 알려 준다', () => assert.deepEqual(['5 tháng', '2026.3 - 2026.7', '5개월', '', undefined].map(notKorean), [true, false, false, false, false]));
test('PDF 파일 이름은 서류마다 다르고 쓸 수 없는 글자를 뺀다', () => {
  const x = { ...S, name: '응우옌 테스트', job: { company: '(주)가상/회사' } };
  assert.deepEqual(['letter', 'resume', 'portfolio'].map(tab => fileTitle({ ...x, tab })), ['자기소개서_응우옌 테스트_(주)가상 회사', '이력서_응우옌 테스트_(주)가상 회사', '포트폴리오_응우옌 테스트_(주)가상 회사']);
  assert.equal(fileTitle({ ...S, tab: 'resume' }), '이력서');
});
