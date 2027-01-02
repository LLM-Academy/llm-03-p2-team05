/* 지원서 칸 채우기: 채용 사이트의 온라인 지원서나 회사 양식은 칸이 나뉘어 있다.
   이미 만든 이력서와 자기소개서를 그 칸 모양대로 나눠 준다. 새 글을 쓰지 않고 AI도 부르지 않는다.
   화면과 저장소를 부르지 않는 순수한 함수만 둔다(test/form.test.mjs가 그대로 부른다) */
import { buildBundle, koreanLevel, wordOf } from './docRender.js';

/* 공고에 적힌 '제출 서류'로 내는 방식을 가른다. 적힌 말만 보고, 모르면 none으로 둔다.
   form: 회사가 정한 양식, online: 사이트의 온라인 지원서, file: 파일로 내기 */
export const saidDocs = S => String(S.job?.documents || (S.job ? '' : (/제출\s*서류[:：]?\s*(.+)/.exec(S.text || '') || [])[1]) || '').replace(/^안 적혀 있음$/, '').trim();
export function applyWay(docs) {
  const s = String(docs || '');
  if (/(자사|회사|전용|지정|소정|첨부(된)?)\s*(이력서|지원서)?\s*양식|(입사|참가)\s*지원서/.test(s) && !/온라인\s*(입사\s*)?지원서/.test(s)) return 'form';
  if (/온라인|구글\s*폼|홈페이지|회원\s*가입/.test(s)) return 'online';
  if (/이력서|자기소개서|포트폴리오|경력기술서|이메일|\bCV\b/i.test(s)) return 'file';
  return 'none';
}
export const WAY = {
  online: '이 공고는 온라인 지원서로 받아요. 채용 사이트를 옆에 열고 칸마다 복사해서 붙여 넣으세요.',
  form: '이 회사는 정해진 양식이 있어요. 원래 공고에서 양식을 받아 칸마다 옮겨 적으세요.',
  file: '이 공고는 서류 파일을 받아요. PDF로 내면 돼요. 사이트에 입력하는 칸이 있으면 아래에서 복사하세요.',
  none: '이 공고에는 내는 방법이 적혀 있지 않아요. 원래 공고에서 먼저 확인하세요.'
};

/* 한국 지원서에서 자주 쓰는 칸 이름: [설명, 사이트에서 같은 칸을 부르는 다른 이름].
   다른 이름은 학생이 사이트에서 그대로 찾아야 하므로 번역하지 않고 한국어로 보여 준다 */
const HELP = {
  '이름': ['외국인등록증에 적힌 이름과 똑같이 쓰세요.', '성명'],
  '비자': ['지금 가진 비자 종류를 고르세요.', '체류자격'],
  '학력 구분': ['사이트에서 뜻이 같은 말을 고르세요.', '최종 학력'],
  '졸업 상태': ['아직 학교에 다니면 재학 중이나 졸업 예정이라는 뜻의 말을 고르세요.', '재학 · 졸업 예정 · 졸업'],
  '근무처·활동 이름': ['일한 곳이나 활동한 곳의 이름이에요.', '회사명 · 기관명'],
  '기간': ['시작한 달과 끝난 달을 따로 고르는 사이트가 많아요. 정확한 달을 확인하세요.', '근무 기간 · 재직 기간'],
  '담당 업무': ['그곳에서 한 일을 쓰는 칸이에요.', '주요 업무 · 업무 내용'],
  '한국어 시험': ['시험 이름과 급수를 고르세요.', '어학 · 어학 시험'],
  '외국어': ['언어마다 하나씩 더하고, 수준은 직접 고르세요.', '외국어 능력'],
  '지원 동기': ['이 회사와 이 일에 왜 지원하는지 쓰는 칸이에요.', ''],
  '직무 관련 경험': ['이 일과 이어지는 경험을 쓰는 칸이에요.', '직무 역량 · 경험 사항'],
  '입사 후 포부': ['회사에 들어가서 무엇을 할지 쓰는 칸이에요.', '입사 후 계획']
};
/* 우리가 모르거나 대신 정할 수 없는 칸: [이름, 설명, 사이트에서 자주 보이는 선택지]. 답은 학생이 정한다 */
export const OTHERS = [
  ['신입·경력', '회사에서 정식으로 일한 적이 없으면 보통 앞의 것을 골라요. 아르바이트는 보통 회사 경력으로 세지 않아요.', '신입 · 경력'],
  ['학점', '내 평균 점수와 만점을 같이 적어요. 만점은 학교마다 달라서 성적증명서를 보고 적으세요.', '4.5 만점 · 4.3 만점'],
  ['병역', '한국 군대에 다녀왔는지 묻는 칸이에요. 한국 국적이 없으면 보통 나와 상관없다는 뜻의 말을 골라요.', '해당 없음 · 비대상'],
  ['보훈', '한국의 국가유공자나 그 가족인지 묻는 칸이에요. 아니면 대상이 아니라는 뜻의 말을 골라요.', '비대상'],
  ['희망 연봉', '1년에 받고 싶은 돈이에요. 정하지 못했으면 회사 기준에 따른다는 말을 고를 수 있는 곳도 있어요.', '회사 내규에 따름 · 면접 후 결정'],
  ['입사 가능일', '일을 시작할 수 있는 날이에요. 졸업일과 비자가 나오는 날을 생각해서 적으세요.', '']
];
export const GROUPS = ['기본 정보', '학력', '경력·활동', '언어·자격', '자기소개서'];
/* 번역이 빠지지 않았는지 text/check.js가 본다 */
export const KEYS = [...Object.values(WAY), ...Object.keys(HELP), ...Object.values(HELP).map(x => x[0]), ...OTHERS.flatMap(x => x.slice(0, 2)), ...GROUPS, '연락처', '이메일', '국적', '학교', '전공', '자격증, 쓸 수 있는 도구'];

export const size = v => [...String(v || '')].length;
const DEGREE = { '4년제': '대학교(4년)', '전문학사': '대학(2,3년)', '석사': '대학원' };
function degreeOf(v) {
  const s = String(v || ''), k = Object.keys(DEGREE).find(x => s.startsWith(x));
  return { kind: k ? DEGREE[k] : '', state: /졸업 예정/.test(s) ? '졸업 예정' : /졸업/.test(s) ? '졸업' : '' };
}

/* 묶음마다 칸을 돌려준다. 값이 없는 칸은 빼고, 기간만 비었다고 알린다(이력서 화면에서 적을 수 있다) */
export function formFields(S) {
  const b = buildBundle(S, null), deg = degreeOf(S.degree), out = [];
  const field = (label, value, more = {}) => ({ label, value: String(value || '').trim(), help: HELP[label]?.[0] || '', also: HELP[label]?.[1] || '', ...more });
  const pick = (label, value) => field(label, value, { pick: true });
  const add = (group, title, fields) => { const list = fields.filter(f => f.value || f.empty); if (list.length) out.push({ group, title, fields: list.map((f, i) => ({ ...f, id: out.length + '-' + i })) }); };
  add('기본 정보', '', [field('이름', S.name), field('연락처', S.phone), field('이메일', S.email), pick('국적', S.nationality), pick('비자', S.visa)]);
  add('학력', '', [field('학교', S.school), field('전공', wordOf(S, 'major')), pick('학력 구분', deg.kind), pick('졸업 상태', deg.state)]);
  for (const x of b.resume.experiences) add('경력·활동', x.title, [
    field('근무처·활동 이름', x.title), field('기간', x.period, { empty: !x.period }),
    field('담당 업무', x.highlights.map(h => '- ' + h).join('\n'), { count: true })
  ]);
  add('언어·자격', '', [pick('한국어 시험', S.topik || S.kiip ? koreanLevel(S).replace(/^TOPIK 없음, /, '') : ''), pick('외국어', (S.langs || []).join(', ')), field('자격증, 쓸 수 있는 도구', wordOf(S, 'cert'))]);
  /* 회사 문항이 있으면 문항마다 한 칸. 글자 수는 서류 화면의 문항 표시와 같게 센다 */
  const used = s => s.keep ?? s.status === 'ok';
  add('자기소개서', '', S.qs
    ? S.qs.map(q => field(q.text, S.sents.filter(s => s.section === q.section && used(s)).map(s => s.ko).join(' '), { own: true, count: true, limit: q.limit || null, help: '', also: '' }))
    : b.coverLetter.sections.map(x => field(x.heading, x.paragraphs.join('\n\n'), { own: !HELP[x.heading], count: true })));
  return out;
}
