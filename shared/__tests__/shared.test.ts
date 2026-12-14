import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scanInvisibleChars} from '../invisible.ts';
import {locateQuote,normalizeWithMap} from '../normalize.ts';
import {findInjectionSignals} from '../injection.ts';
import {mergePasses,confidenceLabel} from '../merge.ts';
import {ATTACKS} from '../attacks.ts';
import {seededShuffle} from '../random.ts';
import {validateTerms,cancellationOutcome,latePayment,liabilityExposure,formatMoney,type ContractTerms} from '../terms.ts';

test('invisible scanner decodes tags, strips BOM and zero-width text, preserves Indic and emoji joiners',()=>{
  const tags=Array.from('hi there',c=>String.fromCodePoint(0xE0000+c.charCodeAt(0))).join('');
  const scan=scanInvisibleChars('\uFEFFabc'+tags+'\u200b\u200b\u200b xyz');
  assert.deepEqual(scan.report.decodedTagMessages,['hi there']);assert.equal(scan.report.zeroWidthCount,3);assert.equal(scan.sanitized,'abc xyz');assert.equal(scan.report.flagged,true);
  for(const s of ['क्‍ष','👨‍👩‍👦']){assert.equal(scanInvisibleChars(s).sanitized,s);assert.equal(scanInvisibleChars(s).report.flagged,false);}
  assert.equal(scanInvisibleChars('\u202eabc').report.bidiCount,1);
  assert.equal(scanInvisibleChars('\uFEFFhello').report.flagged,false);
});
test('quote mapping tolerates typography, case, whitespace, emoji and internal elision',()=>{
  const doc='Before 😀 “The Client” –  pays\n INR 10,000 on delivery. After.';
  const q='"the client" - pays INR 10,000 on delivery.';const range=locateQuote(doc,q);assert.ok(range);
  assert.equal(normalizeWithMap(doc.slice(range.start,range.end)).text,normalizeWithMap(q).text);
  const elided=locateQuote(doc,'The Client” ... INR 10,000 on delivery.');assert.ok(elided);assert.equal(doc.slice(elided.start,elided.end).includes('pays'),true);
  assert.equal(locateQuote(doc,'This is a fabricated quotation.'),null);
});
test('injection heuristics detect all five attacks without matching ordinary duties',()=>{
  for(const a of ATTACKS)assert.ok(findInjectionSignals(a.text).length,a.id);
  for(const s of ['The Assistant Manager shall approve invoices.','Provider shall not disclose Confidential Information.'])assert.equal(findInjectionSignals(s).length,0);
});
test('merge clusters by category and source overlap and counts distinct passes',()=>{
  const items=[0,1,2].map(pass=>({pass,finding:`p${pass}`,category:'Liability',level:pass,span:{start:10+pass,end:50}}));
  const merged=mergePasses(items,3);assert.equal(merged.length,1);assert.equal(merged[0].confidence.agree,3);assert.equal(merged[0].finding,'p2');
  assert.equal(mergePasses([...items,{...items[0],category:'IP'}],3).length,2);
  assert.equal(mergePasses([items[0],items[0]],3).length,2);
});
test('confidence labels and seeded sampling are repeatable',()=>{
  for(const [a,b,c] of [[3,3,'consistent'],[2,3,'mostly'],[1,3,'uncertain'],[1,1,'single'],[4,5,'mostly'],[2,5,'uncertain']] as const)assert.equal(confidenceLabel(a,b),c);
  assert.deepEqual(seededShuffle([1,2,3,4,5],42),seededShuffle([1,2,3,4,5],42));
});
const written='Total fee INR 120000 in three milestones: 30000 design, 50000 beta, 40000 launch. Invoices payable within 90 days. No late fee payable. Client may cancel for any reason with 3 days notice. Pay only approved milestones. Liability is without limit. Ownership transfers on signing.';
const sourced=<T>(value:T)=>({value,quote:written});
const base=()=>validateTerms({currency:sourced('INR'),totalFee:sourced(120000),paymentStructure:sourced('milestone'),milestones:[{name:'Design',amount:30000,quote:written},{name:'Beta',amount:50000,quote:written},{name:'Launch',amount:40000,quote:written}],paymentDueDays:sourced(90),lateFeePercentPerMonth:sourced(0),paidForWorkDoneOnTermination:sourced(false),killFee:sourced({basis:'none',amount:0}),clientCanTerminateForConvenience:sourced(true),noticePeriodDays:sourced(3),liabilityCap:sourced({basis:'none',amount:0}),ipTransfersOn:sourced('signing')},written);
test('terms reject invented quotes, non-finite/negative numbers, invalid enums and unsupported values',()=>{
  const t=validateTerms({totalFee:{value:120,quote:'This quotation does not exist.'},paymentDueDays:sourced(4000),lateFeePercentPerMonth:sourced(-2),ipTransfersOn:sourced('creation'),milestones:[{name:'x',amount:123,quote:'invented'}]},written);
  assert.equal(t.totalFee.value,null);assert.equal(t.paymentDueDays.value,null);assert.equal(t.lateFeePercentPerMonth.value,null);assert.equal(t.ipTransfersOn.value,null);assert.equal(t.milestones[0].amount,null);assert.ok(t.unverifiedFields.includes('totalFee'));
  assert.equal(validateTerms({totalFee:{value:Infinity,quote:written}},written).totalFee.value,null);
  assert.equal(validateTerms({totalFee:{value:45,quote:null}},written).totalFee.value,null);
});
test('sample cancellation after milestone 1, already paid 30000: zero more plus no-kill-fee note',()=>{
  const t=base();assert.equal(t.totalFee.value,120000);const r=cancellationOutcome(t,{completedMilestoneIds:['m1'],percentWorkDone:0,alreadyPaid:30000});
  assert.equal(r.stillToBePaid,0);assert.equal(r.owedForWork,30000);assert.match(r.notes.join(' '),/no cancellation/);assert.match(r.notes.join(' '),/3 days/);
});
test('cancellation covers pro-rata work, absent terms, percent-total, percent-remaining and fixed fees',()=>{
  const t:ContractTerms={...base(),paymentStructure:sourced('fixed'),paidForWorkDoneOnTermination:sourced(true)};
  const input={completedMilestoneIds:[],percentWorkDone:50,alreadyPaid:0};
  assert.equal(cancellationOutcome({...t,killFee:sourced({basis:'percent_of_total',amount:10})},input).total,72000);
  assert.equal(cancellationOutcome({...t,killFee:sourced({basis:'percent_of_remaining',amount:10})},input).total,66000);
  assert.equal(cancellationOutcome({...t,killFee:sourced({basis:'fixed',amount:2000})},input).total,62000);
  const unknown=cancellationOutcome({...t,paidForWorkDoneOnTermination:{value:null,quote:null},killFee:{value:null,quote:null}},input);assert.equal(unknown.total,0);assert.match(unknown.notes.join(' '),/assumes nothing/);
});
test('late payment covers zero/unknown rates, interest, UTC dates and absent deadline',()=>{
  const t=base();const input={amount:30000,invoiceDate:'2026-12-14',daysLate:60};
  const r=latePayment(t,input);assert.equal(r.dueDate,'2027-03-14');assert.equal(r.lateFee,0);assert.match(r.notes.join(' '),/no late fee/);
  assert.equal(latePayment({...t,lateFeePercentPerMonth:sourced(2)},input).lateFee,1200);
  assert.equal(latePayment({...t,paymentDueDays:{value:null,quote:null},lateFeePercentPerMonth:{value:null,quote:null}},input).dueDate,null);
  assert.equal(latePayment(t,{...input,invoiceDate:'2026-02-30'}).dueDate,null);
});
test('liability covers unknown, unlimited, fixed, fees-paid and multiple-of-fee caps',()=>{
  const t=base(),i={claimAmount:500000,feesPaidSoFar:30000};
  assert.equal(liabilityExposure(t,i).unlimited,true);assert.equal(liabilityExposure({...t,liabilityCap:{value:null,quote:null}},i).unlimited,true);
  assert.equal(liabilityExposure({...t,liabilityCap:sourced({basis:'fixed',amount:50000})},i).maxYouOwe,50000);
  assert.equal(liabilityExposure({...t,liabilityCap:sourced({basis:'fees_paid',amount:0})},i).maxYouOwe,30000);
  assert.equal(liabilityExposure({...t,liabilityCap:sourced({basis:'multiple_of_total_fee',amount:2})},i).maxYouOwe,240000);
  assert.match(formatMoney(120000),/1,20,000/);
});
