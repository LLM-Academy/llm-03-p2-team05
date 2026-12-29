/* 개발할 때만. 예시 학생으로 앞 단계를 알아서 채우고 보고 싶은 화면을 바로 연다.
   ?show=wait          자기소개서를 쓰는 동안 기다리는 모습
   ?show=copy          완성된 글과 복사 버튼
   ?show=copy&block=1  복사가 막힌 브라우저 흉내: 글 전체가 자동으로 선택된다
   ?show=chat          두 번째 질문에 긴 답을 쓰는 모습
   ?show=jobs          추천 공고
   이 탭에 이미 쓰던 내용이 있으면 덮어쓰지 않고, 필요한 단계까지 했을 때만 그 내용으로 보여 준다 */
import { get, hasWork, set } from '../store.js';
import { answer, choose, compare, next, organize, showJobs, write } from '../flow.js';

export async function show(what, block) {
  if (block) { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); document.execCommand = () => false; }
  if (what === 'chat' || what === 'jobs') {
    if (hasWork(get())) return;
    set({ agree: true, lang: 'ko', jobs: get().jobs.length ? get().jobs : ['마케팅'] });
    await next(); set({ draft: '카페에서 6개월 동안 아르바이트를 했어요.' }); await answer();
    if (what === 'chat') return set({ draft: '점심에 주문이 한꺼번에 많이 들어왔어요. 그래서 먼저 나갈 음료를 순서대로 적어 붙이고, 동료와 일을 나눴어요. 손님이 기다리는 시간이 많이 줄었어요.' });
    await organize(); return showJobs();
  }
  if (!hasWork(get())) {
    set({ agree: true, lang: 'ko', qa: ['카페에서 6개월 동안 아르바이트를 했어요.', '주문을 먼저 정리했어요.'].map(answer => ({ kind: 'basic', question: '어떤 경험이 있나요?', ko: '', about: '', posting: '', answer })) });
    await organize(); await showJobs(); choose(get().rec.jobs[0].job.id); await compare();
  }
  if (what === 'copy') {
    if (!get().sents.length && get().fit) await write('letter');
    if (!get().sents.length) return;
    set({ screen: 'documents', tab: 'letter' });
    return setTimeout(() => document.getElementById('final')?.scrollIntoView({ block: 'center' }), 300);
  }
  if (!get().fit) return;
  set({ screen: 'fit' });
  setTimeout(() => write('letter'), 600);
}
