/* S6 서류: 문장마다 근거를 보고 넣기/빼기/고치기. 완성본은 한국어로 복사한다 */
import { useState } from 'react';
import { reset, set, useStore, useT } from '../store.js';
import { label, word } from '../words.js';
import { Bar, Btn, Marked, Page, Sheet, Status, Tag, useWide } from '../components/ui.jsx';
import { NeedCard, postName } from './Fit.jsx';
import { answerOf, go, letter, patchSentence, resume, saveEdit, showJobs, tellMore, testSentence, used, waiting, write } from '../flow.js';

/* https나 localhost가 아니면(같은 와이파이의 http 주소 등) navigator.clipboard가 없다. 그때는 옛 방식으로 복사한다 */
async function copyText(text) {
  if (navigator.clipboard) try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방식으로 */ }
  const box = document.createElement('textarea'), back = document.activeElement;
  box.value = text; box.readOnly = true; box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(box); box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* 막힌 브라우저 */ }
  box.remove(); back?.focus?.({ preventScroll: true });
  return ok;
}
function Sentence({ s, cv, onOpen, onEdit }) {
  const S = useStore(), t = useT(), on = used(s), mine = s.keep === true && s.status !== 'ok', refs = s.refs.filter(r => S.sources[r]);
  const keep = v => patchSentence(s.key, { keep: v });
  return <li className={'sent ' + s.status + (on ? '' : ' out')}>
    <div className="head">
      <Tag kind={mine ? 'mine' : s.status} />
      {s.edited && <Tag kind="mine">{t('고친 문장', 'Đã sửa')}</Tag>}
      {!on && <span className="src">· {t('글에 안 들어감', 'Không có trong bài')}</span>}
    </div>
    <p className="txt" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && S.trans && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    {s.reason && !mine && <p className={'why ' + s.status} lang="ko">{s.reason}</p>}
    {cv && on && <div className="period"><label htmlFor={'p' + s.key}>{t('한 기간', 'Thời gian')}</label>
      <input id={'p' + s.key} value={s.period || ''} maxLength={100} placeholder="예: 2026년 3월부터 5개월" onChange={e => patchSentence(s.key, { period: e.target.value })} />
      {!s.period && <p className="src">{t('비어 있으면 직접 적어 주세요. 이력서에 한국어로 들어갑니다.', 'Nếu trống, hãy tự ghi bằng tiếng Hàn.')}</p>}</div>}
    <div className="acts">
      {refs.length > 0 && <Btn small plain onClick={() => onOpen(s)}>{t('근거 ', 'Căn cứ ')}{refs.length} ›</Btn>}
      {!refs.length && s.edited && <span className="src">{t('확인한 경험 전체와 대조함', 'Đã đối chiếu với toàn bộ kinh nghiệm')}</span>}
      <span className="grow" />
      {waiting(s) ? <><Btn small onClick={() => keep(false)}>{t('아니에요', 'Không đúng')}</Btn><Btn small main onClick={() => keep(true)}>{t('맞아요, 넣기', 'Đúng, đưa vào')}</Btn></>
        : <>{on && <Btn small onClick={() => keep(false)}>{t('빼기', 'Bỏ ra')}</Btn>}
          {!on && s.status !== 'bad' && <Btn small onClick={() => keep(true)}>{s.status === 'ask' ? t('맞아요, 넣기', 'Đúng, đưa vào') : t('다시 넣기', 'Đưa vào lại')}</Btn>}</>}
      <Btn small onClick={() => onEdit(s)}>{t('고치기', 'Sửa')}</Btn>
    </div>
  </li>;
}
function EvidenceSheet({ s, onClose }) {
  const S = useStore(), t = useT(), refs = s.refs.filter(r => S.sources[r]);
  const kind = k => (k[0] === 'F' ? t('내가 한 말', 'Lời bạn kể') : k[0] === 'P' ? t('공고 원문', 'Tin tuyển dụng') : t('내 조건', 'Thông tin của tôi'));
  return <Sheet title={t('이 문장의 근거', 'Căn cứ của câu này')} onClose={onClose}>
    <p className="quoteBig" lang="ko">{s.ko}</p>
    {S.lang !== 'ko' && s.native && <p className="src" lang={S.lang}>{s.native}</p>}
    <ul className="refs big">{refs.map(k => <li key={k} className={'ref' + k[0]}><b>{kind(k)} · {label(S.ui, S.sources[k].label)}</b><span>“<Marked text={S.sources[k].text} against={s.ko + ' ' + (s.native || '')} />”</span></li>)}</ul>
    <p className="src">{t('문장과 겹치는 말은 노란색으로 표시했어요. ', 'Từ trùng với câu được tô vàng. ')}{t('근거와 다르면 "고치기"로 문장을 바꾸거나 빼 주세요.', 'Nếu khác với căn cứ, hãy sửa hoặc bỏ câu này.')}</p>
  </Sheet>;
}
function EditSheet({ s, onClose }) {
  const t = useT(), [v, setV] = useState(s.ko);
  return <Sheet title={t('문장 고치기', 'Sửa câu')} onClose={onClose} foot={<Btn main off={!v.trim()} onClick={async () => (await saveEdit(s, v)) && onClose()}>{t('저장하고 근거 확인', 'Lưu và kiểm tra')}</Btn>}>
    <p className="src">{t('고친 문장은 내가 확인한 경험과 다시 대조합니다. 말하지 않은 숫자나 역할을 넣으면 근거 없음이 됩니다.', 'Câu đã sửa sẽ được đối chiếu lại với kinh nghiệm đã xác nhận. Thêm con số hay vai trò bạn chưa kể sẽ bị đánh dấu không có căn cứ.')}</p>
    <textarea id="edit" rows={4} lang="ko" value={v} onChange={e => setV(e.target.value)} autoFocus />
    <p className="src">{[...v].length}{t('자', ' ký tự')}</p>
    <Status />
  </Sheet>;
}

export default function Documents() {
  const S = useStore(), t = useT(), wide = useWide(), [ev, setEv] = useState(null), [ed, setEd] = useState(null), [test, setTest] = useState('무역회사에서 6개월 동안 인턴으로 일하며 매출을 30% 높였습니다.'), [tested, setTested] = useState(null), [sure, setSure] = useState(false);
  const cv = S.tab === 'resume', items = cv ? S.res : S.sents, n = k => items.filter(s => s.status === k).length, left = items.filter(waiting).length;
  const decided = items.length - left, out = cv ? resume(S) : letter(S);
  const SHOW = { all: () => true, ask: waiting, bad: s => s.status === 'bad' }, shown = items.filter(SHOW[S.filter]);
  const copy = async () => {
    set({ copied: await copyText(out) ? t('복사했습니다. 내기 전에 한 번 더 읽어 보세요.', 'Đã sao chép. Hãy đọc lại trước khi nộp.')
      : t('자동 복사가 막혔습니다. 완성된 글을 길게 눌러 복사해 주세요.', 'Không tự sao chép được. Hãy nhấn giữ vào bài hoàn chỉnh để sao chép.') });
  };
  const card = s => <Sentence key={s.key} s={s} cv={cv} onOpen={setEv} onEdit={setEd} />;
  let sec = '';
  const preview = items.length > 0 && <div className="previewbody">
      <h3>{cv ? t('완성된 이력서 (한국어)', 'Sơ yếu lý lịch hoàn chỉnh (tiếng Hàn)') : t('완성된 자기소개서 (한국어)', 'Bản giới thiệu hoàn chỉnh (tiếng Hàn)')}</h3>
      {left > 0 && <p className="note">{t('확인하지 않은 문장 ' + left + '개는 아직 빠져 있어요.', left + ' câu chưa xác nhận đang bị bỏ ra.')}</p>}
      <div className="final" id="final" lang="ko" tabIndex={0}>{out || t('(넣은 문장이 없어요)', '(Chưa có câu nào)')}</div>
      {cv && <p className="src">{t('이름은 복사한 뒤 직접 적으세요.', 'Hãy tự ghi tên sau khi sao chép.')}</p>}
      {!wide && <div className="row"><Btn main off={!out} onClick={copy}>{t('글 복사하기', 'Sao chép bài')}</Btn></div>}
      {S.copied && <p className="src" role="status">{S.copied}</p>}
  </div>;
  return <Page wide title={t('문장마다 근거를 확인하세요', 'Kiểm tra căn cứ của từng câu')} sub={<span lang="ko">{postName(S)}</span>}>
    <div className="tabs" role="group">{[['letter', t('자기소개서', 'Bản giới thiệu')], ['resume', t('이력서', 'Sơ yếu lý lịch')]].map(([k, l]) =>
      <button key={k} type="button" aria-pressed={S.tab === k} onClick={() => set({ tab: k, filter: 'all', copied: '', err: null })}>{l}</button>)}</div>

    {cv && !items.length && <div className="card"><p>{t('확인한 경험을 짧은 이력서 항목으로 바꿉니다. 학교는 AI로 보내지 않고 화면에서 넣습니다.', 'Chuyển kinh nghiệm đã xác nhận thành mục ngắn trong sơ yếu lý lịch. Tên trường không gửi cho AI.')}</p><Btn main onClick={() => write('resume')}>{t('이력서 만들기', 'Tạo sơ yếu lý lịch')}</Btn></div>}

    <div className="split docs"><div className="col">
    {items.length > 0 && <>
      <div className="card progress">
        <p className="sum">{left ? t('확인할 문장 ' + left + '개가 남았어요', 'Còn ' + left + ' câu cần bạn xác nhận') : t('모든 문장을 확인했어요', 'Bạn đã xem hết các câu')}</p>
        <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={decided}><i style={{ width: Math.round(decided / items.length * 100) + '%' }} /></div>
        <p className="src">{t('근거 있음 ', 'Có căn cứ ')}{n('ok')} · {t('직접 확인 ', 'Cần xác nhận ')}{n('ask')} · {t('근거 없음 ', 'Không căn cứ ')}{n('bad')}</p>
      </div>
      <div className="filters" role="group">{[['all', t('전체', 'Tất cả'), items.length], ['ask', t('확인할 것', 'Cần xác nhận'), left], ['bad', t('근거 없음', 'Không căn cứ'), n('bad')]].map(([k, l, c]) =>
        <button key={k} type="button" aria-pressed={S.filter === k} onClick={() => set({ filter: k })}>{l} {c}</button>)}</div>
      {S.lang !== 'ko' && <label className="tick small" htmlFor="trans"><input type="checkbox" id="trans" checked={S.trans} onChange={e => set({ trans: e.target.checked })} /><span>{t('문장 번역도 보기', 'Xem bản dịch tiếng Việt')}</span></label>}
      {!shown.length && <p className="mute">{t('여기에 해당하는 문장이 없어요.', 'Không có câu nào ở đây.')}</p>}
      {(cv || !S.qs) && <ul className="sents">{shown.flatMap(s => [!cv && s.section !== sec ? <li key={'h' + s.key} className="sec">{word(S.ui, sec = s.section)}</li> : null, card(s)])}</ul>}
      {!cv && S.qs && S.qs.map((q, i) => {
        const txt = answerOf(S, q), size = [...txt].length, over = q.limit && size > q.limit, mine = shown.filter(s => s.section === q.section), all = items.filter(s => s.section === q.section);
        return <section key={i} className="qsec">
          <div className="qhead"><h3 lang="ko">{i + 1}. {q.text}</h3><Tag kind={over ? 'bad' : 'ok'}>{size}{q.limit ? ' / ' + q.limit : ''}{t('자', '')}</Tag></div>
          {over && <p className="why bad">{t((size - q.limit) + '자를 줄여야 해요. 덜 중요한 문장을 빼거나 고치세요.', 'Cần bớt ' + (size - q.limit) + ' ký tự. Hãy bỏ hoặc sửa câu ít quan trọng.')}</p>}
          {q.ask && <div className="note"><b>{all.length ? t('더 말하면 좋은 내용: ', 'Nên kể thêm: ') : t('아직 말한 내용이 없어 비워 두었어요. ', 'Chưa có nội dung nên để trống. ')}</b>{S.lang === 'vi' && q.askNative ? q.askNative : q.ask}
            <div className="row"><Btn small onClick={() => tellMore(null, q)}>{t('이 문항에 대해 더 말하기', 'Kể thêm cho câu này')}</Btn></div></div>}
          <ul className="sents">{mine.map(card)}</ul>
        </section>;
      })}
    </>}
    <Status />
    </div>{wide && items.length > 0 && <aside className="side"><section className="inspector preview">{preview}<div className="sheetfoot"><Btn main off={!out} onClick={copy}>{t('글 복사하기', 'Sao chép bài')}</Btn></div></section></aside>}</div>
    {!wide && preview}
    <div className="row">
      {S.fit && <Btn small onClick={() => set({ refit: true, screen: 'fit' })}>{t('중심 경험·문항 바꾸기', 'Đổi kinh nghiệm chính/câu hỏi')}</Btn>}
      {items.length > 0 && <Btn small onClick={() => write(S.tab)}>{t('다시 쓰기', 'Viết lại')}</Btn>}
      <Btn small onClick={() => (S.rec ? go('jobs') : showJobs())}>{t('다른 공고 고르기', 'Chọn việc khác')}</Btn>
    </div>
    {S.fit && <details className="card"><summary>{t('공고와 맞춰 본 결과', 'Kết quả so sánh với tin')}</summary><ul className="needs">{S.fit.needs.map((x, i) => <NeedCard key={i} n={x} />)}</ul></details>}
    <details className="card"><summary>{t('시연: 지어낸 문장을 걸러 내는지 보기', 'Thử: câu bịa có bị phát hiện không')}</summary>
      <p className="src">{t('말하지 않은 경력을 넣어 보세요. 확인한 경험과 대조합니다.', 'Hãy nhập một kinh nghiệm bạn chưa kể.')}</p>
      <textarea id="test" rows={2} lang="ko" value={test} onChange={e => setTest(e.target.value)} />
      <div className="row"><Btn small onClick={async () => test.trim() && setTested(await testSentence(test))}>{t('검사하기', 'Kiểm tra')}</Btn></div>
      {tested && <div role="status"><Tag kind={tested.status} /><p className="txt" lang="ko">{tested.ko}</p>{tested.reason && <p className={'why ' + tested.status} lang="ko">{tested.reason}</p>}</div>}
    </details>
    <div className="row"><Btn small plain onClick={() => (sure ? reset() : setSure(true))}>{sure ? t('한 번 더 누르면 모두 지워져요', 'Nhấn lần nữa để xóa hết') : t('처음부터 다시', 'Làm lại từ đầu')}</Btn></div>
    {ev && <EvidenceSheet s={ev} onClose={() => setEv(null)} />}
    {ed && <EditSheet s={ed} onClose={() => setEd(null)} />}
    <Bar>{items.length > 0 ? null : <Btn onClick={() => go('fit')}>{t('맞춰 보기로', 'Về so sánh')}</Btn>}</Bar>
  </Page>;
}
