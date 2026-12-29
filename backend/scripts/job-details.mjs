/*
 * fetch-jobs --detail: 공고마다 API가 주는 원문(지원 자격, 우대, 결격 사유, 전형, 첨부 파일, 모집 분야 등)을 모아
 * 사람이 jobs.csv 빈칸을 채울 때 보는 검토 파일(jobs.draft.detail.csv)을 만든다.
 *
 * - API가 준 글을 그대로 옮기기만 한다. 비자·TOPIK·한국어·외국인 지원 여부는 판단하지 않고,
 *   관련 낱말(국적, 외국인, 비자 등)이 들어간 문장을 찾아 "원문"으로 보여 줄 뿐이다.
 * - 재정경제부 상세(detail)는 공고마다 1번 부른다. 캐시(data/.cache/moef-detail.json, 기본 3일), 호출 간격, 호출 한도를 둔다.
 * - 행안부 지방공공기관과 관광인은 따로 상세 API를 부르지 않고 목록 응답에 이미 있는 칸을 쓴다.
 * - 이 파일에는 공고 원문이 들어가므로 .gitignore에 있다.
 *
 * 필드 이름 출처: docs/공공데이터_API_7종_실측결과.md (2026-12-29 실측). 상세 응답의 바깥 모양과 files/steps 안의 칸 이름은
 * 공식 문서에서 확인하지 못해 여러 모양을 받아들이게 했다. [확인 필요: 첫 실제 실행]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createFileCache, createLimiter, plainKey, redactKey, CallLimitError } from '../src/api-cache.js';

export const MOEF_DETAIL_ENDPOINT = 'https://apis.data.go.kr/1051000/recruitment/detail';
const TIMEOUT_MS = 30_000;
const USER_AGENT = 'BusanJobBuddy-fetchJobs/1.0';

export const DETAIL_COLUMNS = [
  '번호', '회사', '직무', '상세 결과', '직무 분야(API 원문)', '모집 인원', '지원 자격(원문)', '우대(원문)', '결격 사유(원문)',
  '전형 방법(원문)', '업무(원문)', '자격증(원문)', '지역 제한(원문)', '첨부 파일', '외국인 관련 문장(원문)', '확인 날짜',
];

/* 이 낱말이 들어간 문장만 찾아 보여 준다. 뜻을 판단하지 않는다 */
export const FOREIGN_WORDS = ['국적', '외국인', '외국 국적', '체류', '비자', '사증', 'TOPIK', '토픽', '한국어능력', '한국어 능력', '대한민국 국민', '내국인', '재외동포'];

const collapse = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const blankish = v => {
  const s = collapse(v);
  return s === 'null' || s === 'NULL' || s === 'None' || s === '-' ? '' : s;
};

/* 글을 문장으로 나눠 FOREIGN_WORDS가 든 문장만 돌려준다(최대 n개, 문장마다 200자) */
export function foreignSentences(texts, n = 5) {
  const out = [];
  for (const t of texts) {
    for (const s of String(t ?? '').split(/(?<=[.。!?])\s+|[\r\n]+|(?<=다\.)|[;·•○※□◦-]\s+/)) {
      const c = collapse(s);
      if (c && FOREIGN_WORDS.some(w => c.includes(w)) && !out.includes(c)) out.push(c.length > 200 ? c.slice(0, 199) + '…' : c);
      if (out.length >= n) return out;
    }
  }
  return out;
}

/* files 배열에서 파일 이름(과 주소)을 뽑는다. 칸 이름을 몰라 이름처럼 보이는 값을 고른다 */
export function fileNames(files) {
  let list = files;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list)) return [];
  return list.map(f => {
    if (typeof f === 'string') return collapse(f);
    if (!f || typeof f !== 'object') return '';
    const name = Object.entries(f).find(([k, v]) => /nm|name/i.test(k) && typeof v === 'string' && v.trim())?.[1] || '';
    const url = Object.entries(f).find(([k, v]) => /url|link|path/i.test(k) && /^https?:\/\//.test(String(v)))?.[1] || '';
    return collapse([name, url].filter(Boolean).join(' '));
  }).filter(Boolean);
}

/* steps 배열을 "1. 서류 → 2. 필기" 같은 한 줄로 */
export function stepNames(steps) {
  let list = steps;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list)) return '';
  return list.map(s => (typeof s === 'string' ? s : Object.entries(s || {}).find(([k, v]) => /nm|name|se/i.test(k) && typeof v === 'string' && v.trim())?.[1] || ''))
    .map(collapse).filter(Boolean).join(' → ');
}

/* 재정경제부 상세 응답. result가 한 건(객체)이거나 배열일 수 있다 */
export function parseMoefDetail(text) {
  let data;
  try { data = JSON.parse(text); } catch {
    const t = String(text).trim();
    const code = /<returnReasonCode>([^<]*)</.exec(t)?.[1] || '';
    const msg = /<returnAuthMsg>([^<]*)</.exec(t)?.[1] || /<errMsg>([^<]*)</.exec(t)?.[1] || '';
    throw new Error(code || msg ? `API 오류 ${code} ${msg}`.trim() : '상세 응답(JSON)을 읽지 못했습니다: ' + collapse(t).slice(0, 80));
  }
  if (String(data?.resultCode) !== '200') throw new Error(`API 오류 resultCode=${data?.resultCode ?? ''} ${data?.resultMsg ?? ''}`.trim());
  const r = Array.isArray(data.result) ? data.result[0] : data.result;
  if (!r || typeof r !== 'object') throw new Error('상세 응답에 result가 없습니다');
  return r;
}

/* 목록과 상세를 합쳐 검토 파일 한 줄을 만든다(상세 값이 있으면 상세를 쓴다) */
export function moefDetailRow(row, listItem, detail, today, note = '') {
  const pick = k => blankish(detail?.[k]) || blankish(listItem?.[k]);
  const texts = ['aplyQlfcCn', 'prefCondCn', 'prefCn', 'disqlfcRsn', 'scrnprcdrMthdExpln'].map(pick);
  const steps = stepNames(detail?.steps ?? listItem?.steps);
  return {
    '번호': row['번호'], '회사': row['회사'], '직무': row['직무'],
    '상세 결과': note || (detail ? '상세 받음' : '목록만'),
    '직무 분야(API 원문)': pick('ncsCdNmLst'),
    '모집 인원': pick('recrutNope'),
    '지원 자격(원문)': texts[0],
    '우대(원문)': [texts[1], texts[2]].filter(Boolean).join(' / '),
    '결격 사유(원문)': texts[3],
    '전형 방법(원문)': [texts[4], steps].filter(Boolean).join(' / '),
    '업무(원문)': '', '자격증(원문)': '', '지역 제한(원문)': '',
    '첨부 파일': fileNames(detail?.files ?? listItem?.files).join(' | '),
    '외국인 관련 문장(원문)': foreignSentences(texts).join(' | '),
    '확인 날짜': today,
  };
}

/* 지방공공기관은 목록 응답에 이미 있는 칸을 옮긴다 */
export function localDetailRow(row, it, today) {
  const v = k => blankish(it?.[k]);
  const texts = [v('DUTY_DETAIL'), v('SPECIAL_ITEM'), v('JOB_SEEK_ETC'), v('JUDGE_METHOD')];
  return {
    '번호': row['번호'], '회사': row['회사'], '직무': row['직무'],
    '상세 결과': '목록 응답',
    '직무 분야(API 원문)': v('ENT_RECRUIT'),
    '모집 인원': v('EMPLOY_NUM'),
    '지원 자격(원문)': v('SPECIAL_ITEM'),
    '우대(원문)': '',
    '결격 사유(원문)': '',
    '전형 방법(원문)': v('JUDGE_METHOD'),
    '업무(원문)': [v('POSITION'), v('DUTY_DETAIL')].filter(Boolean).join(' / '),
    '자격증(원문)': ['ENT_LICENSE1', 'ENT_LICENSE2', 'ENT_LICENSE3', 'ENT_LICENSE4'].map(v).filter(Boolean).join(', '),
    '지역 제한(원문)': v('LOCAL_YN') === 'Y' ? ['지역 제한 있음', v('LOCAL_NAME'), v('LOCAL_REASON')].filter(Boolean).join(' / ') : '',
    '첨부 파일': ['FILE_NAME1', 'FILE_NAME2', 'FILE_NAME3'].map(v).filter(Boolean).join(' | '),
    '외국인 관련 문장(원문)': foreignSentences(texts).join(' | '),
    '확인 날짜': today,
  };
}

/* 관광인은 직종·학력·경력이 코드라 코드 그대로 적는다 */
export function tourDetailRow(row, it, today) {
  const v = k => blankish(it?.[k]);
  return {
    '번호': row['번호'], '회사': row['회사'], '직무': row['직무'],
    '상세 결과': '목록 응답 (코드는 코드표 필요)',
    '직무 분야(API 원문)': [v('uprRcritJssfcCd'), v('midRcritJssfcCd'), v('lwprtRcritJssfcCd')].filter(Boolean).join(' > '),
    '모집 인원': '', '지원 자격(원문)': '', '우대(원문)': '', '결격 사유(원문)': '', '전형 방법(원문)': '', '업무(원문)': '', '자격증(원문)': '',
    '지역 제한(원문)': '', '첨부 파일': '', '외국인 관련 문장(원문)': foreignSentences([row['직무']]).join(' | '),
    '확인 날짜': today,
  };
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const detailCsv = rows => [DETAIL_COLUMNS.join(','), ...rows.map(r => DETAIL_COLUMNS.map(c => csvCell(r[c] ?? '')).join(','))].join('\n') + '\n';

/*
 * rows: fetch-jobs가 만든 줄, raws: 번호 → { source, item }.
 * 재정경제부만 상세를 부른다. 한 건이 실패해도 나머지는 계속하고, 그 줄의 '상세 결과'에 실패를 적는다.
 */
export async function buildDetails(rows, raws, {
  key, fetchImpl, today, inputDir = null, cacheFile = null, cacheDays = 3, delayMs = 300, maxCalls = 120, sleep, clock = () => Date.now(),
} = {}) {
  const k = plainKey(key || '');
  const cache = createFileCache({ file: cacheDays > 0 ? cacheFile : null, ttlDays: cacheDays, now: clock });
  const limiter = createLimiter({ minIntervalMs: delayMs, maxCalls, sleep, now: clock });
  const out = [];
  let ok = 0, failed = 0, skipped = 0, stopped = false;

  async function moefDetail(sn) {
    const ck = `moef|${sn}`;
    if (cache.has(ck)) return cache.get(ck);
    let text;
    if (inputDir) {
      const file = path.join(inputDir, 'moef-detail', `${sn}.json`);
      if (!fs.existsSync(file)) throw new Error('저장된 상세 응답 없음');
      text = fs.readFileSync(file, 'utf8');
    } else {
      await limiter.wait();
      const u = new URL(MOEF_DETAIL_ENDPOINT);
      u.searchParams.set('resultType', 'json');
      u.searchParams.set('sn', sn);
      u.searchParams.set('serviceKey', k);
      let res;
      try {
        res = await fetchImpl(u, { headers: { accept: '*/*', 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
        text = await res.text();
      } catch (e) { throw new Error('연결 실패: ' + (e?.message || e)); }
      if (!res.ok) throw new Error(`HTTP ${res.status} ${collapse(text).slice(0, 100)}`);
    }
    const d = parseMoefDetail(text);
    cache.set(ck, d);
    return d;
  }

  for (const row of rows) {
    const raw = raws.get(row['번호']) || {};
    if (raw.source === 'moef') {
      const sn = String(raw.item?.recrutPblntSn ?? '');
      if (stopped) { skipped++; out.push(moefDetailRow(row, raw.item, null, today, '호출 한도로 건너뜀')); continue; }
      try {
        const d = await moefDetail(sn);
        ok++;
        out.push(moefDetailRow(row, raw.item, d, today));
      } catch (e) {
        if (e instanceof CallLimitError) { stopped = true; skipped++; }
        else failed++;
        out.push(moefDetailRow(row, raw.item, null, today, '상세 실패: ' + redactKey(e?.message || String(e), k).replace(/\s+/g, ' ').slice(0, 120)));
      }
    } else if (raw.source === 'local') out.push(localDetailRow(row, raw.item, today));
    else if (raw.source === 'tour') out.push(tourDetailRow(row, raw.item, today));
  }
  cache.save();
  return { rows: out, ok, failed, skipped, calls: limiter.calls };
}
