/* 제출용 서류 3종 양식(자기소개서·이력서·포트폴리오)에 필요한 계산.
   직무 프리셋과 도구 목록은 서버의 GET /api/doc-schema(backend/src/docSchema.js)를 받아 쓴다.
   doc-schema를 받지 못하면(옛 서버·오프라인) 일반(공통) 양식과 화면 규칙으로 대신한다. */

export const used = s => s.keep ?? s.status === 'ok';

/* 글자가 있는데 한글이 하나도 없는지. 한국어 서류에 모국어가 그대로 들어가는 것을 알려 줄 때 쓴다 */
export const notKorean = v => /\p{L}/u.test(String(v || '')) && !/[가-힣]/.test(String(v || ''));
/* 서류에 쓰는 전공(major)과 자격증·도구(cert). 모국어로 적었으면 이력서를 쓸 때 받은 한국어(S.words)를 쓴다.
   학생이 그 뒤에 조건을 바꿨으면(of가 다르면) 옛 번역을 쓰지 않는다 */
export const wordOf = (S, k) => { const v = String(S[k] || '').trim(), w = S.words?.[k]; return (w && w.of === v && String(w.ko || '').trim()) || v; };
/* 이력서의 기간은 묶음에 하나다. 기간을 가진 문장을 뺐으면 같은 묶음에서 쓰는 첫 문장으로 옮긴다 */
export function holdPeriod(res) {
  const has = s => !!String(s.period || '').trim();
  return [...new Set(res.map(s => s.section))].reduce((list, sec) => {
    const mine = list.filter(s => s.section === sec), to = mine.find(used), from = mine.find(s => !used(s) && has(s));
    if (!to || !from || mine.some(s => used(s) && has(s))) return list;
    return list.map(s => (s === to ? { ...s, period: from.period } : s === from ? { ...s, period: '' } : s));
  }, res);
}

export const splitVals = v => (Array.isArray(v) ? v : String(v ?? '').split(/[,/]/)).map(x => String(x).trim()).filter(Boolean);

/* 승인된 문장을 문단으로 묶는다. 빈 줄(\n\n)이 있으면 거기서 나누고, 없으면 3문장까지 한 문단으로 묶는다 */
export function paragraphsOf(list, max = 3) {
  const out = []; let buf = [], n = 0;
  const flush = () => { if (buf.length) { out.push(buf.join(' ')); buf = []; n = 0; } };
  for (const s of list) {
    const raw = String((s && typeof s === 'object' ? s.ko : s) ?? '').trim(); if (!raw) continue;
    const pieces = raw.split(/\n\s*\n+/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    if (pieces.length > 1) flush();
    for (const p of pieces) { buf.push(p); if (++n >= max || pieces.length > 1) flush(); }
  }
  flush(); return out;
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hit = (txt, a) => (/^[A-Za-z0-9.\s+-]+$/.test(a) && /[a-z]/i.test(a)
  ? new RegExp('(^|[^A-Za-z0-9])' + escapeRe(a) + '(?![A-Za-z0-9])', 'i').test(txt)
  : txt.toLowerCase().includes(a.toLowerCase()));

/* 직무 분야(한국어), 공고 직무 이름 같은 글을 트랙 id('it', 'marketing' …)로 바꾼다. 모르면 general */
export function resolveTrack(raw, schema) {
  const presets = schema?.presets || {}, ids = (schema?.trackIds || Object.keys(presets)).filter(id => id !== 'general');
  const s = String(raw ?? '').trim(); if (!s) return 'general';
  const lower = s.toLowerCase();
  if (presets[s]) return s; if (presets[lower]) return lower;
  for (const id of ids) {
    const p = presets[id]; if (!p) continue;
    if (s === p.jobCategory || s === p.label || (p.aliases || []).some(a => a.toLowerCase() === lower)) return id;
  }
  for (const id of ids) if ((presets[id]?.aliases || []).some(a => hit(s, a))) return id;
  return 'general';
}

/* 확인한 글에 도구 목록(TOOL_CATALOG)의 낱말이 그대로 나올 때만 도구 이름을 넣는다 */
export function extractTools(text, schema) {
  const s = String(text ?? ''); if (!s.trim()) return [];
  const out = [];
  for (const t of (schema?.tools || [])) {
    if (out.includes(t.label)) continue;
    if ((t.keywords || []).some(k => hit(s, k))) out.push(t.label);
  }
  return out;
}

/* PDF로 저장할 때의 파일 이름: 이력서_이름_회사. 파일 이름에 쓸 수 없는 글자는 뺀다 */
const DOC_NAME = { letter: '자기소개서', resume: '이력서', portfolio: '포트폴리오', onepager: '입사 전 제안' };
export const fileTitle = S => [DOC_NAME[S.tab] || '서류', S.name, S.job?.company].map(x => String(x || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('_');
/* 지금 공고(우리 표의 공고 또는 붙여 넣은 글)의 회사·직무·분야 */
export function jobInfo(S) {
  const j = S.job;
  return {
    company: j?.company || null,
    role: j?.title || (S.text ? String(S.text).split('\n').map(x => x.trim()).filter(Boolean)[0] || null : null),
    category: j?.category || null
  };
}
export function currentTrack(S, schema) {
  const j = jobInfo(S);
  return resolveTrack(j.category || j.role || (S.jobs || [])[0] || '', schema);
}
const FALLBACK = { label: '공통', aliases: [], domainFields: [], displayPriority: ['situation', 'actions', 'outcome', 'relevance', 'artifacts'] };
export const presetOf = (schema, track) => schema?.presets?.[track] || schema?.presets?.general || FALLBACK;

export const topikText = S => (S.topik ? 'TOPIK ' + S.topik + '급' : 'TOPIK 없음');
export const koreanLevel = S => topikText(S) + (S.kiip ? ', 사회통합프로그램 ' + S.kiip + '단계' : '');
/* 자격증 이름이 없으면 "자격과 도구" 대신 "사용 기술"로 적는다(서버 evidence.skillsLabel과 같은 규칙) */
const CERT = /(기사|기능사|기능장|산업기사|자격증|면허|자격|컴퓨터활용능력|컴활|워드프로세서|한국사능력검정|TOEIC|토익|OPIc|오픽|토플|TOEFL|IELTS|MOS)/i;
export const skillsLabel = s => { const v = String(s || '').trim(); return !v ? '' : (CERT.test(v) ? '자격과 도구' : '사용 기술'); };

const degreeLine = S => [S.school, wordOf(S, 'major'), S.degree].map(x => String(x || '').trim()).filter(Boolean).join(' · ');
/* 이력서 기본 칸. 서버가 준 r.profile(label, value)이 있으면 그 값을 쓰고(기술 칸 이름 skillsLabel 포함),
   학교는 서버로 보내지 않으므로 학력에만 화면에서 곁들인다. 비자·연락처·이메일도 화면에서만 넣는다 */
export function resumeRows(S) {
  const server = Array.isArray(S.resumeProfile) ? S.resumeProfile.filter(r => r && r.label && r.value) : null;
  let rows;
  if (server && server.length) {
    const cert = wordOf(S, 'cert');
    rows = server.map(({ label, value }) => [label, label === '학력' ? degreeLine(S) || value : cert && (label === '사용 기술' || label === '자격과 도구') ? cert : value]);
  } else {
    const cert = wordOf(S, 'cert');
    rows = [
      ['학력', degreeLine(S)],
      ['한국어', koreanLevel(S)],
      ['언어', (S.langs || []).join(', ')],
      [skillsLabel(cert) || '사용 기술', cert],
      ['회사 경력', S.years ? S.years + '년' : '']
    ];
  }
  rows = rows.filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
  if (!rows.some(([k]) => k === '학력')) {
    const deg = degreeLine(S);
    if (deg) rows.unshift(['학력', deg]);
  }
  if (!rows.some(([k]) => k === '비자') && S.visa) rows.push(['비자', S.visa]);
  if (String(S.phone || '').trim()) rows.push(['연락처', S.phone.trim()]);
  if (String(S.email || '').trim()) rows.push(['이메일', S.email.trim()]);
  return rows;
}

function profileOf(S) {
  const cert = wordOf(S, 'cert');
  const serverLabel = (Array.isArray(S.resumeProfile) ? S.resumeProfile : []).map(r => r?.label).find(l => l === '사용 기술' || l === '자격과 도구');
  const degree = degreeLine(S);
  return {
    photoSlot: true,
    degree: degree || null,
    koreanLevel: koreanLevel(S),
    languages: S.langs || [],
    skillsLabel: serverLabel || skillsLabel(cert) || null,
    skills: splitVals(cert),
    workYears: S.years ? S.years + '년' : null
  };
}

const HEAD = { '지원 동기': '지원 동기', '관련 경험': '직무 관련 경험', '직무 관련 경험': '직무 관련 경험', '입사 후 할 일': '입사 후 포부', '입사 후 포부': '입사 후 포부' };
const PART = { '상황': 'situation', '한 일': 'actions', '결과': 'outcome', '이어지는 점': 'relevance', '직무 연결': 'relevance' };
const refsOf = list => [...new Set(list.flatMap(r => r.refs || []).map(String))];

/* 화면의 서류 상태를 통합 스키마 모양 { track, coverLetter, resume, portfolio }로 묶는다 */
export function buildBundle(S, schema) {
  const trackId = currentTrack(S, schema), preset = presetOf(schema, trackId), job = jobInfo(S);
  const qs = S.qs || [], groups = new Map();
  for (const s of S.sents.filter(used)) {
    let hd = String(s.section || '').trim() || '직무 관련 경험'; hd = HEAD[hd] || hd;
    const m = /^문항\s*(\d+)$/.exec(hd); if (m && qs[Number(m[1]) - 1]?.text) hd = qs[Number(m[1]) - 1].text;
    if (!groups.has(hd)) groups.set(hd, []);
    groups.get(hd).push(s);
  }
  const sections = [...groups].map(([heading, rows]) => ({ heading, paragraphs: paragraphsOf(rows), evidenceIds: refsOf(rows) })).filter(x => x.paragraphs.length);
  const coverLetter = { company: job.company, role: job.role, sections, evidenceIds: [...new Set(sections.flatMap(x => x.evidenceIds))] };

  const rGroups = new Map();
  for (const s of S.res.filter(used)) { const t = String(s.section || '').trim() || '경험'; if (!rGroups.has(t)) rGroups.set(t, []); rGroups.get(t).push(s); }
  const experiences = [...rGroups].map(([title, rows]) => ({
    title, period: rows.map(r => String(r.period || '').trim()).find(Boolean) || null, role: null,
    highlights: rows.map(r => String(r.ko || '').trim()).filter(Boolean), evidenceIds: refsOf(rows)
  })).filter(x => x.highlights.length);
  const resume = { profile: profileOf(S), experiences, evidenceIds: [...new Set(experiences.flatMap(x => x.evidenceIds))] };

  const pGroups = new Map();
  for (const s of S.port.filter(used)) { const t = String(s.section || '').trim() || '경험'; if (!pGroups.has(t)) pGroups.set(t, []); pGroups.get(t).push(s); }
  const cases = [];
  for (const [title, rows] of pGroups) {
    const partOf = r => PART[String(r.part || '').trim()] || 'actions';
    const take = k => rows.filter(r => partOf(r) === k).map(r => String(r.ko || '').trim()).filter(Boolean);
    const situation = take('situation'), actions = take('actions'), outcome = take('outcome'), relevance = take('relevance');
    if (!situation.length && !actions.length && !outcome.length && !relevance.length) continue;
    const refs = refsOf(rows);
    /* 도구는 이 경험에서 실제로 한 일(상황·한 일·결과)의 글과 그 근거에서만 찾는다.
       이어지는 점(직무 연결)·wish 와 공고(P)에만 있는 도구 이름은 이 경험에서 쓴 도구가 아니다 */
    const workRows = rows.filter(r => partOf(r) !== 'relevance' && r.kind !== 'wish');
    const workRefs = refsOf(workRows).filter(k => /^[FS]/.test(k));
    const sourceText = [...new Set([...workRows.map(r => String(r.ko || '').trim()), ...workRefs.map(k => String(S.sources?.[k]?.text || '').trim())])].filter(Boolean).join('\n');
    cases.push({
      id: 'case-' + (cases.length + 1), title, period: null, role: null, summary: null,
      situation: situation.join(' ') || null, actions, outcome: outcome.join(' ') || null, relevance: relevance.join(' ') || null,
      tools: extractTools(sourceText, schema), metrics: [], artifacts: [], evidenceIds: refs,
      domainFields: Object.fromEntries((preset.domainFields || []).map(f => [f.key, null]))
    });
  }
  const portfolio = { track: trackId, cases, evidenceIds: [...new Set(cases.flatMap(c => c.evidenceIds))] };
  return { track: trackId, coverLetter, resume, portfolio };
}

/* ---------- 회사별 '입사 전 제안 · 아이디어 1장' ---------- */
/* 예시 초안의 상대 언어 코드(vi 등)를 한국어 이름으로. 모르는 코드는 '모국어'로 둔다 */
export const ONE_PAGER_LANG = { vi: '베트남어', zh: '중국어', en: '영어', ja: '일본어', th: '태국어', mn: '몽골어', uz: '우즈베크어', id: '인도네시아어', tl: '필리핀어', my: '미얀마어', km: '캄보디아어', bn: '벵골어', ne: '네팔어', lo: '라오어', kk: '카자흐어', ky: '키르기스어', hi: '힌디어', ur: '우르두어', ru: '러시아어', ms: '말레이어', si: '스리랑카어' };
export const onePagerLangName = code => ONE_PAGER_LANG[String(code || '').toLowerCase()] || '모국어';
/* 복사용 글자(한국어). 종이에 보이는 것과 같은 순서다 */
export function onePagerText(S) {
  const d = S.onePager; if (!d) return '';
  const out = [d.badge || '', '', String(d.title || ''), '', '왜 제가 잘 맞나'];
  for (const w of d.whyMe || []) out.push('- ' + w.ko);
  out.push('', '입사 후 첫 4주 아이디어');
  for (const x of d.ideas || []) out.push('- ' + x.step + ' · ' + x.title + '\n  ' + x.what + '\n  결과물: ' + x.output);
  const bs = d.bilingualSample;
  if (bs) {
    const name = onePagerLangName(bs.language);
    out.push('', '한국어 ↔ ' + name + ' 예시 초안', '한국어: ' + bs.ko, name + ': ' + bs.native);
  }
  if (d.disclaimer) out.push('', d.disclaimer);
  return out.join('\n');
}

/* ---------- 복사용 글자(한국어) ---------- */
export function resumeText(S) {
  const name = String(S.name || '').trim() || '(직접 적으세요)';
  const head = [['이름', name], ...resumeRows(S)].filter(([, v]) => v && String(v).trim()).map(([k, v]) => k + ': ' + v).join('\n');
  const groups = [...new Set(S.res.filter(used).map(s => s.section))].map(t => {
    const rows = S.res.filter(s => s.section === t && used(s)), when = S.res.find(s => s.section === t && s.period)?.period;
    return '■ ' + t + (when ? ' (' + when + ')' : '') + '\n' + rows.map(s => '- ' + s.ko).join('\n');
  }).join('\n');
  return head + '\n\n경험\n' + groups;
}
export function portfolioText(S) {
  return [...new Set(S.port.map(s => s.section))].map(t => {
    const rows = S.port.filter(s => s.section === t && used(s)); if (!rows.length) return '';
    return '■ ' + t + '\n' + [...new Set(rows.map(s => s.part))].map(p => '- ' + p + ': ' + rows.filter(s => s.part === p).map(s => s.ko).join(' ')).join('\n');
  }).filter(Boolean).join('\n\n');
}
