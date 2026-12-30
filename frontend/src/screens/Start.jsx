/* S0 시작: 무엇을 해 주는지. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다.
   히어로 → 결과물 미리보기(예시 데이터) → 01~04 단계 탭 순서
   히어로에는 알약 한 줄, 두 줄 제목, 한 줄 설명, 버튼 하나만 둔다. 언어는 위쪽 머리의 드롭다운(App)에서 고른다 */
import { ArrowRight, Sparkles } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { NoTalk } from '../components/NoTalk.jsx';
import { OutputPreview, StepTabs } from '../components/Landing.jsx';

export default function Start({ opt }) {
  const S = useStore(), t = useT(), started = S.qa.length > 0;
  return <>
    <section className="hero2">
      <div className="in hero2-in">
        <p className="hero2-eyebrow"><Sparkles size={16} aria-hidden="true" />{t('부산 베트남 유학생 맞춤 · 무료')}</p>
        <h1 tabIndex={-1}>{t('내 경험으로만 쓰는\n3종 서류, 근거까지 한 번에')}</h1>
        <p className="hero2-sub">{t('인턴십 · 신입 지원 가능 · 없는 경력은 지어내지 않아요')}</p>
        <div className="hero2-cta">
          <button type="button" className="pill main" onClick={() => set({ screen: 'profile' })}>{started ? t('이어 하기') : t('지금 무료로 시작')}<ArrowRight size={18} aria-hidden="true" /></button>
        </div>
        <NoTalk opt={opt} />
      </div>
    </section>
    <OutputPreview />
    <StepTabs />
  </>;
}
