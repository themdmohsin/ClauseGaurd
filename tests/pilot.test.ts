import{test}from'node:test';import assert from'node:assert/strict';
import{PilotBudget}from'../eval/pilot-budget.ts';import{scorePilot,pairedF1Interval}from'../eval/pilot-metrics.ts';
const text='The Provider has unlimited liability. The Client pays within thirty days.';
const gold={title:'test',text,wordCount:12,gold:[{category:'Liability',span:{start:0,end:36},text:text.slice(0,36)}]};
test('pilot uses one-to-one matching so duplicated findings count as false positives',()=>{
 const p={category:'Liability',quote:text.slice(0,36)};const r=scorePilot(gold,[p,p],['Liability','Payment']);assert.equal(r.tp,1);assert.equal(r.fp,1);assert.equal(r.fn,0);
});
test('pilot rejects overly broad quotes, counts missing clauses, fabricated quotes and absent-category alarms',()=>{
 const r=scorePilot(gold,[{category:'Payment',quote:'The Client pays within thirty days.'},{category:'Liability',quote:'The Provider has liability for absolutely everything.'}],['Liability','Payment']);assert.equal(r.tp,0);assert.equal(r.fp,2);assert.equal(r.fn,1);assert.equal(r.falseAlarmPairs,1);
 const broad={...gold,text:text+' Extra sentence.'.repeat(20)};assert.equal(scorePilot(broad,[{category:'Liability',quote:broad.text}],['Liability']).tp,0);
});
test('pilot budget reserves concurrent maximums, settles actuals and retains unknown charges',()=>{
 const b=new PilotBudget(.1);assert.ok(b.reserve('one','text',2000));assert.ok(b.reserve('two','text',2000));assert.equal(b.reserve('three','text',2000),false);b.settle('one',100,100);assert.ok(b.reserve('three','text',2000));b.unknown('two');assert.equal(b.entries[1].status,'unknown');assert.ok(b.accountedMicros<=b.capMicros);assert.throws(()=>b.reserve('one','text',2000));assert.throws(()=>new PilotBudget(6));
});
test('paired bootstrap is deterministic and respects contract pairs',()=>{
 const rows=[scorePilot(gold,[],['Liability']),scorePilot(gold,[{category:'Liability',quote:text.slice(0,36)}],['Liability'])];assert.deepEqual(pairedF1Interval(rows,rows).low,0);assert.deepEqual(pairedF1Interval(rows,rows).high,0);
});
