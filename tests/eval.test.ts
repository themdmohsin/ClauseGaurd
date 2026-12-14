import{test}from'node:test';import assert from'node:assert/strict';
import{argumentsFor}from'../eval/cli.ts';import{scoreContract,metrics,add,blank}from'../eval/score.ts';import{promisePool,callClaude}from'../eval/client.ts';import{detectionSample,type Contract}from'../eval/cuad.ts';import{CONFIG}from'../eval/config.ts';
test('evaluation dry-run gate blocks live calls and bounds sample arguments',async()=>{
  assert.equal(argumentsFor(['--yes','--dry-run']).dry,true);assert.throws(()=>argumentsFor(['--n=-1']));assert.throws(()=>argumentsFor(['--n=1000']));
  await assert.rejects(()=>callClaude({user:'No network call must happen',temperature:0,cacheKey:'test'}),/require --yes/);
});
test('scoring counts invalid quotes as false positives and measures negative-pair false alarms',()=>{
  const text='The Provider shall have unlimited liability for all claims.';const c:Contract={title:'test',text,wordCount:10,gold:[{category:'Liability',span:{start:0,end:text.length},text}]};
  const s=scoreContract(c,[{category:'Liability',quote:text},{category:'Liability',quote:'This source quotation was fabricated.'},{category:'IP',quote:text},{category:'Other',quote:text}],['Liability','IP']);
  assert.equal(s.offCategory,1);assert.equal(s.perCategory.Liability.invalid,1);assert.equal(s.perCategory.IP.falseAlarms,1);const m=metrics(add(s.perCategory.Liability,s.perCategory.IP));assert.equal(m.precision,1/3);assert.equal(m.recall,1);assert.equal(m.falseAlarmRate,1);assert.equal(metrics(blank()).f1,0);
});
test('evaluation promise pool preserves order and concurrency bounds',async()=>{
  let active=0,max=0;const r=await promisePool([1,2,3,4,5],2,async n=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,2));active--;return n*2;});assert.deepEqual(r,[2,4,6,8,10]);assert.ok(max<=2);
});
test('stratified sampling respects N even when four times six categories exceeds it',()=>{
  const docs:Contract[]=CONFIG.categories.flatMap((cat,index)=>Array.from({length:5},(_,i)=>({title:`${index}-${i}`,text:'example',wordCount:1,gold:[{category:cat.id,span:{start:0,end:7},text:'example'}]})));
  const r=detectionSample(docs,20);assert.equal(r.length,20);assert.equal(new Set(r.map(c=>c.title)).size,20);for(const cat of CONFIG.categories)assert.ok(r.some(c=>c.gold[0].category===cat.id));
});
