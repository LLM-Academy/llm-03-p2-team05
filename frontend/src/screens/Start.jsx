/* S0 시작: 무엇을 해 주는지. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다.
   히어로 → 직접 눌러 보는 2 공고 비교 미리보기 → 결과물 미리보기(예시 데이터) → 01~04 단계 탭 → 일반 AI 챗봇과 비교표 순서
   히어로의 언어 선택 칩은 두지 않는다. 화면 언어는 위쪽 머리의 드롭다운(App)에서 고른다 */
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { NoTalk } from '../components/NoTalk.jsx';
import { PreviewCard, OutputPreview, StepTabs, WhyTable } from '../components/Landing.jsx';
import { openCompare } from '../flow.js';

/* 부산 베트남 유학생 1차 타깃. 확인된 2026 자료의 숫자만 쓴다(지어낸 수치 없음) */
const STATS = [
  ['38.2%', '부산 유학생 중 베트남 비중 1위', '한겨레 2026'],
  ['41.4%', '부산 기업 선호 국적 동남아 1위', '부산상의 2025'],
  ['71%', '공고 찾는 법 모름', '국립부경대 2026']
];

export default function Start({ opt }) {
  const S = useStore(), t = useT(), started = S.qa.length > 0;
  return <>
    <section className="hero2">
      <div className="in hero2-in">
        <p className="hero2-eyebrow"><Sparkles size={16} aria-hidden="true" />{t('부산 베트남 유학생 맞춤 · 무료')}</p>
        <h1 tabIndex={-1}>{t('내 경험으로만 쓰는\n3종 서류, 근거까지 한 번에')}</h1>
        <p className="hero2-sub">{t('인턴십 · 첫 실무 지원도 가능해요. 모국어로 경험을 말하면, 자기소개서·이력서·포트폴리오를\n내 답변에 있는 내용만으로 문장마다 근거를 붙여 만듭니다.')}</p>
        <div className="hero2-cta">
          <button type="button" className="pill main" onClick={() => set({ screen: 'profile' })}>{started ? t('이어 하기') : t('지금 무료로 시작')}<ArrowRight size={18} aria-hidden="true" /></button>
          <button type="button" className="pill" onClick={openCompare}>{t('비교 미리보기')}</button>
        </div>
        <p className="hero-trust"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{t('가입·결제 없이 무료 · 이름과 연락처는 서버로 보내지 않아요')}</p>
        <dl className="vn-stats" aria-label={t('부산 베트남 유학생 취업 준비 통계')}>
          {STATS.map(([n, k, src]) => <div key={n}>
            <dt>{n}</dt>
            <dd>{t(k)}<span>{t(src)}</span></dd>
          </div>)}
        </dl>
        <NoTalk opt={opt} />
      </div>
    </section>
    <PreviewCard />
    <OutputPreview />
    <StepTabs />
    <WhyTable />
  </>;
}
