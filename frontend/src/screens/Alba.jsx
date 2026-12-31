/* S-알바(#alba): 알바 공고를 붙여넣으면 규칙만으로 0.1초 안전 체크 + 사장님께 보낼 한국어 문자 3줄.
   서버·AI 호출 없음($0), 가입 없음. 공고 글은 이 브라우저 밖으로 나가지 않는다.
   화면이 길어지지 않게: 기본 입력은 공고·내 비자·예시만 두고 나머지 칸은 "추가 조건 (선택)"에 접는다.
   결과는 [안전 체크 | 보낼 문자] 두 탭으로 나누고, 위험 신호는 상위 2개만 펼친 채 나머지를 접는다 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Copy, ShieldCheck } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { Btn, Page, Sheet } from '../components/ui.jsx';
import { copyText, selectAll } from '../copy.js';
import { go } from '../flow.js';
import { tr } from '../text/index.js';
import { CONTACTS, EXAMPLES, MIN_WAGE, VISAS, checkAlba, fill, makeLetter } from '../alba.js';

const EMPTY = { text: '', visa: 'D-2', name: '', wage: '', hours: '', days: '' };
const num = n => n.toLocaleString('en-US');

export default function Alba() {
  const S = useStore(), t = useT(), [copied, setCopied] = useState(''), finalRef = useRef(null);
  const [tab, setTab] = useState('check'), [fold, setFold] = useState(false), [showTr, setShowTr] = useState(false);
  const alba = S.alba || EMPTY;
  const put = (k, v) => set(s => ({ alba: { ...EMPTY, ...s.alba, [k]: v } }));
  const res = useMemo(() => checkAlba(alba), [alba.text, alba.visa, alba.wage, alba.hours]);
  /* 사장님께 보낼 문자 3줄: 한국어 원문과 화면 언어 뜻(한국어면 한 번만) */
  const lines = useMemo(() => makeLetter(alba), [alba.name, alba.visa, alba.days]);
  const say = (lang) => lines.map(line => line.map(p => fill(tr(lang, p.key), p.vars)).join(' '));
  const koLines = say('ko'), nativeLines = S.ui === 'ko' ? null : say(S.ui);
  /* 공고를 비우면 입력 카드와 탭을 처음 모습으로 돌린다 */
  useEffect(() => { if (!res) { setFold(false); setTab('check'); } }, [!!res]);
  const copy = async () => {
    const ok = await copyText(koLines.join('\n'));
    setCopied(ok ? 'ok' : 'manual');
    if (!ok) requestAnimationFrame(() => finalRef.current && selectAll(finalRef.current));
  };
  /* 예시를 누르면 바로 결과(안전 체크 탭)를 보여 주고 입력 카드는 1줄 요약으로 접는다 */
  const pickExample = text => { put('text', text); setTab('check'); setFold(true); };
  const firstLine = (alba.text || '').split('\n').map(x => x.trim()).find(Boolean) || '';
  const top = res ? res.dangers.slice(0, 2) : [], rest = res ? res.dangers.slice(2) : [];
  const LEVEL = {
    safe: [t('안전 확인'), t('위험 신호가 보이지 않아요. 아래 확인할 점을 보고, 일하기 전에 시간제취업 허가를 꼭 받으세요.')],
    caution: [t('주의'), t('나쁘지 않지만 확인할 점이 있어요. 아래 내용을 사장님께 물어보세요.')],
    danger: [t('위험 경고'), t('위험 신호가 있어요. 돈을 내거나 서류를 맡기지 말고, 일하기 전에 상담하세요.')]
  };
  const dangerItem = d => <li key={d.id} className="alba-item danger"><b>{t(d.label)}</b><p>{t(d.why)}</p></li>;
  return <Page wide title={t('알바 공고, 돈 내기 전에 1분만 확인하세요')}
    sub={t('공고를 붙여넣으면 위험 신호와 최저시급을 바로 확인하고, 사장님께 보낼 한국어 문자 3줄을 만들어 드려요. 가입도 AI 호출도 없어요.')}>
    <div className="alba-grid">
      {res && fold
        ? <section className="alba-input alba-folded" aria-label={t('알바 공고나 조건 붙여넣기')}>
            <p className="alba-fold-line"><span className="alba-fold-k">{t('붙여넣은 공고')}</span><span className="alba-fold-t" lang="ko">{firstLine}</span></p>
            <Btn small onClick={() => setFold(false)}>{t('입력 다시 열기')}</Btn>
          </section>
        : <section className="alba-input" aria-labelledby="alba-in-h">
            <div className="alba-inhead">
              <h2 id="alba-in-h" className="cardh">{t('알바 공고나 조건 붙여넣기')}</h2>
              {res && <Btn small plain onClick={() => setFold(true)}>{t('접기')}</Btn>}
            </div>
            <label htmlFor="alba-text" className="sr">{t('알바 공고나 조건 붙여넣기')}</label>
            <textarea id="alba-text" rows={7} lang="ko" value={alba.text} maxLength={4000}
              placeholder={t('예: 시급, 근무 시간, 하는 일, 비자 조건 등 공고에 적힌 그대로 붙여넣으세요.')}
              onChange={e => put('text', e.target.value)} />
            <div className="alba-ex" role="group" aria-label={t('예시로 체험하기')}>
              <button type="button" onClick={() => pickExample(EXAMPLES.safe)}>{t('안전한 알바')}</button>
              <button type="button" onClick={() => pickExample(EXAMPLES.danger)}>{t('위험한 알바')}</button>
            </div>
            <div className="alba-visa-row">
              <label htmlFor="alba-visa">{t('내 비자')}</label>
              <select id="alba-visa" value={alba.visa} onChange={e => put('visa', e.target.value)}>
                {VISAS.map(([v, label]) => <option key={v} value={v}>{t(label)}</option>)}
              </select>
            </div>
            <details className="alba-more">
              <summary>{t('추가 조건 (선택)')}</summary>
              <div className="grid alba-fields">
                <div><label htmlFor="alba-name">{t('이름 (선택)')}</label>
                  <input id="alba-name" value={alba.name} maxLength={40} autoComplete="off" placeholder="Nguyen Van A" onChange={e => put('name', e.target.value)} /></div>
                <div><label htmlFor="alba-wage">{t('희망 시급 (선택)')}</label>
                  <input id="alba-wage" inputMode="numeric" value={alba.wage} maxLength={7} placeholder="11000" onChange={e => put('wage', e.target.value.replace(/[^0-9]/g, ''))} /></div>
                <div><label htmlFor="alba-hours">{t('주당 근무 시간 (선택)')}</label>
                  <input id="alba-hours" inputMode="numeric" value={alba.hours} maxLength={3} placeholder="15" onChange={e => put('hours', e.target.value.replace(/[^0-9]/g, ''))} /></div>
                <div className="alba-days"><label htmlFor="alba-days">{t('가능한 요일·시간 (선택)')}</label>
                  <input id="alba-days" value={alba.days} maxLength={60} placeholder={t('예: 주말 오전, 월·수·금 오후')} onChange={e => put('days', e.target.value)} /></div>
              </div>
            </details>
            <p className="src">{t('붙여넣은 글은 서버로 보내지 않고 이 브라우저에서만 확인해요.')}</p>
          </section>}

      <section className="alba-out" aria-live="polite">
        {!res ? <div className="alba-card">
          <p>{t('공고 내용을 붙여넣거나 예시를 눌러 보세요.')}</p>
          <p className="alba-note">{t('알바 공고에 위험 신호가 있는지, 시급이 최저시급 이상인지 바로 확인해 드려요.')}</p>
        </div> : <>
          <div className="seg alba-tabs" role="tablist" aria-label={t('안전 체크') + ' / ' + t('보낼 문자')}>
            <button type="button" role="tab" aria-selected={tab === 'check'} onClick={() => setTab('check')}>{t('안전 체크')}</button>
            <button type="button" role="tab" aria-selected={tab === 'letter'} onClick={() => setTab('letter')}>{t('보낼 문자')}</button>
          </div>

          {tab === 'letter'
            ? <section className="alba-card alba-letter" aria-labelledby="alba-l-h">
                <div className="alba-ltr-top">
                  <h3 id="alba-l-h">{t('사장님께 보낼 한국어 문자 3줄')}</h3>
                  {nativeLines && <button type="button" className="alba-tr-btn" aria-pressed={showTr} onClick={() => setShowTr(v => !v)}>{t('뜻 보기')}</button>}
                </div>
                <ol className="alba-lines">{koLines.map((ko, i) => <li key={i}>
                  <span lang="ko">{ko}</span>{nativeLines && showTr && <span className="ko-tr" lang={S.ui}>{nativeLines[i]}</span>}
                </li>)}</ol>
                <div className="alba-actions">
                  <Btn small onClick={copy}><Copy size={16} aria-hidden="true" /> {t('문자 복사')}</Btn>
                  {copied === 'ok' && <span className="src" role="status">{t('복사했습니다.')}</span>}
                </div>
                <p className="alba-note">{t('이름·비자·가능한 시간만 넣어 만들었어요. 없는 경력은 들어가지 않아요.')}</p>
              </section>
            : <>
              <div className={'alba-signal ' + res.level}>
                {res.level === 'safe' ? <ShieldCheck size={28} aria-hidden="true" /> : res.level === 'caution' ? <AlertTriangle size={28} aria-hidden="true" /> : <AlertOctagon size={28} aria-hidden="true" />}
                <div><b>{LEVEL[res.level][0]}</b><p>{LEVEL[res.level][1]}</p></div>
              </div>

              <section className="alba-card alba-wagecard" aria-labelledby="alba-w-h">
                <h3 id="alba-w-h">{t('최저임금 체크')}</h3>
                {res.wage.status === 'none' ? <>
                  <p className="alba-wage"><span className="tag ask">{t('시급이 적혀 있지 않음')}</span></p>
                  <p className="alba-why ask">{t('공고에 시급이 없으면 사장님께 시급을 꼭 물어보고, 근로계약서에 적어 달라고 하세요.')}</p>
                </> : <>
                  <p className="alba-wage">
                    <span>{(res.wage.from === 'text' ? t('공고 시급: {hourly}원') : t('내가 적은 희망 시급: {hourly}원')).replace('{hourly}', num(res.wage.hourly))}</span>
                    {res.wage.status === 'ok' && <span className="tag ok">{t('최저시급 이상이에요.')}</span>}
                    {res.wage.status === 'low_next' && <span className="tag ask">{t('2027년부터 최저시급 미만')}</span>}
                    {res.wage.status === 'low' && <span className="tag bad">{t('최저시급보다 낮아요')}</span>}
                  </p>
                  {res.wage.status === 'low_next' && <p className="alba-why ask">{t('2027년 1월 1일부터 최저시급이 {next}원으로 올라요. 2027년에도 계속 일한다면 이 금액 이상으로 다시 정해야 해요.').replace('{next}', num(res.wage.next.hourly))}</p>}
                  {res.wage.status === 'low' && <p className="alba-why bad">{t('최저시급보다 적게 주는 것은 법으로 금지돼요. 고용노동부(1350)에 상담하세요.')}</p>}
                </>}
                <details className="alba-sub"><summary>{t('최저시급 기준·출처 보기')}</summary>
                  <ul className="alba-official">{MIN_WAGE.map(w => <li key={w.year}>{t('{year}년 최저시급: {hourly}원').replace('{year}', w.year).replace('{hourly}', num(w.hourly))}</li>)}</ul>
                  <p className="alba-note">{t('출처: 고용노동부 고시 제2025-47호(2026년), 제2026-60호(2027년)')}</p>
                </details>
              </section>

              <section className="alba-card" aria-labelledby="alba-d-h">
                <h3 id="alba-d-h">{t('위험 신호')}{res.dangers.length > 0 && <span className="cnt">{res.dangers.length}</span>}</h3>
                {res.dangers.length === 0
                  ? <p className="alba-item ok"><CheckCircle2 size={17} aria-hidden="true" /><span>{t('위험 신호가 보이지 않아요.')}</span></p>
                  : <>
                    <ul className="alba-list">{top.map(dangerItem)}</ul>
                    {rest.length > 0 && <details className="alba-sub alba-more-danger">
                      <summary>{t('나머지 ' + rest.length + '개 보기')}</summary>
                      <ul className="alba-list">{rest.map(dangerItem)}</ul>
                    </details>}
                  </>}
              </section>

              <section className="alba-card" aria-labelledby="alba-c-h">
                <h3 id="alba-c-h">{t('확인할 점')}{res.cautions.length > 0 && <span className="cnt amber">{res.cautions.length}</span>}</h3>
                {res.cautions.length === 0
                  ? <p className="alba-item ok"><CheckCircle2 size={17} aria-hidden="true" /><span>{t('추가로 확인할 점은 없어요.')}</span></p>
                  : <ul className="alba-list">{res.cautions.map(c => <li key={c.id} className="alba-item caution"><b>{t(c.label)}</b><p>{t(c.why)}</p></li>)}</ul>}
              </section>

              <details className="alba-card alba-visa alba-foldcard" aria-labelledby="alba-v-h">
                <summary id="alba-v-h">{t('내 비자 시간제취업 안내')} · {res.visa.key}</summary>
                <p className="alba-wage">{t(res.visa.title)}</p>
                <ul>{res.visa.lines.map(l => <li key={l}>{t(l)}</li>)}</ul>
                <p className="disc">{t('이 안내는 참고용이에요. 내 상황에 맞는지는 학교 유학생 담당자와 출입국·외국인종합안내센터(1345)에 꼭 확인하세요.')}</p>
              </details>

              {res.dangers.length > 0 && <section className="alba-card dangercard alba-helpcard" aria-labelledby="alba-h-h">
                <h3 id="alba-h-h">{t('도움이 필요할 때')}</h3>
                <p className="alba-hotline"><span className="alba-hotline-k">{t('바로 전화 상담')}</span>{[...CONTACTS].sort((a, b) => a.tel.length - b.tel.length).map((c, i) => <span key={c.tel}>{i > 0 && <i aria-hidden="true"> · </i>}<a href={'tel:' + c.tel.replace(/[^0-9]/g, '')}>{c.tel}</a></span>)}</p>
                <details className="alba-sub"><summary>{t('상담 연락처 자세히 보기')}</summary>
                  <div className="alba-contacts">{CONTACTS.map(c => <div key={c.tel} className="alba-contact">
                    <b>{t(c.name)}</b><a href={'tel:' + c.tel.replace(/[^0-9]/g, '')}>{c.tel}</a><span>{t(c.note)}</span>
                  </div>)}</div>
                </details>
              </section>}
            </>}
        </>}
      </section>
    </div>
    <p className="alba-foot">{t('졸업반·정규직 준비 중이신가요?')}<button type="button" onClick={() => go('start')}>{t('정규직·인턴으로 가기')}</button></p>
    {copied === 'manual' && <Sheet title={t('복사용 글자 보기')} onClose={() => setCopied('')}>
      <p className="src">{t('자동 복사가 막혀 글 전체를 선택해 두었어요. 길게 눌러 복사를 눌러 주세요.')}</p>
      <div className="final whole" ref={finalRef} lang="ko" tabIndex={0}>{koLines.join('\n')}</div>
    </Sheet>}
  </Page>;
}
