/* 알바 안전 체크 · 1분 문자: 규칙만으로 0.1초에 확인한다. 서버·AI 호출 없음($0), 가입 없음.
   숫자·법령 출처 (2026-12-31 확인)
   - 2026년 최저임금 시간급 10,320원(월 2,156,880원, 주 40시간·월 209시간): 고용노동부 고시 제2025-47호(2025-08-05), 2026-01-01~12-31
     https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18144
   - 2027년 최저임금 시간급 10,700원(월 2,236,300원): 고용노동부 고시 제2026-60호(2026-08-05), 2027-01-01~12-31
     https://www.minimumwage.go.kr/customer/news/view.do?bultnId=4774
   - 유학생(D-2)·어학연수(D-4-1) 시간제취업: 법무부 유학(D-2) 심사 지침(2026-12 기준), 정부24 "유학생(D-2) 및 어학연수생(D-4-1) 시간제 취업 허가"
     https://www.gov.kr/portal/service/serviceInfo/PTR000050524
     D-2 주중 허용: 한국어 기준 충족 25시간(석·박사 30시간), 미충족 10시간(석·박사 15시간), 우대 30·35시간. 주말·공휴일·방학은 충족 시 제한 없음.
     D-4-1·D-4-7·D-2-8: 입국일(체류자격 받은 날)부터 6개월 후, 출석률 90% 이상. 확인서 서식상 주당 20시간 안팎, 최장 6개월·1곳.
   - D-10-1 구직 시간제취업 특례: 주중 25시간(사회통합프로그램 5단계 이상 30시간), 주말·공휴일 제한 없음(2025-10 개정), 허용 분야 제한
     https://www.visaskorea.com/ko-blog-d10-job-seeking-part-time-work/
   - 2026-10-30 법무부 보도자료: 유학생이 배달업·유흥업 등 취업 제한 분야에서 불법 취업하면 적발 횟수와 관계없이 원칙적으로 강제퇴거 또는 출국명령
     https://moj.go.kr/bbs/moj/182/611811/artclView.do
   - 상담 연락처: 김해외국인노동자지원센터 055-338-2727(베트남어), 고용노동부 1350, 출입국·외국인종합안내센터 1345
   숫자와 기준이 바뀌면 MIN_WAGE·VISAS만 고치면 된다. 공식 확인을 대신하지 않는 참고 안내다. */

/* 연도별 최저임금(시간급). 고용노동부 고시 원문 확인 값 */
export const MIN_WAGE = [
  { year: 2026, from: '2026-01-01', to: '2026-12-31', hourly: 10320, monthly: 2156880, notice: '제2025-47호' },
  { year: 2027, from: '2027-01-01', to: '2027-12-31', hourly: 10700, monthly: 2236300, notice: '제2026-60호' }
];
/* 그날 기준으로 적용되는 최저임금(한국 날짜). 범위 밖이면 가장 가까운 해 */
export function wageFor(day = new Date()) {
  const y = day.getFullYear();
  return MIN_WAGE.find(w => w.year === y) || [...MIN_WAGE].sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y))[0];
}

export const VISAS = [
  ['D-2', 'D-2 유학 (학위과정)'],
  ['D-4', 'D-4 어학연수 (D-4-1·D-4-7)'],
  ['D-10', 'D-10 구직 (D-10-1)'],
  ['F', 'F 비자 (거주·재외동포·영주·결혼이민 등)'],
  ['unknown', '모름 / 기타']
];
/* 비자별 시간제취업 안내. 화면에서 t()로 번역한다 */
export const VISA_INFO = {
  'D-2': [
    '입국 직후부터 시간제취업 허가를 신청할 수 있어요. 직전 학기 평균 C(2.0) 이상이어야 해요.',
    '주중 허용 시간: 한국어 기준을 채우면 25시간(석·박사 30시간), 못 채우면 10시간(석·박사 15시간). 주말·공휴일·방학은 기준을 채우면 제한이 없어요.',
    '한국어 기준은 학사 1~2학년 TOPIK 3급, 3~4학년·대학원 TOPIK 4급(또는 사회통합프로그램·세종학당 해당 단계)이에요.',
    '허가는 최장 1년, 근무지는 2곳까지예요. 허가를 받기 전에 출근하면 불법취업이에요.'
  ],
  'D-4': [
    '입국일(체류자격을 받은 날)부터 6개월이 지나야 신청할 수 있어요. 출석률 90% 이상이어야 해요.',
    '허용 시간은 확인서 서식상 주당 20시간 안팎이에요. 정확한 시간은 관할 출입국·외국인관서에 물어보세요.',
    '허가는 최장 6개월, 근무지는 1곳만 가능해요. 허가 전에 출근하면 불법취업이에요.'
  ],
  'D-10': [
    '구직(D-10) 비자는 일하려면 체류자격외 활동허가를 먼저 받아야 해요.',
    '국내 대학 전문학사 이상을 졸업하고 3년이 지나지 않았고, TOPIK 4급(또는 사회통합프로그램 4단계) 이상인 일반구직(D-10-1)만 시간제취업 특례가 돼요.',
    '주중 25시간(사회통합프로그램 5단계 이상은 30시간)까지, 주말·공휴일은 제한이 없어요. 허용 분야는 제조업·농업 등으로 제한돼요.'
  ],
  'F': [
    'F-2(거주)·F-5(영주)·F-6(결혼이민) 등은 원칙적으로 취업활동이 자유로워요.',
    'F-4(재외동포)는 일부 단순노무 업종이 제한될 수 있으니 일할 업종을 1345에 확인하세요.'
  ],
  'unknown': [
    '비자가 D-2·D-4·D-10·F 중 무엇인지 먼저 확인해 주세요. 출입국·외국인종합안내센터(1345)가 무료로 알려 줘요.',
    '시간제취업 허가 없이 일하면 나와 사장님 모두 처벌받고, 강제퇴거될 수 있어요.'
  ]
};
export const VISA_DISCLAIMER = '이 안내는 참고용이에요. 내 상황에 맞는지는 학교 유학생 담당자와 출입국·외국인종합안내센터(1345)에 꼭 확인하세요.';

/* 즉시 빨간 경고: 위험 키워드 */
const DANGER_RULES = [
  { id: 'passport', re: /여권\s*(사본\s*)?(보관|제출|압수|맡|맡겨|맡기|대신)|(보관|제출|압수|맡겨|맡기)[^.\n]{0,10}여권/,
    label: '여권 보관·제출 요구',
    why: '여권은 내 물건이에요. 회사나 브로커가 여권을 맡아 두라고 하면 거절하세요. 여권을 맡기는 것은 불법 취업이나 강제 노동의 신호일 수 있어요.' },
  { id: 'fee', re: /소개비|보증금|알선비|선불\s*(금|비)?|수수료|계약금|가입비|교육비|데모비/,
    label: '소개비·보증금 요구',
    why: '일을 소개해 준다며 돈을 먼저 내라고 하면 거절하세요. 정상적인 알바는 소개비나 보증금을 먼저 받지 않아요.' },
  { id: 'industry', re: /배달|라이더|퀵\s*서비스|대리\s*(운전|기사)|유흥|단란|노래방|접대|가라오케|룸\s*(싸롱|알바)|텐프로|비키니|도우미\s*알바/,
    label: '배달·대리·유흥 업종',
    why: '유학생(D-2·D-4)과 구직(D-10) 비자는 배달·라이더·대리운전·유흥업소 일이 허용되지 않아요. 2026년 10월 30일 법무부 발표에 따르면 이런 분야에서 일하다 걸리면 한 번이라도 원칙적으로 강제퇴거 또는 출국명령 조치예요.' },
  { id: 'novisa', re: /비자\s*(가\s*)?(필요\s*없|없이|없어도|없음|무관|불필요)|비자\s*없이\s*(일|근무|가능)|체류자격\s*없이|불법\s*체류/,
    label: '비자 없이 일할 수 있다는 공고',
    why: '"비자 필요 없음"은 거의 항상 불법이에요. 유학생·구직 비자는 시간제취업 허가(또는 체류자격외 활동허가)를 먼저 받아야 해요. 허가 없이 일하면 나와 사장님 모두 처벌받고, 나는 강제퇴거될 수 있어요.' },
  { id: 'cash', re: /당일\s*현금|현금\s*(만|으로|지급|정산|계산|드림|으로\s*드)|현금\s*드림|계좌\s*이체\s*(안|없)|세금\s*(없|안|신고\s*안)|신고\s*(안|없|하지)|미신고|4대\s*보험\s*(없|안|제외|미가입|X)|보험\s*없/,
    label: '현금 지급·신고 안 함',
    why: '현금으로만 주고 신고하지 않으면 월급을 안 주거나 다쳐도 보호받기 어려워요. 급여는 통장으로 받고, 근로계약서에 시급과 근무 시간을 꼭 적으세요.' },
  { id: 'report', re: /강제\s*퇴거|출국\s*명령|출입국\s*신고/,
    label: '신고·강제퇴거 위험 표현',
    why: '출입국 신고나 강제퇴거 이야기가 나오는 공고는 위험해요. 허가 없이 일하거나 허가 범위를 넘기면 실제로 강제퇴거·출국명령 대상이 될 수 있어요. 일하기 전에 1345에 꼭 확인하세요.' }
];

/* 노란 주의: 확인할 점 */
const CAUTION_RULES = [
  { id: 'probation', re: /수습/, label: '수습 기간',
    why: '수습이라는 이유로 최저임금의 90%까지만 줄 수 있는 것은 1년 이상 계약하고 수습 기간이 3개월 이내일 때뿐이에요. 그 밖에는 수습이어도 최저임금 전액을 받아야 해요.' },
  { id: 'meal', re: /식대|식비|밥\s*(값|제공|포함)|식사\s*(제공|값|포함)/, label: '식대 포함·제공',
    why: '식대를 포함해 시급을 준다는 말은 실제 시급이 최저임금보다 적어질 수 있어요. 현금으로 받는 시급만 따로 계산해 최저임금 이상인지 확인하세요.' },
  { id: 'weekly', re: /주휴/, label: '주휴수당',
    why: '한 주에 15시간 이상 일하면 일주일에 하루치 유급 휴일(주휴수당)을 받아야 해요. 급여명세서에 주휴수당이 따로 적혔는지 확인하세요.' },
  { id: 'contract', re: /(근로\s*)?계약서[^.\n]{0,8}(없|안\s*쓰|안\s*씀|미작성|나중|추후|생략)|(없|안\s*쓰|미작성)[^.\n]{0,8}계약서/, label: '근로계약서 미작성',
    why: '시급·근무 시간·휴게 시간·급여일이 적힌 근로계약서를 서면으로 받고 사본을 보관하세요. 계약서를 안 써 주면 월급을 못 받았을 때 증명하기 어려워요.' },
  { id: 'insurance', re: /4대\s*보험|산재\s*보험|고용\s*보험/, label: '4대보험',
    why: '4대보험 가입 여부를 사장님께 확인하세요. 산재보험과 고용보험은 대부분 가입 대상이고, 건강보험과 국민연금은 한 달 동안 일한 시간에 따라 달라질 수 있어요.' },
  { id: 'night', re: /야간|심야|초과\s*근무|연장\s*근무|잔업|새벽|밤\s*(10|11|12)\s*시|밤늦게/, label: '야간·초과근무',
    why: '5인 이상 사업장은 야간(밤 10시~아침 6시)이나 연장 근무에 시급의 50%를 더 줘야 해요. 또 유학생 비자는 주중 허용 시간을 넘기면 불법이니 근무 시간을 먼저 확인하세요.' }
];
const NOWAGE = { id: 'nowage', label: '시급이 적혀 있지 않음', why: '공고에 시급이 없으면 사장님께 시급을 꼭 물어보고, 근로계약서에 적어 달라고 하세요.' };

/* 상담 연락처. 화면에서 번역하는 이름·설명과 숫자 */
export const CONTACTS = [
  { name: '김해외국인노동자지원센터', tel: '055-338-2727', note: '베트남어 상담 가능' },
  { name: '고용노동부 상담센터', tel: '1350', note: '임금체불·최저임금 상담' },
  { name: '출입국·외국인종합안내센터', tel: '1345', note: '비자·시간제취업 상담' }
];

/* 원클릭 예시 2개. 공고는 실제처럼 한국어로 적는다(규칙 엔진이 한국어 공고문을 읽는다) */
export const EXAMPLES = {
  safe: '김해 카페 알바 · 시급 11,000원\n주 3일 (월·수·금) 오후 2시~6시 · 주 12시간\n음료 만들기와 홀 정리\n출퇴근 도보 10분\n시간제취업 허가를 받은 뒤 출근',
  danger: '김해 배달 라이더 알바 · 시급 12,000원 · 당일 현금 지급\n비자 필요 없음 · 여권 사본 보관 · 소개비 20만 원\n단란주점·노래방 보조 · 수습 3일 무급 · 신고 안 함'
};

/* ---------- 읽기 도우미 ---------- */
const cleanNum = s => Number(String(s).replace(/,/g, ''));
/* 공고 글에서 시급 읽기: "시급 11,000원", "시간당 1.1만원", "11,000원/시간" */
export function parseWage(text) {
  const s = String(text || '');
  let m = s.match(/(?:시급|시간당)\s*(?:은|는)?\s*([0-9]+(?:\.[0-9]+)?)\s*만\s*원?/);
  if (m) return Math.round(Number(m[1]) * 10000);
  m = s.match(/(?:시급|시간당)\s*(?:은|는)?\s*([0-9][0-9,]{2,})\s*원?/);
  if (m) { const v = cleanNum(m[1]); if (v >= 1000) return v; }
  m = s.match(/([0-9][0-9,]{2,})\s*원\s*(?:\/|per|씩)?\s*(?:시간|시|hr)/i);
  if (m) { const v = cleanNum(m[1]); if (v >= 1000) return v; }
  return null;
}
/* 공고 글에서 주당 근무 시간 읽기: "주 12시간", "하루 4시간 주 3일" */
export function parseHours(text) {
  const s = String(text || '');
  const m = s.match(/주\s*([0-9]{1,2})\s*시간/);
  if (m) return Number(m[1]);
  const h = s.match(/하루\s*([0-9]{1,2})\s*시간/), d = s.match(/주\s*([0-9])\s*일/);
  if (h && d) return Number(h[1]) * Number(d[1]);
  return null;
}
const numOf = v => { const n = Number(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };

/* ---------- 안전 체크 ---------- */
export function checkAlba(alba, now = new Date()) {
  const text = String(alba?.text || '').trim();
  if (!text) return null;
  const visaKey = VISA_INFO[alba?.visa] ? alba.visa : 'unknown';
  const cur = wageFor(now), next = MIN_WAGE.find(w => w.year === cur.year + 1) || null;
  const textWage = parseWage(text), userWage = numOf(alba?.wage);
  const hourly = textWage ?? userWage;
  const hours = parseHours(text) ?? numOf(alba?.hours);

  const dangers = DANGER_RULES.filter(r => r.re.test(text)).map(({ id, label, why }) => ({ id, label, why }));
  const cautions = CAUTION_RULES.filter(r => {
    if (!r.re.test(text)) return false;
    /* "4대보험 가입"처럼 잘 챙겨 준다는 뜻이 분명하면 주의로 세지 않는다 */
    if (r.id === 'insurance' && /(가입|가능|제공|됨|적용)/.test(text) && !/(없|안\s*되|제외|미가입|불가)/.test(text)) return false;
    return true;
  }).map(({ id, label, why }) => ({ id, label, why }));
  if (hours != null && hours >= 15 && !cautions.some(c => c.id === 'weekly')) {
    const w = CAUTION_RULES.find(r => r.id === 'weekly');
    cautions.push({ id: w.id, label: w.label, why: w.why });
  }

  let wageStatus = 'none';
  if (hourly != null) {
    if (hourly < cur.hourly) wageStatus = 'low';
    else if (next && hourly < next.hourly) wageStatus = 'low_next';
    else wageStatus = 'ok';
  } else cautions.push({ ...NOWAGE });

  const level = dangers.length || wageStatus === 'low' ? 'danger' : cautions.length || wageStatus === 'low_next' ? 'caution' : 'safe';
  return {
    level, dangers, cautions,
    hours,
    wage: { hourly, status: wageStatus, current: cur, next, from: textWage != null ? 'text' : userWage != null ? 'input' : 'none' },
    visa: { key: visaKey, title: VISAS.find(([k]) => k === visaKey)?.[1] || visaKey, lines: VISA_INFO[visaKey] || VISA_INFO.unknown }
  };
}

/* ---------- 사장님께 보낼 한국어 문자 3줄 ---------- */
/* 줄마다 조각(한국어 문구 키 + 바꿔 끼울 값). 화면은 tr(ui, key)로 같은 뜻을 모국어로 보여 준다.
   입력한 이름·비자·가능 시간만 쓰고, 없는 것은 지어내지 않는다 */
export function fill(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? String(vars[k]) : ''));
}
export function makeLetter(alba) {
  const name = String(alba?.name || '').trim().slice(0, 40);
  const visa = ['D-2', 'D-4', 'D-10', 'F'].includes(alba?.visa) ? alba.visa : '';
  const days = String(alba?.days || '').trim().slice(0, 60);
  const l1 = name
    ? { key: '안녕하세요. {name}이라고 합니다. 올려 주신 아르바이트 공고를 보고 연락드렸습니다.', vars: { name } }
    : { key: '안녕하세요. 올려 주신 아르바이트 공고를 보고 연락드렸습니다.', vars: {} };
  const l2a = ['D-2', 'D-4', 'D-10'].includes(visa)
    ? { key: '저는 {visa} 비자이고, 시간제취업 허가를 받은 뒤 근무할 수 있어요.', vars: { visa } }
    : visa === 'F'
      ? { key: '저는 {visa} 비자로 근무할 수 있어요.', vars: { visa } }
      : { key: '제 비자 종류와 근무 가능 여부를 먼저 확인한 뒤 다시 말씀드리겠습니다.', vars: {} };
  const l2b = days ? { key: '가능한 시간은 {days}입니다.', vars: { days } } : { key: '가능한 시간은 조정할 수 있어요.', vars: {} };
  const l3 = { key: '시급과 근무 시간, 근로계약서 내용을 미리 알려 주시면 감사하겠습니다. 면접도 참석할 수 있습니다. 감사합니다.', vars: {} };
  return [[l1], [l2a, l2b], [l3]];
}

/* 화면에서 t()로 찾는 동적 문구 키. check:text가 4개 언어 모두 있는지 확인한다 */
export const KEYS = [
  ...VISAS.map(([, title]) => title), ...Object.values(VISA_INFO).flat(), VISA_DISCLAIMER,
  ...DANGER_RULES.flatMap(r => [r.label, r.why]), ...CAUTION_RULES.flatMap(r => [r.label, r.why]), NOWAGE.label, NOWAGE.why,
  ...CONTACTS.flatMap(c => [c.name, c.note]),
  ...makeLetter({}).flat().map(p => p.key),
  ...makeLetter({ name: 'A' }).flat().map(p => p.key),
  ...makeLetter({ visa: 'D-2' }).flat().map(p => p.key),
  ...makeLetter({ visa: 'F' }).flat().map(p => p.key),
  ...makeLetter({ days: 'A' }).flat().map(p => p.key)
];
