import{mkdir,writeFile}from'node:fs/promises';
import{CONFIG}from'./config.ts';import{argumentsFor,printPlan}from'./cli.ts';import{loadCuad,detectionSample,fewShotExamples}from'./cuad.ts';
import{VARIANTS,runVariant}from'./variants.ts';import{scoreContract,blank,add,metrics,type Counts}from'./score.ts';import{overlapRatio}from'../shared/normalize.ts';
import type{DetectionResult,VariantResult}from'./types.ts';
async function main(){
  const args=argumentsFor(),n=args.n??CONFIG.detectionN;const variants=VARIANTS.filter(v=>!args.variants||args.variants.includes(v.id));if(!variants.length||args.variants?.some(id=>!VARIANTS.some(v=>v.id===id)))throw new Error('Choose variants V0,V1,V2,V3,V4.');
  const calls=n*variants.reduce((sum,v)=>sum+(v.id==='V3'?6:v.id==='V4'?3:1),0);
  printPlan('Clause detection',calls,CONFIG.detectionMaxWords*6,CONFIG.priceInputPerMTok,CONFIG.priceOutputPerMTok);
  if(!args.yes||args.dry)return;
  const all=await loadCuad(),sample=detectionSample(all,n),examples=fewShotExamples(all,sample),categories=CONFIG.categories.map(c=>c.id);if(!sample.length)throw new Error('No CUAD contracts meet the word limit.');
  if(variants.some(v=>v.id==='V2')&&categories.some(c=>!examples[c]))throw new Error('Missing an out-of-sample few-shot example. Add the full CUAD dataset.');
  const aggregate=new Map(variants.map(v=>[v.id,{counts:Object.fromEntries(categories.map(c=>[c,blank()])) as Record<string,Counts>,input:0,output:0,cost:0,latency:0,jsonFailures:0,offCategory:0}]));
  const calibration=[1,2,3].map(agree=>({agree,total:3 as const,n:0,correct:0}));
  for(let i=0;i<sample.length;i++)for(const v of variants){
    const contract=sample[i];console.log(`${v.id}: contract ${i+1}/${sample.length}`);
    const result=await runVariant(v.id,contract.text,examples,`${v.id}:${contract.title}`),score=scoreContract(contract,result.clauses,categories),a=aggregate.get(v.id)!;
    for(const category of categories)a.counts[category]=add(a.counts[category],score.perCategory[category]);a.jsonFailures+=result.jsonFailures;a.offCategory+=score.offCategory;
    for(const call of result.calls){a.input+=call.inputTokens;a.output+=call.outputTokens;a.cost+=(call.inputTokens*CONFIG.priceInputPerMTok+call.outputTokens*CONFIG.priceOutputPerMTok)/1e6;a.latency+=call.latencyMs;}
    for(const cluster of result.clusters){const row=calibration.find(c=>c.agree===cluster.confidence.agree)!;row.n++;if(cluster.span&&contract.gold.some(g=>g.category.toLowerCase()===cluster.finding.category.toLowerCase()&&overlapRatio(g.span,cluster.span!)>=.5))row.correct++;}
  }
  const records:VariantResult[]=variants.map(v=>{const a=aggregate.get(v.id)!,totals=Object.values(a.counts).reduce(add,blank());return {...v,...metrics(totals),avgInputTokens:a.input/sample.length,avgOutputTokens:a.output/sample.length,costUsd:a.cost,avgLatencyMs:a.latency/sample.length,jsonFailures:a.jsonFailures,offCategory:a.offCategory,perCategory:Object.fromEntries(categories.map(c=>[c,{...metrics(a.counts[c]),nGold:a.counts[c].gold}]))};});
  const output:DetectionResult={model:CONFIG.model,nContracts:sample.length,categories,variants:records,calibration:calibration.map(({correct,...row})=>({...row,precision:row.n?correct/row.n:0})),method:'Many-to-many category + source-span overlap scoring. Cost is token-priced; average time is aggregate API request time per contract. Cached runs reuse original recorded usage/timing.'};
  await mkdir('eval/results',{recursive:true});await writeFile('eval/results/detection.json',JSON.stringify(output,null,2));console.table(records.map(v=>({variant:v.name,precision:v.precision,recall:v.recall,f1:v.f1,costUsd:v.costUsd})));console.log('Saved eval/results/detection.json');
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Evaluation failed.');process.exitCode=1;});
