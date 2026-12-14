import {test} from 'node:test';import assert from 'node:assert/strict';
import {combineAnalysisPasses} from '../lib/analysis-passes.ts';
import {DEMO_RESULT,DEMO_PAGES} from '../lib/demo.ts';
import {requestSchema} from '../lib/analysis.ts';
test('failed passes do not inflate agreement; hidden findings remain first and outside model confidence',()=>{
  const source=DEMO_PAGES[0].text;const phrase=DEMO_RESULT.report.findings[0].quote;
  const report={kind:'pdf' as const,pagesChecked:1,textItemsChecked:5,scannedPages:[],invisibleChars:{zeroWidthCount:0,bidiCount:0,tagCount:0,decodedTagMessages:[],flagged:false},injectionSignals:[],segments:[{id:'H1',page:1,reasons:['tiny_font' as const],minFontSizePt:2,text:phrase,looksLikeInstruction:false,level:'high' as const,span:{start:source.indexOf(phrase),end:source.indexOf(phrase)+phrase.length}}]};
  const r=combineAnalysisPasses([DEMO_RESULT,DEMO_RESULT],DEMO_PAGES,report,3);
  assert.equal(r.report.findings[0].source,'integrity_scan');assert.equal(r.report.findings[0].confidence,undefined);assert.equal(r.report.findings[1].confidence?.agree,2);assert.equal(r.report.findings[1].confidence?.total,2);assert.match(r.warnings.join(' '),/1 of 3/);
});
test('analysis temperature is optional and clamped',()=>{
  const r={pages:DEMO_PAGES,documentName:'Demo',agreementType:'Freelance',jurisdiction:'',perspective:'Freelancer',consent:true};
  assert.equal(requestSchema.parse({...r,temperature:2}).temperature,1);assert.equal(requestSchema.parse({...r,temperature:-1}).temperature,0);assert.equal(requestSchema.parse(r).temperature,undefined);
});
