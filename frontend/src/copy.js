/* 글을 한 번에 복사한다. 성공했다고 확인된 때만 true.
   1) 새 방식. 앱 안의 브라우저에서 답이 안 오는 경우가 있어 1초만 기다린다
   2) 옛 방식. https나 localhost가 아니거나(같은 와이파이의 http 주소 등) 1이 막힌 곳. 복사 사건이 정말 일어났는지도 본다 */
export async function copyText(text) {
  if (navigator.clipboard?.writeText) try {
    await Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(no, 1000))]); return true;
  } catch { /* 아래 방식으로 */ }
  const box = document.createElement('textarea'), back = document.activeElement;
  let ok = false, fired = false; const on = e => { fired = true; e.clipboardData?.setData('text/plain', text); e.preventDefault(); };
  box.value = text; box.readOnly = true; box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  /* 창(dialog) 안에서 눌렀으면 그 안에 둔다. 창이 밖으로 나간 초점을 되돌려 선택이 풀리기 때문이다 */
  (back?.closest?.('[role=dialog]') || document.body).append(box); box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length);
  document.addEventListener('copy', on, true);
  try { ok = document.execCommand('copy'); } catch { /* 막힌 브라우저 */ }
  document.removeEventListener('copy', on, true); box.remove(); back?.focus?.({ preventScroll: true });
  return ok && fired;
}
/* 3) 둘 다 막히면 글 전체를 선택해 둔다. 학생은 "복사"만 누르면 된다 */
export const selectAll = el => { const s = getSelection(), r = document.createRange(); r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r); };
