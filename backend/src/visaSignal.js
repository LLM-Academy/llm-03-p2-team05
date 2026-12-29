/* 비자 신호등: 공고 글만 보고 규칙으로 정한다. AI를 쓰지 않는다.
   red(결격 제외) → green(비자 명시) → yellow(확인 필요) 순서로 판정하며,
   확실하지 않으면 항상 yellow로 둔다. 출입국 판정이 아니다. */
import fs from 'node:fs';

export const DISCLAIMER = '출입국 확정 판정이 아니며 최종 확인은 회사·1345에 문의하세요.';
export const LABELS = { red: '결격 제외', yellow: '확인 필요', green: '비자 명시' };

const DATA = JSON.parse(fs.readFileSync(new URL('../data/e7-occupations.json', import.meta.url), 'utf8'));
export const E7_META = DATA.meta;
export const E7_OCCUPATIONS = DATA.occupations;

/* 띄어쓰기·문장부호를 뺀 비교용 글 (키워드·코드 매칭) */
const compact = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
const lower = s => String(s ?? '').normalize('NFC').toLowerCase();

/* ---------- 결격 제외(red) 문구 ---------- */
const RED_RULES = [
  { re: /(?:대한민국|한국)\s*국적/u, phrase: '대한민국 국적' },
  { re: /한국인\s*(?:만|전용)/u, phrase: '한국인 전용' },
  { re: /내국인\s*(?:만|전용|대상)/u, phrase: '내국인 전용' },
  { re: /병역\s*(?:필|을\s*필|마친|이행)|군필/u, phrase: '병역필' },
  { re: /국적\s*제한(?![\s:：]*(?:은|는|이)?\s*없)/u, phrase: '국적 제한' },
  { re: /(?:외국인|유학생)\s*(?:은\s*)?(?:지원\s*)?불가/u, phrase: '외국인 지원 불가' },
  { re: /(?:외국인|유학생)\s*채용\s*불가/u, phrase: '외국인 채용 불가' }
];
/* "국적 제한 없음", "대한민국 국적이 아닌"처럼 뒤에서 부정하면 배제 문구가 아니다 */
const RED_NEGATION = /^[\s:：]*(?:은|는|이|을|가|도)?\s*(?:아니|아닌|아니라|아니다|아니고|아니면|없|무관|불문)/u;

/* ---------- 비자 명시(green) 문구 ---------- */
const GREEN_RULES = [
  { key: 'e7', re: /(?<![a-z0-9])e\s?-?\s?7(?:\s?-\s?[1-4])?(?!\d)/iu, phrase: 'E-7', requireCheck: true },
  { key: 'd10', re: /(?<![a-z0-9])d\s?-?\s?10(?!\d)/iu, phrase: 'D-10' },
  { key: 'specific', re: /특정\s*활동/u, phrase: '특정활동' },
  { key: 'visa', re: /비자\s*(?:지원|스폰서십?|발급\s*(?:지원|대행)|변경\s*지원|전환\s*지원)/u, phrase: '비자 지원' },
  { key: 'visa2', re: /비자\s*(?:를\s*)?지원/u, phrase: '비자 지원' },
  { key: 'sasub', re: /사증\s*발급\s*(?:인정서|지원|대행)?/u, phrase: '사증발급인정서' },
  { key: 'foreign', re: /외국인\s*(?:을\s*)?채용/u, phrase: '외국인 채용' },
  { key: 'foreign2', re: /외국인도\s*지원/u, phrase: '외국인도 지원' },
  { key: 'student', re: /유학생\s*(?:을\s*)?채용/u, phrase: '유학생 채용' }
];
/* 매칭 뒤 28자 안에 부정 표현이 있으면 green으로 보지 않는다: "비자 지원 불가" */
const NEGATION = /(?:불가|불가능|안\s*[됨됩댐]|지원\s*안|하지\s*않|않음|않습니다|아님|아닙니다|아니다|아니라|아니고|아니면|아니어도|미지원|미\s*지원|제외|없음|없습니다|없다|없어요)/u;
/* "E-7 비자 소지자만"처럼 이미 E-7을 가진 사람만 받는 문구는 스폰서십 명시가 아니다 */
const E7_REQUIREMENT = /^\s*(?:비자)?\s*(?:소지자|소지자만|소지|보유자|보유|필수|필요|우대|가능자|전용)/u;

/* ---------- E-7 직종 매칭 ---------- */
export function matchOccupations(text, occupations = E7_OCCUPATIONS) {
  const source = String(text ?? '');
  const textCompact = compact(source);
  const byCode = new Map(occupations.map(o => [String(o.code).toUpperCase(), o]));
  const hits = [], seen = new Set();
  const push = (o, keyword, how) => { if (!o || seen.has(o.code)) return; seen.add(o.code); hits.push({ code: o.code, name: o.name, subtype: o.subtype, keyword: keyword || o.code, how }); };

  /* 글에 직종 코드가 직접 적힌 경우: "직종코드 2223", "응용 소프트웨어 개발자(2223)" */
  for (const m of source.matchAll(/(?:직종\s*코드|직업\s*코드|직종|코드)\s*[:：]?\s*(S?\d{2,5})(?!\d)/giu)) push(byCode.get(m[1].toUpperCase()), m[1], 'code');
  for (const m of source.matchAll(/\(\s*(S?\d{2,5})\s*\)/giu)) { const o = byCode.get(m[1].toUpperCase()); if (o) push(o, m[1], 'code'); }
  /* 직종 이름·별칭 키워드 */
  for (const o of occupations) {
    if (seen.has(o.code)) continue;
    for (const kw of o.keywords || []) {
      const k = compact(kw);
      if (k.length >= 2 && textCompact.includes(k)) { push(o, kw, 'keyword'); break; }
    }
  }
  return hits.slice(0, 10);
}

function inquiryFor(hits) {
  const names = hits.slice(0, 2).map(h => h.name);
  const intro = names.length
    ? `안녕하세요, 채용 담당자님, 이번 공고의 직무(${names.join(', ')})가 E-7 허용 직종과 관련 있어 보여 외국인 유학생(D-10 구직비자 예정)으로서 지원 가능 여부를 문의드립니다.`
    : '안녕하세요, 채용 담당자님, 이번 공고에 외국인 유학생(D-10 구직비자 예정)도 지원할 수 있는지 문의드립니다.';
  return intro + ' 입사 후 D-10에서 E-7(특정활동) 비자로 변경할 때 회사에서 사증발급인정서 발급 등 비자 지원이 가능한지 확인 부탁드립니다.';
}

const result = (level, reasons, matchedOccupations = [], inquiryText = null) => ({
  level, label: LABELS[level], reasons, matchedOccupations, inquiryText, disclaimer: DISCLAIMER
});

export function visaSignal(text = '', { occupations = E7_OCCUPATIONS } = {}) {
  const source = String(text ?? '').normalize('NFC');
  const lowered = lower(source);

  /* 1) 결격 제외(red) */
  const redReasons = [];
  for (const rule of RED_RULES) {
    const m = rule.re.exec(lowered);
    if (!m) continue;
    if (RED_NEGATION.test(lowered.slice(m.index + m[0].length))) continue;
    const phrase = source.slice(m.index, m.index + m[0].length).trim();
    redReasons.push(`공고에 "${phrase}" 문구가 있어 외국인 지원이 제한될 수 있습니다.`);
  }
  if (redReasons.length) return result('red', redReasons);

  /* 2) 비자 명시(green): 부정 표현("비자 지원 불가")은 세지 않는다 */
  const notes = [];
  for (const rule of GREEN_RULES) {
    const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
    let m;
    while ((m = re.exec(lowered))) {
      if (!m[0].length) { re.lastIndex++; continue; }
      const after = lowered.slice(m.index + m[0].length);
      const phrase = source.slice(m.index, m.index + m[0].length).trim();
      if (NEGATION.test(after.slice(0, 28))) { notes.push(`"${phrase}" 뒤에 불가·미지원 같은 부정 표현이 있어 비자 명시로 보지 않았습니다.`); break; }
      if (rule.requireCheck && E7_REQUIREMENT.test(after)) { notes.push('공고에 E-7 비자 소지자를 대상으로 한 문구가 있어 신규 비자 지원 여부는 확인이 필요합니다.'); break; }
      return result('green', [`공고에 "${phrase}" 문구가 있어 비자 지원이 명시된 것으로 보입니다.`]);
    }
  }

  /* 3) 확인 필요(yellow) */
  const hits = matchOccupations(source, occupations);
  const reasons = [];
  if (!source.trim()) reasons.push('공고 내용이 비어 있어 비자 가능 여부를 확인할 수 없습니다.');
  if (hits.length) {
    const listed = hits.slice(0, 3).map(h => `${h.name}(${h.subtype}, ${h.code})`).join(', ');
    reasons.push(`E-7 허용 직종 키워드와 일치합니다: ${listed}${hits.length > 3 ? ` 외 ${hits.length - 3}건` : ''}.`);
  } else if (source.trim()) {
    reasons.push('E-7 허용 직종 키워드와 일치하는 내용이 없어 회사에 확인이 필요합니다.');
  }
  for (const note of notes) if (!reasons.includes(note)) reasons.push(note);
  return result('yellow', reasons, hits, inquiryFor(hits));
}
