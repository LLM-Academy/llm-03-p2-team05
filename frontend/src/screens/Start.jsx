/* S0 시작: 도리, 무엇을 해 주는지, 시작 버튼 하나. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다.
   언어는 위쪽 머리의 드롭다운(App)에서 고른다. 전에 있던 영상과 단계 그림은 저장소의 old/ 폴더에 있다 */
import { ArrowRight, Sparkles } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { NoTalk } from '../components/NoTalk.jsx';
import dori from '../assets/dori/yay.webp';

export default function Start({ opt }) {
  const S = useStore(), t = useT(), started = S.qa.length > 0;
  return <section className="hero2">
    <div className="in hero2-in">
      <img className="hero2-dori" src={dori} width="180" height="180" alt="" />
      <p className="hero2-eyebrow"><Sparkles size={16} aria-hidden="true" />{t('부산 베트남 유학생 맞춤 · 무료')}</p>
      <h1 tabIndex={-1}>{t('내 경험으로만 쓰는\n3종 서류, 근거까지 한 번에')}</h1>
      <p className="hero2-sub">{t('인턴십 · 신입 지원 가능 · 없는 경력은 지어내지 않아요')}</p>
      <div className="hero2-cta">
        <button type="button" className="pill main" onClick={() => set({ screen: 'profile' })}>{started ? t('이어 하기') : t('지금 무료로 시작')}<ArrowRight size={18} aria-hidden="true" /></button>
      </div>
      <NoTalk opt={opt} />
    </div>
  </section>;
}
