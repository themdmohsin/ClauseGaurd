import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisRequest} from '../prompts/analysis.ts';
import {BASE_ANALYSIS_PROMPT} from '../prompts/base.ts';
import {integrityPromptInfo,type IntegrityReport} from '../types.ts';
import {verifyReport} from '../../lib/analysis.ts';
import {buildChatRequest,buildRevisionRequest} from '../../lib/collaboration.ts';
import {DEMO_PAGES,DEMO_RESULT} from '../../lib/demo.ts';
test('analysis guards bind fresh document tags and preserve legacy prompt when additions are off',()=>{
  const a=buildAnalysisRequest({documentText:'Contract text'}),b=buildAnalysisRequest({documentText:'Contract text'});
  assert.notEqual(a.nonce,b.nonce);assert.ok(a.user.includes(`<contract_document_${a.nonce}>`));assert.ok(a.system.includes('injection_attempts'));assert.ok(a.system.startsWith(BASE_ANALYSIS_PROMPT));
  const context={agreementType:'Freelance'},pages=[{number:1,text:'Original contents'}];
  const off=buildAnalysisRequest({documentText:'Original contents',pages,context,defenses:{delimiters:false,securityRules:false,sandwich:false,injectionField:false}});
  assert.equal(off.system,BASE_ANALYSIS_PROMPT);assert.equal(off.user,JSON.stringify({context,documentPages:pages}));
});
test('chat and revision bind fresh tags with question/history outside document block',()=>{
  for(const build of [buildChatRequest,buildRevisionRequest]){
    const a=build(DEMO_PAGES,{question:'Question sentinel',history:[{role:'user',content:'history sentinel'}]}),b=build(DEMO_PAGES,{});
    assert.notEqual(a.nonce,b.nonce);assert.ok(a.system.includes(a.nonce));assert.ok(a.user.indexOf('Question sentinel')>a.user.indexOf(`</contract_document_${a.nonce}>`));assert.ok(a.user.includes('Reminder:'));
  }
});
test('only source-verified injection attempts survive with global spans',()=>{
  const checked=verifyReport({...DEMO_RESULT.report,injection_attempts:[{quote:DEMO_PAGES[0].text.slice(0,100),why:'Example'},{quote:'This is an invented instruction with no supporting source.',why:'invented'}]},DEMO_PAGES);
  assert.equal(checked.injectionAttempts.length,1);const span=checked.injectionAttempts[0].span;assert.equal(DEMO_PAGES[0].text.slice(span.start,span.end),DEMO_PAGES[0].text.slice(0,100).trim());
});
test('integrity prompt metadata is bounded as an entire JSON object',()=>{
  const report:IntegrityReport={kind:'text',pagesChecked:0,textItemsChecked:0,scannedPages:[],segments:[],invisibleChars:{zeroWidthCount:0,bidiCount:0,tagCount:0,decodedTagMessages:[],flagged:false},injectionSignals:Array.from({length:30},()=>({source:'pattern',name:'x',snippet:'x'.repeat(2000),span:null}))};
  assert.ok(JSON.stringify(integrityPromptInfo(report)).length<=3000);
});
