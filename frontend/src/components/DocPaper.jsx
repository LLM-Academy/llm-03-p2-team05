/* 제출용 서류 3종 미리보기 양식. 안의 글은 한국 회사에 낼 한국어 문서라 늘 한국어로 그린다.
   보내기 전 확인용 화면 문구는 Documents.jsx에서 화면 언어로 따로 보여 준다 */
import { buildBundle, jobInfo, presetOf, resumeRows } from '../docRender.js';

const Chip = ({ k, v }) => <span className="doc-chip"><b>{k}</b> {v}</span>;

/* ① 자기소개서: 소제목 3단 문단형 (지원 동기 / 직무 관련 경험 / 입사 후 포부) */
export function CoverPaper({ S, schema }) {
  const b = buildBundle(S, schema), preset = presetOf(schema, b.track);
  const job = { company: b.coverLetter.company, role: b.coverLetter.role };
  const headline = [job.company, job.role].filter(Boolean).join(' · ') || '지원 자기소개서';
  return <article className="doc-paper doc-cover" data-doc="coverLetter" data-track={b.track} data-evidence-ids={b.coverLetter.evidenceIds.join(',')}>
    <div className="doc-masthead">
      <span className="doc-kind">자기소개서</span>
      <h3 className="doc-headline">{headline}</h3>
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
  return <article className="doc-paper doc-resume" data-doc="resume" data-track={b.track} data-evidence-ids={b.resume.evidenceIds.join(',')}>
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

/* ③ 포트폴리오: 직무 트랙 배지 + 사례 카드 (상황 / 한 일 / 결과 / 직무 연결 + 결과물 자리) */
export function PortfolioPaper({ S, schema }) {
  const b = buildBundle(S, schema), pf = b.portfolio, preset = presetOf(schema, pf.track), job = jobInfo(S);
  const priority = preset.displayPriority?.length ? preset.displayPriority : ['situation', 'actions', 'outcome', 'relevance', 'artifacts'];
  const block = (c, key) => {
    if (key === 'situation') return c.situation ? <div key={key} className="pf-block pf-situation"><span className="pf-label">상황</span><p>{c.situation}</p></div> : null;
    if (key === 'actions') return c.actions.length > 0 ? <div key={key} className="pf-block pf-actions"><span className="pf-label">한 일</span><ul>{c.actions.map((a, i) => <li key={i}>{a}</li>)}</ul></div> : null;
    if (key === 'outcome') return c.outcome ? <div key={key} className="pf-block pf-outcome"><span className="pf-label">결과</span><p>{c.outcome}</p></div> : null;
    if (key === 'relevance') return c.relevance ? <div key={key} className="pf-block pf-relevance"><span className="pf-label">직무 연결</span><p>{c.relevance}</p></div> : null;
    if (key === 'metrics') return c.metrics.length > 0 ? <div key={key} className="pf-block pf-metrics"><span className="pf-label">지표</span>
      <div className="pf-chips">{c.metrics.map((m, i) => <Chip key={i} k={m.label} v={m.value} />)}</div></div> : null;
    if (key === 'domainFields') {
      const rows = (preset.domainFields || []).map(f => [f.label, c.domainFields?.[f.key]]).filter(([, v]) => (Array.isArray(v) ? v.length : (v !== null && v !== undefined && String(v).trim() !== '')));
      return rows.length > 0 ? <dl key={key} className="pf-domain">{rows.flatMap(([k, v]) => [<dt key={'t' + k}>{k}</dt>, <dd key={'d' + k}>{Array.isArray(v) ? v.join(', ') : String(v)}</dd>])}</dl> : null;
    }
    if (key === 'artifacts') return <div key={key} className={'pf-artifacts' + (c.artifacts.length ? '' : ' is-placeholder')}>
      <span className="pf-label">결과물</span>
      {c.artifacts.length ? <ul>{c.artifacts.map((a, i) => <li key={i}>{a.label} — {a.url}</li>)}</ul> : <span className="pf-artifact-slot">결과물 링크 · 캡처 자리</span>}
    </div>;
    return null;
  };
  return <article className="doc-paper doc-portfolio" data-doc="portfolio" data-track={pf.track} data-evidence-ids={pf.evidenceIds.join(',')}>
    <div className="pf-head">
      <div>
        <span className="doc-kind">포트폴리오</span>
        <h3 className="pf-title">{[job.role, job.company].filter(Boolean).join(' · ') || '경험 사례 정리'}</h3>
        <p className="pf-sub">경험 사례 {pf.cases.length}개 · 지원 직무 분야 {preset.label || '공통'}</p>
      </div>
      <span className="track-badge" data-track={pf.track}>{preset.label || '공통'}</span>
    </div>
    {pf.cases.length
      ? <ol className="pf-cases">{pf.cases.map((c, i) => <li key={c.id} className="pf-case" data-case-id={c.id}>
          <div className="pf-case-head"><span className="pf-num">{String(i + 1).padStart(2, '0')}</span><h4>{c.title}</h4></div>
          {(c.period || c.role || c.tools.length > 0) && <div className="pf-chips">
            {c.period && <Chip k="기간" v={c.period} />}
            {c.role && <Chip k="역할" v={c.role} />}
            {c.tools.map(t => <Chip key={t} k="도구" v={t} />)}
          </div>}
          <div className="pf-blocks">{priority.map(key => block(c, key)).filter(Boolean)}</div>
        </li>)}</ol>
      : <p className="doc-empty">아직 승인된 사례가 없습니다.</p>}
  </article>;
}
