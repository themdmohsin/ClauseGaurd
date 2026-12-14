import {locateQuote,overlapRatio} from '../shared/normalize.ts';
import type {Contract} from './cuad.ts';
export type Prediction={category:string;quote:string};
export type Counts={tpPred:number;pred:number;tpGold:number;gold:number;invalid:number;negativePairs:number;falseAlarms:number};
export const blank=():Counts=>({tpPred:0,pred:0,tpGold:0,gold:0,invalid:0,negativePairs:0,falseAlarms:0});
export function scoreContract(contract:Contract,predictions:Prediction[],categories:string[]){
  const perCategory:Record<string,Counts>={};let offCategory=0;
  const canonical=predictions.flatMap(p=>{const category=categories.find(c=>c.toLowerCase()===p.category?.toLowerCase());if(!category){offCategory++;return [];}return [{category,quote:typeof p.quote==='string'?p.quote:''}];});
  for(const category of categories){const pred=canonical.filter(p=>p.category===category).map(p=>({...p,span:locateQuote(contract.text,p.quote)}));const gold=contract.gold.filter(g=>g.category===category);
    perCategory[category]={pred:pred.length,gold:gold.length,invalid:pred.filter(p=>!p.span).length,tpPred:pred.filter(p=>p.span&&gold.some(g=>overlapRatio(p.span!,g.span)>=.5)).length,tpGold:gold.filter(g=>pred.some(p=>p.span&&overlapRatio(p.span,g.span)>=.5)).length,negativePairs:gold.length===0?1:0,falseAlarms:gold.length===0&&pred.length>0?1:0};
  }
  return {perCategory,offCategory};
}
export function add(a:Counts,b:Counts):Counts{const result=blank();for(const key of Object.keys(result) as (keyof Counts)[])result[key]=a[key]+b[key];return result;}
export function metrics(c:Counts){const precision=c.pred?c.tpPred/c.pred:0,recall=c.gold?c.tpGold/c.gold:0;return {precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,quoteValidity:c.pred?1-c.invalid/c.pred:0,falseAlarmRate:c.negativePairs?c.falseAlarms/c.negativePairs:0};}
