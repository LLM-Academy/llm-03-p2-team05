/* 지원서 칸 채우기 창. 서류 화면(#documents)과 지원 준비(#plan)의 마지막 단계에서 연다.
   쓰는 칸에는 복사 버튼을, 목록에서 고르는 칸에는 무엇을 고를지 보여 준다. 칸 나누기는 formFields.js에 있다 */
import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { Btn, Sheet, Tag } from './ui.jsx';
import { copyText, selectAll } from '../copy.js';
import { waiting } from '../flow.js';
import { applyWay, formFields, GROUPS, OTHERS, saidDocs, size, WAY } from '../formFields.js';

/* brief: 두 번째 경험부터는 같은 설명을 되풀이하지 않는다 */
function Row({ f, brief, done, manual, onCopy }) {
  const S = useStore(), t = useT(), box = useRef(null), n = size(f.value), over = f.limit && n > f.limit;
  return <li className={'ff-row' + (done ? ' done' : '')}>
    <div className="ff-top">
      <div className="ff-name"><b lang="ko">{f.label}</b>{!f.own && S.ui !== 'ko' && <span>{t(f.label)}</span>}</div>
      {f.value && (f.pick ? <span className="ff-pick">{t('고르는 칸')}</span>
        : <button type="button" className="small ff-copy" aria-label={f.label + ' ' + (done ? t('복사됨') : t('복사'))} onClick={() => onCopy(f, box.current)}>{done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{done ? t('복사됨') : t('복사')}</button>)}
    </div>
    {f.value ? <p className="ff-val" lang="ko" ref={box}>{f.value}</p> : <p className="why ask">{t('기간이 비어 있어요. 이력서 화면에서 적어 주세요.')}</p>}
    {f.count && f.value && <p className="ff-count"><Tag kind={over ? 'bad' : 'ok'}>{n}{f.limit ? ' / ' + f.limit : ''}{t('자')}</Tag></p>}
    {over && <p className="why bad">{t((n - f.limit) + '자를 줄여야 해요. 덜 중요한 문장을 빼거나 고치세요.')}</p>}
    {f.help && !brief && <p className="src">{t(f.help)}{f.also && <> {t('사이트에서 보이는 말: ')}<span lang="ko">{f.also}</span></>}</p>}
    {manual && <p className="why ask" role="alert">{matchMedia('(pointer: coarse)').matches ? t('자동 복사가 막혀서 글 전체를 선택해 두었어요. 선택된 글을 길게 누르고 "복사"를 눌러 주세요.') : t('자동 복사가 막혀서 글 전체를 선택해 두었어요. Ctrl+C(맥은 ⌘C)를 눌러 주세요.')}</p>}
  </li>;
}

export function FormFill({ onClose }) {
  const S = useStore(), t = useT(), [done, setDone] = useState({}), [manual, setManual] = useState('');
  const said = saidDocs(S), way = applyWay(said), list = formFields(S), left = [...S.sents, ...S.res].filter(waiting).length;
  const copy = async (f, el) => {
    const ok = await copyText(f.value);
    setManual(ok ? '' : f.id); if (ok) setDone(d => ({ ...d, [f.id]: true })); else if (el) selectAll(el);
  };
  const make = tab => { onClose(); set({ screen: 'documents', tab, copied: '', err: null }); };
  const url = S.job?.url;
  return <Sheet title={t('지원서 칸 채우기')} onClose={onClose} foot={url ? <Btn main={way !== 'file'} onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>{t('원문 공고 보기')} ↗</Btn> : undefined}>
    <p>{t(WAY[way])}</p>
    {said && <p className="src">{t('공고에 적힌 말: ')}<span lang="ko">“{said}”</span></p>}
    {left > 0 && <p className="note">{t('아직 확인하지 않은 문장 ' + left + '개는 여기에 없어요. "문장 확인"에서 먼저 정해 주세요.')}</p>}
    {/* 길어지지 않게 묶음마다 접는다. 처음에는 첫 묶음만 펼치고, 복사할 칸을 다 복사한 묶음에는 표시를 단다 */}
    {GROUPS.map(g => list.filter(x => x.group === g)).filter(x => x.length).map((parts, i) => {
      const g = parts[0].group, todo = parts.flatMap(x => x.fields).filter(f => f.value && !f.pick), did = todo.filter(f => done[f.id]).length;
      return <details key={g} className="ff-group" open={i === 0}>
        <summary><b>{t(g)}</b>{todo.length > 0 && <span className={did === todo.length ? 'all' : ''}>{did === todo.length && <Check size={16} strokeWidth={3} aria-hidden="true" />}{t('복사 ' + did + '/' + todo.length)}</span>}</summary>
        {parts.map((x, k) => <ul key={k}>{x.fields.map(f => <Row key={f.id} f={f} brief={k > 0} done={!!done[f.id]} manual={manual === f.id} onCopy={copy} />)}</ul>)}
        {g === '자기소개서' && <p className="src">{t('사이트의 질문이 다르면 서류 화면의 "더 보기"에서 "중심 경험·문항 바꾸기"를 눌러 그 질문을 넣으세요.')}</p>}
      </details>;
    })}
    {!S.res.length && <div className="row"><Btn small onClick={() => make('resume')}>{t('이력서 만들기')}</Btn></div>}
    {!S.sents.length && <div className="row"><Btn small onClick={() => make('letter')}>{t('자기소개서 쓰기')}</Btn></div>}
    <details className="ff-more"><summary>{t('여기에 없는 칸은 이런 뜻이에요')}</summary>
      <dl>{OTHERS.map(([k, v, also]) => <div key={k}><dt><b lang="ko">{k}</b>{S.ui !== 'ko' && <span>{t(k)}</span>}</dt><dd>{t(v)}{also && <> {t('사이트에서 보이는 말: ')}<b lang="ko">{also}</b></>}</dd></div>)}</dl>
    </details>
  </Sheet>;
}
