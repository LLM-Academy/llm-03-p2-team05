/* S1 내 조건: 선택지는 서버의 GET /api/options에서 받는다.
   첫 화면에는 매칭에 꼭 필요한 핵심 입력과 동의만 보이고, 나머지 세부 조건은 접힌 <details> 안에 둔다 */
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
    <input type="checkbox" checked={S[key].includes(o)} onChange={e => {
      const next = opts.filter(x => (x === o ? e.target.checked : S[key].includes(x)));
      if (key !== 'jobs') return put(key, next);
      /* 희망 직무를 직접 바꾸면 자동 추가 안내와 되돌리기 기록도 맞춘다 */
      const removed = S.jobs.filter(j => !next.includes(j));
      set(s => ({ rec: null, jobs: next, autoJobs: (s.autoJobs || []).filter(j => next.includes(j)), autoOff: [...new Set([...(s.autoOff || []).filter(j => !next.includes(j)), ...removed])] }));
    }} />{w(o)}</label>)}</div></fieldset>;
  const changeLang = v => { if (v !== S.lang) set(s => ({ ...away(s), lang: v, qa: [], facts: [], draft: '', pick: null, job: null, rec: null })); };
  return <Page title={t('내 조건을 알려 주세요')} sub={<>{t('예시값이 미리 들어 있어요. 바꿀 것만 바꾸고 시작하세요.')}</>}>
    <section className="card">
      <h3 className="cardh">{t('기본 조건')}</h3>
      <NoTalk opt={opt} />
      <div className="grid base-grid">
        {sel('lang', t('대화할 언어'), [...new Set([...Object.keys(opt.languages), S.lang])].map(k => [k, w(opt.languages[k] || k)]), changeLang)}
        {sel('visa', t('지금 비자'), opt.visas.map(x => [x, x]))}
        {sel('topik', t('한국어 수준'), [[0, t('없음')], ...[1, 2, 3, 4, 5, 6].map(n => [n, 'TOPIK ' + n + t('급')])], v => put('topik', Number(v)))}
      </div>
      <div className="core-chips">
        {chips('jobs', t('하고 싶은 일'), opt.categories)}
        {chips('langs', t('할 수 있는 언어'), opt.spokenLanguages)}
      </div>
    </section>
    <details className="card extra-cond">
      <summary>{t('추가 조건 입력 (선택)')}</summary>
      <div className="grid">
        {sel('degree', t('학위'), opt.degrees.map(x => [x]))}
        <Field id="major" label={t('전공')}><input id="major" value={S.major} onChange={e => put('major', e.target.value)} /></Field>
        {sel('years', t('회사에서 일한 기간'), [[0, t('없음 또는 1년 미만')], ...Array.from({ length: 10 }, (_, i) => [i + 1, t(i + 1 + '년' + (i === 9 ? ' 이상' : ''))])], v => put('years', Number(v)))}
        {sel('nationality', t('국적 (선택)'), [['', t('선택 안 함')], ...(opt.nationalities || []).map(x => [x, w(x)])], v => put('nationality', v), t('공고의 국적 조건 비교에만 씀'))}
        {sel('kiip', t('사회통합프로그램 (선택)'), [[0, t('없음')], ...Array.from({ length: opt.kiipMax || 5 }, (_, i) => [i + 1, t((i + 1) + '단계')])], v => put('kiip', Number(v)))}
        <Field id="school" label={t('학교')} hint={t('서버와 AI로 보내지 않습니다. 이력서에만 넣습니다.')}><input id="school" value={S.school} onChange={e => set({ school: e.target.value })} /></Field>
        <Field id="cert" label={t('자격증, 쓸 수 있는 도구')}><input id="cert" value={S.cert} placeholder={t('예: 컴퓨터활용능력 2급')} onChange={e => put('cert', e.target.value)} /></Field>
      </div>
    </details>
    <Status />
    <Bar stick top={<div className="consent-box">
      <label className="tick consent" htmlFor="agree">
        <input type="checkbox" id="agree" checked={S.agree} onChange={e => set({ agree: e.target.checked, err: null })} />
        <span>{t('외부 AI로 내 조건·답변·고른 공고를 보내는 데 동의합니다.')}</span>
      </label>
      <details className="consent-more">
        <summary>{t('자세히')}</summary>
        <p>{t('글을 만들기 위해 내 조건과 답변, 고른 공고가 외부 AI로 전송되고 AI 회사가 일정 기간 보관할 수 있다는 데 동의합니다. 이름, 연락처, 외국인등록번호는 적지 않겠습니다.')}</p>
      </details>
    </div>}>
      <Btn onClick={() => set({ screen: 'start' })}>{t('처음으로')}</Btn>
      <Btn main off={!S.agree} onClick={startChat}>{S.qa.length ? t('대화 이어 가기') : t('대화 시작하기')}</Btn>
    </Bar>
  </Page>;
}
