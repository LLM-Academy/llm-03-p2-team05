/* 서류 한 번에 만들기: 공고 조건 비교 → 자기소개서 → 이력서 → 포트폴리오를 차례로 만든다.
   진행 카드를 띄워 어디까지 했는지 보여 주고, 중간에 멈추면 그때까지 만든 서류를 그대로 둔다 */
import { Check, X } from 'lucide-react';
import { useStore, useT } from '../store.js';
import { TEXT } from '../text/index.js';
import { Btn, Sheet, Status } from './ui.jsx';
import { Dori } from './Dori.jsx';
import { closeOneStop, showMadeDocs } from '../flow.js';

const LABEL = { fit: '1/4 공고 조건 비교', letter: '2/4 자기소개서', resume: '3/4 이력서', portfolio: '4/4 포트폴리오' };
const STATE = { running: '진행 중', done: '완료', failed: '중단됨' };

export function OneStopSheet() {
  const S = useStore(), t = useT(), os = S.oneStop;
  if (!os?.open) return null;
  const made = os.steps.some(x => x.status === 'done' && x.key !== 'fit');
  const err = os.err, errText = err ? ((S.ui !== 'ko' && TEXT[S.ui]?.['오류:' + err.code]) || t(err.message)) : '';
  const foot = os.done ? <Btn main onClick={closeOneStop}>{t('만든 서류 보기')}</Btn>
    : os.stopped ? (made
      ? <><Btn main onClick={showMadeDocs}>{t('중단하고 만든 서류 보기')}</Btn><Btn plain onClick={closeOneStop}>{t('닫기')}</Btn></>
      : <Btn main onClick={closeOneStop}>{t('닫기')}</Btn>)
    : undefined;
  return <Sheet title={t('서류 한 번에 만들기')} onClose={closeOneStop} foot={foot} footClass={os.stopped && made ? 'stack' : undefined}>
    {!os.stopped && <Dori className="os-dori" pose={os.done ? 'yay' : 'write'} size={132} />}
    <p className="mute">{t('공고에 맞춰 4가지를 차례로 만듭니다. 중간에 멈추면 만든 서류는 그대로 남아요.')}</p>
    <ol className="os-steps">{os.steps.map((st, i) => <li key={st.key} className={'os-step ' + st.status}>
      <span className="os-mark" aria-hidden="true">{st.status === 'done' || st.status === 'reused' ? <Check size={16} strokeWidth={3} /> : st.status === 'running' ? <span className="spin" /> : st.status === 'failed' ? <X size={16} strokeWidth={3} /> : <i>{i + 1}</i>}</span>
      <span className="os-name">{t(LABEL[st.key])}</span>
      {st.status === 'reused' ? <span className="os-state">{t('이미 맞춰 본 결과를 썼어요')}</span> : STATE[st.status] ? <span className="os-state">{t(STATE[st.status])}</span> : null}
    </li>)}</ol>
    {os.done && <p className="note" role="status">{t('네 가지를 모두 만들었어요. 서류 화면으로 이동합니다.')}</p>}
    {os.stopped && <div className="err" role="alert">
      <span>{errText}</span>
      <p>{t('중간에 멈췄어요. 만든 서류는 그대로 남아 있어요.')}</p>
    </div>}
    {os.done || os.stopped ? null : <Status stay />}
  </Sheet>;
}
