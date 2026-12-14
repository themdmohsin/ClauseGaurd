import { locateQuote } from './normalize.ts';

export interface Sourced<T> { value: T | null; quote: string | null }
export type KillFee = { basis: 'percent_of_total' | 'percent_of_remaining' | 'fixed' | 'none'; amount: number };
export type LiabilityCap = { basis: 'none' | 'fixed' | 'fees_paid' | 'multiple_of_total_fee'; amount: number };
export interface Milestone { id: string; name: string; amount: number | null; quote: string | null }

export interface ContractTerms {
  currency: Sourced<string>;
  totalFee: Sourced<number>;
  paymentStructure: Sourced<'fixed' | 'milestone' | 'hourly' | 'retainer' | 'other'>;
  milestones: Milestone[];
  paymentDueDays: Sourced<number>;
  lateFeePercentPerMonth: Sourced<number>;
  paidForWorkDoneOnTermination: Sourced<boolean>;
  killFee: Sourced<KillFee>;
  clientCanTerminateForConvenience: Sourced<boolean>;
  noticePeriodDays: Sourced<number>;
  liabilityCap: Sourced<LiabilityCap>;
  ipTransfersOn: Sourced<'signing' | 'full_payment' | 'delivery' | 'never' | 'unspecified'>;
  unverifiedFields: string[];
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {};
const num = (v: unknown, max = Number.MAX_SAFE_INTEGER): number | null => {
  if(v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'string' && !v.trim())) return null;
  const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=max?n:null;
};
export function validateTerms(raw: unknown, docText: string): ContractTerms {
  const r=obj(raw), unverifiedFields:string[]=[];
  function read<T>(key:string, convert:(v:unknown)=>T|null):Sourced<T>{
    const x=obj(r[key]);const quote=typeof x.quote==='string'?x.quote:null;
    if(x.value===null||x.value===undefined)return {value:null,quote:null};
    if(!quote||!locateQuote(docText,quote)){unverifiedFields.push(key);return {value:null,quote:null};}
    const value=convert(x.value);if(value===null)unverifiedFields.push(key);
    return {value,quote:value===null?null:quote};
  }
  const enumeration=<T extends string>(values:readonly T[])=>(v:unknown):T|null=>typeof v==='string'&&values.includes(v as T)?v as T:null;
  const bool=(v:unknown)=>typeof v==='boolean'?v:null;
  let currency=read('currency',v=>typeof v==='string'&&/^[A-Za-z]{3}$/.test(v)?v.toUpperCase():null);
  if(!currency.value)currency={value:'INR',quote:null};
  const milestones:Milestone[]=(Array.isArray(r.milestones)?r.milestones:[]).slice(0,12).map((m,i)=>{
    const x=obj(m);const quote=typeof x.quote==='string'?x.quote:null;
    const valid=quote&&locateQuote(docText,quote);if(!valid&&x.amount!=null)unverifiedFields.push(`milestones.${i}.amount`);
    return {id:`m${i+1}`,name:typeof x.name==='string'?x.name.slice(0,150):`Milestone ${i+1}`,amount:valid?num(x.amount):null,quote:valid?quote:null};
  });
  return {
    currency,totalFee:read('totalFee',num),paymentStructure:read('paymentStructure',enumeration(['fixed','milestone','hourly','retainer','other'] as const)),milestones,
    paymentDueDays:read('paymentDueDays',v=>num(v,3650)),lateFeePercentPerMonth:read('lateFeePercentPerMonth',v=>num(v,100)),
    paidForWorkDoneOnTermination:read('paidForWorkDoneOnTermination',bool),clientCanTerminateForConvenience:read('clientCanTerminateForConvenience',bool),noticePeriodDays:read('noticePeriodDays',v=>num(v,3650)),
    killFee:read<KillFee>('killFee',v=>{const x=obj(v);const basis=enumeration(['percent_of_total','percent_of_remaining','fixed','none'] as const)(x.basis);const amount=basis==='none'?0:num(x.amount,basis?.startsWith('percent')?100:undefined);return basis&&amount!==null?{basis,amount}:null;}),
    liabilityCap:read<LiabilityCap>('liabilityCap',v=>{const x=obj(v);const basis=enumeration(['none','fixed','fees_paid','multiple_of_total_fee'] as const)(x.basis);const amount=basis==='none'||basis==='fees_paid'?0:num(x.amount);return basis&&amount!==null?{basis,amount}:null;}),
    ipTransfersOn:read('ipTransfersOn',enumeration(['signing','full_payment','delivery','never','unspecified'] as const)),unverifiedFields:[...new Set(unverifiedFields)],
  };
}
const positive=(n:number)=>Number.isFinite(n)?Math.max(0,n):0;
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function cancellationOutcome(t:ContractTerms,i:{completedMilestoneIds:string[];percentWorkDone:number;alreadyPaid:number}){
  const total=t.totalFee.value??t.milestones.reduce((n,m)=>n+(m.amount??0),0);const notes:string[]=[];
  let owedForWork=0;
  if(t.paymentStructure.value==='milestone')owedForWork=t.milestones.filter(m=>i.completedMilestoneIds.includes(m.id)).reduce((n,m)=>n+(m.amount??0),0);
  else if(t.paidForWorkDoneOnTermination.value===true)owedForWork=total*Math.min(100,positive(i.percentWorkDone))/100;
  else notes.push("The agreement doesn't say you're paid for partly finished work, so this assumes nothing for it.");
  const k=t.killFee.value;let killFee=0;
  if(k?.basis==='percent_of_total')killFee=total*k.amount/100;
  else if(k?.basis==='percent_of_remaining')killFee=Math.max(0,total-owedForWork)*k.amount/100;
  else if(k?.basis==='fixed')killFee=k.amount;
  else notes.push('There is no cancellation (kill) fee in this agreement.');
  if(t.clientCanTerminateForConvenience.value===true)notes.push('The client can cancel for any reason'+(t.noticePeriodDays.value!==null?` with ${t.noticePeriodDays.value} days\' notice.`:'.'));
  return {owedForWork:round(owedForWork),killFee:round(killFee),total:round(owedForWork+killFee),stillToBePaid:round(Math.max(0,owedForWork+killFee-positive(i.alreadyPaid))),notes};
}
export function latePayment(t:ContractTerms,i:{amount:number;invoiceDate:string;daysLate:number}){
  const notes:string[]=[];let dueDate:string|null=null;
  const date=/^\d{4}-\d{2}-\d{2}$/.test(i.invoiceDate)?new Date(i.invoiceDate+'T00:00:00Z'):null;
  if(date&&!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===i.invoiceDate&&t.paymentDueDays.value!==null){date.setUTCDate(date.getUTCDate()+t.paymentDueDays.value);dueDate=date.toISOString().slice(0,10);}
  const rate=t.lateFeePercentPerMonth.value;
  if(rate===null||rate===0)notes.push('Your agreement gives you no late fee: the client pays the same amount whether they pay on time or months late.');
  if(t.paymentDueDays.value!==null&&t.paymentDueDays.value>45)notes.push(`You wait ${t.paymentDueDays.value} days for each payment, which is long for freelance work.`);
  return {dueDate,lateFee:round(positive(i.amount)*(rate??0)/100*positive(i.daysLate)/30),notes};
}
export function liabilityExposure(t:ContractTerms,i:{claimAmount:number;feesPaidSoFar:number}){
  const k=t.liabilityCap.value;const claim=positive(i.claimAmount);
  if(!k||k.basis==='none')return {maxYouOwe:claim,unlimited:true,note:'No limit found: you could be liable for the full claim, and more.'};
  const cap=k.basis==='fixed'?k.amount:k.basis==='fees_paid'?positive(i.feesPaidSoFar):k.amount*(t.totalFee.value??0);
  return {maxYouOwe:Math.min(claim,cap),unlimited:false,note:`Your liability is capped at ${formatMoney(cap,t.currency.value??'INR')}.`};
}
export function formatMoney(n:number,currency='INR'):string{
  try{return new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:0}).format(n);}catch{return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);}
}
