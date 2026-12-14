import type {AnalysisResult,Finding,Page} from './analysis.ts';
import type {IntegrityReport} from '../shared/types.ts';
import {mergePasses} from '../shared/merge.ts';
import {locateQuote} from '../shared/normalize.ts';
import {dedupeBySpan} from '../shared/injection.ts';
export function combineAnalysisPasses(results:AnalysisResult[],pages:Page[],integrity:IntegrityReport|null,requested:number):AnalysisResult{
  if(!results.length)throw new Error('No review pass completed.');
  const text=pages.map(p=>p.text).join('\n\n');
  const merged=mergePasses(results.flatMap((r,pass)=>r.report.findings.map(f=>({pass,finding:f,category:f.category,span:f.span??locateQuote(text,f.quote),level:f.severity==='high'?3:f.severity==='medium'?2:1}))),results.length);
  const ai=merged.map(m=>({...m.finding,source:'ai' as const,span:m.span,confidence:m.confidence}));
  const hidden:Finding[]=(integrity?.segments??[]).map(s=>({title:`Hidden text on page ${s.page}`,severity:'high',category:'Hidden text',page:s.page,quote:s.text,source:'integrity_scan',span:s.span,explanation:`This text is in the file but can't be seen on the page (${s.reasons.join(', ')}). It may still count as part of the agreement.`+(s.looksLikeInstruction?' It appears to be written to influence AI review tools.':''),implication:'Review this wording against the original file before agreeing to it.',question:'Why is this text hidden in the file? Will you remove it or make it visible before signing?'}));
  const signals=dedupeBySpan(results.flatMap(r=>(r.injectionAttempts??[]).map(a=>({source:'ai_reviewer' as const,name:a.why,snippet:a.quote,span:a.span}))));
  const failed=requested-results.length;
  return {...results[0],reviewPasses:results.length,requestedPasses:requested,report:{...results[0].report,findings:[...hidden,...ai],missingInformation:[...new Set(results.flatMap(r=>r.report.missingInformation))].slice(0,10)},injectionAttempts:signals.flatMap(s=>s.span?[{quote:s.snippet,why:s.name,span:s.span}]:[]),warnings:[...new Set(results.flatMap(r=>r.warnings)),...(failed?[`${failed} of ${requested} review passes failed; confidence is based on ${results.length}.`]:[])]};
}
