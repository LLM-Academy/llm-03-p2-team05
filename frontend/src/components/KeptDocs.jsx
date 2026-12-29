/* 써 둔 서류가 있으면 알려 주고, 바로 돌아갈 수 있게 한다 */
import { useStore, useT } from '../store.js';
import { Btn } from './ui.jsx';
import { go, keptDocs } from '../flow.js';

export function KeptDocs() {
  const S = useStore(), t = useT();
  return keptDocs(S) && <div className="kept"><p>{t('써 둔 서류는 그대로 있어요. 경험이나 공고를 바꿔도 지워지지 않아요.')}</p><Btn small onClick={() => go('documents')}>{t('쓰던 서류로 돌아가기')}</Btn></div>;
}
