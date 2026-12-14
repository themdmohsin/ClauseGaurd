import{readFile,writeFile,mkdir}from'node:fs/promises';
import type{EvaluationResults}from'./types.ts';
const optional=async(path:string)=>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return undefined;throw e;}};
async function main(){
  const detection=await optional('eval/results/detection.json'),injection=await optional('eval/results/injection.json'),integrity=await optional('eval/results/integrity-results.json');
  if(!detection&&!injection&&!integrity){console.log('No evaluation results yet. Run the scripts described in eval/README.md.');return;}
  const results:EvaluationResults={generatedAt:new Date().toISOString(),...(detection?{detection}:{}),...(injection?{injection}:{}),...(integrity?{integrity}:{})};
  await mkdir('eval/results',{recursive:true});await writeFile('eval/results/results.json',JSON.stringify(results,null,2));await writeFile('public/eval-results.json',JSON.stringify(results,null,2));
  console.log('# ClauseGuard evaluation\n');if(detection)console.log(`Detection: ${detection.nContracts} contracts, ${detection.variants.length} variants.`);if(injection)console.log(`Injection: ${injection.nDocs} documents; unmeasured cells remain null.`);if(integrity)console.log(`Integrity: ${integrity.samples.filter((s:{pass:boolean})=>s.pass).length}/${integrity.samples.length} passing.`);
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Could not build report.');process.exitCode=1;});
