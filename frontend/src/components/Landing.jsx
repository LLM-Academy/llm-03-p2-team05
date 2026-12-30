/* 시작 화면(#start)의 두 부분: 결과물 미리보기(Outlina식), 01~04 단계 탭.
   미리보기의 글은 모두 앱 안의 예시 자료와 그 예시로 지어낸 결과물이다(실제 학생 자료가 아니다).
   첫 화면이 답답하지 않도록 2 공고 비교 미리보기 카드와 일반 AI 챗봇 비교표는 두지 않는다 */
import { Fragment, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Briefcase, Check, Columns2, Copy, Download, FileText, Link2, MessagesSquare, Mic, PenLine, Play, Plus, ShieldCheck } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { canGo, go } from '../flow.js';
import { copyText } from '../copy.js';

/* ---------- 결과물 미리보기: 예시 데이터로 만든 서류 3종과 근거 표시 ---------- */

/* 문장 뒤에 붙는 작은 '근거 연결' 칩. 문서 글은 한국어라 칩 글자만 화면 언어로 바꾼다 */
function GChip() {
  const t = useT();
  return <span className="gchip"><Link2 size={11} aria-hidden="true" />{t('근거 연결')}</span>;
}

/* 자기소개서: 문단 안에서 내 답변에서 나온 문장 뒤에만 근거 칩을 붙인다 */
const LETTER = [
  { h: '지원 동기', parts: [
    ['해운대에서 화장품을 파는 회사가 베트남 시장에 제품을 소개하는 콘텐츠를 기획한다는 공고를 보고 지원했습니다. 학교 축제에서 우리 팀의 인스타그램과 페이스북에 홍보 글을 올렸습니다.', true],
    [' 직접 쓴 글이 사람들의 눈에 닿는 순간을 만들고 싶습니다.', false]
  ] },
  { h: '관련 경험', parts: [
    ['카페에서 6개월 동안 아르바이트를 하며 주문을 받고 메뉴를 설명했습니다.', true],
    [' 모국어와 한국어로 손님마다 다른 질문에 맞춰 메뉴를 설명하며, 같은 내용도 상대에 맞게 전하는 법을 배웠습니다. 동아리에서 신입 회원의 질문에 답하고 일정을 정리했습니다.', true],
    [' 문의와 의견을 정리해 팀에 전달하는 이 일에 바로 쓸 수 있는 경험입니다.', false]
  ] },
  { h: '입사 후 포부', parts: [
    ['베트남 고객의 문의와 의견을 정리해 팀에 전달하는 일부터 시작하겠습니다.', true],
    [' 두 언어로 손님의 질문에 답해 본 경험을 살려, 고객이 자주 묻는 내용을 팀이 쓰기 좋은 글로 정리하겠습니다.', false]
  ] }
];

function ExampleLetter() {
  return <article className="doc-paper out-doc" lang="ko" data-doc="coverLetter">
    <div className="doc-masthead">
      <span className="doc-kind">자기소개서</span>
      <h3 className="doc-headline">해외 마케팅 신입 지원</h3>
      <p className="doc-sub">가상해운대화장품 · 부산 해운대구 · 신입 · 정규직</p>
    </div>
    {LETTER.map(sec => <section key={sec.h} className="cv-section">
      <h4>{sec.h}</h4>
      <p>{sec.parts.map(([txt, g], i) => <Fragment key={i}>{txt}{g && <GChip />}</Fragment>)}</p>
    </section>)}
  </article>;
}

function ExampleResume() {
  return <article className="doc-paper doc-resume out-doc" lang="ko" data-doc="resume">
    <div className="res-head">
      <div className="res-id">
        <span className="doc-kind">이력서</span>
        <h3 className="res-name">응우옌 티 란</h3>
        <p className="res-role">해외 마케팅 신입 · 가상해운대화장품</p>
      </div>
      <div className="photo-slot" role="img" aria-label="증명사진 자리 (3×4)"><span>증명사진<br />3 × 4</span></div>
    </div>
    <table className="res-table"><tbody>
      <tr><th scope="row">학력</th><td>경영학 · 4년제 졸업</td></tr>
      <tr><th scope="row">한국어</th><td>TOPIK 4급</td></tr>
      <tr><th scope="row">언어</th><td>베트남어</td></tr>
      <tr><th scope="row">사용 기술</th><td>Instagram</td></tr>
      <tr><th scope="row">비자</th><td>D-10</td></tr>
    </tbody></table>
    <section className="res-timeline">
      <h4>경험</h4>
      <ol className="res-list">
        <li className="res-item">
          <div className="res-item-head"><strong>카페 아르바이트</strong><span className="doc-chip"><b>기간</b> 6개월</span></div>
          <ul className="res-highlights"><li>주문을 받고 메뉴를 설명했습니다.<GChip /></li></ul>
        </li>
        <li className="res-item">
          <div className="res-item-head"><strong>학교 축제 홍보</strong><span className="doc-chip"><b>도구</b> Instagram</span></div>
          <ul className="res-highlights"><li>우리 팀의 인스타그램과 페이스북에 홍보 글을 올렸습니다.<GChip /></li></ul>
        </li>
        <li className="res-item">
          <div className="res-item-head"><strong>동아리 활동</strong></div>
          <ul className="res-highlights"><li>신입 회원의 질문에 답하고 일정을 정리했습니다.<GChip /></li></ul>
        </li>
      </ol>
    </section>
  </article>;
}

function ExamplePortfolio() {
  return <article className="doc-paper doc-portfolio out-doc" lang="ko" data-doc="portfolio">
    <div className="pf-head">
      <div>
        <span className="doc-kind">포트폴리오</span>
        <h3 className="pf-title">해외 마케팅 신입 · 가상해운대화장품</h3>
        <p className="pf-sub">경험 사례 2개 · 지원 직무 분야 마케팅</p>
      </div>
      <span className="track-badge">마케팅</span>
    </div>
    <ol className="pf-cases">
      <li className="pf-case">
        <div className="pf-case-head"><span className="pf-num">01</span><h4>카페 아르바이트 손님 응대</h4></div>
        <div className="pf-chips"><span className="doc-chip"><b>기간</b> 6개월</span></div>
        <div className="pf-blocks">
          <div className="pf-block pf-situation"><span className="pf-label">상황</span><p>카페에서 6개월 동안 아르바이트를 하며 주문을 받고 메뉴를 설명했습니다.<GChip /></p></div>
          <div className="pf-block pf-actions"><span className="pf-label">한 일</span><ul><li>손님마다 다른 질문에 맞춰 모국어와 한국어로 메뉴를 설명했습니다.<GChip /></li></ul></div>
          <div className="pf-block pf-relevance"><span className="pf-label">직무 연결</span><p>같은 내용도 상대에 맞게 전하는 법을 배웠습니다. 베트남 고객의 문의와 의견을 정리하는 일에 바로 쓸 수 있습니다.<GChip /></p></div>
          <div className="pf-artifacts is-placeholder"><span className="pf-label">결과물</span><span className="pf-artifact-slot">결과물 링크 · 캡처 자리</span></div>
        </div>
      </li>
      <li className="pf-case">
        <div className="pf-case-head"><span className="pf-num">02</span><h4>학교 축제 SNS 홍보</h4></div>
        <div className="pf-chips"><span className="doc-chip"><b>도구</b> Instagram</span></div>
        <div className="pf-blocks">
          <div className="pf-block pf-situation"><span className="pf-label">상황</span><p>학교 축제에서 우리 팀의 인스타그램과 페이스북에 홍보 글을 올렸습니다.<GChip /></p></div>
          <div className="pf-block pf-relevance"><span className="pf-label">직무 연결</span><p>베트남 시장에 제품을 소개하는 콘텐츠를 기획하는 이 공고의 업무와 이어집니다.<GChip /></p></div>
        </div>
      </li>
    </ol>
  </article>;
}

const OUT_TABS = [['letter', '자기소개서'], ['resume', '이력서'], ['portfolio', '포트폴리오'], ['demo', '10초 데모']];
/* 10초 데모 영상(무음·자동 반복). public/에 두어 vite가 dist 루트로 그대로 복사한다 */
const DEMO_SRC = import.meta.env.BASE_URL + 'demo-10s.mp4', DEMO_POSTER = import.meta.env.BASE_URL + 'demo-poster.jpg';
/* 되묻기 패널의 작은 제목과 맨 아래 안내는 지금 보고 있는 서류 이름이 들어간다 */
const ASK_TITLE = { letter: '되묻기 질문 · 자기소개서', resume: '되묻기 질문 · 이력서', portfolio: '되묻기 질문 · 포트폴리오' };
const OUT_FOOT = {
  letter: '예시 데이터로 만든 자기소개서예요. 내 경험을 말하면 이 자리에 내 서류가 나옵니다.',
  resume: '예시 데이터로 만든 이력서예요. 내 경험을 말하면 이 자리에 내 서류가 나옵니다.',
  portfolio: '예시 데이터로 만든 포트폴리오예요. 내 경험을 말하면 이 자리에 내 서류가 나옵니다.',
  demo: '10초 동안 화면 흐름을 보여 주는 데모 영상이에요. 소리 없이 반복 재생됩니다.'
};

export function OutputPreview() {
  const S = useStore(), t = useT(), [tab, setTab] = useState('letter'), [note, setNote] = useState('');
  const docRef = useRef(null), chip = t('근거 연결');
  /* 되묻기 질문 칩과 입력칸: 이미 대화가 있으면 대화로, 아직 없으면(예시만 보는 중) 경험 말하기(profile)로 간다 */
  const ask = () => { if (canGo('chat', S)) go('chat'); else set({ screen: 'profile' }); };
  /* 글 복사는 예시 서류 글을 실제로 복사한다. 칩 글자는 빼고 복사한다 */
  const copy = async () => {
    const text = (docRef.current?.innerText || '').split(chip).join('').replace(/\n{3,}/g, '\n\n').trim();
    const ok = text && await copyText(text);
    setNote(ok ? t('예시 서류를 복사했어요.') : t('복사하지 못했어요. 내 경험으로 시작하면 내 서류에서 복사할 수 있어요.'));
  };
  /* PDF 저장은 예시 데이터라 열지 않고, 내 서류에서 저장한다고 알려 준다 */
  const pdf = () => setNote(t('예시 데이터라 저장되지 않아요. 내 경험으로 시작하면 내 서류에서 PDF로 저장하고 글을 복사할 수 있어요.'));
  return <section className="outp" aria-labelledby="out-title">
    <div className="in">
      <p className="out-label" id="out-title">{t('예시 결과물 미리보기')}</p>
      <div className="out-card">
        <div className="out-bar">
          <div className="out-tabs" role="tablist" aria-label={t('결과물 미리보기 · 예시 데이터')}>
            {OUT_TABS.map(([k, label]) => <button key={k} type="button" role="tab" id={'outt-' + k} aria-selected={tab === k} aria-controls="out-panel" tabIndex={tab === k ? 0 : -1} className="out-tab" onClick={() => { setTab(k); setNote(''); }}>{k === 'demo' && <Play size={15} aria-hidden="true" />}{t(label)}</button>)}
          </div>
          {tab !== 'demo' && <div className="out-actions">
            <span className="legend"><Link2 size={13} aria-hidden="true" />{t('근거 연결 = 내 답변 · 공고 원문')}</span>
            <button type="button" className="pill sm" onClick={pdf}><Download size={15} aria-hidden="true" />{t('PDF로 저장')}</button>
            <button type="button" className="pill sm" onClick={copy}><Copy size={15} aria-hidden="true" />{t('글 복사')}</button>
          </div>}
        </div>
        <div className="out-body" id="out-panel" role="tabpanel" aria-labelledby={'outt-' + tab}>
          {tab === 'demo'
            ? <div className="out-demo">
                <video className="out-video" src={DEMO_SRC} poster={DEMO_POSTER} autoPlay loop muted playsInline controls={false} preload="auto" aria-label={t('10초 데모')} />
              </div>
            : <><div ref={docRef}>{tab === 'resume' ? <ExampleResume /> : tab === 'portfolio' ? <ExamplePortfolio /> : <ExampleLetter />}</div>
          <aside className="askp">
            <div className="askp-head">
              <span className="askp-ic" aria-hidden="true"><MessagesSquare size={20} /></span>
              <div>
                <p className="askp-kicker">{t(ASK_TITLE[tab])}</p>
                <h3>{t('어디를 더 다듬을까요?')}</h3>
              </div>
            </div>
            <p className="askp-sub">{t('고르면 그 자리에서 다시 씁니다. 없는 경험은 지어내지 않고 되물어요.')}</p>
            <div className="prompts">
              <button type="button" className="prompt" onClick={ask}><Plus size={16} className="ic" aria-hidden="true" />{t('부산 인턴 경험 추가')}<ArrowRight size={15} className="arrow" aria-hidden="true" /></button>
              <button type="button" className="prompt" onClick={ask}><BadgeCheck size={16} className="ic" aria-hidden="true" />{t('숫자 근거 확인')}<ArrowRight size={15} className="arrow" aria-hidden="true" /></button>
              <button type="button" className="prompt" onClick={ask}><PenLine size={16} className="ic" aria-hidden="true" />{t('마케팅 직무에 맞춰 다듬기')}<ArrowRight size={15} className="arrow" aria-hidden="true" /></button>
            </div>
            <button type="button" className="ask-input" onClick={ask}><span>{t('직접 입력하거나 말해요 · 모국어도 돼요')}</span><span className="ask-send" aria-hidden="true"><Mic size={16} /></span></button>
            <p className="askp-note"><ShieldCheck size={13} aria-hidden="true" />{t('근거가 없는 숫자와 역할은 넣지 않아요')}</p>
          </aside></>}
        </div>
        {note && <p className="out-note" role="status">{note}</p>}
        <div className="out-foot">
          <span>{t(OUT_FOOT[tab])}</span>
          {tab !== 'demo' && <span>{t('문장을 눌러 고치고, 빼거나 다시 넣을 수 있어요')}</span>}
        </div>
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
