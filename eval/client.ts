import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {CONFIG} from './config.ts';
import {argumentsFor} from './cli.ts';
export {parseJson} from '../shared/json.ts';
export type CallResult={text:string;inputTokens:number;outputTokens:number;latencyMs:number;cached:boolean};
let active=0;const queue:(()=>void)[]=[];
async function acquire(){if(active>=CONFIG.concurrency)await new Promise<void>(r=>queue.push(r));else active++;}
function release(){const next=queue.shift();if(next)next();else active--;}
export async function promisePool<T,R>(items:T[],limit:number,run:(item:T,index:number)=>Promise<R>):Promise<R[]>{
  const results:R[]=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(Math.max(1,limit),items.length)},async()=>{while(next<items.length){const index=next++;results[index]=await run(items[index],index);}}));return results;
}
export async function callClaude(p:{system?:string;user:string;cacheKey:string}):Promise<CallResult>{
  const args=argumentsFor();if(!args.yes||args.dry)throw new Error('API calls require --yes and no --dry-run.');
  // The current Messages API rejects temperature. Version the sampling policy
  // so cached responses from the former temperature-based runs are not reused.
  const digest=createHash('sha256').update(JSON.stringify([CONFIG.model,p.system??'',p.user,'provider-default-v1',p.cacheKey])).digest('hex');
  const path=`eval/cache/${digest}.json`;
  try{const saved=JSON.parse(await readFile(path,'utf8'));if(typeof saved.text==='string'&&Number.isFinite(saved.inputTokens)&&Number.isFinite(saved.outputTokens)&&Number.isFinite(saved.latencyMs))return {...saved,cached:true};}catch{}
  const key=process.env.ANTHROPIC_API_KEY;if(!key)throw new Error('Set ANTHROPIC_API_KEY in .env; never put it in a browser or results file.');
  await acquire();const start=performance.now();
  try{
    for(let attempt=0;attempt<=4;attempt++){
      const response=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','anthropic-version':'2023-06-01','x-api-key':key},body:JSON.stringify({model:CONFIG.model,max_tokens:CONFIG.maxTokens,...(p.system?{system:p.system}:{}),messages:[{role:'user',content:p.user}]}),signal:AbortSignal.timeout(100000)});
      if([429,500,502,503,529].includes(response.status)&&attempt<4){await response.arrayBuffer();await new Promise(r=>setTimeout(r,2000*2**attempt));continue;}
      if(!response.ok)throw new Error(`Claude HTTP ${response.status}; check account access and model configuration. Request text and credentials were not logged.`);
      const data=await response.json() as {stop_reason:string;content:{type:string;text?:string}[];usage:{input_tokens:number;output_tokens:number}};
      if(data.stop_reason!=='end_turn')throw new Error('Claude output was incomplete; this run was not scored.');
      const result:CallResult={text:data.content.filter(b=>b.type==='text').map(b=>b.text??'').join(''),inputTokens:data.usage.input_tokens,outputTokens:data.usage.output_tokens,latencyMs:performance.now()-start,cached:false};
      await mkdir('eval/cache',{recursive:true});await writeFile(path,JSON.stringify(result));return result;
    }
    throw new Error('Retries exhausted.');
  }finally{release();}
}
