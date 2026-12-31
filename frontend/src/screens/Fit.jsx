/* S5 맞춰 보기: 공고가 원하는 것과 내 경험(있음/비슷함/아직 없음), 중심 경험, 회사 문항 */
import { useRef, useState } from 'react';
import { set, useStore, useT } from '../store.js';
import { LEVEL } from '../words.js';
import { Bar, Btn, Status, Tag, TwoLang, Page } from '../components/ui.jsx';
import { addNeedExperience, confirmed, go, oneStopDocs, write } from '../flow.js';

/* need 카드 하나. more면 "비슷한 경험 말하기"를 누른 자리에서 1줄 입력칸이 펼쳐지고, 추가하면 이 화면 그대로 다시 맞춰 본다 */
export function NeedCard({ n, more }) {
  const S = useStore(), t = useT(), [cls, ko] = LEVEL[n.level], src = S.fit.sources;
  const [open, setOpen] = useState(false), [v, setV] = useState(''), [added, setAdded] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (!v.trim() || S.busy) return;
    const ok = await addNeedExperience(n, v);
    if (ok) { setOpen(false); setV(''); setAdded(true); }
  };
  return <li className={'need ' + cls}>
    <div className="head"><Tag kind={cls}>{t(ko)}</Tag></div>
    <p className="txt"><TwoLang native={n.needNative} ko={n.need} /></p>
    {n.ko && <p className="src"><TwoLang native={n.native} ko={n.ko} /></p>}
    <details><summary>{t('근거 보기')}</summary><ul className="refs">
      {[n.source, ...n.refs].filter(k => src[k]).map(k => <li key={k}><b>{t(src[k].label)}</b><span lang={k[0] === 'F' ? S.lang : 'ko'}>“{src[k].text}”</span></li>)}
    </ul></details>
    {more && n.level !== 'have' && (open
      ? <form className="needadd" onSubmit={submit}>
          <input value={v} maxLength={500} aria-label={t('비슷한 경험 말하기')} placeholder={t('예: 카페에서 손님 주문을 정리했어요')}
            onChange={e => { setV(e.target.value); if (added) setAdded(false); }} autoFocus />
          <div className="acts">
            <Btn small main type="submit" off={!v.trim()}>{t('추가하기')}</Btn>
            <Btn small plain type="button" onClick={() => { setOpen(false); setV(''); }}>{t('취소')}</Btn>
          </div>
        </form>
      : <div className="acts">
          <Btn small onClick={() => { setOpen(true); setAdded(false); }}>{t('비슷한 경험 말하기')}</Btn>
          {added && <span className="src" role="status">{t('추가했어요. 다시 맞춰 봤어요.')}</span>}
        </div>)}
  </li>;
}
export const postName = S => (S.job ? S.job.company + ' ' + S.job.title : S.text.split('\n')[0]);

export default function Fit() {
  const S = useStore(), t = useT(), needs = S.fit.needs, count = k => needs.filter(n => n.level === k).length;
  const facts = confirmed(S).filter(f => !f.posting), full = S.main.length >= 2;
  const [tab, setTab] = useState(S.refit ? 'q' : 'need');
  const filled = S.questions.filter(q => q.text.trim()).length;
  const TABS = [['need', t('원하는 것'), needs.length], ['main', t('중심 경험'), S.main.length], ['q', t('회사 문항'), filled]];
  const tabBtns = useRef([]);
  /* 시작 화면 알약 탭과 같은 방식: 좌우 화살표·Home/End로 탭을 옮기고 포커스도 함께 옮긴다. 활성 탭만 Tab 순서에 든다 */
  const tabKey = e => {
    const i = TABS.findIndex(x => x[0] === tab), n = TABS.length;
    const next = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); setTab(TABS[next][0]); tabBtns.current[next]?.focus();
  };
  const setQ = (i, k, v) => set(s => ({ questions: s.questions.map((q, j) => (j === i ? { ...q, [k]: v } : q)) }));
  return <Page title={t('공고가 원하는 것과 내 경험')} sub={<span lang="ko">{postName(S)}</span>}>
    {needs.length ? <>
      <div className="card summary"><div className="meter" aria-label={t('맞춰 본 결과')}>
        {['have', 'near', 'none'].map(k => count(k) > 0 && <span key={k} className={LEVEL[k][0]} style={{ flex: count(k) }}>{t(LEVEL[k][1])} {count(k)}</span>)}
      </div>
      <p className="sumline">{t('공고가 원하는 것 ' + needs.length + '개 중 있음 ' + count('have') + ' · 비슷함 ' + count('near') + ' · 아직 없음 ' + count('none'))}</p>
      <p className="src">{t('AI가 맞춰 본 결과라 틀릴 수 있습니다. 합격 가능성을 뜻하지 않습니다.')}</p></div>
      {count('none') * 2 > needs.length && <p className="note">{t('이 공고가 원하는 것의 절반 이상과 이어지는 경험을 찾지 못했습니다. 비슷한 경험을 더 말하거나 다른 공고도 살펴보세요.')}</p>}
    </> : <p className="note">{t('공고에서 업무나 조건을 찾지 못했습니다. 공고 내용을 더 자세히 넣으면 맞춰 볼 수 있습니다.')}</p>}

    <div className="tabs" role="tablist" aria-label={t('공고가 원하는 것과 내 경험')} onKeyDown={tabKey}>{TABS.map(([k, l, c], i) => <button key={k} type="button" role="tab" id={'tab-' + k} aria-selected={tab === k} aria-controls={'panel-' + k} tabIndex={tab === k ? 0 : -1} ref={el => { tabBtns.current[i] = el; }} onClick={() => setTab(k)}>{l}<span className="badge">{c}</span></button>)}</div>
    {tab === 'need' && <div role="tabpanel" id="panel-need" aria-labelledby="tab-need">
      {needs.length > 0 && <ul className="needs">{needs.map((n, i) => <NeedCard key={i} n={n} more />)}</ul>}
      <div className="row"><Btn small onClick={() => setTab('main')}>{t('다음: 중심 경험')}</Btn></div>
    </div>}
    {tab === 'main' && <div role="tabpanel" id="panel-main" aria-labelledby="tab-main">
    {facts.length > 0 ? <>
      <h3>{t('어떤 경험을 중심으로 쓸까요?')}</h3>
      <p className="mute">{t('이 공고와 가까운 경험을 먼저 골라 두었습니다. 최대 2개까지 바꿀 수 있습니다.')}</p>
      <ul className="facts">{facts.map(f => <li key={f.id} className={'fact' + (S.main.includes(f.id) ? ' on' : '')}><label className="tick" htmlFor={'m' + f.id}>
        <input type="checkbox" id={'m' + f.id} checked={S.main.includes(f.id)} disabled={full && !S.main.includes(f.id)} onChange={e => set(s => ({ main: e.target.checked ? [...s.main, f.id] : s.main.filter(x => x !== f.id) }))} />
        <span className="body"><span className="main"><TwoLang native={f.native} ko={f.ko} /></span></span></label></li>)}</ul>
    </> : <p className="mute">{t('고를 경험이 없어요. 중심 없이 씁니다.')}</p>}
      <div className="row"><Btn small onClick={() => setTab('q')}>{t('다음: 회사 문항')}</Btn></div>
    </div>}
    {tab === 'q' && <div role="tabpanel" id="panel-q" aria-labelledby="tab-q">

    <h3>{t('회사가 정한 자기소개서 문항이 있나요?')}</h3>
    <p className="mute">{t('공고나 지원 화면의 문항을 그대로 넣으세요. 없으면 지원 동기, 관련 경험, 입사 후 할 일로 씁니다.')}</p>
    {S.questions.map((q, i) => <div key={i} className="card qedit">
      <label htmlFor={'q' + i}>{t('문항 ')}{i + 1}</label>
      <textarea id={'q' + i} rows={2} lang="ko" value={q.text} maxLength={500} placeholder={t('예: 지원 동기와 입사 후 포부를 적어 주세요.')} onChange={e => setQ(i, 'text', e.target.value)} />
      <div className="qrow">
        <label htmlFor={'l' + i}>{t('최대 글자 수 (공백 포함, 선택)')}</label>
        <input id={'l' + i} inputMode="numeric" value={q.limit} placeholder="500" onChange={e => setQ(i, 'limit', e.target.value.replace(/[^0-9]/g, ''))} />
        <Btn small plain onClick={() => set(s => ({ questions: s.questions.filter((_, j) => j !== i) }))}>{t('지우기')}</Btn>
      </div>
    </div>)}
    {S.questions.length < 5 && <div className="row"><Btn small onClick={() => set(s => ({ questions: [...s.questions, { text: '', limit: '' }] }))}>＋ {S.questions.length ? t('문항 더 넣기') : t('회사 문항 넣기')}</Btn></div>}
    </div>}
    <Status />
    <Bar>
      {S.refit ? <Btn onClick={() => set({ refit: false, screen: 'documents' })}>{t('쓰던 서류로')}</Btn> : <Btn onClick={() => go('experience')}>{t('경험 확인')}</Btn>}
      <Btn main off={facts.length > 0 && !S.main.length} onClick={() => write('letter')}>{t('자기소개서 쓰기')}</Btn>
      <Btn main off={facts.length > 0 && !S.main.length} onClick={oneStopDocs}>{t('서류 한 번에 만들기')}</Btn>
    </Bar>
  </Page>;
}
