/* 공고 주소로 공고 글 읽기. 학생이 주소를 넣고 버튼을 눌렀을 때 그 한 쪽만 읽는다(목록을 돌며 모으지 않는다).
   - 민간 채용 사이트는 동의 없는 재가공을 금지하므로 읽지 않고, 글을 붙여넣어 달라고 한다.
   - 사이트의 robots.txt가 막은 주소도 읽지 않는다. */
import { fetchExternalText, normalizeText, decodeEntities, parseExternalUrl } from './externalPosting.js';

export const AGENT = 'BusanJobBuddy';
export const PAGE_BYTES = 1_500_000;
const PASTE_ONLY = ['saramin.co.kr', 'jobkorea.co.kr', 'albamon.com', 'alba.co.kr', 'incruit.com', 'jobploy.kr', 'kowork.kr', 'klik.co.kr', 'wanted.co.kr', 'catch.co.kr', 'jobplanet.co.kr', 'rocketpunch.com', 'jumpit.co.kr', 'linkareer.com', 'peoplenjob.com', 'indeed.com', 'linkedin.com', 'glassdoor.com'];
export const pasteOnly = host => PASTE_ONLY.some(d => host === d || host.endsWith('.' + d));

/* ---------- robots.txt ---------- */
/* 별표(*)와 끝 표시($)만 특별한 뜻이 있다. 정규식 대신 조각을 차례로 찾아, 이상한 규칙이 와도 느려지지 않는다 */
function ruleMatches(rule, path) {
  const end = rule.endsWith('$'), parts = (end ? rule.slice(0, -1) : rule).split('*');
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (end && i === parts.length - 1) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const found = path.indexOf(parts[i], at);
    if (found < 0) return false;
    at = found + parts[i].length;
  }
  return !end || at === path.length;
}
export function robotsAllow(txt, path) {
  const groups = []; let g = null, naming = false;
  for (const line of String(txt ?? '').slice(0, 100_000).split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2].trim();
    if (key === 'user-agent') { if (!naming) groups.push(g = { names: [], rules: [] }); g.names.push(value.toLowerCase()); naming = true; continue; }
    naming = false;
    if (g && value) g.rules.push({ allow: key === 'allow', rule: value });
  }
  const own = groups.filter(x => x.names.some(n => n !== '*' && n && AGENT.toLowerCase().includes(n)));
  let best = { allow: true, rule: '' };
  for (const r of (own.length ? own : groups.filter(x => x.names.includes('*'))).flatMap(x => x.rules)) {
    if (ruleMatches(r.rule, path) && (r.rule.length > best.rule.length || (r.rule.length === best.rule.length && r.allow))) best = r;
  }
  return best.allow;
}

/* ---------- HTML → 공고 글 ---------- */
/* 앞에서 뒤로 한 번만 훑는다. 메뉴·머리말·꼬리말을 빼고 본문 칸을 고르며, 표의 "제목 칸 + 내용 칸"은 "제목: 내용" 한 줄로 만든다 */
const RAW = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'textarea']);
const CHROME = new Set(['nav', 'header', 'footer', 'aside', 'select', 'button', 'caption']);
const BLOCKS = new Set(['p', 'div', 'li', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'main', 'ul', 'ol', 'table', 'dl', 'form', 'br', 'hr', 'td', 'dd']);
const TIGHT = new Set(['li', 'tr', 'td', 'dd', 'th', 'dt', 'div', 'ul', 'ol']);
const REGION = [/^(?:contents?|main-?content)$/i, /^(?:container|main|wrap-?content)$/i];
const PAIR = '\u0001';

function walk(html, dropChrome) {
  const lower = html.toLowerCase(), out = [], open = [], regions = [];
  let i = 0, skip = '', depth = 0, h1 = '', inH1 = false;
  const push = s => { if (!skip) { out.push(s); if (inH1 && h1.length < 200) h1 += s; } };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { push(html.slice(i)); break; }
    /* 들여쓰기로 생긴 줄바꿈은 빈칸으로, 글쓴이가 넣은 줄바꿈은 그대로 둔다 */
    if (lt > i) push(html.slice(i, lt).replace(/\r/g, '').replace(/\n[ \t]+/g, ' '));
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); if (e < 0) break; i = e + 3; continue; }
    const m = /^<(\/?)([a-z][a-z0-9]*)/i.exec(html.slice(lt, lt + 24));
    if (!m) { const next = html[lt + 1]; if (next === '!' || next === '?' || next === '/') { const e = html.indexOf('>', lt); if (e < 0) break; i = e + 1; } else { push('<'); i = lt + 1; } continue; }
    const gt = html.indexOf('>', lt);
    if (gt < 0) break;
    const close = !!m[1], tag = m[2].toLowerCase();
    i = gt + 1;
    if (!close && RAW.has(tag)) { const e = lower.indexOf('</' + tag, i); if (e < 0) break; const end = html.indexOf('>', e); if (end < 0) break; i = end + 1; continue; }
    if (skip) { if (tag === skip && !(depth += close ? -1 : 1)) skip = ''; continue; }
    if (!close && dropChrome && CHROME.has(tag)) { skip = tag; depth = 1; continue; }
    if (tag === 'h1') { if (!close && !h1.trim()) inH1 = true; else if (close) inH1 = false; }
    for (let k = open.length - 1; k >= 0; k--) { const r = open[k]; if (r.tag === tag && !(r.depth += close ? -1 : 1)) { r.end = out.length; open.splice(k, 1); } }
    if (!close && open.length < 8 && regions.length < 50) {
      const id = /\sid\s*=\s*["']?([\w-]+)/i.exec(html.slice(lt, Math.min(gt, lt + 500)))?.[1] || '';
      const rank = tag === 'main' ? 0 : REGION.findIndex(x => x.test(id)) + 1;
      if (tag === 'main' || rank > 0) { const r = { rank, tag, depth: 1, start: out.length, end: Infinity }; regions.push(r); open.push(r); }
    }
    if ((tag === 'th' || tag === 'dt') && close) push(PAIR);
    /* 목록·표의 줄은 붙여 두고, 문단과 제목 사이만 한 줄 띄운다(빈 줄은 한 항목이 끝났다는 뜻으로 쓴다) */
    else if ((BLOCKS.has(tag) || tag === 'th' || tag === 'dt') && !(TIGHT.has(tag) && /\n *$/.test(out.at(-1) || ''))) push('\n');
  }
  return { out, regions, h1 };
}
const tidy = s => normalizeText(decodeEntities(s).replace(/[ \t\f\v\u00a0\u200b]+/g, ' ').split('\n').map(x => x.trim()).join('\n'))
  .replace(new RegExp('\\n*' + PAIR + '\\n*', 'g'), PAIR)
  /* 내용 칸 없이 제목 칸만 이어지면(목록 표의 머리줄) 줄을 나눈다 */
  .split('\n').map(l => { const p = l.split(PAIR); return p.length === 2 && p[0].trim() ? p[0].trim() + ': ' + p[1].trim() : p.map(x => x.trim()).filter(Boolean).join('\n'); }).join('\n')
  .replace(/\n{3,}/g, '\n\n').trim();

const GENERIC = /^(?:공지\s*사항|채용\s*(?:정보|공고|안내)?(?:\s*상세)?|채용정보\s*상세검색|상세\s*(?:보기|내용)?|home|홈|게시판|메인|커뮤니티|알림\s*마당|취업\s*(?:정보|게시판|공지)|(?:학사|일반|국제)\s*공지)$/i;
/* 쪽 제목에서 공고 이름만. "채용정보 상세 | 일자리 찾기"처럼 메뉴 이름뿐이면 비운다 */
export function pageTitle(html, h1 = '', text = '') {
  if (!text.slice(0, 600).includes(h1.trim())) h1 = ''; // 메뉴에 쓰인 큰 제목은 버린다
  const head = html.slice(0, 200_000), og = /<meta[^>]{0,300}property=["']og:title["'][^>]{0,300}>/i.exec(head)?.[0] || '';
  const all = [/content=["']([^"']{2,200})/i.exec(og)?.[1], h1, /<title[^>]{0,200}>([^<]{2,300})/i.exec(head)?.[1]];
  for (const raw of all) {
    const first = decodeEntities(String(raw || '')).replace(/\s+/g, ' ').split(/\s[|｜>-]\s|[|｜>]/)[0].trim();
    if (first.length >= 4 && first.length <= 100 && !GENERIC.test(first)) return first;
  }
  return '';
}
/* 쪽 제목이 메뉴 이름뿐인 게시판(대학 공지 등)에서는 글 앞쪽의 "…모집", "…채용"이라고 적힌 줄이 제목이다 */
export function headline(text) {
  const line = text.split('\n').slice(0, 80).map(l => l.trim()).find(l => l.length >= 10 && l.length <= 120 && /채용|모집|구인|공채/.test(l) && !/[.!?]$|니다$|세요$|\.(?:pdf|hwpx?|docx?|png|jpe?g|zip)$/i.test(l) && !/^[^:：]{1,12}[:：]/.test(l));
  return line ? line.replace(/^\[[^\]]{1,10}\]\s*/, '').slice(0, 100) : '';
}
export function pageText(html) {
  const src = String(html ?? '');
  for (const drop of [true, false]) {
    const { out, regions, h1 } = walk(src, drop);
    const parts = regions.sort((a, b) => a.rank - b.rank || (b.end - b.start) - (a.end - a.start)).map(r => () => tidy(out.slice(r.start, r.end).join('')));
    for (const get of [...parts.slice(0, 4), () => tidy(out.join(''))]) {
      const text = get();
      if (text.length >= 200) return { text, title: pageTitle(src, h1, text) };
    }
  }
  return { text: '', title: '' };
}

/* 공고 쪽인지: 채용에서 쓰는 말이 네 가지 이상 있어야 한다. 로그인 안내나 빈 쪽을 공고로 정리하지 않기 위해서다 */
const SIGNS = [/채용|모집|recruit|hiring/i, /담당\s*업무|주요\s*업무|업무\s*내용|직무\s*내용|하는\s*일|responsibilit/i, /지원\s*자격|자격\s*(?:요건|조건)|응시\s*자격|qualification|requirement/i, /우대/, /고용\s*형태|계약직|정규직|인턴|full[- ]time|part[- ]time/i, /급여|연봉|월급|시급|임금|salary/i, /마감|접수\s*기간|지원\s*기간|까지|deadline/i, /근무\s*(?:지|시간|조건|장소|예정지)/];
export const looksLikePosting = text => SIGNS.filter(r => r.test(text)).length >= 4;

/* 공고 주소를 읽어 글로 돌려준다. 못 읽어도 던지지 않고 { ok: false, reason }을 돌려준다.
   reason: paste_only(민간 채용 사이트) · robots(사이트가 막은 주소) · not_posting(공고로 보이지 않음) · 그 밖은 fetchExternalText와 같다 */
export async function readPostingPage(rawUrl, { fetchImpl, timeoutMs = 8000, max = 12000 } = {}) {
  const allowed = async url => {
    if (pasteOnly(url.hostname.toLowerCase())) return 'paste_only';
    const r = await fetchExternalText(url.origin + '/robots.txt', { fetchImpl, timeoutMs: 3000, maxBytes: 100_000, toText: x => x, guard: async u => (u.pathname === '/robots.txt' ? '' : 'robots') });
    return r.ok && !/^\s*</.test(r.text) && !robotsAllow(r.text, url.pathname + url.search) ? 'robots' : '';
  };
  const checked = parseExternalUrl(rawUrl);
  if (checked.error) return { ok: false, reason: checked.error };
  let title = '';
  const page = await fetchExternalText(rawUrl, { fetchImpl, timeoutMs, maxBytes: PAGE_BYTES, guard: allowed, toText: html => { const p = pageText(html); title = p.title; return p.text; } });
  if (!page.ok) return page;
  if (!looksLikePosting(page.text)) return { ok: false, reason: 'not_posting' };
  title ||= headline(page.text);
  const text = title && !page.text.includes(title) ? '공고 제목: ' + title + '\n' + page.text : page.text;
  return { ok: true, text: text.slice(0, max), title, finalUrl: page.finalUrl };
}
