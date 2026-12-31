/* 지원서 칸 채우기: 공고의 제출 방식을 가르고, 이미 만든 서류를 칸으로 나눈다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWay, formFields, saidDocs, size } from '../src/formFields.js';

test('공고에 적힌 말로 내는 방식을 가른다', () => {
  const say = {
    online: ['사람인 온라인 이력서', '사람인 온라인 이력서, 경력 포트폴리오 첨부', '잡플로이 회원가입 후 이력서 등록·온라인 지원', '온라인 지원서 (구글폼 작성)', '자기소개서 등 온라인 입사지원서 홈페이지 참고'],
    form: ['이력서(자사 이력서 양식)', '이력서(자사 양식)', '이력서(필수), 자기소개서(필수), 포트폴리오(선택) (이력서는 공고에 첨부된 양식 사용, 이메일 지원)', '참가지원서, 자기소개서, 개인정보 수집·이용동의서 (공고 첨부 양식)'],
    file: ['이력서, 자기소개서', '이력서(자유 양식)', '이력서 (이메일 지원)', '이력서(CV, 얼굴 사진 포함), 자기소개서(필수), 포트폴리오(선택)'],
    none: ['', null, '공고문 참조']
  };
  for (const [way, list] of Object.entries(say)) for (const d of list) assert.equal(applyWay(d), way, String(d));
  assert.equal(saidDocs({ job: { documents: '안 적혀 있음' } }), '');
  assert.equal(saidDocs({ job: null, text: '회사\n제출 서류: 온라인 이력서\n마감' }), '온라인 이력서');
});

const base = { job: { company: '가상회사', title: '사무원' }, name: 'NGUYEN AN', phone: '', email: '', nationality: '베트남', visa: 'D-10', school: '가상대학교', major: '경영학', degree: '4년제 졸업 예정', topik: 4, kiip: 0, langs: ['베트남어', '영어'], cert: '', years: 0, sources: {}, port: [], qs: null,
  sents: [{ section: '지원 동기', ko: '지원했습니다.', status: 'ok', refs: [] }, { section: '관련 경험', ko: '확인 전입니다.', status: 'ask', refs: [] }],
  res: [{ section: '카페', ko: '주문을 받았습니다.', status: 'ok', refs: [], period: '' }, { section: '카페', ko: '없는 일입니다.', status: 'bad', refs: [] }] };
const all = S => formFields(S).flatMap(g => g.fields), one = (S, label) => all(S).find(f => f.label === label);

test('있는 값만 칸으로 나누고 고르는 칸을 구분한다', () => {
  const S = base;
  assert.equal(one(S, '이름').value, 'NGUYEN AN');
  assert.equal(one(S, '연락처'), undefined, '빈 값은 칸을 만들지 않는다');
  assert.deepEqual([one(S, '학력 구분').value, one(S, '졸업 상태').value, one(S, '학력 구분').pick], ['대학교(4년)', '졸업 예정', true]);
  assert.equal(one(S, '한국어 시험').value, 'TOPIK 4급');
  assert.equal(one({ ...S, topik: 0, kiip: 2 }, '한국어 시험').value, '사회통합프로그램 2단계');
  assert.equal(one({ ...S, topik: 0 }, '한국어 시험'), undefined);
  assert.equal(one({ ...S, degree: '석사 이상' }, '졸업 상태'), undefined, '모르는 상태는 지어내지 않는다');
  const ids = all(S).map(f => f.id); assert.equal(new Set(ids).size, ids.length);
});

test('확인하지 않은 문장과 근거 없는 문장은 칸에 넣지 않는다', () => {
  assert.equal(one(base, '담당 업무').value, '- 주문을 받았습니다.');
  assert.equal(one(base, '기간').empty, true);
  assert.equal(one(base, '직무 관련 경험'), undefined);
  const kept = { ...base, sents: base.sents.map(s => ({ ...s, keep: true })) };
  assert.equal(one(kept, '직무 관련 경험').value, '확인 전입니다.');
});

test('회사 문항은 문항마다 한 칸이고 글자 수 제한을 함께 준다', () => {
  const S = { ...base, qs: [{ section: '문항 1', text: '지원한 이유를 쓰세요', limit: 500 }, { section: '문항 2', text: '아직 답이 없는 문항', limit: null }], sents: [{ section: '문항 1', ko: '첫 문장.', status: 'ok', refs: [] }, { section: '문항 1', ko: '둘째 문장.', status: 'ok', refs: [] }] };
  const f = one(S, '지원한 이유를 쓰세요');
  assert.deepEqual([f.value, f.limit, size(f.value)], ['첫 문장. 둘째 문장.', 500, 12]);
  assert.equal(one(S, '아직 답이 없는 문항'), undefined);
});
