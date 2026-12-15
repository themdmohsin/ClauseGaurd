import{z}from'zod/v4';
import{locateQuote}from'../normalize.ts';
export const RENTAL_FIELDS={
 agreementType:'Agreement type',propertyUse:'Property use',city:'Property city',rent:'Rent (INR)',rentPeriod:'Rent frequency',deposit:'Deposit (INR)',durationMonths:'Duration (months)',startDate:'Start date',yearToYear:'Year-to-year tenancy',monthToMonth:'Month-to-month tenancy',renewal:'Renewal wording',automaticRenewal:'Automatic renewal',renewalMonths:'Renewal period (months)',lockIn:'Lock-in wording',noticeLandlordDays:'Landlord notice (days)',noticeTenantDays:'Tenant notice (days)',rentIncrease:'Rent increase',lateFee:'Late fee',penalties:'Fixed penalties / forfeiture',depositRefundDeadline:'Deposit refund deadline',deductions:'Allowed deductions',maintenance:'Maintenance responsibilities',landlordEntry:'Landlord entry',inventory:'Inventory / condition record',stamping:'Stamp paper / e-stamp',registration:'Registration',
}as const;
export type RentalField=keyof typeof RENTAL_FIELDS;
export const NUMERIC_FIELDS:RentalField[]=['rent','deposit','durationMonths','renewalMonths','noticeLandlordDays','noticeTenantDays'];
export const BOOLEAN_FIELDS:RentalField[]=['yearToYear','monthToMonth','automaticRenewal'];
export const RENTAL_OPTIONS:Partial<Record<RentalField,string[]>>={agreementType:['lease','leave_and_licence','other'],propertyUse:['residential','commercial','other'],rentPeriod:['monthly','yearly','other']};
const sourced=<T extends z.ZodType>(value:T)=>z.object({value:value.nullable(),quote:z.string().min(1).max(4000).nullable(),page:z.number().int().positive().nullable(),provenance:z.enum(['extracted','user']).optional()});
const text=()=>sourced(z.string().min(1).max(4000)),num=()=>sourced(z.number().finite().nonnegative().max(1e9)),bool=()=>sourced(z.boolean());
export const rentalTermsSchema=z.object({
 agreementType:sourced(z.enum(['lease','leave_and_licence','other'])),propertyUse:sourced(z.enum(['residential','commercial','other'])),city:text(),rent:num(),rentPeriod:sourced(z.enum(['monthly','yearly','other'])),deposit:num(),durationMonths:num(),startDate:text(),yearToYear:bool(),monthToMonth:bool(),renewal:text(),automaticRenewal:bool(),renewalMonths:num(),lockIn:text(),noticeLandlordDays:num(),noticeTenantDays:num(),rentIncrease:text(),lateFee:text(),penalties:text(),depositRefundDeadline:text(),deductions:text(),maintenance:text(),landlordEntry:text(),inventory:text(),stamping:text(),registration:text(),
}).strict();
export type RentalTerms=z.infer<typeof rentalTermsSchema>;
// Provider schemas have an optional-property limit. Provenance belongs to the
// application, so omit it entirely from the model's fully required shape.
export const rentalModelSchema=z.object(Object.fromEntries(Object.entries(rentalTermsSchema.shape).map(([name,schema])=>[name,schema.omit({provenance:true})]))).strict();
export function emptyRentalTerms():RentalTerms{return rentalTermsSchema.parse(Object.fromEntries(Object.keys(RENTAL_FIELDS).map(key=>[key,{value:null,quote:null,page:null}])));}
export function verifyRentalTerms(input:unknown,pages:{number:number;text:string}[],allowUser=false){
 const terms=rentalTermsSchema.parse(input),unverifiedFields:RentalField[]=[];
 for(const key of Object.keys(RENTAL_FIELDS)as RentalField[]){
  const item=terms[key];
  if(allowUser&&item.provenance==='user')continue;
  item.provenance='extracted';
  const page=pages.find(p=>p.number===item.page);
  if(item.value===null){item.quote=null;item.page=null;}
  else if(!item.quote||!page||!locateQuote(page.text,item.quote)){item.value=null;item.quote=null;item.page=null;unverifiedFields.push(key);}
 }
 return{terms,unverifiedFields};
}
export function monthlyRent(t:RentalTerms){return t.rent.value===null?null:t.rentPeriod.value==='monthly'?t.rent.value:t.rentPeriod.value==='yearly'?t.rent.value/12:null;}
export function rentalScope(t:RentalTerms){return t.propertyUse.value==='residential'&&['lease','leave_and_licence'].includes(t.agreementType.value??'')&&/^(bengaluru|bangalore)(\s*(urban|rural))?$/i.test(t.city.value?.trim()??'');}
