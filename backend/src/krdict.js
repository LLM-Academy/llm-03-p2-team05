/*
 * 국립국어원 한국어기초사전 검색 API 도우미.
 * 공고의 어려운 한국어·업무 용어를 사전 뜻풀이(학습자용)와 영어 번역으로 보여 준다.
 *
 * - 사전에 있는 값만 돌려준다. 사전에 없는 말은 found: false로 두고 뜻을 지어내지 않는다.
 * - 인증키는 환경변수 KR_DICT_API_KEY로만 받고, 오류 메시지·캐시·로그에 남기지 않는다.
 * - num은 10~100만 받는다(3을 넣으면 오류 103). 윤후가 2026-12-29 실제 호출로 확인한 값이다.
 * - 같은 말은 캐시(data/.cache/krdict.json)에서 꺼내 다시 부르지 않는다.
 */
import { createFileCache, createLimiter, plainKey, redactKey } from './api-cache.js';

export const KRDICT_ENDPOINT = 'https://krdict.korean.go.kr/api/search';
export const NUM_MIN = 10;
export const NUM_MAX = 100;
/* trans_lang 1 = 영어. 윤후가 2026-12-29 노트북에서 실제 호출로 영어 번역이 오는 것을 확인했다 */
export const TRANS_LANG_EN = 1;
const TIMEOUT_MS = 15_000;
const USER_AGENT = 'BusanJobBuddy-krdict/1.0';

export class KrdictError extends Error {
  constructor(code, message) {
    super(message);
    this.code = String(code);
  }
}

/* num을 10~100 사이 정수로 맞춘다 */
export function clampNum(n) {
  const v = Math.trunc(Number(n));
  if (!Number.isFinite(v)) return NUM_MIN;
  return Math.min(NUM_MAX, Math.max(NUM_MIN, v));
}

export function buildSearchUrl(key, q, { num = NUM_MIN, start = 1, translated = true, transLang = TRANS_LANG_EN, part = 'word', sort = 'dict' } = {}) {
  const u = new URL(KRDICT_ENDPOINT);
  u.searchParams.set('key', plainKey(key));
  u.searchParams.set('q', String(q));
  u.searchParams.set('part', part);
  u.searchParams.set('sort', sort);
  u.searchParams.set('start', String(Math.max(1, Math.trunc(Number(start)) || 1)));
  u.searchParams.set('num', String(clampNum(num)));
  if (translated) {
    u.searchParams.set('translated', 'y');
    u.searchParams.set('trans_lang', String(transLang));
  }
  return u;
}

/* ---------- XML 읽기 ---------- */

const decodeXml = s => String(s ?? '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, e) => {
    const named = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e];
    if (named) return named;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : '';
  })
  .replace(/\s+/g, ' ')
  .trim();
const blocks = (xml, tag) => [...String(xml).matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1]);
/* 하위 블록(sense, translation)을 지운 뒤 바로 아래 태그만 읽는다 */
const own = (xml, tag, nested = []) => {
  let s = String(xml);
  for (const n of nested) s = s.replace(new RegExp(`<${n}>[\\s\\S]*?</${n}>`, 'g'), '');
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(s);
  return m ? decodeXml(m[1]) : '';
};

export function parseSearchXml(xml) {
  const text = String(xml ?? '');
  if (/<error[\s>]/.test(text) || /<error_code>/.test(text)) {
    const code = own(text, 'error_code') || 'unknown';
    const msg = own(text, 'message') || '알 수 없는 오류';
    throw new KrdictError(code, `한국어기초사전 오류 ${code}: ${msg}`);
  }
  if (!/<channel[\s>]/.test(text)) throw new KrdictError('BAD_RESPONSE', '한국어기초사전 응답을 읽지 못했습니다');
  const head = text.replace(/<item>[\s\S]*?<\/item>/g, '');
  const items = blocks(text, 'item').map(item => ({
    targetCode: own(item, 'target_code', ['sense']),
    word: own(item, 'word', ['sense']),
    supNo: Number(own(item, 'sup_no', ['sense'])) || 0,
    pronunciation: own(item, 'pronunciation', ['sense']),
    grade: own(item, 'word_grade', ['sense']),
    pos: own(item, 'pos', ['sense']),
    link: own(item, 'link', ['sense']),
    senses: blocks(item, 'sense').map(sense => ({
      order: Number(own(sense, 'sense_order', ['translation'])) || 0,
      definition: own(sense, 'definition', ['translation']),
      translations: blocks(sense, 'translation').map(t => ({
        lang: own(t, 'trans_lang'),
        word: own(t, 'trans_word'),
        definition: own(t, 'trans_dfn'),
      })),
    })).sort((a, b) => a.order - b.order),
  }));
  return { total: Number(own(head, 'total')) || 0, start: Number(own(head, 'start')) || 0, num: Number(own(head, 'num')) || 0, items };
}

/* 사전 표제어의 ^(띄어 쓸 수 있음), -(접사) 표시를 지우고 비교한다 */
const bare = s => String(s ?? '').replace(/[\^\-\s]/g, '');

/* 검색어와 똑같은 표제어만 고른다(동형어는 sup_no가 작은 것부터). 비슷한 말은 고르지 않는다 */
export function pickEntry(items, term) {
  const t = bare(term);
  return items.filter(i => bare(i.word) === t).sort((a, b) => a.supNo - b.supNo)[0] || null;
}

/* 화면에 보여 줄 모양. 사전에 없으면 found: false */
export function toExplanation(term, entry) {
  if (!entry) return { term, found: false, note: '한국어기초사전에 없는 말입니다. 담당자가 풀이를 따로 적어야 합니다.' };
  const sense = entry.senses[0] || { definition: '', translations: [] };
  const en = sense.translations.find(t => t.word || t.definition) || null;
  return {
    term,
    found: true,
    word: entry.word,
    grade: entry.grade || '',
    pos: entry.pos || '',
    meaningKo: sense.definition || '',
    wordEn: en?.word || '',
    meaningEn: en?.definition || '',
    otherMeanings: Math.max(0, entry.senses.length - 1),
    link: entry.link || '',
  };
}

/* ---------- 공고에서 찾아볼 업무 용어 ---------- */

/* 공고에 자주 나오는 행정·채용 용어. 사전에 없을 수도 있다(그러면 found: false). [가정: 팀이 더하거나 뺄 수 있다] */
export const WORK_TERMS = [
  '결격', '사유', '우대', '가산점', '공고', '모집', '채용', '전형', '서류', '면접', '경력', '신입', '학력', '전공',
  '정규직', '비정규직', '계약직', '기간제', '무기계약직', '인턴', '체험', '수습', '육아휴직', '대체', '근무지', '근무',
  '연봉', '월급', '수당', '보수', '복리후생', '임용', '입사', '지원서', '자기소개서', '이력서', '증명서', '접수', '마감',
  '합격', '불합격', '예비', '블라인드', '직무', '행정', '사무', '상담', '증빙',
];

/* 글에 나오는 용어를 처음 나온 순서대로 돌려준다. 긴 말이 짧은 말을 품으면 긴 말만 남긴다 */
export function findTerms(text, terms = WORK_TERMS) {
  const s = String(text ?? '');
  const hits = [...new Set(terms)]
    .map(t => ({ t, at: s.indexOf(t) }))
    .filter(x => x.t && x.at >= 0);
  return hits
    .filter(x => !hits.some(y => y.t !== x.t && y.t.includes(x.t) && s.indexOf(y.t) >= 0 && y.at <= x.at && x.at < y.at + y.t.length))
    .sort((a, b) => a.at - b.at)
    .map(x => x.t);
}

/* ---------- 사전 부르기 ---------- */

export function createKrdict({
  key = process.env.KR_DICT_API_KEY,
  fetchImpl = globalThis.fetch,
  cacheFile = null,
  ttlDays = 30,
  num = NUM_MIN,
  transLang = TRANS_LANG_EN,
  minIntervalMs = 200,
  maxCalls = 200,
  sleep,
  now = () => Date.now(),
} = {}) {
  const k = plainKey(key);
  const cache = createFileCache({ file: cacheFile, ttlDays, now });
  const limiter = createLimiter({ minIntervalMs, maxCalls, sleep, now });
  const cacheKey = term => `${transLang}|${bare(term)}`;

  async function search(term) {
    if (!k) throw new KrdictError('NO_KEY', 'KR_DICT_API_KEY 환경변수가 없습니다. backend/.env에 적어 주세요.');
    await limiter.wait();
    const url = buildSearchUrl(k, term, { num, transLang });
    let res, text;
    try {
      res = await fetchImpl(url, { headers: { accept: 'application/xml', 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      text = await res.text();
    } catch (e) {
      throw new KrdictError('NETWORK', redactKey(`한국어기초사전에 연결하지 못했습니다: ${e?.message || e}`, k));
    }
    if (!res.ok) throw new KrdictError(`HTTP_${res.status}`, redactKey(`한국어기초사전 HTTP ${res.status}: ${String(text).replace(/\s+/g, ' ').slice(0, 120)}`, k));
    try { return parseSearchXml(text); }
    catch (e) { throw new KrdictError(e.code || 'BAD_RESPONSE', redactKey(e.message, k)); }
  }

  return {
    get calls() { return limiter.calls; },
    async lookup(term) {
      const t = String(term ?? '').trim();
      if (!t) throw new KrdictError('EMPTY', '찾을 말이 비어 있습니다');
      const ck = cacheKey(t);
      if (cache.has(ck)) return { ...cache.get(ck), cached: true };
      const { items } = await search(t);
      const out = toExplanation(t, pickEntry(items, t));
      cache.set(ck, out); // 사전에 없는 말도 담아 두어 다시 부르지 않는다
      return { ...out, cached: false };
    },
    /* 공고 글에서 용어를 찾아 풀이한다. 한 용어가 실패해도 나머지는 계속한다 */
    async explain(text, { terms = WORK_TERMS, limit = 20 } = {}) {
      const out = [];
      for (const t of findTerms(text, terms).slice(0, limit)) {
        try { out.push(await this.lookup(t)); }
        catch (e) {
          out.push({ term: t, found: false, error: e.code || 'ERROR', note: redactKey(e.message, k) });
          if (e.code === 'NO_KEY' || e.code === 'CALL_LIMIT') break;
        }
      }
      return out;
    },
    save() { cache.save(); },
  };
}
