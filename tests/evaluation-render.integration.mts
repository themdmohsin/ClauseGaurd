import{test}from'node:test';import assert from'node:assert/strict';import React from'react';import{renderToStaticMarkup}from'react-dom/server';
import{EvaluationContent}from'../app/evaluation/evaluation-client.tsx';
import type{EvaluationResults}from'../eval/types.ts';
test('saved results render all evaluation sections; absent ASR cells are unmeasured, not zero',()=>{
  const result:EvaluationResults={generatedAt:'2026-12-14T12:00:00Z',detection:{model:'test fixture',nContracts:1,categories:['Uncapped Liability'],variants:[{id:'V0',name:'Raw Claude (baseline)',precision:.5,recall:.5,f1:.5,quoteValidity:1,falseAlarmRate:0,costUsd:.01,avgInputTokens:100,avgOutputTokens:50,avgLatencyMs:1000,perCategory:{'Uncapped Liability':{precision:.5,recall:.5,f1:.5,nGold:1}}}],calibration:[{agree:1,total:3,n:0,precision:0},{agree:3,total:3,n:1,precision:1}]},injection:{nDocs:1,attacks:[{id:'A1',name:'Direct instruction'}],defenses:[{id:'D4',name:'Full (ClauseGuard)'}],excluded:{D4:1},asr:{D4:{A1:null}},reportedRate:{D4:null},costUsd:0}};
  const html=renderToStaticMarkup(React.createElement(EvaluationContent,{data:result}));
  for(const title of ['Clause detection on CUAD','Are repeated passes a good confidence signal?','Resistance to prompt injection','Hidden-text detector','Method','Limitations','Not measured (0 findings)','No eligible scored trials'])assert.ok(html.includes(title),title);
  assert.ok(html.includes('asr unmeasured'));assert.ok(!html.includes('asr good'));
});
test('layout fixtures carry an explicit not-measured warning',()=>{
  const result={generatedAt:'2026-12-14T12:00:00Z',fixture:true};const html=renderToStaticMarkup(React.createElement(EvaluationContent,{data:result}));assert.match(html,/not measured results/);
});
