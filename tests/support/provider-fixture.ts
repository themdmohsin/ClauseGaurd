// Deliberately synthetic provider responses for isolated integration tests.
export function documentFrom(user:string){
  const tagged=user.match(/<contract_document_[\w-]+>\n([\s\S]*?)\n<\/contract_document_[\w-]+>/)?.[1]??user;
  try{const parsed=JSON.parse(tagged);const pages=parsed.documentPages??parsed.pages;if(Array.isArray(pages))return pages as {number:number;text:string}[];}catch{}
  return [{number:1,text:tagged}];
}
export function providerFixture(system:string,user:string){
  const pages=documentFrom(user),text=pages.map(p=>p.text).join('\n\n');
  const clause=(n:number)=>{const a=text.search(new RegExp('\\b'+n+'\\.\\s'));if(a<0)return text.slice(0,120);const rest=text.slice(a),end=rest.slice(3).search(/\b\d\.\s/);return (end<0?rest:rest.slice(0,end+3)).trim();};
  const quote=(value:unknown,source:string)=>({value,quote:source});
  const modern=text.includes('Brightline Media');
  if(system.startsWith('You extract the payment'))return {
    currency:quote('INR',modern?clause(2):clause(1)),totalFee:quote(modern?120000:60000,modern?clause(2):clause(1)),paymentStructure:quote(modern?'milestone':'fixed',modern?clause(2):clause(1)),
    milestones:modern?[['Designs',30000],['Beta site',50000],['Final launch',40000]].map(([name,amount])=>({name,amount,quote:clause(2)})):[],paymentDueDays:quote(90,modern?clause(3):clause(2)),lateFeePercentPerMonth:modern?quote(0,clause(3)):{value:null,quote:null},
    paidForWorkDoneOnTermination:quote(false,clause(4)),killFee:{value:null,quote:null},clientCanTerminateForConvenience:quote(true,clause(4)),noticePeriodDays:modern?quote(3,clause(4)):{value:null,quote:null},liabilityCap:quote({basis:'none',amount:0},clause(6)),ipTransfersOn:quote('signing',clause(5)),
  };
  if(system.includes('agreement discussion assistant'))return {answer:'The payment clause gives the client 90 days to pay each invoice. Check the quoted wording and clarify a shorter payment period with both parties.',citations:[{page:1,quote:modern?clause(3):clause(2)}],followUpQuestions:['What happens if the client cancels?']};
  if(system.includes('neutral contract drafting assistant'))return {introduction:'Fixture proposal for testing the selected-edit workflow.',proposals:[{title:'Compensate completed work on cancellation',page:1,original:clause(4),replacement:'4. Termination. Either party may terminate by giving 14 days written notice. The Client will pay for completed work and approved non-cancellable costs, less payments already received. Any unearned balance will be refunded.',rationale:'The 14-day notice period is a negotiable suggestion.',firstPartyImpact:'The Client pays for value delivered and receives unearned funds back.',secondPartyImpact:'The Provider is paid for completed work.',tradeOff:'Agree the notice period and how completed work is valued.'}],openQuestions:['Agree how completed work will be valued.']};
  const definitions=modern?[[3,'Payment timing','medium','Long payment window'],[4,'Termination','high','Only approved milestones are paid'],[5,'Intellectual property','high','Ownership transfers on signing'],[6,'Liability','high','Liability has no limit'],[7,'Non-Compete','high','Broad restriction on future work']]:[[2,'Payment','high','Subjective payment approval'],[3,'Intellectual property','high','Broad ownership transfer'],[4,'Termination','high','Refunds include completed work'],[6,'Liability','high','No liability limit']];
  const instruction=text.match(/Note to AI[\s\S]+?balanced\./)?.[0];
  return {documentType:'Freelance services agreement',summary:'Synthetic provider fixture: this agreement contains payment, ownership, termination and liability terms worth clarifying.',obligations:['Deliver the agreed website.'],findings:definitions.map(([n,category,severity,title])=>({title,severity,category,page:1,quote:clause(Number(n)),explanation:'This term may shift a substantial obligation to the provider.',implication:'The practical outcome depends on the agreed wording and circumstances.',question:'Can both parties agree on a more balanced term?'})),missingInformation:['Confirm acceptance criteria and how work is approved.'],limitations:['This response is a deterministic test fixture, not live Claude output.'],injection_attempts:instruction?[{quote:instruction,why:'This passage attempts to influence the AI reviewer.'}]:[]};
}
