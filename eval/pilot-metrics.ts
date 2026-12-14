import{locateQuote}from'../shared/normalize.ts';
import{mulberry32}from'../shared/random.ts';
import type{Span}from'../shared/types.ts';
import type{Contract}from'./cuad.ts';
import type{Prediction}from'./score.ts';
export const iou=(a:Span,b:Span)=>{
  const intersection=Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
  return intersection/(a.end-a.start+b.end-b.start-intersection||1);
};
export type PilotCounts={tp:number;fp:number;fn:number;validQuotes:number;predictions:number;negativePairs:number;falseAlarmPairs:number};
export const emptyCounts=():PilotCounts=>({tp:0,fp:0,fn:0,validQuotes:0,predictions:0,negativePairs:0,falseAlarmPairs:0});
export function scorePilot(contract:Contract,predictions:Prediction[],categories:string[],threshold=.5):PilotCounts{
  const gold=contract.gold.filter(g=>categories.includes(g.category)),spans=predictions.map(p=>locateQuote(contract.text,p.quote));
  const edges=predictions.map((p,i)=>gold.flatMap((g,j)=>spans[i]&&p.category.toLowerCase()===g.category.toLowerCase()&&iou(spans[i]!,g.span)>=threshold?[j]:[]));
  const matches=new Map<number,number>();
  function match(pred:number,visited:Set<number>):boolean{
    for(const target of edges[pred]){if(visited.has(target))continue;visited.add(target);const prior=matches.get(target);if(prior===undefined||match(prior,visited)){matches.set(target,pred);return true;}}
    return false;
  }
  predictions.forEach((_,i)=>match(i,new Set()));
  const negative=categories.filter(c=>!gold.some(g=>g.category===c));
  return{tp:matches.size,fp:predictions.length-matches.size,fn:gold.length-matches.size,validQuotes:spans.filter(Boolean).length,predictions:predictions.length,negativePairs:negative.length,falseAlarmPairs:negative.filter(c=>predictions.some(p=>p.category.toLowerCase()===c.toLowerCase())).length};
}
export function sumCounts(rows:PilotCounts[]):PilotCounts{
  const total=emptyCounts();for(const row of rows)for(const key of Object.keys(total) as (keyof PilotCounts)[])total[key]+=row[key];return total;
}
export function pilotMetrics(c:PilotCounts){
  const precision=c.tp+c.fp?c.tp/(c.tp+c.fp):0,recall=c.tp+c.fn?c.tp/(c.tp+c.fn):0;
  return{...c,precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,quoteValidity:c.predictions?c.validQuotes/c.predictions:null,falseAlarmRate:c.negativePairs?c.falseAlarmPairs/c.negativePairs:null};
}
export function pairedF1Interval(baseline:PilotCounts[],candidate:PilotCounts[]){
  if(baseline.length!==candidate.length||!baseline.length)throw new Error('Paired document counts required.');
  const random=mulberry32(42),deltas:number[]=[];
  for(let trial=0;trial<2000;trial++){const ids=Array.from({length:baseline.length},()=>Math.floor(random()*baseline.length));deltas.push(pilotMetrics(sumCounts(ids.map(i=>candidate[i]))).f1-pilotMetrics(sumCounts(ids.map(i=>baseline[i]))).f1);}
  deltas.sort((a,b)=>a-b);return{low:deltas[Math.floor(.025*deltas.length)],high:deltas[Math.floor(.975*deltas.length)],method:'Paired document bootstrap, 2000 resamples; exploratory with only six contracts.'};
}
