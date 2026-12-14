import { codePoints, isInvisibleCodePoint } from './invisible.ts';
import type { Span } from './types.ts';

const CHAR_MAP: Record<string, string> = {
  '‘': "'", '’': "'", '‚': "'", '‛': "'", '′': "'",
  '“': '"', '”': '"', '„': '"', '‟': '"', '″': '"',
  '‒': '-', '–': '-', '—': '-', '−': '-',
  ' ': ' ', '…': '...', '­': '',
};

export interface Normalized { text: string; map: number[]; ends: number[] } // map[i]=orig start index, ends[i]=orig end index (exclusive)

export function normalizeWithMap(input: string): Normalized {
  const out: string[] = [], map: number[] = [], ends: number[] = [];
  const cps = codePoints(input);
  let lastSpace = true;
  cps.forEach(({ cp, index }, k) => {
    const width = cp > 0xFFFF ? 2 : 1;
    if (isInvisibleCodePoint(cp, cps[k - 1]?.cp, cps[k + 1]?.cp)) return;
    let ch = String.fromCodePoint(cp);
    ch = CHAR_MAP[ch] ?? ch;
    if (ch === '') return;
    if (/^\s$/.test(ch)) {
      if (lastSpace) return;
      out.push(' '); map.push(index); ends.push(index + width); lastSpace = true; return;
    }
    const lower = ch.toLowerCase();
    for (let j = 0; j < lower.length; j++) { out.push(lower[j]); map.push(index); ends.push(index + width); }
    lastSpace = false;
  });
  if (out[out.length - 1] === ' ') { out.pop(); map.pop(); ends.pop(); }
  return { text: out.join(''), map, ends };
}

/** Finds a model-provided quote in the document. Tolerates whitespace, curly quotes, dashes, case and "..." elisions. */
export function locateQuote(doc: string | Normalized, quote: string): Span | null {
  const d = typeof doc === 'string' ? normalizeWithMap(doc) : doc;
  let q = normalizeWithMap(quote).text.trim();
  if (q.length < 8) return null;
  const exact = d.text.indexOf(q);
  if(exact>=0)return {start:d.map[exact],end:d.ends[exact+q.length-1]};
  if((q.startsWith('"')&&q.endsWith('"'))||(q.startsWith("'")&&q.endsWith("'")))q=q.slice(1,-1).trim();
  if(q.length<8)return null;
  const parts = q.split(/\s*\.\.\.\s*/).map(p => p.trim()).filter(p => p.length > 0);
  if (parts.some(p => p.length < 8)) {
    // short fragment around an ellipsis: fall back to exact whole match only
    const idx = d.text.indexOf(q);
    return idx === -1 ? null : { start: d.map[idx], end: d.ends[idx + q.length - 1] };
  }
  let from = 0, first = -1, lastEnd = -1;
  for (const p of parts) {
    const idx = d.text.indexOf(p, from);
    if (idx === -1) return null;
    if (first === -1) first = idx;
    lastEnd = idx + p.length - 1;
    from = idx + p.length;
  }
  return { start: d.map[first], end: d.ends[lastEnd] };
}

export function overlapRatio(a: Span, b: Span): number {
  const inter = Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
  const minLen = Math.min(a.end - a.start, b.end - b.start);
  return minLen > 0 ? inter / minLen : 0;
}
