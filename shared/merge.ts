import type { Span, Confidence, ConfidenceLabel } from './types.ts';
import { overlapRatio } from './normalize.ts';

export interface PassItem<F> { pass: number; finding: F; span: Span | null; category: string; level: number } // level: 0=low..3=highest

export function confidenceLabel(agree: number, total: number): ConfidenceLabel {
  if (total <= 1) return 'single';
  if (agree === total) return 'consistent';
  if (agree / total >= 0.5) return 'mostly';
  return 'uncertain';
}

export function mergePasses<F>(items: PassItem<F>[], total: number): { finding: F; span: Span | null; confidence: Confidence; level: number }[] {
  const clusters: PassItem<F>[][] = [];
  for (const it of items) {
    let best = -1, bestScore = 0;
    clusters.forEach((c, ci) => {
      if (c.some(m => m.pass === it.pass)) return;               // max one finding per pass per cluster
      const rep = c[0];
      if (rep.category.trim().toLowerCase() !== it.category.trim().toLowerCase()) return;
      const score = rep.span && it.span ? overlapRatio(rep.span, it.span) : 0;
      if (score >= 0.5 && score > bestScore) { best = ci; bestScore = score; }
    });
    if (best >= 0) clusters[best].push(it); else clusters.push([it]);
  }
  return clusters.map(c => {
    const rep = [...c].sort((a, b) => b.level - a.level || a.pass - b.pass)[0];
    const agree = new Set(c.map(m => m.pass)).size;
    return { finding: rep.finding, span: rep.span, level: rep.level, confidence: { agree, total, label: confidenceLabel(agree, total) } };
  }).sort((a, b) => b.level - a.level || b.confidence.agree - a.confidence.agree);
}
