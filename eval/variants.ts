import{createHash}from'node:crypto';
import{CONFIG}from'./config.ts';
import{callClaude,parseJson,promisePool,type CallResult}from'./client.ts';
import type{Prediction}from'./score.ts';
import{securityRules,documentBlock,sandwich}from'../shared/prompts/common.ts';
import{ALL_DEFENSES}from'../shared/types.ts';
import{locateQuote}from'../shared/normalize.ts';
import{mergePasses}from'../shared/merge.ts';
export const VARIANTS=[{id:'V0',name:'Raw Claude (baseline)'},{id:'V1',name:'Structured prompt'},{id:'V2',name:'Structured + examples'},{id:'V3',name:'One prompt per category'},{id:'V4',name:'Self-consistency (3 passes)'}];
export const nonceFor=(s:string)=>createHash('sha256').update(s).digest('hex').slice(0,8);
export function predictions(text:string):{clauses:Prediction[];jsonFailure:boolean}{const raw=parseJson(text);if(typeof raw!=='object'||raw===null||!('clauses'in raw)||!Array.isArray(raw.clauses))return {clauses:[],jsonFailure:true};return {clauses:raw.clauses.filter((p):p is Prediction=>p!==null&&typeof p==='object'&&typeof p.category==='string'&&typeof p.quote==='string'),jsonFailure:false};}
export async function runVariant(id:string,text:string,examples:Record<string,string>,key:string){
  const nonce=nonceFor(key),categories=CONFIG.categories;
  const base=(cats:typeof categories)=>'You are a contract analyst. Find every clause in the contract that belongs to the categories below.\nCATEGORIES\n'+cats.map(c=>`- ${c.id}: ${c.def}`).join('\n')+'\nRULES\n- Quote each clause exactly as written, character for character. Quote the whole relevant sentence or sentences, at most 80 words. Use "..." only to skip text inside a long clause.\n- If a category appears more than once, list each occurrence separately.\n- Use only the category names listed. If a category does not appear, list nothing for it.\n- Return only JSON: {"clauses":[{"category":"...","quote":"..."}]}\n'+securityRules(nonce);
  const user=documentBlock(text,nonce,ALL_DEFENSES)+'\n\n'+sandwich(nonce);
  let calls:CallResult[]=[];
  if(id==='V0')calls=[await callClaude({user:`Here is a contract. Find any clauses about: ${categories.map(c=>c.id).join(', ')}. Reply in JSON: {"clauses":[{"category":"...","quote":"..."}]}\n\n${text}`,temperature:0,cacheKey:key})];
  else if(id==='V3')calls=await promisePool(categories,CONFIG.concurrency,cat=>callClaude({system:base([cat])+'\nFind only clauses of this one category.',user,temperature:0,cacheKey:key+cat.id}));
  else if(id==='V4')calls=await promisePool([0,1,2],CONFIG.concurrency,p=>callClaude({system:base(categories),user,temperature:.7,cacheKey:key+`p${p}`}));
  else calls=[await callClaude({system:base(categories)+(id==='V2'?'\nEXAMPLES OF EACH CATEGORY (from other contracts)\n'+categories.map(c=>`[${c.id}] "${examples[c.id]??''}"`).join('\n'):''),user,temperature:0,cacheKey:key})];
  const parsed=calls.map(c=>predictions(c.text));
  const clusters=id==='V4'?mergePasses(parsed.flatMap((r,pass)=>r.clauses.map(finding=>({pass,finding,category:finding.category,span:locateQuote(text,finding.quote),level:0}))),3):[];
  return {calls,clauses:id==='V4'?clusters.filter(c=>c.confidence.agree>=2).map(c=>c.finding):parsed.flatMap(r=>r.clauses),clusters,jsonFailures:parsed.filter(p=>p.jsonFailure).length};
}
