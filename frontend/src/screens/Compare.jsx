/* #compare 두 공고 비교: 같은 경험으로 공고 A와 B를 나란히 견준다.
   확인한 경험과 받은 추천이 없으면 예시(SAMPLE)로 화면을 먼저 보여 주고, 내 경험으로 바뀌게 안내한다.
   서버를 더 부르지 않는다: 추천 응답(맞는 점·부족한 점·이어지는 점)과 확인한 경험만으로 계산한다 */
import { ArrowLeftRight, ArrowRight, Check, CircleAlert, CircleCheck, FileText, Info, Quote, Sparkles } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { Btn, Page, Status, Tag } from '../components/ui.jsx';
import { ShiftBadge } from '../components/ShiftBadge.jsx';
import { useEnds } from '../components/jobparts.jsx';
import { SAMPLE, compareData } from '../compare.js';
import { canGo, confirmed, go, makeDocsFor, openCompare } from '../flow.js';
import { payText } from '../words.js';

/* 공고 한 장. side: 'a' | 'b'. rows: 순위가 붙은 경험(배지 포함). out: 순위 밖 경험 */
function JobCard({ side, m, rows, out, demo, other }) {
  const t = useT(), S = useStore(), ends = useEnds(), j = m.job, good = m.good || [], lacking = m.lacking || [], showGood = good.slice(0, 6);
  return <article className={'cmp-card ' + side} aria-labelledby={'cmp-title-' + side}>
    <header className="cmp-card-head">
      <span className={'side-badge ' + side} aria-hidden="true">{side.toUpperCase()}</span>
      <div className="cmp-card-id">
        <p className="cmp-kicker">{t(side === 'a' ? '공고 A' : '공고 B')} · {t(j.category)}</p>
        <h2 id={'cmp-title-' + side} className="cmp-title" lang="ko">{j.title}</h2>
        <p className="cmp-co" lang="ko">{[j.company, j.area].filter(Boolean).join(' · ')}</p>
        <p className="cmp-pay" lang="ko">{[j.employment, payText(j.salary)].filter(Boolean).join(' · ')}{!j.salary && <span lang={S.ui}> · {t('급여 안 적혀 있음')}</span>}</p>
      </div>
      <Tag kind={j.deadline || j.untilFilled ? 'mine' : 'ask'}>{ends(j)}</Tag>
    </header>

    <section className="cmp-sec">
      <h3><CircleCheck size={18} aria-hidden="true" />{t('맞는 조건')}<span className="cnt">{good.length}</span></h3>
      {showGood.length > 0 ? <ul className="cmp-good">{showGood.map(x => <li key={x}><Check size={15} strokeWidth={2.6} aria-hidden="true" /><span lang="ko">{x}</span></li>)}</ul>
        : <p className="mute">{t('따로 적힌 맞는 조건이 없어요.')}</p>}
      {good.length > showGood.length && <p className="src">{t('조건이 더 있어요')}</p>}
      <h3><CircleAlert size={18} aria-hidden="true" />{t('부족한 점')}<span className="cnt">{lacking.length}</span></h3>
      {lacking.length > 0 ? <ul className="cmp-bad">{lacking.map(x => <li key={x}><CircleAlert size={15} aria-hidden="true" /><span lang="ko">{x}</span></li>)}</ul>
        : <p className="mute">{t('지금 조건에서 부족한 점은 없어요.')}</p>}
    </section>

    <section className="cmp-sec cmp-ranksec">
      <h3><Sparkles size={18} aria-hidden="true" />{t('이 공고에서 내 경험 순위')}</h3>
      {rows.length === 0 ? <p className="mute">{t('겹치는 직무 낱말이 있는 경험이 없어요.')}</p>
        : <ol className="cmp-rows">{rows.map(r => <li key={r.id} className={'cmp-row' + (r.rank === 1 ? ' top' : '')}>
          <span className="cmp-no" aria-hidden="true">{r.rank}</span>
          <div className="cmp-rowbody">
            <p className="cmp-exp" lang="ko"><span className="sr">{t('순위')} {r.rank} </span>{r.fact.ko}</p>
            {(r.terms.length > 0 || r.link) && <div className="cmp-terms">
              {r.terms.map(w => <span key={w} className="term" lang="ko">{w}</span>)}
              {r.link && <span className="term link">{t('이어지는 점 근거')}</span>}
            </div>}
            {r.rank === 1 && r.fact.quote && <blockquote className="cmp-quote">
              <Quote size={16} aria-hidden="true" />
              <span lang="ko">“{r.fact.quote}”</span>
              <cite>{t(demo ? '예시 답변 ' : '내 답변 ')}{r.fact.answer}</cite>
            </blockquote>}
          </div>
          <ShiftBadge shift={r.shift} big />
        </li>)}</ol>}
      {other && out.length > 0 && <p className="src cmp-out">{t('겹치는 말이 없어 순위 밖: ')}{out.map((x, i) => <span key={x.id} lang="ko">{i > 0 && ' / '}{x.fact.ko}</span>)}</p>}
    </section>

    <footer className="cmp-card-foot">
      {demo
        ? <button type="button" className="pill" onClick={() => set({ screen: 'profile' })}>{t('내 경험으로 해 보기')}<ArrowRight size={16} aria-hidden="true" /></button>
        : <button type="button" className="pill main" disabled={!!S.busy} onClick={() => makeDocsFor(j.id)}><FileText size={18} aria-hidden="true" />{t('이 공고로 서류 만들기')}</button>}
    </footer>
  </article>;
}

export default function Compare() {
  const S = useStore(), t = useT();
  const all = confirmed(S), mine = all.filter(f => !f.posting);
  const facts = mine.length ? mine : all, demo = facts.length === 0;
  const jobs = demo ? SAMPLE.jobs : (S.rec?.jobs || []);
  const data = compareData(demo ? SAMPLE.facts : facts, jobs, S.cmpA, S.cmpB);
  const sub = t('같은 경험으로 두 공고를 견줘 어느 쪽이 내 경험과 더 겹치는지 봐요. 합격 가능성은 아니에요.');

  if (!data) return <Page wide title={t('두 공고를 나란히 비교해 보세요')} sub={sub}>
    <p className="note">{t('공고를 아직 불러오지 않았어요. 내 경험으로 추천 공고를 불러오면 비교할 수 있어요.')}</p>
    <Status />
    <div className="row"><Btn main onClick={openCompare}>{t('공고 불러오기')}</Btn>
      <Btn onClick={() => go('experience')}>{t('경험 확인')}</Btn></div>
  </Page>;

  const { a, b, rowsA, rowsB, topA, topB, outA, outB, changed } = data;
  const setA = id => set(b && id === b.job.id ? { cmpA: id, cmpB: a.job.id } : { cmpA: id });
  const setB = id => set(b && id === a.job.id ? { cmpA: b.job.id, cmpB: id } : { cmpB: id });
  const swap = () => b && set({ cmpA: b.job.id, cmpB: a.job.id });
  return <Page wide title={t('두 공고를 나란히 비교해 보세요')} sub={sub}>
    {demo && <div className="cmp-demo" role="note">
      <p><Sparkles size={16} aria-hidden="true" /><b>{t('체험 예시')}</b> {t('지금은 체험 예시 데이터예요. 모국어로 경험을 말하면 내 경험과 내 공고로 바뀝니다.')}</p>
      <button type="button" className="pill main sm" onClick={() => set({ screen: 'profile' })}>{t('모국어로 시작하기')}<ArrowRight size={16} aria-hidden="true" /></button>
    </div>}

    <div className="cmp-pick no-print">
      <div className="cmp-field"><label htmlFor="cmp-a">{t('공고 A')}</label>
        <select id="cmp-a" value={a.job.id} onChange={e => setA(e.target.value)}>{jobs.map(m => <option key={m.job.id} value={m.job.id} lang="ko">{m.job.title} · {m.job.company}</option>)}</select></div>
      <button type="button" className="cmp-swapbtn" onClick={swap} disabled={!b} aria-label={t('A와 B 바꾸기')}><ArrowLeftRight size={18} aria-hidden="true" /></button>
      <div className="cmp-field"><label htmlFor="cmp-b">{t('공고 B')}</label>
        <select id="cmp-b" value={b ? b.job.id : ''} disabled={!b} onChange={e => setB(e.target.value)}>{jobs.filter(m => m.job.id !== a.job.id).map(m => <option key={m.job.id} value={m.job.id} lang="ko">{m.job.title} · {m.job.company}</option>)}</select></div>
    </div>
    {!b && <p className="note">{t('비교할 공고가 하나뿐이에요. 희망 직무를 바꾸면 다른 공고와 비교할 수 있어요.')}</p>}

    <div className="cmp-grid">
      <JobCard side="a" m={a} rows={rowsA} out={outA} demo={demo} other={!!b} />
      {b && <JobCard side="b" m={b} rows={rowsB} out={outB} demo={demo} other={!!b} />}
    </div>

    {b && <section className="cmp-why" aria-labelledby="cmp-why-title">
      <h2 id="cmp-why-title"><ArrowLeftRight size={20} aria-hidden="true" />{t('무엇이 1순위를 바꿨나')}</h2>
      {changed ? <>
        <div className="cmp-why-grid">
          <div className="cmp-why-col a">
            <span className="side-badge a" aria-hidden="true">A</span>
            <p className="cmp-why-k">{t('공고 A의 1순위')} · <span lang="ko">{a.job.title}</span></p>
            <p className="cmp-why-exp" lang="ko">{topA.fact.ko}</p>
            <div className="cmp-terms">{topA.terms.map(w => <span key={w} className="term" lang="ko">{w}</span>)}{topA.link && <span className="term link">{t('이어지는 점 근거')}</span>}</div>
          </div>
          <div className="cmp-why-col b">
            <span className="side-badge b" aria-hidden="true">B</span>
            <p className="cmp-why-k">{t('공고 B의 1순위')} · <span lang="ko">{b.job.title}</span></p>
            <p className="cmp-why-exp" lang="ko">{topB.fact.ko}</p>
            <div className="cmp-terms">{topB.terms.map(w => <span key={w} className="term" lang="ko">{w}</span>)}{topB.link && <span className="term link">{t('이어지는 점 근거')}</span>}</div>
          </div>
        </div>
        <p className="cmp-why-say">{t('1순위를 바꾼 건 공고마다 다른 직무 낱말이에요. 공고 A는 왼쪽 경험의 낱말이, 공고 B는 오른쪽 경험의 낱말이 공고의 업무 문구와 겹쳐 1순위가 됐어요.')}</p>
      </> : <p className="cmp-why-same"><b>{t('두 공고 모두 같은 경험이 1순위예요.')}</b> {topA && <span lang="ko">{topA.fact.ko}</span>}</p>}
      <p className="cmp-why-rule"><Info size={15} aria-hidden="true" /><span>{t('순위는 확인한 경험 문장과 공고의 직무·업무 낱말이 겹친 수, 그리고 서버가 "이어지는 점"의 근거로 쓴 경험에 점수를 주어 매긴 체험용 순위예요. AI 점수나 합격 가능성이 아니에요.')}</span></p>
    </section>}

    <p className="src cmp-note">{t('공고의 "맞는 조건"과 "부족한 점"은 서버의 규칙 추천 결과예요. 지원하기 전에 원래 공고를 다시 확인하세요.')}</p>
    <Status />
    <div className="row cmp-links no-print">
      {!demo && canGo('jobs') && <Btn small onClick={() => go('jobs')}>{t('공고 목록으로')}</Btn>}
      {!demo && S.fit && <Btn small onClick={() => go('fit')}>{t('맞춰 보기로')}</Btn>}
      {!demo && canGo('documents') && <Btn small onClick={() => go('documents')}>{t('내 서류로')}</Btn>}
    </div>
  </Page>;
}
