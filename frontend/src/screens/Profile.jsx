/* S1 내 조건: 선택지는 서버의 GET /api/options에서 받는다 */
import { set, useStore, useT } from '../store.js';
import { NoTalk } from '../components/NoTalk.jsx';
import { Bar, Btn, Status, Page } from '../components/ui.jsx';
import { away, startChat } from '../flow.js';

function Field({ id, label, hint, children }) {
  return <div><label htmlFor={id}>{label}</label>{children}{hint && <p className="src">{hint}</p>}</div>;
}
export default function Profile({ opt }) {
  const S = useStore(), t = useT(), w = t;
  /* 조건이 바뀌면 추천을 다시 받아야 한다 */
  const put = (k, v) => set({ [k]: v, rec: null });
  const sel = (id, label, opts, onPick, hint) => <Field id={id} label={label} hint={hint}>
    <select id={id} value={String(S[id])} onChange={e => (onPick ? onPick(e.target.value) : put(id, e.target.value))}>{opts.map(([v, n]) => <option key={v} value={String(v)}>{n ?? w(v)}</option>)}</select>
  </Field>;
  const chips = (key, label, opts) => <fieldset><legend>{label}</legend><div className="chips">{opts.map(o => <label key={o}>
    <input type="checkbox" checked={S[key].includes(o)} onChange={e => put(key, opts.filter(x => (x === o ? e.target.checked : S[key].includes(x))))} />{w(o)}</label>)}</div></fieldset>;
  const changeLang = v => { if (v !== S.lang) set(s => ({ ...away(s), lang: v, qa: [], facts: [], draft: '', pick: null, job: null, rec: null })); };
  return <Page title={t('내 조건을 알려 주세요')} sub={<>{t('바로 시험할 수 있게 가상의 학생 조건을 넣어 두었습니다.')}</>}>
    <section className="card">
      <h3 className="cardh">{t('기본 조건')}</h3>
      <NoTalk opt={opt} />
      <div className="grid">
        {sel('lang', t('대화할 언어'), [...new Set([...Object.keys(opt.languages), S.lang])].map(k => [k, w(opt.languages[k] || k)]), changeLang)}
        {sel('visa', t('지금 비자'), opt.visas.map(x => [x, x]))}
        {sel('topik', t('한국어 수준'), [[0, t('없음')], ...[1, 2, 3, 4, 5, 6].map(n => [n, 'TOPIK ' + n + t('급')])], v => put('topik', Number(v)))}
        {sel('kiip', t('사회통합프로그램 (선택)'), [[0, t('없음')], ...Array.from({ length: opt.kiipMax || 5 }, (_, i) => [i + 1, t((i + 1) + '단계')])], v => put('kiip', Number(v)))}
        {sel('nationality', t('국적 (선택)'), [['', t('선택 안 함')], ...(opt.nationalities || []).map(x => [x, w(x)])], v => put('nationality', v), t('공고의 국적 조건 비교에만 씀'))}
        {sel('degree', t('학위'), opt.degrees.map(x => [x]))}
        {sel('years', t('회사에서 일한 기간'), [[0, t('없음 또는 1년 미만')], ...Array.from({ length: 10 }, (_, i) => [i + 1, t(i + 1 + '년' + (i === 9 ? ' 이상' : ''))])], v => put('years', Number(v)))}
        <Field id="major" label={t('전공')}><input id="major" value={S.major} onChange={e => put('major', e.target.value)} /></Field>
      </div>
    </section>
    <section className="card">
      <h3 className="cardh">{t('희망 직무와 언어')}</h3>
      {chips('jobs', t('하고 싶은 일'), opt.categories)}
      {chips('langs', t('할 수 있는 언어'), opt.spokenLanguages)}
    </section>
    <section className="card quiet">
      <h3 className="cardh">{t('선택 입력')}</h3>
      <div className="grid">
        <Field id="school" label={t('학교')} hint={t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.')}><input id="school" value={S.school} onChange={e => set({ school: e.target.value })} /></Field>
        <Field id="cert" label={t('자격증, 쓸 수 있는 도구')}><input id="cert" value={S.cert} placeholder={t('예: 컴퓨터활용능력 2급')} onChange={e => put('cert', e.target.value)} /></Field>
      </div>
    </section>
    <Status />
    <Bar stick top={<label className="tick consent" htmlFor="agree">
      <input type="checkbox" id="agree" checked={S.agree} onChange={e => set({ agree: e.target.checked, err: null })} />
      <span>{t('글을 만들기 위해 내 조건과 답변, 고른 공고가 외부 AI로 전송되고 AI 회사가 일정 기간 보관할 수 있다는 데 동의합니다. 이름, 연락처, 외국인등록번호는 적지 않겠습니다.')}</span>
    </label>}>
      <Btn onClick={() => set({ screen: 'start' })}>{t('처음으로')}</Btn>
      <Btn main off={!S.agree} onClick={startChat}>{S.qa.length ? t('대화 이어 가기') : t('대화 시작하기')}</Btn>
    </Bar>
  </Page>;
}
