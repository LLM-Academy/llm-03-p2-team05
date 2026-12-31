/* 도리가 말풍선으로 묻는 자리. 조건 화면(#profile)과 대화 화면(#chat)이 함께 쓴다.
   그림은 흰 바탕이라 흰 화면 위에서만 쓴다. 도리 그림은 꾸밈이라 화면 낭독기에는 알리지 않는다 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { set, useStore } from '../store.js';
import { RIG, blinker, draw } from './doriRig.js';
import hi from '../assets/dori/hi.webp';
import ask from '../assets/dori/ask.webp';
import check from '../assets/dori/check.webp';
import note from '../assets/dori/note.webp';
import hmm from '../assets/dori/hmm.webp';
import find from '../assets/dori/find.webp';
import write from '../assets/dori/write.webp';
import yay from '../assets/dori/yay.webp';

const POSE = { hi, ask, check, note, hmm, find, write, yay };
/* 다음 자세로 바뀔 때 그림이 늦게 뜨지 않게 미리 받아 둔다 */
export function warmDori() { for (const src of Object.values(POSE)) new Image().src = src; }

/* 계속 움직이는 도리. 멈춘 그림을 먼저 보여 주고, 그림을 다 받으면 그 위에 움직이는 도리를 그린다.
   움직임 줄이기를 켠 기기, 안 보이는 곳, WebGL2가 없는 브라우저에서는 멈춘 그림 그대로다 */
export function Dori({ pose = 'ask', size = 132, className = '' }) {
  const img = useRef(null), pic = useRef(null);
  useEffect(() => {
    const el = pic.current, src = img.current, calm = matchMedia('(prefers-reduced-motion: reduce)'), lid = blinker();
    let id = 0, last = 0, from = 0, seen = true, loaded = false, dead = false;
    const stop = () => { cancelAnimationFrame(id); id = 0; };
    const still = () => { stop(); el.hidden = true; src.style.opacity = ''; };
    const frame = now => {
      id = requestAnimationFrame(frame);
      if (now - last < 30) return; // 1초에 30번 남짓이면 충분하다
      last = now; from ||= now;
      const t = (now - from) / 1000;
      if (!draw(el, src, RIG[pose], t, lid(t))) return still();
      if (el.hidden) { el.hidden = false; src.style.opacity = 0; }
    };
    /* 그림을 다 받기 전에 그리면 검은 네모가 나오므로 loaded를 기다린다 */
    const run = () => { if (dead || calm.matches) return still(); if (loaded && seen && !id) id = requestAnimationFrame(frame); };
    const ready = () => src.decode().then(() => { loaded = true; run(); }, () => {});
    const eye = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) run(); else stop(); });
    el.width = el.height = Math.min(400, Math.round(size * Math.min(3, devicePixelRatio || 1)));
    eye.observe(src); calm.addEventListener('change', run); ready(); src.addEventListener('load', ready);
    return () => { dead = true; stop(); eye.disconnect(); calm.removeEventListener('change', run); src.removeEventListener('load', ready); };
  }, [pose, size]);
  /* 새로 배포하면 전에 열어 둔 화면이 찾는 그림이 서버에 없을 수 있다. 한 번 더 받아 보고, 그래도 없으면 깨진 그림 대신 자리만 비워 둔다 */
  const lost = e => { const x = e.currentTarget; if (x.dataset.again) x.style.visibility = 'hidden'; else { x.dataset.again = 1; x.src = POSE[pose] + '?again'; } };
  const got = e => { e.currentTarget.style.visibility = ''; };
  return <span className={'dori ' + className} aria-hidden="true">
    <img ref={img} src={POSE[pose]} width={size} height={size} alt="" onError={lost} onLoad={got} /><canvas ref={pic} hidden />
  </span>;
}

/* beat가 바뀌면 도리가 한 번 통통 튄다(답을 골랐을 때) */
export function DoriSay({ pose = 'ask', beat = '', name, children, ...p }) {
  return <div className="dsay">
    <Dori key={pose + beat} className="dsay-pic" pose={pose} />
    <div className="dsay-bubble" {...p}>{name && <span className="dsay-name">{name}</span>}{children}</div>
  </div>;
}
/* 왼쪽 위의 이전 버튼. 조건과 대화 화면에서 같은 자리에 둔다 */
export function BackBtn({ label, onClick }) {
  const { busy } = useStore();
  return <button type="button" className="quiz-back" disabled={!!busy} onClick={onClick}><ChevronLeft size={19} strokeWidth={2.4} aria-hidden="true" />{label}</button>;
}
/* 위쪽 줄: 이전 버튼(있을 때만) + 몇 번째 질문인지. 진행 막대는 여기 따로 두지 않고 머리의 5단계 막대에서 지금 칸을 채운다(막대가 두 개로 보이지 않게) */
export function QuizTop({ now, max, label, back }) {
  useLayoutEffect(() => { set({ prog: now / max }); }, [now, max]);
  useLayoutEffect(() => () => set({ prog: null }), []);
  return <div className="quiz-top">{back}
    <span className="qprog-n"><span className="sr">{label} </span>{now} / {max}</span>
  </div>;
}
