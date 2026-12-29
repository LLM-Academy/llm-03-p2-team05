/* 학생이 쓴 언어. 고르는 칸 없이 답변에서 알아낸다.
   실제 판단은 AI가 하고(lang), 이 파일은 AI가 답을 못 줬을 때와 가짜 AI에서 쓰는 어림값이다. */
export const LANG_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
export const validLang = x => (typeof x === 'string' && LANG_CODE.test(x.trim()) ? x.trim().toLowerCase() : '');

export function guessLang(text) {
  const s = String(text || '');
  const count = re => (s.match(re) || []).length;
  const hangul = count(/[\uAC00-\uD7A3]/g), kana = count(/[\u3040-\u30FF]/g), han = count(/[\u4E00-\u9FFF]/g), cyr = count(/[\u0400-\u04FF]/g), thai = count(/[\u0E00-\u0E7F]/g), latin = count(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g);
  const most = Math.max(hangul, kana + han, cyr, thai, latin);
  if (!most) return '';
  if (most === hangul) return 'ko';
  if (most === kana + han) return kana ? 'ja' : 'zh';
  if (most === cyr) return /[өүӨҮ]/.test(s) ? 'mn' : 'ru';
  if (most === thai) return 'th';
  if (/[ăâđêôơưĂÂĐÊÔƠƯ]|[\u1EA0-\u1EF9]/.test(s)) return 'vi';
  return 'en';
}

/* 프롬프트에 쓰는 언어 이름: vi → 베트남어 */
export function langName(code) {
  if (!code) return '학생이 답변에 쓴 언어';
  try { return new Intl.DisplayNames(['ko'], { type: 'language' }).of(code) || code; } catch { return code; }
}
