/* 지원 준비(#plan): 공고를 고르면 도리가 마감까지 할 일을 다섯 개로 나눠 챙겨 준다.
   지금 할 일은 늘 하나만 강조하고, 아래 큰 버튼이 그 일로 바로 데려간다. 계산은 plan.js에 있다 */
import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { set, useStore, useT } from '../store.js';
import { DoriSay } from '../components/Dori.jsx';
import { Bar, Btn, Page, Sheet, Status } from '../components/ui.jsx';
import { FormFill } from '../components/FormFill.jsx';
import { Ask, JobTerms, Listed, useEnds } from '../components/jobparts.jsx';
import { applied, compare, docDone, fits, go, hasDoc, markPlan, planOf, showJobs } from '../flow.js';
import { alarmsFor, daysLeft, dayStrip, dorisMood, googleCalendar, icsFile, planSteps, STEPS, today } from '../plan.js';

const LABEL = { talk: '경험 말하기', read: '공고 이해하기', letter: '자기소개서 확인하기', resume: '이력서 확인하기', apply: '직접 지원하기' };
const POSE = { applied: 'yay', past: 'hmm', today: 'hmm', soon: 'hmm', back: 'check', going: 'yay', start: 'check', filling: 'check', always: 'check', nodate: 'find' };
function sayOf(mood, { left, todo, done }) {
  switch (mood) {
    case 'applied': return '지원까지 해냈어! 기다리는 동안 다른 공고도 하나 볼까?';
    case 'past': return '마감일이 지났어. 아직 받는지 원래 공고부터 확인하자.';
    case 'today': return '오늘이 마감이야! 남은 일 ' + todo + '개, 지금 같이 끝내자.';
    case 'soon': return '마감까지 ' + left + '일이야. 미루면 안 돼! 남은 일은 ' + todo + '개야.';
    case 'back': return '다시 왔네! 이제 ' + todo + '개만 하면 돼. 이어서 하자.';
    case 'going': return '벌써 ' + done + '개 끝났어! 이제 ' + todo + '개 남았어.';
    case 'filling': return '사람을 뽑으면 바로 닫히는 공고야. 오늘 시작하자!';
    case 'always': return '상시 채용은 사람을 뽑으면 일찍 끝날 수 있어. 오늘 시작하자!';
    case 'nodate': return '마감일이 안 적힌 공고야. 원래 공고에서 마감일부터 확인하자.';
    default: return '마감까지 할 일을 ' + STEPS.length + '개로 나눠 봤어. 하나씩 같이 하자!';
  }
}
/* 공고 쉽게 풀어 보기: 헷갈리는 표현, 하는 일, 회사에 물어볼 것만. 나머지는 공고 상세에 있다 */
function Explain({ job, ask, onClose }) {
  const t = useT();
  return <Sheet title={t('공고 쉽게 풀어 보기')} onClose={onClose} foot={<Btn main onClick={() => { markPlan({ read: true }); onClose(); }}>{t('이해했어요')}</Btn>}>
    <p className="mute" lang="ko">{[job.company, job.title].filter(Boolean).join(' · ')}</p>
    <JobTerms job={job} open />
    {job.duties && <><h4 className="exp-h">{t('이런 일을 해요')}</h4><p lang="ko">{job.duties}</p></>}
    <Ask items={ask} />
    {job.url && <p className="src"><a className="joblink" href={job.url} target="_blank" rel="noopener noreferrer">{t('원문 공고 보기')} ↗</a></p>}
  </Sheet>;
}
/* 마감일을 캘린더에 넣기. 로그인이 없어 우리가 알림을 보낼 수 없으니, 학생의 캘린더가 대신 알려 준다 */
function Calendar({ job, left, onClose }) {
  const t = useT(), alarms = alarmsFor(left);
  const event = { id: job.id, deadline: job.deadline, title: t('지원 마감') + ': ' + [job.company, job.title].filter(Boolean).join(' '), note: t('마감 시간은 원래 공고에서 다시 확인하세요.'), url: job.url || '' };
  const save = () => {
    const url = URL.createObjectURL(new Blob([icsFile(event)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = 'ohmyjob-' + job.deadline + '.ics'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    onClose();
  };
  return <Sheet title={t('캘린더에 마감일 넣기')} onClose={onClose} footClass="stack" foot={<>
    <Btn main onClick={save}>{t('캘린더 파일 받기')}</Btn>
    <Btn onClick={() => { window.open(googleCalendar(event), '_blank', 'noopener,noreferrer'); onClose(); }}>{t('구글 캘린더로 열기')} ↗</Btn></>}>
    <p lang="ko"><b>{event.title}</b></p>
    <p>{t('받은 파일을 열면 휴대폰 캘린더에 들어가요.')} {alarms.length === 2 ? t('마감 3일 전과 하루 전 아침 9시에 알려 줘요.') : alarms.length === 1 ? t('마감 하루 전 아침 9시에 알려 줘요.') : ''}</p>
    <p className="src">{t('구글 캘린더로 열면 알림은 내 구글 설정을 따라요.')}</p>
  </Sheet>;
}

export default function Plan() {
  const S = useStore(), t = useT(), ends = useEnds(), job = S.job, day = today(), mine = planOf(S), [open, setOpen] = useState('');
  /* 다른 날에 다시 들어왔는지는 처음 열 때 한 번만 본다 */
  const [back] = useState(() => !!mine.seen && mine.seen !== day);
  useEffect(() => { if (mine.seen !== day) markPlan({ seen: day }); }, [day]);
  const left = daysLeft(job.deadline, day);
  /* 채용되면 닫히는 공고의 날짜는 정해진 마감일이 아니라서 남은 날을 세거나 캘린더에 넣지 않는다 */
  const filling = !!job.untilFilled && !(left < 0), strip = filling ? [] : dayStrip(job.deadline, day), sent = applied(S);
  const steps = planSteps({ talk: true, read: !!mine.read, letter: docDone(S, 'letter'), resume: docDone(S, 'resume'), apply: sent });
  const now = steps.find(s => s.now)?.key, done = steps.filter(s => s.done).length, todo = steps.length - done;
  const mood = dorisMood({ deadline: job.deadline, untilFilled: job.untilFilled, left, finished: done, applied: sent, back });
  const ask = [...fits(S.rec), ...(S.rec?.near || [])].find(m => m.job?.id === job.id)?.ask || [];
  const openDoc = tab => set({ screen: 'documents', tab, copied: '', err: null, sheet: null });
  const original = () => window.open(job.url, '_blank', 'noopener,noreferrer');
  /* 줄을 누르면 갈 곳. 아직 할 수 없는 일은 누를 수 없다 */
  const act = { talk: () => go('experience'), read: () => setOpen('read'), letter: hasDoc(S, 'letter') && (() => openDoc('letter')), resume: hasDoc(S, 'letter') && (() => openDoc('resume')), apply: job.url && original };
  const others = () => (S.rec ? go('jobs') : showJobs());
  const main = sent ? [t('다른 공고 보기'), others]
    : now === 'read' ? [t('공고 쉽게 풀어 보기'), act.read]
      : now === 'letter' ? (hasDoc(S, 'letter') ? [t('자기소개서 확인하기'), act.letter] : [t('이 공고와 맞춰 보기'), () => (S.fit ? go('fit') : compare())])
        : now === 'resume' ? [t('이력서 확인하기'), () => openDoc('resume')]
          : job.url ? [t('원래 공고에서 지원하기') + ' ↗', original] : [t('지원했어요'), () => markPlan({ applied: day })];
  /* 마지막 단계에서는 '지원했어요'가 아래 버튼 자리를 쓰고, 캘린더는 마감일 칸으로 올라간다 */
  const dated = !sent && !filling && left !== null && left >= 0, asking = now === 'apply' && !!job.url;
  const count = filling || left === null ? ends(job) : left < 0 ? t('마감 지남') : left === 0 ? t('오늘 마감') : t(left + '일 남음');
  return <Page title={sent ? t('지원을 마쳤어요') : done > 1 ? t('지원 준비를 이어서 해요') : t('지원 준비를 시작해요')}>
    <DoriSay pose={POSE[mood]} beat={mood}>{t(sayOf(mood, { left, todo, done }))}</DoriSay>
    <section className="plan-due" aria-label={t('마감일')}>
      <div className="plan-job"><div lang="ko"><b>{job.title}</b><span>{job.company}</span></div>
        <strong className={left !== null && left <= 3 ? 'warn' : ''}>{count}</strong></div>
      {strip.length > 0 && <ol className={'plan-days' + (strip.length > 10 ? ' two' : '')} aria-hidden="true">{strip.map((d, i) =>
        <li key={i} className={i === 0 ? 'on' : i === strip.length - 1 ? 'end' : ''}><b>{d}</b>{i === 0 ? <span>{t('오늘')}</span> : i === strip.length - 1 && <span>{t('마감')}</span>}</li>)}</ol>}
      {filling ? <Listed job={job} /> : left !== null && !strip.length && left > 0 && <p className="src">{ends(job)}</p>}
      {asking && dated && <Btn small plain className="plan-cal" onClick={() => setOpen('cal')}>{t('캘린더에 마감일 넣기')}</Btn>}
    </section>
    <ol className="plan-steps">{steps.map((s, i) => <li key={s.key} className={s.done ? 'done' : s.now ? 'now' : ''} aria-current={s.now ? 'step' : undefined}>
      <button type="button" disabled={!act[s.key] || !!S.busy} onClick={act[s.key] || undefined}>
        <span className="plan-n" aria-hidden="true">{s.done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
        <span className="plan-t">{t(LABEL[s.key])}</span>
        {(s.done || s.now) && <span className="plan-s">{s.done ? t('끝') : t('지금 할 일')}</span>}
      </button>
      {s.key === 'apply' && s.done && <Btn small plain onClick={() => markPlan({ applied: '' })}>{t('아직 안 했어요')}</Btn>}
    </li>)}</ol>
    {now === 'apply' && <div className="linkrow"><Btn small plain onClick={() => setOpen('fill')}>{t('지원서 칸 채우기')} ›</Btn></div>}
    <Bar stick top={S.busy || S.err ? <Status /> : null}>
      <Btn main onClick={main[1]}>{main[0]}</Btn>
      {asking ? <Btn onClick={() => markPlan({ applied: day })}>{t('지원했어요')}</Btn> : dated && <Btn onClick={() => setOpen('cal')}>{t('캘린더에 마감일 넣기')}</Btn>}
    </Bar>
    {open === 'read' && <Explain job={job} ask={ask} onClose={() => setOpen('')} />}
    {open === 'fill' && <FormFill onClose={() => setOpen('')} />}
    {open === 'cal' && <Calendar job={job} left={left} onClose={() => setOpen('')} />}
  </Page>;
}
