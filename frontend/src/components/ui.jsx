/* 여러 화면이 함께 쓰는 작은 부품 */
import { Children, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore, useT } from '../store.js';
import { RETRY, STATUS } from '../words.js';
import { TEXT } from '../text/index.js';
import { retryLast, stop } from '../flow.js';

/* 화면 하나: 왼쪽에 제목, 오른쪽에 내용. wide면 제목 아래에 넓게 */
export function Page({ title, sub, extra, wide, tight, children }) {
  return <div className={'page' + (wide ? ' pwide' : '') + (tight ? ' tight' : '')}><div className="lead"><div><h1 tabIndex={-1}>{title}</h1>{sub && <p className="mute">{sub}</p>}</div>{extra}</div><div className="body">{children}</div></div>;
}
/* 다음으로 가는 버튼. top: 버튼 위에 붙는 줄(예: 동의 체크), stick: 화면 아래에 붙여 둔다 */
export function Bar({ children, top, stick }) {
  const kids = Children.toArray(children);
  return kids.length || top ? <div className={'bar' + (stick ? ' stick' : '')}>{top && <div className="bartop">{top}</div>}{kids.length > 0 && <div className="barin">{kids}</div>}</div> : null;
}
/* 데스크톱(960px 이상)이면 true. 공고와 서류 화면을 2단으로 바꾼다 */
export function useWide() {
  const q = '(min-width: 960px)', [wide, setWide] = useState(() => !!globalThis.matchMedia?.(q).matches);
  useEffect(() => { const m = globalThis.matchMedia?.(q); if (!m) return; const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}
/* 근거 원문에서 문장과 겹치는 낱말(2글자 이상, 숫자)을 강조한다. 표시만 바꾸고 글은 그대로 */
export function Marked({ text, against }) {
  const words = new Set((against || '').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []);
  const stem = w => w.replace(/(을|를|이|가|은|는|에서|에게|에|의|와|과|으로|로|도|만|했습니다|합니다|습니다)$/u, '');
  const keys = new Set([...words].map(stem).filter(w => w.length >= 2));
  if (!keys.size) return <>{text}</>;
  return <>{text.split(/([\p{L}\p{N}]+)/u).map((part, i) => { const k = stem(part.toLowerCase()); return k.length >= 2 && keys.has(k) ? <mark key={i}>{part}</mark> : part; })}</>;
}
export function Btn({ main, small, plain, off, onClick, children, className, ...p }) {
  const { busy } = useStore();
  return <button type="button" className={[main && 'main', small && 'small', plain && 'plain', className].filter(Boolean).join(' ')} disabled={!!busy || !!off} onClick={onClick} {...p}>{children}</button>;
}
/* 데이터의 두 언어: 베트남어 대화면 native를 위에, 한국어를 아래에 */
export function TwoLang({ native, ko }) {
  const { lang } = useStore();
  if (lang === 'ko' || !native) return <span lang="ko">{ko}</span>;
  return <><span lang={lang}>{native}</span><span className="ko" lang="ko">{ko}</span></>;
}
export function Tag({ kind, children }) {
  const t = useT();
  return <span className={'tag ' + kind}>{children ?? t(STATUS[kind])}</span>;
}
/* 기다린 초. 부르는 동안에만 센다 */
function useSeconds() {
  const { busy, started } = useStore(), [, tick] = useState(0);
  useEffect(() => { if (!busy) return; const i = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(i); }, [!!busy]);
  return busy ? Math.max(0, Math.round((Date.now() - started) / 1000)) : 0;
}
/* 서버를 부르는 동안과 오류. 보던 화면에 그대로 있으면서 누른 버튼 가까이에 보여 준다. 화면 밖이면 보이는 곳까지만 움직인다.
   서버가 진행 정도를 알려 주지 않으므로 얼마나 됐는지는 표시하지 않고, 지난 시간만 센다 */
export function Status({ stay }) {
  const { busy, long, err, ui } = useStore(), t = useT(), sec = useSeconds(), box = useRef(null);
  useEffect(() => { if (!stay && (busy || err)) box.current?.scrollIntoView({ block: 'nearest' }); }, [busy, err, stay]);
  const say = !long ? sec >= 10 && t('조금 오래 걸리고 있어요. 그대로 기다려 주세요.')
    : sec < 45 ? t('보통 20~40초 걸려요. 이 화면을 그대로 켜 두세요.')
      : sec < 100 ? t('평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요.')
        : t('많이 늦어지고 있어요. 취소하고 다시 해 보셔도 돼요. 쓰던 내용은 그대로 있어요.');
  if (busy) return <div className="busy" ref={box}>
    <span className="spin" aria-hidden="true" />
    <div className="busyt"><div role="status"><b>{t(busy)}</b>{say && <small>{say}</small>}</div><small aria-hidden="true">{sec}{t('초 지났어요')}</small></div>
    <button type="button" className="small" onClick={stop}>{t('취소하고 돌아가기')}</button>
  </div>;
  return err && <div className="err" role="alert" ref={box}>
    <span>{ui !== 'ko' && TEXT[ui]['오류:' + err.code] || t(err.message)}</span>
    {RETRY.has(err.code) && <><p>{t('쓰던 내용은 그대로 있어요.')}</p><div className="row"><Btn small onClick={retryLast}>{t('다시 시도하기')}</Btn></div></>}
  </div>;
}
/* 위에 뜨는 창 */
export function Sheet({ title, name, onClose, children, foot, footClass }) {
  const ref = useRef(null), t = useT();
  /* 시트가 DOM에 붙기 전(첫 렌더)에 열기 전 포커스를 기억해 둔다. 자식의 autoFocus가 먼저 포커스를 가져가도 돌려줄 곳을 잃지 않는다 */
  const [back] = useState(() => document.activeElement);
  useEffect(() => {
    const el = ref.current;
    /* 자식이 autoFocus로 이미 포커스를 잡았으면 그대로 두고, 아니면 대화상자로 받는다 */
    if (el && !el.contains(document.activeElement)) el.focus();
    const focusable = () => el ? [...el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(x => x.getClientRects().length > 0) : [];
    const key = e => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab' || !el) return;
      const list = focusable();
      if (!list.length) { e.preventDefault(); el.focus(); return; }
      const first = list[0], last = list[list.length - 1], cur = document.activeElement;
      /* 시트 안 첫 요소에서 거꾸로 가거나 마지막 요소에서 앞으로 가면 시트 안에서 돌게 한다 */
      if (e.shiftKey && (cur === first || !el.contains(cur))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !el.contains(cur))) { e.preventDefault(); first.focus(); }
    };
    /* 포커스가 시트 밖으로 새면 대화상자로 되돌린다 */
    const guard = e => { if (el && !el.contains(e.target)) el.focus(); };
    addEventListener('keydown', key); addEventListener('focusin', guard); document.body.classList.add('locked');
    return () => {
      removeEventListener('keydown', key); removeEventListener('focusin', guard); document.body.classList.remove('locked');
      /* 시트가 닫힌 뒤(같은 렌더에서 버튼이 사라질 수 있어 다음 프레임에) 열기 전 요소로 포커스를 돌려준다 */
      requestAnimationFrame(() => { if (back && back !== document.body && back.isConnected) back.focus(); });
    };
  }, []);
  return createPortal(<div className="sheetwrap" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={name || title} tabIndex={-1} ref={ref}>
      <div className="sheethead"><h3>{title}</h3><button type="button" className="plain x" aria-label={t('닫기')} onClick={onClose}>✕</button></div>
      <div className="sheetbody">{children}</div>
      {foot && <div className={'sheetfoot' + (footClass ? ' ' + footClass : '')}>{foot}</div>}
    </div>
  </div>, document.body);
}
