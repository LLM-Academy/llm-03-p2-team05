/* S0 시작: 무엇을 해 주는지. 무엇은 안 하는지는 맨 아래(App의 footer)에 있다.
   히어로 → 2 공고 비교 미리보기 카드 → 01~04 단계 탭 → 일반 AI 챗봇과 비교표 순서 */
import { ArrowRight, Sparkles } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { NoTalk } from '../components/NoTalk.jsx';
import { PreviewCard, StepTabs, WhyTable } from '../components/Landing.jsx';
import { openCompare } from '../flow.js';

/* 화면 언어 칩. 누르면 화면 언어가 바뀐다(App의 pickUi) */
const CHIPS = [['vi', 'Tiếng Việt'], ['ko', '한국어'], ['en', 'English'], ['zh', '中文']];

export default function Start({ opt, onLang }) {
  const S = useStore(), t = useT(), started = S.qa.length > 0;
  return <>
    <section className="hero2">
      <div className="in hero2-in">
        <p className="hero2-eyebrow"><Sparkles size={16} aria-hidden="true" />{t('부산 유학생 취업 준비 · 무료')}</p>
        <h1 tabIndex={-1}>{t('모국어로 경험을 말하면,\n부산 일자리 서류 3종이 나옵니다.')}</h1>
        <p className="hero2-sub">{t('베트남어 · 중국어 · 영어 · 한국어로 편하게 대화하세요.\n자기소개서 · 이력서 · 포트폴리오가 근거와 함께 나옵니다.')}</p>
        <div className="hero2-cta">
          <button type="button" className="pill main" onClick={() => set({ screen: 'profile' })}>{started ? t('이어 하기') : t('모국어로 시작하기')}<ArrowRight size={18} aria-hidden="true" /></button>
          <button type="button" className="pill" onClick={openCompare}>{t('체험 예시 보기')}</button>
        </div>
        <div className="langstrip" role="group" aria-label={t('화면 언어')}>
          {CHIPS.map(([k, n]) => <button key={k} type="button" className="langchip" lang={k} aria-pressed={S.ui === k} onClick={() => onLang?.(k)}>{n}</button>)}
        </div>
        <NoTalk opt={opt} />
      </div>
    </section>
    <PreviewCard />
    <StepTabs />
    <WhyTable />
  </>;
}
