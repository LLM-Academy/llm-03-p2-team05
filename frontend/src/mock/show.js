/* 개발할 때만: http://localhost:5173/?show=wait 을 열면 예시 학생으로 자기소개서를 쓰기 바로 전까지 가서 기다리는 모습을 보여 준다.
   이 탭에 이미 쓰던 내용이 있으면 덮어쓰지 않고, 맞춰 보기까지 했을 때만 그 내용으로 보여 준다 */
import { get, hasWork, set } from '../store.js';
import { choose, compare, organize, showJobs, write } from '../flow.js';

export async function showWait() {
  if (!hasWork(get())) {
    set({ agree: true, lang: 'ko', qa: ['카페에서 6개월 동안 아르바이트를 했어요.', '주문을 먼저 정리했어요.'].map(answer => ({ kind: 'basic', question: '어떤 경험이 있나요?', ko: '', about: '', posting: '', answer })) });
    await organize(); await showJobs(); choose(get().rec.jobs[0].job.id); await compare();
  }
  if (!get().fit) return;
  set({ screen: 'fit' });
  setTimeout(() => write('letter'), 600);
}
