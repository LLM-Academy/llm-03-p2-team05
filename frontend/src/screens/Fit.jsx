/* S5 맞춰 보기: 공고가 원하는 것과 내 경험(있음/비슷함/아직 없음), 중심 경험, 회사 문항 */
import { useState } from 'react';
import { set, useStore, useT } from '../store.js';
import { LEVEL, label } from '../words.js';
import { Bar, Btn, Status, Tag, TwoLang, Page } from '../components/ui.jsx';
import { confirmed, go, tellMore, write } from '../flow.js';

export function NeedCard({ n, more }) {
  const S = useStore(), t = useT(), [cls, ko, vi] = LEVEL[n.level], src = S.fit.sources;
  return <li className={'need ' + cls}>
    <div className="head"><Tag kind={cls}>{t(ko, vi)}</Tag></div>
    <p className="txt"><TwoLang native={n.needNative} ko={n.need} /></p>
    {n.ko && <p className="src"><TwoLang native={n.native} ko={n.ko} /></p>}
    <details><summary>{t('근거 보기', 'Xem căn cứ')}</summary><ul className="refs">
      {[n.source, ...n.refs].filter(k => src[k]).map(k => <li key={k}><b>{label(S.ui, src[k].label)}</b>“{src[k].text}”</li>)}
    </ul></details>
    {more && n.level !== 'have' && <Btn small onClick={() => tellMore(n)}>{t('비슷한 경험 말하기', 'Kể kinh nghiệm tương tự')}</Btn>}
  </li>;
}
export const postName = S => (S.job ? S.job.company + ' ' + S.job.title : S.text.split('\n')[0]);

export default function Fit() {
  const S = useStore(), t = useT(), needs = S.fit.needs, count = k => needs.filter(n => n.level === k).length;
  const facts = confirmed(S).filter(f => !f.posting), full = S.main.length >= 2;
  const [tab, setTab] = useState(S.refit ? 'q' : 'need');
  const filled = S.questions.filter(q => q.text.trim()).length;
  const TABS = [['need', t('원하는 것', 'Yêu cầu'), needs.length], ['main', t('중심 경험', 'Kinh nghiệm chính'), S.main.length], ['q', t('회사 문항', 'Câu hỏi'), filled]];
  const setQ = (i, k, v) => set(s => ({ questions: s.questions.map((q, j) => (j === i ? { ...q, [k]: v } : q)) }));
  return <Page title={t('공고가 원하는 것과 내 경험', 'Yêu cầu của việc và kinh nghiệm của bạn')} sub={<span lang="ko">{postName(S)}</span>}>
    {needs.length ? <>
      <div className="card summary"><div className="meter" aria-label={t('맞춰 본 결과', 'Kết quả so sánh')}>
        {['have', 'near', 'none'].map(k => count(k) > 0 && <span key={k} className={LEVEL[k][0]} style={{ flex: count(k) }}>{t(LEVEL[k][1], LEVEL[k][2])} {count(k)}</span>)}
      </div>
      <p className="sumline">{t('공고가 원하는 것 ' + needs.length + '개 중 있음 ' + count('have') + ' · 비슷함 ' + count('near') + ' · 아직 없음 ' + count('none'), needs.length + ' yêu cầu: đã có ' + count('have') + ' · gần giống ' + count('near') + ' · chưa có ' + count('none'))}</p>
      <p className="src">{t('AI가 맞춰 본 결과라 틀릴 수 있습니다. 합격 가능성을 뜻하지 않습니다.', 'Đây là kết quả AI so sánh nên có thể sai. Không phải là khả năng đậu.')}</p></div>
      {count('none') * 2 > needs.length && <p className="note">{t('이 공고가 원하는 것의 절반 이상과 이어지는 경험을 찾지 못했습니다. 비슷한 경험을 더 말하거나 다른 공고도 살펴보세요.', 'Chưa thấy kinh nghiệm cho hơn một nửa yêu cầu. Hãy kể thêm hoặc xem việc khác.')}</p>}
    </> : <p className="note">{t('공고에서 업무나 조건을 찾지 못했습니다. 공고 내용을 더 자세히 넣으면 맞춰 볼 수 있습니다.', 'Không tìm thấy công việc hay điều kiện trong tin. Hãy dán nội dung chi tiết hơn.')}</p>}

    <div className="tabs" role="tablist">{TABS.map(([k, l, c]) => <button key={k} type="button" role="tab" id={'tab-' + k} aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}<span className="badge">{c}</span></button>)}</div>
    {tab === 'need' && <div role="tabpanel" aria-labelledby="tab-need">
      {needs.length > 0 && <ul className="needs">{needs.map((n, i) => <NeedCard key={i} n={n} more />)}</ul>}
      <div className="row"><Btn small onClick={() => setTab('main')}>{t('다음: 중심 경험', 'Tiếp: kinh nghiệm chính')}</Btn></div>
    </div>}
    {tab === 'main' && <div role="tabpanel" aria-labelledby="tab-main">
    {facts.length > 0 ? <>
      <h3>{t('어떤 경험을 중심으로 쓸까요?', 'Viết xoay quanh kinh nghiệm nào?')}</h3>
      <p className="mute">{t('이 공고와 가까운 경험을 먼저 골라 두었습니다. 최대 2개까지 바꿀 수 있습니다.', 'Đã chọn sẵn kinh nghiệm gần với việc này. Bạn có thể đổi, tối đa 2.')}</p>
      <ul className="facts">{facts.map(f => <li key={f.id} className={'fact' + (S.main.includes(f.id) ? ' on' : '')}><label className="tick" htmlFor={'m' + f.id}>
        <input type="checkbox" id={'m' + f.id} checked={S.main.includes(f.id)} disabled={full && !S.main.includes(f.id)} onChange={e => set(s => ({ main: e.target.checked ? [...s.main, f.id] : s.main.filter(x => x !== f.id) }))} />
        <span className="body"><span className="main"><TwoLang native={f.native} ko={f.ko} /></span></span></label></li>)}</ul>
    </> : <p className="mute">{t('고를 경험이 없어요. 중심 없이 씁니다.', 'Không có kinh nghiệm để chọn. Sẽ viết không có trọng tâm.')}</p>}
      <div className="row"><Btn small onClick={() => setTab('q')}>{t('다음: 회사 문항', 'Tiếp: câu hỏi')}</Btn></div>
    </div>}
    {tab === 'q' && <div role="tabpanel" aria-labelledby="tab-q">

    <h3>{t('회사가 정한 자기소개서 문항이 있나요?', 'Công ty có câu hỏi riêng không?')}</h3>
    <p className="mute">{t('공고나 지원 화면의 문항을 그대로 넣으세요. 없으면 지원 동기, 관련 경험, 입사 후 할 일로 씁니다.', 'Chép nguyên câu hỏi trong tin. Nếu không có, sẽ viết theo: lý do ứng tuyển, kinh nghiệm liên quan, việc muốn làm.')}</p>
    {S.questions.map((q, i) => <div key={i} className="card qedit">
      <label htmlFor={'q' + i}>{t('문항 ', 'Câu hỏi ')}{i + 1}</label>
      <textarea id={'q' + i} rows={2} lang="ko" value={q.text} maxLength={500} placeholder="예: 지원 동기와 입사 후 포부를 적어 주세요." onChange={e => setQ(i, 'text', e.target.value)} />
      <div className="qrow">
        <label htmlFor={'l' + i}>{t('최대 글자 수 (공백 포함, 선택)', 'Số ký tự tối đa (không bắt buộc)')}</label>
        <input id={'l' + i} inputMode="numeric" value={q.limit} placeholder="500" onChange={e => setQ(i, 'limit', e.target.value.replace(/[^0-9]/g, ''))} />
        <Btn small plain onClick={() => set(s => ({ questions: s.questions.filter((_, j) => j !== i) }))}>{t('지우기', 'Xóa')}</Btn>
      </div>
    </div>)}
    {S.questions.length < 5 && <div className="row"><Btn small onClick={() => set(s => ({ questions: [...s.questions, { text: '', limit: '' }] }))}>＋ {S.questions.length ? t('문항 더 넣기', 'Thêm câu hỏi') : t('회사 문항 넣기', 'Thêm câu hỏi của công ty')}</Btn></div>}
    </div>}
    <Status />
    <Bar>
      {S.refit ? <Btn onClick={() => set({ refit: false, screen: 'documents' })}>{t('쓰던 서류로', 'Về hồ sơ')}</Btn> : <Btn onClick={() => go('experience')}>{t('경험 확인', 'Kinh nghiệm')}</Btn>}
      <Btn main off={facts.length > 0 && !S.main.length} onClick={() => write('letter')}>{t('자기소개서 쓰기', 'Viết bản giới thiệu')}</Btn>
    </Bar>
  </Page>;
}
