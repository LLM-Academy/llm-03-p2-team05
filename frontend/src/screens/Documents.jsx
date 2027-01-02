/* S6 서류: PC에서는 왼쪽에 완성본 종이를 고정해 두고 오른쪽에서 문장을 확인·고친다. 모바일은 [완성본 | 문장 확인] 두 탭.
   종이는 제출용 3종 양식으로 보고, 아래 고정 바에서 글로 복사하거나 PDF로 인쇄한다 */
import { useEffect, useRef, useState } from 'react';
import { Check, ClipboardList, Columns2, Copy, FileText, IdCard, LayoutGrid, Lightbulb, Printer } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { written } from '../text/index.js';
import { Bar, Btn, Marked, Page, Sheet, Status, Tag } from '../components/ui.jsx';
import { CoverPaper, OnePagerPaper, PortfolioPaper, ResumePaper } from '../components/DocPaper.jsx';
import { FormFill } from '../components/FormFill.jsx';
import { applyWay, saidDocs } from '../formFields.js';
import { NeedCard, postName } from './Fit.jsx';
import { copyText, selectAll } from '../copy.js';
import { fileTitle, notKorean, onePagerText } from '../docRender.js';
import { SHOW } from '../show.js';
import { reasonText } from '../matchText.js';
import { cheerFor } from '../words.js';
import { answerOf, backToDocs, canGo, go, letter, openCompare, patchSentence, periodRows, portfolio, resume, saveEdit, showJobs, stale, tellMore, used, waiting, write, writeOnePager } from '../flow.js';

/* 문장 하나. 고치기를 누르면 그 자리에서 입력칸이 펼쳐지고, 저장하면 왼쪽 종이가 바로 바뀐다 */
function Sentence({ s, when, onOpen }) {
  const S = useStore(), t = useT(), [editing, setEditing] = useState(false), [v, setV] = useState(s.ko), ta = useRef(null);
  const on = used(s), mine = s.keep === true && s.status !== 'ok', refs = s.refs.filter(r => S.sources[r]);
  const keep = val => patchSentence(s.key, { keep: val });
  const why = S.ui !== 'ko' && s.reason && reasonText(s.reason, t, S.ui === S.lang ? s.reasonNative : '');
  const startEdit = () => { setV(s.ko); setEditing(true); };
  const save = async () => { if (await saveEdit(s, v)) setEditing(false); };
  /* 입력칸이 열려도 화면을 끌어내리지 않는다(왼쪽 종이는 그대로 보인다) */
  useEffect(() => { if (editing) ta.current?.focus({ preventScroll: true }); }, [editing]);
  return <li className={'sent ' + s.status + (on ? '' : ' out')}>
    <div className="head">
      <Tag kind={mine ? 'mine' : s.status} />
      {s.edited && <Tag kind="mine">{t('고친 문장')}</Tag>}
      {s.part && <b className="part">{t(s.part)}</b>}
      {!on && <span className="src">· {t('글에 안 들어감')}</span>}
    </div>
    <p className="txt" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && S.trans && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    {s.reason && !mine && <p className={'why ' + s.status} lang={why ? undefined : 'ko'}>{why || s.reason}</p>}
    {when && on && <div className="period"><label htmlFor={'p' + s.key}>{t('한 기간')}</label>
      <input id={'p' + s.key} value={s.period || ''} maxLength={100} placeholder="2026년 3월부터 5개월" onChange={e => patchSentence(s.key, { period: e.target.value })} />
      {!s.period && <p className="src">{t('비어 있으면 직접 적어 주세요. 이력서에 한국어로 들어갑니다.')}</p>}
      {notKorean(s.period) && <p className="why ask">{t('한국어로 적어 주세요. 적은 그대로 이력서에 들어가요.')}</p>}</div>}
    <div className="acts">
      {refs.length > 0 && <Btn small plain onClick={() => onOpen(s)}>{t('근거 ')}{refs.length} ›</Btn>}
      {!refs.length && s.edited && <span className="src">{t('확인한 경험 전체와 대조함')}</span>}
      <span className="grow" />
      {waiting(s) ? <><Btn small onClick={() => keep(false)}>{t('아니에요')}</Btn><Btn small main onClick={() => keep(true)}>{t('맞아요, 넣기')}</Btn></>
        : <>{on && <Btn small onClick={() => keep(false)}>{t('빼기')}</Btn>}
          {!on && s.status !== 'bad' && <Btn small onClick={() => keep(true)}>{s.status === 'ask' ? t('맞아요, 넣기') : t('다시 넣기')}</Btn>}</>}
      <Btn small onClick={startEdit}>{t('고치기')}</Btn>
    </div>
    {editing && <div className="editbox">
      <label className="sr" htmlFor={'edit-' + s.key}>{t('문장 고치기')}</label>
      <p className="src">{t('고친 문장은 내가 확인한 경험과 다시 대조합니다. 말하지 않은 숫자나 역할을 넣으면 근거 없음이 됩니다.')}</p>
      <textarea id={'edit-' + s.key} ref={ta} rows={3} lang="ko" value={v} onChange={e => setV(e.target.value)} />
      <p className="src">{[...v].length}{t('자')}</p>
      <Status stay />
      <div className="acts">
        <Btn small main off={!v.trim()} onClick={save}>{t('저장하고 근거 확인')}</Btn>
        <Btn small plain onClick={() => setEditing(false)}>{t('취소')}</Btn>
      </div>
    </div>}
  </li>;
}
function EvidenceSheet({ s, onClose }) {
  const S = useStore(), t = useT(), refs = s.refs.filter(r => S.sources[r]);
  const kind = k => (k[0] === 'F' ? t('내가 한 말') : k[0] === 'P' ? t('공고 원문') : t('내 조건'));
  return <Sheet title={t('이 문장의 근거')} onClose={onClose}>
    <p className="quoteBig" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    <ul className="refs big">{refs.map(k => <li key={k} className={'ref' + k[0]}><b>{kind(k)} · {t(S.sources[k].label)}</b><span lang={k[0] === 'F' ? written(S.lang, S.sources[k].text) : 'ko'}>“<Marked text={S.sources[k].text} against={s.ko + ' ' + (s.native || '')} />”</span></li>)}</ul>
    <p className="src">{t('문장과 겹치는 말은 노란색으로 표시했어요. ')}{t('근거와 다르면 "고치기"로 문장을 바꾸거나 빼 주세요.')}</p>
  </Sheet>;
}

/* 모국어로 적은 전공과 자격증을 한국어로 바꾼 말. 서류에 그대로 들어가니 학생이 보고 고칠 수 있게 둔다 */
function KoWords() {
  const S = useStore(), t = useT();
  const rows = [['major', '전공'], ['cert', '자격증, 쓸 수 있는 도구']].filter(([k]) => S.words?.[k] && S.words[k].of === String(S[k] || '').trim());
  if (!rows.length) return null;
  return <section className="card contact">
    <p>{t('적어 준 말을 한국어로 바꿨어요. 맞는지 보고, 다르면 고쳐 주세요.')}</p>
    <div className="grid">{rows.map(([k, name]) => <div key={k}><label htmlFor={'ko-' + k}>{t(name)}</label>
      <input id={'ko-' + k} lang="ko" value={S.words[k].ko} maxLength={k === 'major' ? 50 : 200} onChange={e => set({ words: { ...S.words, [k]: { ...S.words[k], ko: e.target.value } }, copied: '' })} />
      <p className="src" lang={S.lang}>{S.words[k].of}</p></div>)}</div>
  </section>;
}
/* 연락처와 이메일. 서버와 AI로 보내지 않고 이력서 글에만 넣는다 */
function Contact() {
  const S = useStore(), t = useT();
  return <section className="card contact">
    <div className="grid">
      <div><label htmlFor="phone">{t('연락처')}</label><input id="phone" type="tel" autoComplete="off" value={S.phone} maxLength={30} placeholder="010-0000-0000" onChange={e => set({ phone: e.target.value, copied: '' })} /></div>
      <div><label htmlFor="email">{t('이메일')}</label><input id="email" type="email" autoComplete="off" value={S.email} maxLength={100} placeholder="name@example.com" onChange={e => set({ email: e.target.value, copied: '' })} /></div>
    </div>
    <p className="src">{t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.')}</p>
  </section>;
}
/* 나라별 한국 서류 문화 차이. 화면 언어에 맞는 나라를 기본으로 보여 주고, 펼친 안의 작은 칸으로 다른 나라도 볼 수 있다.
   접힌 한 줄 칩이라 누를 때만 펼쳐진다 */
const CULTURE = [
  { key: 'vi', flag: '🇻🇳', title: '베트남 CV와 다른 점', tips: [
    '생년월일·결혼 여부·가족사항은 생략해요. 한국 신입 지원서는 블라인드 채용이라 이런 항목을 적지 않아요.',
    '겸손하게 돌리지 말고 "제가 직접 맡아 했습니다"처럼 맡은 일을 또박또박 적어요.',
    'TOPIK · D-10 같은 핵심 조건은 상단 표에 깔끔하게 정리돼요.'
  ] },
  { key: 'zh', flag: '🇨🇳', title: '중국 이력서(简历)와 다른 점', tips: [
    '사진·정치성향·희망연봉처럼 한국에서 보지 않는 항목은 과하게 적지 않아요.',
    '단순한 직무 나열 대신 상황 → 한 일 → 결과 순서의 근거 있는 문장으로 써요.',
    '1장 안팎의 짧은 호흡으로, 겸손함과 근거의 균형을 맞춰요.'
  ] },
  { key: 'en', flag: '🇺🇸', title: '영문 Resume와 다른 점', tips: [
    'I 중심의 액션 동사 대신 한국 신입다운 차분한 존댓말(~했습니다)로 써요.',
    '수치 과장과 추상어(synergy, passionate)는 빼고 검증된 사실만 적어요.',
    '지원 동기와 입사 후 계획을 짧은 문단으로 분명하게 보여 줘요.'
  ] }
];
function CultureTip() {
  const S = useStore(), t = useT(), auto = S.ui === 'zh' ? 'zh' : S.ui === 'en' ? 'en' : 'vi', [pick, setPick] = useState(null);
  useEffect(() => setPick(null), [S.ui]);
  const cur = CULTURE.find(c => c.key === (pick || auto)) || CULTURE[0];
  return <details className="vntip no-print">
    <summary><span aria-hidden="true">{cur.flag}</span> {t(cur.title)}</summary>
    <div className="vt-pick" role="group" aria-label={t('어느 나라 이력서와 비교할까요')}>
      {CULTURE.map(c => <button key={c.key} type="button" aria-pressed={cur.key === c.key} onClick={() => setPick(c.key)}>{t(c.key === 'vi' ? '베트남' : c.key === 'zh' ? '중국' : '영어권')}</button>)}
    </div>
    <ul>{cur.tips.map(x => <li key={x}>{t(x)}</li>)}</ul>
  </details>;
}

export default function Documents({ schema }) {
  const S = useStore(), t = useT(), [ev, setEv] = useState(null), [mobTab, setMobTab] = useState('edit'), [fill, setFill] = useState(false);
  const tab = S.tab, cv = tab === 'resume', pf = tab === 'portfolio', op = tab === 'onepager', cheer = cheerFor(S);
  const when = cv ? periodRows(S) : new Map();
  const noPeriod = [...when.values()].filter(s => !s.period?.trim()), noName = cv && !S.name.trim();
  const items = op ? [] : cv ? S.res : pf ? S.port : S.sents, left = items.filter(waiting).length;
  const decided = items.length - left, out = op ? onePagerText(S) : cv ? resume(S) : pf ? portfolio(S) : letter(S), pct = items.length ? Math.round(decided / items.length * 100) : 0;
  /* 먼저 할 일(내가 정해야 할 문장, 기간이 빈 경험)만 위에 두고 나머지는 접는다. 기간을 적는 동안 칸이 아래로 옮겨 가지 않게, 한 번 위에 둔 칸은 그 자리에 둔다 */
  const kept = useRef({ of: '', keys: new Set() }), of = tab + items.map(x => x.key).join();
  if (kept.current.of !== of) kept.current = { of, keys: new Set() };
  noPeriod.forEach(x => kept.current.keys.add(x.key));
  const todo = x => waiting(x) || (used(x) && when.get(x.section)?.key === x.key && kept.current.keys.has(x.key));
  const first = items.filter(todo), rest = items.filter(x => !todo(x));
  const copy = async () => { const ok = await copyText(out); set({ copied: ok ? 'ok' : 'manual' }); };
  /* 자동 복사가 막히면 복사용 글자를 창에 펼쳐 전체를 선택해 둔다 */
  useEffect(() => { if (S.copied === 'manual') { const el = document.getElementById('final'); if (el) selectAll(el); } }, [S.copied]);
  /* 브라우저는 PDF 파일 이름을 문서 제목에서 가져온다. 인쇄하는 동안만 서류 이름으로 바꾼다(탭과 방문 기록에 학생 이름이 남지 않게) */
  const file = fileTitle(S);
  useEffect(() => {
    let was = '';
    const before = () => { was ||= document.title; document.title = file; }, after = () => { if (was) document.title = was; was = ''; };
    addEventListener('beforeprint', before); addEventListener('afterprint', after);
    return () => { after(); removeEventListener('beforeprint', before); removeEventListener('afterprint', after); };
  }, [file]);
  /* 온라인 지원서나 회사 양식으로 받는 공고면 칸 채우기를, 아니면 PDF를 앞세운다 */
  const fillFirst = ['online', 'form'].includes(applyWay(saidDocs(S)));
  const card = s => <Sentence key={s.key} s={s} when={when.get(s.section)?.key === s.key} onOpen={setEv} />;
  const listOf = rows => { let sec = ''; return <ul className="sents">{rows.flatMap(s => [s.section !== sec ? <li key={'h' + s.key} className="sec">{t(sec = s.section)}</li> : null, card(s)])}</ul>; };
  const TABS = [['letter', t('자기소개서'), FileText], ['resume', t('이력서'), IdCard], ['portfolio', t('포트폴리오'), LayoutGrid], ...(SHOW.onePager ? [['onepager', t('1장 제안'), Lightbulb]] : [])];
  const HINT = cv ? t('표준 이력서 양식이에요. 기간을 바꾸면 미리보기에 바로 반영돼요.')
    : pf ? t('지원 직무 분야에 따라 양식이 달라져요. 결과물 링크·이미지는 이 브라우저에만 저장돼요.')
      : t('지원 동기 · 직무 관련 경험 · 입사 후 포부 세 부분의 문단형 자기소개서예요.');
  return <Page wide title={op ? t('회사별 입사 전 제안') : t('문장마다 근거를 확인하세요')} sub={<span lang="ko">{postName(S)}</span>}>
    {canGo('plan', S) && <div className="linkrow no-print"><Btn small plain onClick={() => go('plan')}>‹ {t('지원 준비')}</Btn></div>}
    <div className="doc-toolbar no-print">
      <div className={'seg' + (TABS.length === 3 ? ' three' : '')} role="group" aria-label={t('서류 종류')}>{TABS.map(([k, l, Icon]) =>
        <button key={k} type="button" aria-pressed={tab === k} onClick={() => set({ tab: k, copied: '', err: null })}><Icon size={16} aria-hidden="true" />{l}</button>)}</div>
      {!op && items.length > 0 && <div className="seg doctab" role="group" aria-label={t('보기 방식')}>
        <button type="button" aria-pressed={mobTab === 'paper'} onClick={() => setMobTab('paper')}>{t('완성본')}</button>
        <button type="button" aria-pressed={mobTab === 'edit'} onClick={() => setMobTab('edit')}>{t('문장 확인')}</button>
      </div>}
    </div>

    {items.length > 0 && stale(S) && <p className="note no-print">{t('서류를 쓴 뒤에 경험이 바뀌었어요. 바뀐 내용을 넣으려면 "다시 쓰기"를 눌러 주세요.')}</p>}

    {cv && !items.length && <div className="card"><p>{t('확인한 경험을 짧은 이력서 항목으로 바꿉니다. 학교는 AI로 보내지 않고 화면에서 넣습니다.')}</p><Btn main onClick={() => write('resume')}>{t('이력서 만들기')}</Btn><Status /></div>}
    {pf && !items.length && <div className="card"><p>{t('경험 하나를 사례 하나로, 상황과 한 일, 결과, 이 공고와 이어지는 점 순서로 정리합니다. 근거가 없는 문장은 빠집니다.')}</p><Btn main onClick={() => write('portfolio')}>{t('포트폴리오 만들기')}</Btn><Status /></div>}
    {!cv && !pf && !op && !items.length && <div className="card"><p>{t('아직 자기소개서가 없습니다.')}</p><Btn main onClick={() => write('letter')}>{t('자기소개서 쓰기')}</Btn><Status /></div>}

    {/* ④ 1장 제안: 누르기 전에는 AI를 부르지 않는다(한도 아끼기). 누르면 그때 만들어 종이로 보여 준다 */}
    {op && !S.onePager && <div className="card op-empty">
      <p>{t('지원 회사에 미리 건네는 입사 전 아이디어 한 장이에요. 실제 경력이 아니라 입사 후 첫 4주에 해 볼 작은 일을 제안합니다.')}</p>
      <p className="src">{t('지원 공고와 확인한 경험만으로 만듭니다. 버튼을 누르기 전에는 AI를 부르지 않아요.')}</p>
      <Btn main onClick={writeOnePager}>{t('1장 제안 만들기')}</Btn>
      <Status />
    </div>}
    {op && S.onePager && <div className="doc-2col op-2col">
      <div className="doc-stage">
        <OnePagerPaper data={S.onePager} sources={S.sources} />
        <p className="doc-hint no-print">{t('입사 전 제안은 미리 구상해 본 아이디어예요. 내기 전에 직접 읽어 보세요.')}</p>
      </div>
      <div className="doc-check op-side no-print">
        <section className="card op-panel">
          <p className="op-lead">{t('지원 공고와 확인한 경험으로 회사에 미리 건네는 입사 전 아이디어 한 장을 만듭니다. 지어낸 경력·숫자는 넣지 않아요.')}</p>
          <p className="src">{t('마음에 안 드는 부분이 있으면 다시 만들 수 있어요.')}</p>
          <Btn onClick={writeOnePager}>{t('다시 만들기')}</Btn>
          <Status stay />
        </section>
      </div>
    </div>}

    {items.length > 0 && <div className={'doc-2col mtab-' + mobTab}>
      <div className="doc-stage">
        <div className="doc-name-field no-print">
          <label htmlFor="res-name-input">{t('서류에 표시할 이름 (서버로 보내지 않습니다)')}</label>
          <input id="res-name-input" value={S.name} maxLength={40} placeholder={t('서류 세 개에 모두 들어가요')} onChange={e => set({ name: e.target.value })} />
        </div>
        {cv ? <ResumePaper S={S} schema={schema} /> : pf ? <PortfolioPaper S={S} schema={schema} /> : <CoverPaper S={S} schema={schema} />}
        <p className="doc-hint no-print">{HINT}</p>
      </div>

      <div className="doc-check no-print">
        {SHOW.culture && <CultureTip />}
        {cv && <KoWords />}
        {cv && <Contact />}
        {left > 0 && <div className="card progress">
          <p className="sum">{t('확인할 문장 ' + left + '개가 남았어요')}</p>
          <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={decided} aria-label={t('확인 진행')}><i style={{ width: pct + '%' }} /></div>
        </div>}
        {/* 빈칸이 있으면 "바로 내도 되는 서류"라고 하지 않는다 */}
        {left === 0 && (noPeriod.length > 0 || noName) && <div className="note" role="status"><b>{t('내기 전에 채울 것이 있어요.')}</b>
          {noPeriod.length > 0 && <p>{t('기간이 빈 경험이 ' + noPeriod.length + '개 있어요. 아래에 적어 주세요.')}</p>}
          {noName && <p>{t('이름이 비어 있어요. "완성본"에서 적어 주세요.')}</p>}</div>}
        {left === 0 && !noPeriod.length && !noName && <section className="donecard no-print" role="status">
          <span className="donecard-spark" aria-hidden="true"><i /><i /><i /><i /></span>
          <div className="donecard-head"><span className="donecard-badge" aria-hidden="true"><Check size={18} strokeWidth={3} /></span><b>{t('다 확인했어요!')}</b></div>
          <p>{t('이제 바로 내도 되는 진짜 내 서류예요 — 면접에서도 그대로 읽어 보세요!')}</p>
          <p className="donecard-cheer" lang={cheer.lang}>{cheer.text}</p>
          {/* 경험을 다시 입력하지 않고, 말해 둔 경험 그대로 다른 공고를 골라 볼 수 있다 */}
          {canGo('plan', S) ? <Btn main className="donecard-cta" onClick={() => go('plan')}>{t('다음 할 일 보기')}</Btn>
            : <Btn main className="donecard-cta" onClick={() => (S.rec ? go('jobs') : showJobs())}>{t('내 경험으로 다른 공고 보기')}</Btn>}
        </section>}
        {S.lang !== 'ko' && <label className="tick small" htmlFor="trans"><input type="checkbox" id="trans" checked={S.trans} onChange={e => set({ trans: e.target.checked })} /><span>{t('문장 번역도 보기')}</span></label>}
        {(cv || pf || !S.qs) && <>
          {first.length > 0 && listOf(first)}
          {rest.length > 0 && <details className="restsents"><summary>{first.length ? t('나머지 문장 ' + rest.length + '개 보기') : t('문장 ' + rest.length + '개 보기·고치기')}</summary>{listOf(rest)}</details>}
        </>}
        {!cv && !pf && S.qs && S.qs.map((q, i) => {
          const txt = answerOf(S, q), size = [...txt].length, over = q.limit && size > q.limit, all = items.filter(s => s.section === q.section);
          return <section key={i} className="qsec">
            <div className="qhead"><h3 lang="ko">{i + 1}. {q.text}</h3><Tag kind={over ? 'bad' : 'ok'}>{size}{q.limit ? ' / ' + q.limit : ''}{t('자')}</Tag></div>
            {over && <p className="why bad">{t((size - q.limit) + '자를 줄여야 해요. 덜 중요한 문장을 빼거나 고치세요.')}</p>}
            {q.ask && <div className="note"><b>{all.length ? t('더 말하면 좋은 내용: ') : t('아직 말한 내용이 없어 비워 두었어요. ')}</b>{S.lang !== 'ko' && q.askNative ? q.askNative : q.ask}
              <div className="row"><Btn small onClick={() => tellMore(null, q)}>{t('이 문항에 대해 더 말하기')}</Btn></div></div>}
            <ul className="sents">{all.map(card)}</ul>
          </section>;
        })}
        {/* 편집 중에는 카드 안 Status가 알리고, 이 Status는 그대로 둔다(화면을 끌어내리지 않음) */}
        <Status stay />
        <details className="card docmore"><summary>{t('더 보기')}</summary>
          <div className="row">
            <Btn small onClick={() => (S.rec ? go('jobs') : showJobs())}>{t('다른 공고 고르기')}</Btn>
            <Btn small onClick={() => write(tab)}>{t('다시 쓰기')}</Btn>
            {!pf && <Btn small off={!out} onClick={copy}>{t('글 전체 복사')}</Btn>}
            {S.fit && <Btn small onClick={() => set({ refit: true, screen: 'fit' })}>{t('중심 경험·문항 바꾸기')}</Btn>}
            {S.doc && <Btn small onClick={backToDocs}>{t('전에 쓴 서류 보기')}</Btn>}
            {SHOW.compare && !S.busy && <Btn small className="withicon" onClick={openCompare}><Columns2 size={16} aria-hidden="true" />{t('두 공고 비교')}</Btn>}
          </div>
          {S.fit && <details><summary>{t('공고와 맞춰 본 결과')}</summary><ul className="needs">{S.fit.needs.map((x, i) => <NeedCard key={i} n={x} />)}</ul></details>}
        </details>
      </div>
    </div>}

    {S.copied === 'ok' && <p className="src no-print" role="status">{t('복사했습니다. 내기 전에 한 번 더 읽어 보세요.')}</p>}

    {(items.length > 0 || (op && S.onePager)) && <div className="doc-bar no-print" role="region" aria-label={t('서류 내보내기')}>
      <div className="doc-bar-in">
        <div className="doc-bar-btns">
          {pf || op ? <button type="button" className="pill sm" disabled={!!S.busy || !out} onClick={copy}><Copy size={16} aria-hidden="true" />{t('글 복사')}</button>
            : <button type="button" className={'pill sm' + (fillFirst ? ' main last' : '')} disabled={!!S.busy} onClick={() => setFill(true)}><ClipboardList size={16} aria-hidden="true" />{t('지원서 칸 채우기')}</button>}
          <button type="button" className={'pill sm doc-print tc' + (fillFirst && !pf && !op ? '' : ' main')} onClick={() => window.print()}><Printer size={16} aria-hidden="true" />{t('PDF 저장')}</button>
        </div>
      </div>
    </div>}

    {S.copied === 'manual' && <Sheet title={t('복사용 글자 보기')} onClose={() => set({ copied: '' })}>
      <p className="src">{matchMedia('(pointer: coarse)').matches ? t('자동 복사가 막혀서 글 전체를 선택해 두었어요. 선택된 글을 길게 누르고 "복사"를 눌러 주세요.') : t('자동 복사가 막혀서 글 전체를 선택해 두었어요. Ctrl+C(맥은 ⌘C)를 눌러 주세요.')}</p>
      <div className={'final whole'} id="final" lang="ko" tabIndex={0}>{out || t('(넣은 문장이 없어요)')}</div>
    </Sheet>}

    {fill && <FormFill onClose={() => setFill(false)} />}
    {ev && <EvidenceSheet s={ev} onClose={() => setEv(null)} />}
    {!op && items.length === 0 && <Bar><Btn onClick={() => go('fit')}>{t('맞춰 보기로')}</Btn></Bar>}
  </Page>;
}
