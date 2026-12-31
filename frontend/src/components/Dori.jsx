/* 도리가 말풍선으로 묻는 자리. 조건 화면(#profile)과 대화 화면(#chat)이 함께 쓴다.
   그림은 흰 바탕이라 흰 화면 위에서만 쓴다. 도리 그림은 꾸밈이라 화면 낭독기에는 알리지 않는다 */
import ask from '../assets/dori/ask.webp';
import check from '../assets/dori/check.webp';
import note from '../assets/dori/note.webp';
import hmm from '../assets/dori/hmm.webp';
import find from '../assets/dori/find.webp';
import write from '../assets/dori/write.webp';
import yay from '../assets/dori/yay.webp';

const POSE = { ask, check, note, hmm, find, write, yay };
/* 다음 자세로 바뀔 때 그림이 늦게 뜨지 않게 미리 받아 둔다 */
export function warmDori() { for (const src of Object.values(POSE)) new Image().src = src; }

/* beat가 바뀌면 도리가 한 번 통통 튄다(답을 골랐을 때) */
export function DoriSay({ pose = 'ask', beat = '', name, children, ...p }) {
  return <div className="dsay">
    <img key={pose + beat} className="dsay-pic" src={POSE[pose]} width="132" height="132" alt="" />
    <div className="dsay-bubble" {...p}>{name && <span className="dsay-name">{name}</span>}{children}</div>
  </div>;
}
/* 위쪽 진행 줄: 이전 버튼(있을 때만) + 채워지는 막대 */
export function QuizTop({ now, max, label, back }) {
  return <div className="quiz-top">{back}
    <div className="qprog" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={now} aria-label={label}><i style={{ width: Math.round(now / max * 100) + '%' }} /></div>
    <span className="qprog-n" aria-hidden="true">{now} / {max}</span>
  </div>;
}
