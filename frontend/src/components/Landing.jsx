/* 시작 화면(#start)의 세 부분: 2 공고 비교 미리보기 카드, 01~04 단계 탭, 일반 AI 챗봇과 비교표 */
import { useState } from 'react';
import { ArrowLeftRight, ArrowRight, Briefcase, Check, Columns2, FileText, MessagesSquare, Minus, Sparkles } from 'lucide-react';
import { useT } from '../store.js';
import { openCompare } from '../flow.js';
import { SAMPLE, compareData } from '../compare.js';
import { ShiftBadge } from './ShiftBadge.jsx';

/* 미리보기는 늘 같은 예시 자료(SAMPLE)라 한 번만 계산한다 */
const PV = compareData(SAMPLE.facts, SAMPLE.jobs, '', '');

function PvJob({ side, m, rows }) {
  const t = useT();
  return <div className={'pv-job pv-job-' + side}>
    <p className="pv-kicker"><span className={'side-badge ' + side}>{side.toUpperCase()}</span>{t(side === 'a' ? '공고 A' : '공고 B')} · {t(m.job.category)}</p>
    <h3 className="pv-title" lang="ko">{m.job.title}</h3>
    <p className="pv-co" lang="ko">{m.job.company} · {m.job.area}</p>
    <ol className="pv-rows">{rows.map(r => <li key={r.id} className={'pv-row' + (r.rank === 1 ? ' top' : '')}>
      <span className="pv-no" aria-hidden="true">{r.rank}</span>
      <span className="pv-exp" lang="ko"><span className="sr">{t('순위')} {r.rank} </span>{r.fact.ko}</span>
      <ShiftBadge shift={r.shift} />
    </li>)}</ol>
  </div>;
}

export function PreviewCard() {
  const t = useT();
  return <section className="pv" aria-labelledby="pv-title">
    <div className="in">
      <div className="pv-card">
        <div className="pv-head">
          <h2 id="pv-title" className="mini-badge" tabIndex={-1}><Sparkles size={14} aria-hidden="true" />{t('1 학생 × 2 공고 비교 미리보기')}</h2>
          <button type="button" className="linkbtn" onClick={openCompare}>{t('비교 화면 열기')} <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
        <div className="pv-grid">
          <PvJob side="a" m={PV.a} rows={PV.rowsA} />
          <span className="pv-swap" aria-hidden="true"><ArrowLeftRight size={18} /></span>
          <PvJob side="b" m={PV.b} rows={PV.rowsB} />
        </div>
        <p className="pv-foot"><b>{t('같은 경험인데 공고에 따라 1순위가 바뀌어요.')}</b> {t('미리보기 데이터는 예시예요. 내 경험으로 바꿔 보려면 모국어로 시작하세요.')}</p>
      </div>
    </div>
  </section>;
}

/* 01~04 단계 탭. 누르면 아래 칸이 바뀐다 */
export function StepTabs() {
  const t = useT(), [at, setAt] = useState(0);
  const steps = [
    { no: '01', label: t('경험 대화'), Icon: MessagesSquare, desc: t('메신저처럼 편하게 답하면, 모국어 답변을 한국어 경험 문장으로 정리해요.'), points: [t('짧게 답해도 돼요. 없으면 없다고 말해요.'), t('질문은 최대 4개, 언제든 그만 답할 수 있어요.'), t('질문 옆에 한국어 뜻도 함께 보여 줘요.')] },
    { no: '02', label: t('공고 매칭'), Icon: Briefcase, desc: t('내 조건과 경험으로 부산 공고 최대 3개를 이유와 함께 골라요.'), points: [t('비자·한국어·학력 같은 조건을 먼저 확인해요.'), t('맞는 점과 부족한 점을 나눠 보여 줘요.'), t('회사에 물어볼 질문도 만들어 줘요.')] },
    { no: '03', label: t('두 공고 비교'), Icon: Columns2, desc: t('같은 경험으로 두 공고를 나란히 놓고, 무엇이 1순위를 바꾸는지 봐요.'), points: [t('공고마다 내 경험의 순위가 어떻게 바뀌는지 봐요.'), t('맞는 조건과 부족한 점을 카드로 나란히 봐요.'), t('마음에 드는 공고로 바로 서류를 만들어요.')] },
    { no: '04', label: t('서류 3종·PDF'), Icon: FileText, desc: t('자기소개서·이력서·포트폴리오를 제출 양식으로 만들고 PDF로 저장해요.'), points: [t('문장마다 근거 원문을 붙이고, 근거 없는 문장은 빼요.'), t('문장을 직접 고치고, 빼거나 다시 넣을 수 있어요.'), t('A4 PDF로 인쇄·저장하고 글로 복사해요.')] }
  ];
  const key = e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = (at + d + steps.length) % steps.length;
    setAt(next);
    document.getElementById('s4t' + next)?.focus();
  };
  const C = steps[at].Icon;
  return <section className="s4" id="how" aria-labelledby="s4-title">
    <div className="in">
      <h2 id="s4-title">{t('이렇게 진행돼요')}</h2>
      <div className="s4-tabs" role="tablist" aria-label={t('이렇게 진행돼요')} onKeyDown={key}>
        {steps.map((s, i) => <button key={s.no} type="button" role="tab" id={'s4t' + i} aria-selected={at === i} aria-controls={'s4p' + i} tabIndex={at === i ? 0 : -1} className="s4-tab" onClick={() => setAt(i)}>
          <b>{s.no}</b><span>{s.label}</span>
        </button>)}
      </div>
      <div className="s4-panel" role="tabpanel" id={'s4p' + at} aria-labelledby={'s4t' + at}>
        <h3><C size={20} aria-hidden="true" /><span>{steps[at].no} {steps[at].label}</span></h3>
        <p>{steps[at].desc}</p>
        <ul className="s4-list">{steps[at].points.map(p => <li key={p}><Check size={18} aria-hidden="true" /><span>{p}</span></li>)}</ul>
      </div>
    </div>
  </section>;
}

/* 왜 일반 AI 챗봇 대신 부산취업짝꿍인가? 4줄 비교표 */
export function WhyTable() {
  const t = useT();
  const rows = [
    [t('근거 원문 연결 & 과장 차단'), t('문장마다 내 답변과 공고 원문을 붙이고, 근거 없는 숫자와 역할은 걸러요.'), t('출처를 알 수 없는 그럴듯한 문장을 만들어요.')],
    [t('부산 장면 되묻기'), t('부산 공고의 업무와 조건을 하나씩 되물어요.'), t('일반적인 취업 조언에서 멈추기 쉬워요.')],
    [t('제출용 3종 + PDF'), t('자기소개서·이력서·포트폴리오를 제출 양식으로 만들고 A4 PDF로 저장해요.'), t('질문마다 답을 따로 주고, 제출 양식은 없어요.')],
    [t('가입·결제 없는 무료'), t('회원가입·결제 없이 무료예요. 이름과 연락처는 서버로 보내지 않아요.'), t('가입이나 유료 결제가 필요할 수 있어요.')]
  ];
  const us = t('부산취업짝꿍'), them = t('일반 AI 챗봇');
  return <section className="why2" aria-labelledby="why2-title">
    <div className="in">
      <h2 id="why2-title">{t('왜 일반 AI 챗봇 대신 부산취업짝꿍인가?')}</h2>
      <table className="why-table">
        <thead><tr><td /><th scope="col">{us}</th><th scope="col">{them}</th></tr></thead>
        <tbody>{rows.map(([k, a, b]) => <tr key={k}>
          <th scope="row">{k}</th>
          <td data-label={us}><span className="why-us"><Check size={18} strokeWidth={2.6} aria-hidden="true" />{a}</span></td>
          <td data-label={them}><span className="why-them"><Minus size={18} aria-hidden="true" />{b}</span></td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
