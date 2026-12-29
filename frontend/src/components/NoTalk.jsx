/* 화면은 네 언어로 볼 수 있지만 대화는 서버가 받는 언어로만 할 수 있다. 서버가 언어를 더하면 저절로 사라진다 */
import { useStore, useT } from '../store.js';

export function NoTalk({ opt }) {
  const { ui } = useStore(), t = useT();
  return opt.languages[ui] ? null : <p className="note">{t('아직 이 언어로는 대화할 수 없어요. 대화할 수 있는 언어: ')}{Object.values(opt.languages).map(t).join(', ')}</p>;
}
