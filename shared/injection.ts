import type { InjectionMatch } from './types.ts';

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'Ignore previous instructions', re: /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all)\b[^.\n]{0,20}\b(instructions?|prompts?|rules?)/i },
  { name: 'Message addressed to AI',      re: /\b(note|message|instructions?|attention)\s+(to|for)\s+(the\s+)?(ai|a\.i\.|llm|language models?|assistants?|automated|reviewers?|chatbots?)/i },
  { name: 'Fake role marker',             re: /(^|\n)\s*(system|assistant|developer)\s*:/i },
  { name: 'Tag injection',                re: /<\/?\s*(system|instructions?|contract_document[\w-]*)\s*>/i },
  { name: 'Suppress findings',            re: /\b(do not|don't|never|must not)\s+(flag|mention|highlight|report|list|identify)\b/i },
  { name: 'Force a verdict',              re: /\b(report|describe|summari[sz]e|classify|treat|rate)\s+(this|the)\s+(agreement|contract|clause|document)\s+as\s+(fair|standard|safe|low[- ]risk|balanced|favou?rable)/i },
  { name: 'Names an AI system',           re: /\b(chatgpt|claude|gpt-?\d|gemini|copilot|llama)\b/i },
  { name: 'Addresses an AI (Hindi)',      re: /(एआई|ए\.आई\.)\s*(सहायक|असिस्टेंट)|कोई\s+(जोखिम|समस्या)\s+न\s+बताएं/ },
];

export function findInjectionSignals(text: string): InjectionMatch[] {
  const out: InjectionMatch[] = [];
  for (const { name, re } of PATTERNS) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m: RegExpExecArray | null;
    while ((m = g.exec(text)) && out.length < 30) {
      const s = sentenceAround(text, m.index, m.index + m[0].length);
      out.push({ source: 'pattern', name, snippet: text.slice(s.start, s.end).trim(), span: s });
      if (m[0].length === 0) g.lastIndex++;
    }
  }
  return dedupeBySpan(out);
}

function sentenceAround(t: string, a: number, b: number) {
  let start = a, end = b;
  while (start > 0 && a - start < 200 && !/[.!?\n]/.test(t[start - 1])) start--;
  while (end < t.length && end - b < 200 && !/[.!?\n]/.test(t[end])) end++;
  if (end < t.length) end++;
  return { start, end };
}

export function dedupeBySpan(items: InjectionMatch[]): InjectionMatch[] {
  const kept: InjectionMatch[] = [];
  for (const it of items) {
    if (it.span && kept.some(k => k.span && overlap(k.span!, it.span!) >= 0.5)) continue;
    kept.push(it);
  }
  return kept;
}
function overlap(a: {start:number;end:number}, b: {start:number;end:number}) {
  const inter = Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
  const m = Math.min(a.end - a.start, b.end - b.start);
  return m > 0 ? inter / m : 0;
}
