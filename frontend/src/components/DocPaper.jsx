/* 제출용 서류 3종 미리보기 양식. 안의 글은 한국 회사에 낼 한국어 문서라 늘 한국어로 그린다.
   보내기 전 확인용 화면 문구는 Documents.jsx에서 화면 언어로 따로 보여 준다 */
import { useRef, useState } from 'react';
import { BadgeCheck, ExternalLink, ImagePlus, Link2 } from 'lucide-react';
import { buildBundle, jobInfo, onePagerLangName, presetOf, resumeRows } from '../docRender.js';
import { set, useT } from '../store.js';

const Chip = ({ k, v }) => <span className="doc-chip"><b>{k}</b> {v}</span>;

/* ① 자기소개서: 소제목 3단 문단형 (지원 동기 / 직무 관련 경험 / 입사 후 포부) */
export function CoverPaper({ S, schema }) {
  const b = buildBundle(S, schema), preset = presetOf(schema, b.track);
  const job = { company: b.coverLetter.company, role: b.coverLetter.role };
  const headline = [job.company, job.role].filter(Boolean).join(' · ') || '지원 자기소개서', name = String(S.name || '').trim();
  return <article lang="ko" className="doc-paper doc-cover" data-doc="coverLetter" data-track={b.track} data-evidence-ids={b.coverLetter.evidenceIds.join(',')}>
    <div className="doc-masthead">
      <span className="doc-kind">자기소개서</span>
      <h3 className="doc-headline">{headline}</h3>
      {name && <p className="doc-who">지원자 <b>{name}</b></p>}
      <p className="doc-sub">지원 직무 분야 · {preset.label || '공통'}</p>
    </div>
    {b.coverLetter.sections.length
      ? b.coverLetter.sections.map(sec => <section key={sec.heading} className="cv-section" data-section={sec.heading} data-evidence-ids={sec.evidenceIds.join(',')}>
          <h4>{sec.heading}</h4>
          {sec.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </section>)
      : <p className="doc-empty">아직 승인된 문장이 없습니다. 아래에서 문장을 확인하거나 “맞아요, 넣기”를 눌러 주세요.</p>}
  </article>;
}

/* ② 이력서: 증명사진 자리 + 두 칸 표 + 기간 칩이 붙은 경험 타임라인 */
export function ResumePaper({ S, schema }) {
  const b = buildBundle(S, schema), rows = resumeRows(S), job = jobInfo(S), name = String(S.name || '').trim();
  return <article lang="ko" className="doc-paper doc-resume" data-doc="resume" data-track={b.track} data-evidence-ids={b.resume.evidenceIds.join(',')}>
    <div className="res-head">
      <div className="res-id">
        <span className="doc-kind">이력서</span>
        <h3 className={'res-name' + (name ? '' : ' is-empty')}>{name || '이름'}</h3>
        <p className="res-role">{[job.role, job.company].filter(Boolean).join(' · ') || '지원 직무'}</p>
      </div>
      <div className="photo-slot" role="img" aria-label="증명사진 자리 (3×4)"><span>증명사진<br />3 × 4</span></div>
    </div>
    {rows.length > 0 && <table className="res-table"><tbody>
      {rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{String(v)}</td></tr>)}
    </tbody></table>}
    <section className="res-timeline">
      <h4>경험</h4>
      {b.resume.experiences.length
        ? <ol className="res-list">{b.resume.experiences.map((e, i) => <li key={i} className="res-item">
            <div className="res-item-head">
              <strong>{e.title}</strong>
              {e.period && <Chip k="기간" v={e.period} />}
              {e.role && <Chip k="역할" v={e.role} />}
            </div>
            <ul className="res-highlights">{e.highlights.map((x, j) => <li key={j}>{x}</li>)}</ul>
          </li>)}</ol>
        : <p className="doc-empty">아직 승인된 이력서 항목이 없습니다.</p>}
    </section>
  </article>;
}

/* ---------- ③ 포트폴리오: 결과물 링크 · 스크린샷 자리 ----------
   링크와 이미지는 화면 상태(S.pfSlots)에만 남고 서버로 보내지 않는다.
   이미지는 URL.createObjectURL로 만든 이 탭 전용 미리보기라 새로고침하면 사라진다 */
const SLOT_LABEL = {
  eng: 'GitHub / 데모 링크 · 스크린샷',
  ed: '캠페인 이미지 · 게시물 링크',
  tl: '결과물 링크 · 캡처'
};
const slotKeyOf = c => c.id + '|' + c.title;
const slotOf = (S, key) => (S && S.pfSlots && S.pfSlots[key]) || {};

function saveSlot(key, patch) {
  set(s => {
    const prev = (s.pfSlots && s.pfSlots[key]) || {};
    const next = { ...prev, ...patch };
    const slots = { ...(s.pfSlots || {}) };
    if (!next.url && !next.img) delete slots[key]; else slots[key] = next;
    return { pfSlots: slots };
  });
}

/* http·https 주소만 받는다. 앞에 https://를 빼고 적었으면 붙인다 */
function cleanUrl(raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}
const shortUrl = u => {
  try {
    const x = new URL(u);
    return (x.host.replace(/^www\./, '') + x.pathname + x.search).replace(/\/$/, '');
  } catch { return u; }
};

function ArtifactSlot({ id, variant, slot, artifacts = [], lead = false }) {
  const t = useT();
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState(''), [msg, setMsg] = useState('');
  const fileRef = useRef(null);
  const url = slot.url || '', img = slot.img || '';
  const empty = !url && !img && artifacts.length === 0;
  const openEditor = () => { setDraft(url); setMsg(''); setEditing(true); };
  const submit = e => {
    e.preventDefault();
    const v = cleanUrl(draft);
    if (!v) { setMsg(t('http 또는 https 주소만 넣을 수 있어요.')); return; }
    saveSlot(id, { url: v }); setEditing(false); setDraft(''); setMsg('');
  };
  const pickImage = e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { setMsg(t('이미지 파일만 넣을 수 있어요.')); return; }
    if (img.startsWith('blob:')) { try { URL.revokeObjectURL(img); } catch { /* 지나간다 */ } }
    saveSlot(id, { img: URL.createObjectURL(f), name: f.name }); setMsg('');
  };
  const clear = which => {
    if (which === 'img') {
      if (img.startsWith('blob:')) { try { URL.revokeObjectURL(img); } catch { /* 지나간다 */ } }
      saveSlot(id, { img: '', name: '' });
    } else { saveSlot(id, { url: '' }); setEditing(false); }
    setMsg('');
  };
  const pick = () => fileRef.current?.click();
  return <div className={'pf-art pf-art-' + variant + (lead ? ' is-lead' : '') + (empty ? ' is-empty' : '')} data-slot-for={id}>
    <div className="pf-art-head">
      <span className="pf-art-label">{SLOT_LABEL[variant]}</span>
      <span className="pf-art-note no-print">{t('이 브라우저에만 남고 서버로 보내지 않습니다.')}</span>
    </div>
    {img
      ? <figure className="pf-shot has-img">
          <img src={img} alt={slot.name || t('스크린샷 미리보기')} />
          <figcaption className="no-print">
            <span className="pf-shot-name">{slot.name}</span>
            <button type="button" className="pf-btn" onClick={pick}>{t('이미지 바꾸기')}</button>
            <button type="button" className="pf-btn" onClick={() => clear('img')} aria-label={t('이미지 지우기')}>{t('지우기')}</button>
          </figcaption>
        </figure>
      : <button type="button" className="pf-shot pf-shot-empty no-print" onClick={pick} data-slot-pick={variant}>
          <ImagePlus size={variant === 'ed' && lead ? 24 : 17} aria-hidden="true" />
          <span>{t('이미지 넣기')}</span>
        </button>}
    <div className="pf-links">
      {url && <a className="pf-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={t('결과물 링크 열기') + ': ' + shortUrl(url)}>
        <Link2 size={13} aria-hidden="true" /><span>{shortUrl(url)}</span><ExternalLink size={12} aria-hidden="true" />
      </a>}
      {artifacts.map((a, i) => <span key={i} className="pf-link is-static"><Link2 size={13} aria-hidden="true" /><span>{a.label} — {a.url}</span></span>)}
      <span className="pf-slot-actions no-print">
        {url
          ? <><button type="button" className="pf-btn" onClick={openEditor}>{t('링크 바꾸기')}</button>
              <button type="button" className="pf-btn" onClick={() => clear('url')} aria-label={t('링크 지우기')}>{t('지우기')}</button></>
          : <button type="button" className="pf-btn" onClick={openEditor} data-slot-link={variant}><Link2 size={13} aria-hidden="true" />{t('링크 넣기')}</button>}
      </span>
    </div>
    {editing && <form className="pf-slot-form no-print" onSubmit={submit}>
      <input className="pf-input" type="text" inputMode="url" autoFocus value={draft} maxLength={500}
        onChange={e => { setDraft(e.target.value); if (msg) setMsg(''); }}
        placeholder="https://github.com/..." aria-label={t('링크 주소')} data-slot-input={variant} />
      <button type="submit" className="pf-btn primary">{t('저장하기')}</button>
      <button type="button" className="pf-btn" onClick={() => { setEditing(false); setMsg(''); }}>{t('취소')}</button>
      {msg && <p className="pf-msg" role="alert">{msg}</p>}
    </form>}
    {!editing && msg && <p className="pf-msg" role="alert">{msg}</p>}
    <input ref={fileRef} className="pf-file no-print" type="file" accept="image/*" onChange={pickImage}
      aria-label={t('스크린샷 이미지 선택')} data-slot-file={variant} />
  </div>;
}

/* 지표·직무별 칸 같은 추가 근거가 실제로 있을 때만 그린다(지금 서버는 빈 값으로 둔다) */
function Extras({ c, preset }) {
  const rows = (preset.domainFields || []).map(f => [f.label, c.domainFields?.[f.key]])
    .filter(([, v]) => (Array.isArray(v) ? v.length : (v !== null && v !== undefined && String(v).trim() !== '')));
  if (!c.metrics.length && !rows.length) return null;
  return <>
    {c.metrics.length > 0 && <div className="pf-block pf-metrics"><span className="pf-label">지표</span>
      <div className="pf-chips">{c.metrics.map((m, i) => <Chip key={i} k={m.label} v={m.value} />)}</div></div>}
    {rows.length > 0 && <dl className="pf-domain">{rows.flatMap(([k, v]) => [<dt key={'t' + k}>{k}</dt>, <dd key={'d' + k}>{Array.isArray(v) ? v.join(', ') : String(v)}</dd>])}</dl>}
  </>;
}

const pad2 = n => String(n + 1).padStart(2, '0');

/* IT·개발 — Engineering Case Grid: 짙은 슬레이트 배너 · 기술 스택 바 · 2열 사례 그리드 */
function EngineeringPortfolio({ pf, preset, job, title, sub, slots }) {
  const stack = [...new Set(pf.cases.flatMap(c => c.tools || []))];
  return <article lang="ko" className="doc-paper doc-portfolio pf-engineering" data-doc="portfolio" data-track={pf.track} data-layout="it" data-evidence-ids={pf.evidenceIds.join(',')}>
    <div className="eng-head">
      <div className="eng-top">
        <span className="eng-kicker">PORTFOLIO <i aria-hidden="true">//</i> ENGINEERING</span>
        <span className="track-badge eng-track">{preset.label || '공통'}</span>
      </div>
      <h3 className="eng-title">{title}</h3>
      <p className="eng-sub">{sub}</p>
      {stack.length > 0 && <div className="eng-stack">
        <span className="eng-stack-k">기술 스택</span>
        <div className="eng-stack-list">{stack.map(x => <code key={x}>{x}</code>)}</div>
      </div>}
    </div>
    {pf.cases.length
      ? <ol className="eng-grid">{pf.cases.map((c, i) => {
          const key = slotKeyOf(c);
          return <li key={c.id} className="eng-case" data-case-id={c.id}>
            <div className="eng-case-head">
              <span className="eng-idx">{pad2(i)}</span>
              <h4>{c.title}</h4>
            </div>
            {(c.period || c.role) && <div className="eng-chips">
              {c.period && <Chip k="기간" v={c.period} />}
              {c.role && <Chip k="역할" v={c.role} />}
            </div>}
            <div className="eng-blocks">
              {c.situation && <div className="eng-block eng-problem"><span className="eng-k">상황</span><p>{c.situation}</p></div>}
              {c.actions.length > 0 && <div className="eng-block eng-impl"><span className="eng-k">구현·해결</span>
                <ul>{c.actions.map((a, j) => <li key={j}>{a}</li>)}</ul></div>}
              {c.outcome && <div className="eng-block eng-result"><span className="eng-k">결과</span><p>{c.outcome}</p></div>}
              {c.relevance && <div className="eng-block eng-fit"><span className="eng-k">직무 연결</span><p>{c.relevance}</p></div>}
              <Extras c={c} preset={preset} />
            </div>
            {c.tools.length > 0 && <div className="eng-tools"><span className="eng-tools-k">도구</span>{c.tools.map(x => <code key={x}>{x}</code>)}</div>}
            <ArtifactSlot id={key} variant="eng" slot={slots[key] || {}} artifacts={c.artifacts} />
          </li>;
        })}</ol>
      : <p className="doc-empty">아직 승인된 사례가 없습니다.</p>}
  </article>;
}

/* 마케팅·콘텐츠·디자인 — Editorial Visual Card: 밝은 매거진 헤더 · 리드 카드 성과 배너 · 2열 카드 */
function EditorialPortfolio({ pf, preset, job, title, sub, slots }) {
  return <article lang="ko" className="doc-paper doc-portfolio pf-editorial" data-doc="portfolio" data-track={pf.track} data-layout="marketing" data-evidence-ids={pf.evidenceIds.join(',')}>
    <div className="ed-head">
      <div className="ed-top">
        <span className="ed-kicker">PORTFOLIO</span>
        <span className="track-badge ed-track">{preset.label || '공통'}</span>
      </div>
      <h3 className="ed-title">{title}</h3>
      <p className="ed-sub">{sub}</p>
      <span className="ed-hair" aria-hidden="true" />
    </div>
    {pf.cases.length
      ? <ol className="ed-cases">{pf.cases.map((c, i) => {
          const lead = i === 0, key = slotKeyOf(c);
          return <li key={c.id} className={'ed-case' + (lead ? ' ed-lead' : '')} data-case-id={c.id}>
            {lead && c.outcome && <div className="ed-callout"><span className="ed-callout-k">성과 · 결과</span><p>{c.outcome}</p></div>}
            <div className="ed-case-head">
              <span className="ed-num">{pad2(i)}</span>
              <div className="ed-case-titles">
                <h4>{c.title}</h4>
                {(c.period || c.role) && <div className="ed-chips">
                  {c.period && <Chip k="기간" v={c.period} />}
                  {c.role && <Chip k="역할" v={c.role} />}
                </div>}
              </div>
            </div>
            {c.tools.length > 0 && <div className="ed-pills">{c.tools.map(x => <span key={x} className="ed-pill"><i aria-hidden="true" />{x}</span>)}</div>}
            {!lead && c.outcome && <div className="ed-callout is-small"><span className="ed-callout-k">성과 · 결과</span><p>{c.outcome}</p></div>}
            <div className={'ed-body' + (lead ? ' ed-body-lead' : '')}>
              <div className="ed-text">
                {c.situation && <div className="ed-block"><span className="ed-k">상황</span><p>{c.situation}</p></div>}
                {c.actions.length > 0 && <div className="ed-block"><span className="ed-k">한 일</span>
                  <ul>{c.actions.map((a, j) => <li key={j}>{a}</li>)}</ul></div>}
                <Extras c={c} preset={preset} />
              </div>
              <div className="ed-visual">
                <ArtifactSlot id={key} variant="ed" slot={slots[key] || {}} artifacts={c.artifacts} lead={lead} />
              </div>
            </div>
            {c.relevance && <div className="ed-ribbon"><span className="ed-ribbon-k">직무 연결</span><p>{c.relevance}</p></div>}
          </li>;
        })}</ol>
      : <p className="doc-empty">아직 승인된 사례가 없습니다.</p>}
  </article>;
}

/* 서비스·사무·판매·기타 — Clean Timeline Summary: 청록 노드 타임라인 · 라벨/내용 행 */
function TimelinePortfolio({ pf, preset, job, title, sub, slots }) {
  return <article lang="ko" className="doc-paper doc-portfolio pf-timeline" data-doc="portfolio" data-track={pf.track} data-layout="default" data-evidence-ids={pf.evidenceIds.join(',')}>
    <div className="tl-head">
      <div className="tl-top">
        <span className="doc-kind">포트폴리오</span>
        <span className="track-badge tl-track">{preset.label || '공통'}</span>
      </div>
      <h3 className="tl-title">{title}</h3>
      <p className="tl-sub">{sub}</p>
    </div>
    {pf.cases.length
      ? <ol className="tl-rail">{pf.cases.map((c, i) => {
          const key = slotKeyOf(c);
          return <li key={c.id} className="tl-item" data-case-id={c.id}>
            <span className="tl-dot" aria-hidden="true">{pad2(i)}</span>
            <div className="tl-card">
              <h4 className="tl-case-title">{c.title}</h4>
              <dl className="tl-rows">
                {(c.period || c.role) && <div className="tl-row"><dt>역할 · 기간</dt><dd>{[c.role, c.period].filter(Boolean).join(' · ')}</dd></div>}
                {c.situation && <div className="tl-row"><dt>상황</dt><dd>{c.situation}</dd></div>}
                {c.actions.length > 0 && <div className="tl-row"><dt>핵심 행동</dt><dd><ul>{c.actions.map((a, j) => <li key={j}>{a}</li>)}</ul></dd></div>}
                {c.outcome && <div className="tl-row"><dt>결과</dt><dd>{c.outcome}</dd></div>}
                {c.tools.length > 0 && <div className="tl-row"><dt>도구</dt><dd className="tl-tools">{c.tools.map(x => <span key={x} className="doc-chip">{x}</span>)}</dd></div>}
                {c.relevance && <div className="tl-row tl-row-fit"><dt>직무 연결</dt><dd>{c.relevance}</dd></div>}
                {c.metrics.length > 0 && <div className="tl-row"><dt>지표</dt><dd className="tl-tools">{c.metrics.map((m, j) => <Chip key={j} k={m.label} v={m.value} />)}</dd></div>}
              </dl>
              <Extras c={c} preset={preset} />
              <ArtifactSlot id={key} variant="tl" slot={slots[key] || {}} artifacts={c.artifacts} />
            </div>
          </li>;
        })}</ol>
      : <p className="doc-empty">아직 승인된 사례가 없습니다.</p>}
  </article>;
}

/* 포트폴리오: 지원 직무 분야에 따라 세 가지 다른 양식으로 그린다 */
export function PortfolioPaper({ S, schema }) {
  const b = buildBundle(S, schema), pf = b.portfolio, preset = presetOf(schema, pf.track), job = jobInfo(S);
  const title = [job.role, job.company].filter(Boolean).join(' · ') || '경험 사례 정리';
  const name = String(S.name || '').trim(), sub = `${name ? `지원자 ${name} · ` : ''}경험 사례 ${pf.cases.length}개 · 지원 직무 분야 ${preset.label || '공통'}`;
  const slots = S.pfSlots || {};
  const props = { pf, preset, job, title, sub, slots };
  if (pf.track === 'it') return <EngineeringPortfolio {...props} />;
  if (pf.track === 'marketing') return <EditorialPortfolio {...props} />;
  return <TimelinePortfolio {...props} />;
}

/* ---------- ④ 1장 제안: 회사별 '입사 전 제안 · 아이디어 1장' ----------
   서버(POST /api/documents/one-pager)가 돌려준 data를 그대로 한 장 A4 종이로 그린다.
   한국 회사에 건네는 제안서라 종이 안의 글은 늘 한국어다(화면 언어는 탭과 오른쪽 패널이 맡는다).
   왜Me의 refs는 학생이 실제로 한 경험(F)이라 출처 이름을 작은 칩으로 곁들인다 */
const OP_BADGE = '입사 전 제안 · 아이디어 1장';
const OP_DISCLAIMER = '실제 경력이 아니라 지원 회사를 위해 미리 구상해 본 입사 전 아이디어입니다.';
export function OnePagerPaper({ data, sources = {} }) {
  if (!data) return null;
  const whyMe = Array.isArray(data.whyMe) ? data.whyMe : [];
  const ideas = Array.isArray(data.ideas) ? data.ideas : [];
  const bs = data.bilingualSample;
  const refName = r => (sources[r] && sources[r].label) || '';
  return <article lang="ko" className="doc-paper doc-onepager" data-doc="onePager">
    <span className="op-bar" aria-hidden="true" />
    <div className="op-head">
      <span className="op-badge"><BadgeCheck size={15} aria-hidden="true" />{data.badge || OP_BADGE}</span>
      <h3 className="op-title">{data.title}</h3>
    </div>
    {whyMe.length > 0 && <section className="op-sec op-why" data-section="whyMe">
      <h4 className="op-h">왜 제가 잘 맞나</h4>
      <ul className="op-why-list">{whyMe.map((w, i) => <li key={i}>
        <p>{w.ko}</p>
        {Array.isArray(w.refs) && w.refs.length > 0 && <span className="op-refs">{w.refs.map(r => <span key={r} className="op-ref" title={(sources[r] && sources[r].text) || undefined}>{refName(r) ? <><b>{r}</b> {refName(r)}</> : r}</span>)}</span>}
      </li>)}</ul>
    </section>}
    {ideas.length > 0 && <section className="op-sec op-ideas" data-section="ideas">
      <h4 className="op-h">입사 후 첫 4주 아이디어</h4>
      <ol className="op-steps">{ideas.map((x, i) => <li key={i} className="op-step">
        <span className="op-dot" aria-hidden="true">{i + 1}</span>
        <div className="op-card">
          <div className="op-step-head"><span className="op-when">{x.step}</span><h5>{x.title}</h5></div>
          <p className="op-what">{x.what}</p>
          <p className="op-out"><b>결과물</b><span>{x.output}</span></p>
        </div>
      </li>)}</ol>
    </section>}
    {bs && <section className="op-sec op-bi" data-section="bilingual">
      <h4 className="op-h">한국어 ↔ {onePagerLangName(bs.language)} 예시 초안 <span className="op-eg">{bs.label || '예시 초안'}</span></h4>
      <div className="op-bi-grid">
        <div className="op-bi-line"><span className="op-lang" lang="ko">한국어</span><p lang="ko">{bs.ko}</p></div>
        <div className="op-bi-line"><span className="op-lang" lang={bs.language}>{onePagerLangName(bs.language)}</span><p lang={bs.language === 'zh' ? 'zh-CN' : bs.language}>{bs.native}</p></div>
      </div>
    </section>}
    <p className="op-disc">{data.disclaimer || OP_DISCLAIMER}</p>
  </article>;
}
