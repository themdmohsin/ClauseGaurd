import{z}from'zod/v4';
const sourced=z.object({value:z.unknown(),quote:z.string().max(12000).nullable()}).refine(v=>Object.hasOwn(v,'value'));
export const termsModelSchema=z.object({currency:sourced,totalFee:sourced,paymentStructure:sourced,milestones:z.array(z.object({name:z.string().max(150),amount:z.unknown(),quote:z.string().max(12000).nullable()})).max(12),paymentDueDays:sourced,lateFeePercentPerMonth:sourced,paidForWorkDoneOnTermination:sourced,killFee:sourced,clientCanTerminateForConvenience:sourced,noticePeriodDays:sourced,liabilityCap:sourced,ipTransfersOn:sourced});
