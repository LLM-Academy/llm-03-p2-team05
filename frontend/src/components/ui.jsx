/* 여러 화면이 함께 쓰는 작은 부품 */
import { Children, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore, useT } from '../store.js';
import { ERR_VI, RETRY, STATUS } from '../words.js';
import { retryLast, stop } from '../flow.js';

/* 화면 하나: 왼쪽에 제목, 오른쪽에 내용. wide면 제목 아래에 넓게 */
export function Page({ title, sub, extra, wide, children }) {
  return <div className={'page' + (wide ? ' pwide' : '')}><div className="lead"><div><h1 tabIndex={-1}>{title}</h1>{sub && <p className="mute">{sub}</p>}</div>{extra}</div><div className="body">{children}</div></div>;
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
export function Btn({ main, small, plain, off, onClick, children, ...p }) {
  const { busy } = useStore();
  return <button type="button" className={[main && 'main', small && 'small', plain && 'plain'].filter(Boolean).join(' ')} disabled={!!busy || !!off} onClick={onClick} {...p}>{children}</button>;
}
/* 데이터의 두 언어: 베트남어 대화면 native를 위에, 한국어를 아래에 */
export function TwoLang({ native, ko }) {
  const { lang } = useStore();
  if (lang === 'ko' || !native) return <span lang="ko">{ko}</span>;
  return <><span lang={lang}>{native}</span><span className="ko" lang="ko">{ko}</span></>;
}
export function Tag({ kind, children }) {
  const t = useT();
  return <span className={'tag ' + kind}>{children ?? t(...STATUS[kind])}</span>;
}
/* 서버를 부르는 동안(짧은 것)과 오류 */
export function Status() {
  const { busy, long, err, ui } = useStore(), t = useT();
  return <>
    {busy && !long && <div className="busy" role="status"><span className="spin" aria-hidden="true" /><span>{t(...busy)}…</span><Btn small onClick={stop} disabled={false}>{t('멈추기', 'Dừng')}</Btn></div>}
    {err && <div className="err" role="alert">
      <span>{ui === 'vi' ? err.vi || ERR_VI[err.code] || err.message : err.message}</span>
      {RETRY.has(err.code) && <div className="row"><Btn small onClick={retryLast}>{t('다시 시도하기', 'Thử lại')}</Btn></div>}
    </div>}
  </>;
}
/* 서류를 쓰는 동안 화면 전체. 기다린 초를 센다 */
export function Wait() {
  const { busy, long, started } = useStore(), t = useT(), [, tick] = useState(0);
  useEffect(() => { if (!long) return; const i = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(i); }, [long]);
  if (!busy || !long) return null;
  const sec = Math.round((Date.now() - started) / 1000), step = sec < 12 ? 0 : sec < 25 ? 1 : 2;
  const steps = [t('경험에서 쓸 내용 고르기', 'Chọn nội dung từ kinh nghiệm'), t('한국어로 문장 쓰기', 'Viết câu tiếng Hàn'), t('문장마다 근거 대조', 'Đối chiếu căn cứ từng câu')];
  return <div className="wait" role="status" aria-live="polite"><div className="waitbox">
    <span className="spin big" aria-hidden="true" />
    <p className="waitt">{t(...busy)}</p>
    <p className="secs">{sec}{t('초', ' giây')}</p>
    <ol className="waitsteps">{steps.map((s, i) => <li key={i} className={i < step ? 'done' : i === step ? 'on' : ''}>{s}</li>)}</ol>
    <p className="mute">{t('보통 20~40초 걸립니다. 화면을 닫지 마세요.', 'Thường mất 20–40 giây. Đừng đóng trang.')}</p>
    <button type="button" onClick={stop}>{t('멈추기', 'Dừng')}</button>
  </div></div>;
}
/* 위에 뜨는 창 */
export function Sheet({ title, onClose, children, foot }) {
  const ref = useRef(null), t = useT();
  useEffect(() => {
    const prev = document.activeElement; ref.current?.focus();
    const key = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', key); document.body.classList.add('locked');
    return () => { removeEventListener('keydown', key); document.body.classList.remove('locked'); prev?.focus?.(); };
  }, []);
  return createPortal(<div className="sheetwrap" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="sheethead"><h3>{title}</h3><button type="button" className="plain x" aria-label={t('닫기', 'Đóng')} onClick={onClose}>✕</button></div>
      <div className="sheetbody">{children}</div>
      {foot && <div className="sheetfoot">{foot}</div>}
    </div>
  </div>, document.body);
}
