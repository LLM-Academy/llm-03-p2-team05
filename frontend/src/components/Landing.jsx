/* 시작 화면(#start)의 두 띠:
   Band 2 — 왼쪽 카피 + 오른쪽 10초 데모 영상(2단, CareerMap식)
   Band 3 — 01~04 알약 탭 + 앱 화면 쇼케이스(250ms 크로스페이드, 4초 자동 넘김)
   올라오는 등장 효과는 Pure CSS + IntersectionObserver로만 만들고 외부 라이브러리는 쓰지 않는다 */
import { useEffect, useRef, useState } from 'react';
import { useT } from '../store.js';

/* 10초 데모 영상(무음·자동 반복). public/에 두어 vite가 dist 루트로 그대로 복사한다 */
const DEMO_SRC = import.meta.env.BASE_URL + 'demo-10s.mp4', DEMO_POSTER = import.meta.env.BASE_URL + 'demo-poster.jpg';
const STEP_BASE = import.meta.env.BASE_URL + 'steps/';

/* 스크롤이 닿으면 살며시 떠오르는 등장 효과(한 번만). 동작 줄이기 설정이면 처음부터 보인다 */
function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null), [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} {...rest} className={'rv' + (on ? ' rv-in' : '') + (className ? ' ' + className : '')} style={delay ? { transitionDelay: delay + 'ms' } : undefined}>{children}</Tag>;
}

/* Band 2: 왼쪽 카피 + 오른쪽 10초 데모 영상. 탭·모의 서류·버튼은 두지 않는다 */
export function OutputPreview() {
  const t = useT();
  return <section className="outp" aria-labelledby="out-title">
    <div className="in out-grid">
      <Reveal className="out-copy">
        <h2 className="out-title" id="out-title">{t('말은 편하게 하세요.\n검증은 짝꿍이 합니다.')}</h2>
        <p className="out-sub">{t('생각나는 대로 모국어로 말하면, 근거 없는 과장은 거르고 면접에서 읽히는 내 말투로 정리해요.')}</p>
      </Reveal>
      <Reveal className="out-media" delay={120}>
        <video className="out-video" src={DEMO_SRC} poster={DEMO_POSTER} autoPlay loop muted playsInline controls={false} preload="auto" aria-label={t('10초 데모')} />
      </Reveal>
    </div>
  </section>;
}

/* Band 3: 이렇게 진행돼요 — 01~04 알약 탭, 한 줄 제목 + 한 줄 설명, 앱 화면 쇼케이스 */
export function StepTabs() {
  const t = useT(), [at, setAt] = useState(0);
  const secRef = useRef(null), pillsRef = useRef(null), btns = useRef([]);
  const [inView, setInView] = useState(false), [hover, setHover] = useState(false), [focus, setFocus] = useState(false), [manual, setManual] = useState(false);
  const steps = [
    { no: '01', label: t('경험 대화'), head: t('편하게 말하면 경험 문장이 돼요'), sub: t('메신저처럼 편하게 답하면, 모국어 답변을 한국어 경험 문장으로 정리해요.'), img: STEP_BASE + 'step-01.webp', alt: t('경험 대화 화면 예시') },
    { no: '02', label: t('공고 매칭'), head: t('내 조건에 맞는 공고를 먼저 골라요'), sub: t('내 조건과 경험으로 부산 공고 최대 3개를 이유와 함께 골라요.'), img: STEP_BASE + 'step-02.webp', alt: t('공고 매칭 화면 예시') },
    { no: '03', label: t('두 공고 비교'), head: t('두 공고를 나란히 놓고 비교해요'), sub: t('같은 경험으로 두 공고를 나란히 놓고, 무엇이 1순위를 바꾸는지 봐요.'), img: STEP_BASE + 'step-03.webp', alt: t('두 공고 비교 화면 예시') },
    { no: '04', label: t('서류 4종·PDF'), head: t('네 가지 서류, 제출 양식 그대로'), sub: t('자기소개서·이력서·포트폴리오·1장 제안을 제출 양식으로 만들고 PDF로 저장해요.'), img: STEP_BASE + 'step-04.webp', alt: t('서류 4종·PDF 화면 예시') }
  ];
  const pick = i => { setAt(i); setManual(true); };
  const key = e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = (at + d + steps.length) % steps.length;
    setAt(next); setManual(true);
    btns.current[next]?.focus();
  };
  /* 이 칸이 화면에 들어왔을 때만 자동 넘김 후보가 된다 */
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(secRef.current);
    return () => io.disconnect();
  }, []);
  /* 4초마다 다음 단계로. 마우스를 올리거나 포커스가 있거나 직접 누른 뒤에는 멈춘다. 동작 줄이기 설정이면 자동 넘김 없음 */
  useEffect(() => {
    if (!inView || hover || focus || manual) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setTimeout(() => setAt(a => (a + 1) % steps.length), 4000);
    return () => clearTimeout(id);
  }, [at, inView, hover, focus, manual, steps.length]);
  /* 좁은 화면에서는 고른 알약이 가로 스크롤 안에 가운데로 보이게 */
  useEffect(() => {
    const bar = pillsRef.current, btn = btns.current[at];
    if (!bar || !btn || bar.scrollWidth <= bar.clientWidth + 1) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    bar.scrollTo({ left: Math.max(0, btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2), behavior: reduce ? 'auto' : 'smooth' });
  }, [at]);
  return <section className="s4" id="how" aria-labelledby="s4-title" ref={secRef}
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false); }}>
    <div className="in">
      <Reveal as="h2" className="s4-title" id="s4-title">{t('이렇게 진행돼요')}</Reveal>
      <Reveal delay={80}>
        <div className="s4-pills" role="tablist" aria-label={t('이렇게 진행돼요')} ref={pillsRef} onKeyDown={key}>
          {steps.map((s, i) => <button key={s.no} type="button" role="tab" id={'s4t' + i} aria-selected={at === i} aria-controls="s4p" tabIndex={at === i ? 0 : -1} ref={el => { btns.current[i] = el; }} className="s4-pill" onClick={() => pick(i)}>
            <b>{s.no}</b><span>{s.label}</span>
          </button>)}
        </div>
      </Reveal>
      <Reveal className="s4-copy" delay={140} id="s4p" role="tabpanel" aria-labelledby={'s4t' + at}>
        <p className="s4-head" key={'h' + at}>{steps[at].head}</p>
        <p className="s4-sub" key={'s' + at}>{steps[at].sub}</p>
      </Reveal>
      <Reveal className="s4-stage" delay={200}>
        <div className="s4-shot">
          {steps.map((s, i) => <img key={s.no} src={s.img} alt={s.alt} width="1960" height="1225" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" className={i === at ? 'on' : ''} aria-hidden={i !== at} />)}
        </div>
      </Reveal>
    </div>
  </section>;
}
