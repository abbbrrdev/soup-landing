/**
 * Text scramble for short interface labels ("WHAT WE MAKE"): letters settle
 * from left to right through random glyphs. Never used on data.
 */

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+/<>=';

/** The label at time t (0 → 1): settled prefix, random tail, spaces kept. */
export function scrambleFrame(text: string, t: number, random: () => number = Math.random): string {
  const settled = Math.floor(Math.min(1, Math.max(0, t)) * text.length);
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] ?? '';
    out +=
      i < settled || ch.trim() === '' ? ch : (GLYPHS[Math.floor(random() * GLYPHS.length)] ?? ch);
  }
  return out;
}
