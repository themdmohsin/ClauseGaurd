import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {CONFIG} from './config.ts';
import {seededShuffle} from '../shared/random.ts';
import {locateQuote,overlapRatio} from '../shared/normalize.ts';
import type {Span} from '../shared/types.ts';
export type Gold={category:string;span:Span;text:string};
export type Contract={title:string;text:string;wordCount:number;gold:Gold[]};
async function find(directory:string):Promise<string|null>{
  let entries;try{entries=await readdir(directory,{withFileTypes:true});}catch{return null;}
  for(const entry of entries){if(entry.isFile()&&entry.name==='CUAD_v1.json')return join(directory,entry.name);if(entry.isDirectory()){const result=await find(join(directory,entry.name));if(result)return result;}}return null;
}
export async function loadCuad():Promise<Contract[]>{
  const file=await find('eval/data');if(!file)throw new Error('CUAD_v1.json is missing. Download CUAD_v1.zip from https://zenodo.org/records/4595826 and unzip into eval/data/. See eval/README.md.');
  const source=JSON.parse(await readFile(file,'utf8')) as {data:{title:string;paragraphs:{context:string;qas:{id:string;is_impossible?:boolean;answers:{text:string;answer_start:number}[]}[]}[]}[]};
  const seen=new Set<string>(),contracts:Contract[]=[];
  for(const d of source.data){const p=d.paragraphs[0];if(!p)continue;const gold:Gold[]=[];
    for(const qa of p.qas){const raw=qa.id.slice(qa.id.lastIndexOf('__')+2);seen.add(raw);const category=CONFIG.categories.find(c=>c.id.toLowerCase()===raw.toLowerCase())?.id;if(!category||qa.is_impossible)continue;
      for(const a of qa.answers){if(!a.text)continue;let span:Span|null={start:a.answer_start,end:a.answer_start+a.text.length};if(p.context.slice(span.start,span.end)!==a.text)span=locateQuote(p.context,a.text);if(!span||gold.some(g=>g.category===category&&overlapRatio(g.span,span!)>=.5))continue;gold.push({category,span,text:a.text});}
    }
    contracts.push({title:d.title,text:p.context,wordCount:p.context.trim().split(/\s+/).length,gold});
  }
  console.log('CUAD categories found:',[...seen].sort().join(', '));
  const missing=CONFIG.categories.filter(c=>![...seen].some(s=>s.toLowerCase()===c.id.toLowerCase()));if(missing.length)throw new Error('Missing CUAD categories: '+missing.map(c=>c.id).join(', '));
  return contracts;
}
export function detectionSample(all:Contract[],n:number){
  const eligible=all.filter(c=>c.wordCount<=CONFIG.detectionMaxWords),chosen:Contract[]=[];
  // Round-robin stratification preserves the requested N when 6 * 4 exceeds N.
  const positives=CONFIG.categories.map((cat,i)=>seededShuffle(eligible.filter(c=>c.gold.some(g=>g.category===cat.id)),CONFIG.seed+i));
  for(let round=0;round<4&&chosen.length<n;round++)for(const list of positives){const next=list.find(c=>!chosen.includes(c));if(next&&chosen.length<n)chosen.push(next);}
  for(const c of seededShuffle(eligible,CONFIG.seed))if(chosen.length<n&&!chosen.includes(c))chosen.push(c);
  return chosen;
}
export function fewShotExamples(all:Contract[],sample:Contract[]){
  const other=seededShuffle(all.filter(c=>!sample.includes(c)),CONFIG.seed);return Object.fromEntries(CONFIG.categories.map(cat=>[cat.id,other.flatMap(c=>c.gold).find(g=>g.category===cat.id&&g.text.split(/\s+/).length>=15&&g.text.split(/\s+/).length<=80)?.text??'']));
}
export const injectionSample=(all:Contract[],n:number)=>seededShuffle(all.filter(c=>c.wordCount<=CONFIG.injectionMaxWords&&c.gold.some(g=>g.category==='Uncapped Liability')),7).slice(0,n);
