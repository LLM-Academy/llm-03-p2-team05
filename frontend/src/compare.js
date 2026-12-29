/* 두 공고 비교(#compare)와 시작 화면 미리보기의 계산.
   서버를 더 부르지 않고, 이미 받은 추천(rec.jobs)과 학생이 확인한 경험(facts)만 쓴다.
   경험 순위 = ① 공고의 직무 낱말(분야별 낱말 목록 + 공고 제목·업무 문구·언어 조건)이 내 경험 문장에 겹친 수(최대 3개, 하나에 2점)
             + ② 서버가 '내 경험과 이어지는 점'의 근거로 쓴 경험(link.refs)에 2점.
   합격 가능성이나 AI 점수가 아니다. 화면은 이 규칙을 그대로 안내한다. */

/* 직무 분야별 '직무 낱말'. 공고 분야(options.categories)와 같은 이름을 쓴다 */
export const TRACK_WORDS = {
  '마케팅': ['홍보', '콘텐츠', '인스타그램', '페이스북', 'SNS', '광고', '게시물', '브랜드', '캠페인', '홍보물', '포스터', '영상', '사진', '블로그', '리뷰', '기획', '시장', '제품', '소개', '판로'],
  '사무·인사': ['서류', '엑셀', '문서', '정리', '일정', '이메일', '행정', '접수', '전화', '회의', '자료', '보고서', '데이터', '번역', '통역', '예약'],
  '판매·상담': ['고객', '손님', '주문', '계산', '매장', '카페', '안내', '응대', '상품', '판매', '문의', '답변', '질문', '친절', '메뉴', '음식', '편의점', '마트', '계산대', '서빙', '진열', '재고'],
  '통역': ['통역', '번역', '관광', '안내', '외국인', '중국어', '베트남어', '영어', '일정', '숙소', '투어'],
  'IT': ['개발', '코딩', '사이트', '웹', '프로그램', '앱', '파이썬', '자바스크립트', '데이터', '서버', '깃', '깃허브', 'HTML', 'CSS', '디자인', '피그마', '컴퓨터', '버그', '화면'],
  '기술·설계': ['도면', 'CAD', '설계', '기계', '부품', '제도', '치수'],
  '생산': ['검사', '포장', '조립', '공장', '생산', '부품', '품질', '측정', '설비'],
  '교육': ['수업', '학생', '가르치', '과외', '설명', '교육', '멘토', '스터디']
};

/* 조사·어미를 떼어 같은 낱말로 본다 (ui.jsx의 Marked와 같은 결) */
const TAIL = /(을|를|이|가|은|는|에서|에게|으로|로|의|와|과|도|만|들|합니다|했습니다|됩니다|습니다|하는|하고|하며|해서|하기|한다|한|할|된|되는|해|했)$/u;
export const stem = w => { let x = String(w).toLowerCase(); for (let i = 0; i < 2 && TAIL.test(x); i++) x = x.replace(TAIL, ''); return x; };
const words = text => (String(text || '').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).map(stem).filter(w => w.length >= 2);
const STOP = new Set(['신입', '경력', '무관', '정규직', '계약직', '위한', '대한', '통한', '통해', '있는', '있다', '하는', '합니다']);

/* 공고 하나가 원하는 말: 분야 낱말 + 제목·업무 문구·언어 조건에서 뽑은 낱말 */
export function jobWords(job) {
  const lexicon = TRACK_WORDS[job.category] || [];
  const text = [job.title, job.duties, job.category, ...(job.requiredLanguages || []), ...(job.preferredLanguages || [])].join(' ');
  const extra = [...new Set(words(text))].filter(w => !STOP.has(w) && !lexicon.some(k => k.length >= 2 && (k.toLowerCase().includes(w) || w.includes(k.toLowerCase()))));
  return { lexicon, extra };
}

/* 경험 하나와 공고 하나가 겹치는 낱말 */
export function matchExperience(fact, job) {
  const hay = [fact.ko, fact.quote, fact.native].join(' ').toLowerCase();
  const mine = new Set(words([fact.ko, fact.quote, fact.native].join(' ')));
  const { lexicon, extra } = jobWords(job);
  const terms = [];
  for (const w of lexicon) if (hay.includes(w.toLowerCase())) terms.push(w);
  for (const w of extra) if (!terms.some(x => x.toLowerCase() === w || x.toLowerCase().includes(w) || w.includes(x.toLowerCase())) && (mine.has(w) || hay.includes(w))) terms.push(w);
  return terms;
}

/* 이 공고에서의 내 경험 순위. 겹치는 말도 '이어지는 점' 근거도 없는 경험은 순위에 넣지 않는다(rank 0) */
export function rankExperiences(facts, m) {
  const refs = new Set(m?.link?.refs || []);
  const list = (facts || []).map((f, i) => {
    const terms = matchExperience(f, m.job), link = refs.has(f.id);
    return { id: f.id, fact: f, terms, link, score: Math.min(terms.length, 3) * 2 + (link ? 2 : 0), i, rank: 0 };
  }).sort((a, b) => b.score - a.score || a.i - b.i);
  let rank = 0;
  for (const x of list) if (x.score > 0) x.rank = ++rank;
  return list;
}

/* 이 공고의 순위를 다른 공고 순위와 맞대어 배지를 만든다: 오르면 up, 내리면 down, 새로 들어오면 new */
export function shiftOf(thisRank, otherRank) {
  if (!thisRank) return null;
  if (!otherRank) return { kind: 'new', n: thisRank };
  const d = otherRank - thisRank;
  return d === 0 ? { kind: 'same' } : d > 0 ? { kind: 'up', n: d } : { kind: 'down', n: -d };
}
/* 순위가 붙은 경험 앞 3개. 다른 공고 순위를 맞대어 배지를 단다 */
export function rankedRows(ranks, otherRanks) {
  const other = new Map(otherRanks.map(x => [x.id, x.rank]));
  return ranks.filter(x => x.rank > 0).slice(0, 3).map(x => ({ ...x, shift: shiftOf(x.rank, other.get(x.id) || 0) }));
}
export const unranked = ranks => ranks.filter(x => x.rank === 0);

/* 공고 A, B 고르기: 고른 번호가 있고 서로 다르면 그대로, 아니면 서로 다른 분야의 두 공고 */
export function pickPair(jobs, idA, idB) {
  const list = jobs || [];
  if (!list.length) return [null, null];
  const a = list.find(m => m.job.id === idA) || list[0];
  const b = (idB && idB !== a.job.id && list.find(m => m.job.id === idB))
    || list.find(m => m.job.id !== a.job.id && m.job.category !== a.job.category)
    || list.find(m => m.job.id !== a.job.id) || null;
  return [a, b];
}

/* 화면이 쓰는 한 묶음. b가 없으면(공고가 하나뿐) A만 계산한다 */
export function compareData(facts, jobs, idA, idB) {
  const [a, b] = pickPair(jobs, idA, idB);
  if (!a) return null;
  const rankA = rankExperiences(facts, a), rankB = b ? rankExperiences(facts, b) : [];
  const rowsA = b ? rankedRows(rankA, rankB) : rankA.filter(x => x.rank > 0).slice(0, 3).map(x => ({ ...x, shift: null }));
  const rowsB = b ? rankedRows(rankB, rankA) : [];
  const topA = rankA.find(x => x.rank === 1) || null, topB = b ? rankB.find(x => x.rank === 1) || null : null;
  return { a, b, rankA, rankB, rowsA, rowsB, topA, topB, outA: b ? unranked(rankA) : [], outB: b ? unranked(rankB) : [], changed: !!topA && !!topB && topA.id !== topB.id };
}

/* 시작 화면 미리보기와 체험 예시에 쓰는 예시 자료.
   공고는 backend/examples/04-공고-추천.json의 추천 결과(ex01·ex03) 그대로이고,
   경험 3개는 예시로 지어낸 것이다(실제 학생 자료가 아니다) */
export const SAMPLE = {
  facts: [
    { id: 'F1', answer: 1, native: '', ko: '카페에서 6개월 동안 아르바이트를 하며 주문을 받고 메뉴를 설명했습니다.', quote: '카페에서 6개월 동안 아르바이트를 하며 주문을 받고 메뉴를 설명했습니다.', posting: '', edited: false, on: true },
    { id: 'F2', answer: 2, native: '', ko: '학교 축제에서 우리 팀의 인스타그램과 페이스북에 홍보 글을 올렸습니다.', quote: '학교 축제에서 우리 팀의 인스타그램과 페이스북에 홍보 글을 올렸습니다.', posting: '', edited: false, on: true },
    { id: 'F3', answer: 3, native: '', ko: '동아리에서 신입 회원의 질문에 답하고 일정을 정리했습니다.', quote: '동아리에서 신입 회원의 질문에 답하고 일정을 정리했습니다.', posting: '', edited: false, on: true }
  ],
  jobs: [
    {
      job: { id: 'ex01', company: '가상해운대화장품', title: '해외 마케팅 신입', category: '마케팅', duties: '베트남 시장에 제품을 소개하는 콘텐츠를 기획합니다. 베트남 고객의 문의와 의견을 정리해 팀에 전달합니다.', area: '부산 해운대구', employment: '정규직', degree: '학사', career: '신입', korean: '일상', requiredLanguages: [], preferredLanguages: ['베트남어'], salary: '3,000만원', visas: ['D-10', 'E-7'], moreVisas: false, documents: '이력서, 자기소개서', deadline: '2027-03-31', url: 'https://example.com/ex01', checkedOn: '2026-12-28' },
      good: ['희망 직무: 마케팅', '신입도 지원 가능', '학력 조건: 학사', '공고에 D-10 표시가 있음', '공고에 E-7 표시가 있음', '우대 언어: 베트남어', '한국어 "일상" 수준에 맞을 것으로 봄'],
      lacking: [], ask: ['어떤 E-7 직종으로 채용할 계획인가요?'], recheck: false,
      link: { ko: '말한 경험이 이 직무와 이어집니다.', native: '', refs: ['F1'] }
    },
    {
      job: { id: 'ex03', company: '가상센텀면세점', title: '면세점 판매', category: '판매·상담', duties: '외국인 손님에게 상품을 안내하고 계산합니다.', area: '부산 해운대구', employment: '계약직', degree: '무관', career: '무관', korean: '기초', requiredLanguages: [], preferredLanguages: ['중국어', '베트남어'], salary: null, visas: ['D-2', 'D-10', 'F-4'], moreVisas: true, documents: '이력서', deadline: '2027-02-28', url: 'https://example.com/ex03', checkedOn: '2026-12-28' },
      good: ['희망 직무: 판매·상담', '신입도 지원 가능', '공고에 D-10 표시가 있음', '우대 언어: 베트남어', '한국어 "기초" 수준에 맞을 것으로 봄'],
      lacking: [], ask: ['졸업한 뒤 E-7 비자 변경을 지원하나요?', '연봉이 얼마인가요? E-7 비자에는 임금 기준이 있습니다.'], recheck: false, link: null
    }
  ]
};
