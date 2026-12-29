/* 두 공고 비교에서 경험 순위가 어떻게 달라지는지 보여 주는 배지 */
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useT } from '../store.js';

export function ShiftBadge({ shift, big }) {
  const t = useT();
  if (!shift) return null;
  const cls = 'shift ' + shift.kind + (big ? ' big' : '');
  if (shift.kind === 'new') return <span className={cls}>{t('새 진입 ' + shift.n + '순위')}</span>;
  if (shift.kind === 'up') return <span className={cls}><ArrowUp size={13} strokeWidth={3} aria-hidden="true" /><b>{shift.n}</b><span className="sr">{t('다른 공고보다 순위가 높아요')}</span></span>;
  if (shift.kind === 'down') return <span className={cls}><ArrowDown size={13} strokeWidth={3} aria-hidden="true" /><b>{shift.n}</b><span className="sr">{t('다른 공고보다 순위가 낮아요')}</span></span>;
  return <span className={cls}>{t('그대로')}</span>;
}
