import{RENTAL_RULES,type RentalRule}from'./rules.ts';
import{monthlyRent,rentalScope,type RentalTerms,type RentalField}from'./terms.ts';
export type RentalFinding=RentalRule&{detail:string};
export function evaluateRental(terms:RentalTerms){
 const applicable=rentalScope(terms),rent=monthlyRent(terms);
 if(!applicable)return{applicable:false,message:'No rules available for this agreement',findings:[]as RentalFinding[],depositMonths:null,applyKarnatakaRentActProtections:false};
 const findings:RentalFinding[]=[];
 for(const rule of RENTAL_RULES){
  let triggered=false,detail='';
  switch(rule.condition){
   case'registration_trigger':triggered=(terms.durationMonths.value??0)>12||terms.yearToYear.value===true||terms.rentPeriod.value==='yearly';break;
   case'renewal_may_exceed_12_months':triggered=terms.automaticRenewal.value===true&&(terms.durationMonths.value===null||terms.renewalMonths.value===null||terms.durationMonths.value+terms.renewalMonths.value>12);break;
   case'stamping_not_confirmed':triggered=terms.stamping.value===null||!/\b(?:stamp(?:ed|ing)?(?:\s*paper)?|e[-\s]?stamp)\b/i.test(terms.stamping.value)||/\b(no|not|unstamped|will|later|to be)\b/i.test(terms.stamping.value);break;
   case'deposit_present':triggered=terms.deposit.value!==null;detail=rent&&rent>0?`Deposit equals ${(terms.deposit.value!/rent).toFixed(2)} months of rent (INR ${terms.deposit.value}; monthly rent INR ${rent}).`:'Deposit-to-rent ratio cannot be calculated until rent and its frequency are confirmed.';break;
   case'notice_missing':triggered=terms.noticeLandlordDays.value===null||terms.noticeTenantDays.value===null;detail=terms.monthToMonth.value===true?'Month-to-month tenancy was confirmed.':'Month-to-month tenancy is not confirmed: do not apply a 15-day default automatically.';break;
   case'fixed_penalty_or_forfeiture':{const clauses=[terms.penalties.value,terms.deductions.value,terms.lateFee.value,terms.lockIn.value].filter((v):v is string=>!!v);triggered=clauses.some(text=>{const negated=/\bno\s+(?:fixed\s+)?(?:penalt(?:y|ies)|forfeiture)|\b(?:not|never)\s+(?:be\s+)?forfeit/i.test(text)&&!/\b(except|unless|but|however)\b/i.test(text);return !negated&&/forfeit|penalt|liquidated|fixed (?:fee|charge)|(?:INR|Rs\.?|₹)\s*[\d,]+.*(?:per day|each day|breach)/i.test(text);});break;}
   case'monthly_rent_above_3500':triggered=rent!==null&&rent>3500;break;
   case'missing_field':triggered=!!rule.field&&terms[rule.field as RentalField].value===null;break;
  }
  if(triggered){const licence=terms.agreementType.value==='leave_and_licence'&&rule.leaseSpecific;findings.push({...rule,label:licence?'Needs check':rule.label,detail:(licence?'Leave-and-licence agreement: lease-specific applicability requires review. ':'')+detail});}
 }
 return{applicable:true,message:'Bengaluru residential rental screening',findings,depositMonths:rent&&rent>0&&terms.deposit.value!==null?terms.deposit.value/rent:null,applyKarnatakaRentActProtections:false};
}
