// Real route handlers + SDK serialization; provider is stubbed, all real network is disabled.
import{test}from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
import{providerFixture}from'./support/provider-fixture.ts';import{combineAnalysisPasses}from'../lib/analysis-passes.ts';import{composeDraft}from'../lib/collaboration.ts';import{resultSchema,requestSchema}from'../lib/analysis.ts';import{cancellationOutcome,latePayment,liabilityExposure}from'../shared/terms.ts';
import{providerStream}from'./support/provider-stream.ts';
const calls:{system:string;user:string;temperature:number|undefined;structured:boolean}[]=[];
let truncated=false;
globalThis.fetch=async(input,init)=>{
  const url=input instanceof Request?input.url:String(input);if(url!=='https://api.anthropic.com/v1/messages')throw new Error('Real network is disabled in this integration suite.');
  const body=JSON.parse(input instanceof Request?await input.clone().text():String(init?.body));
  // Match the live provider: unsupported sampling options must never escape.
  if(Object.hasOwn(body,'temperature'))return Response.json({type:'error',error:{type:'invalid_request_error',message:'temperature: Extra inputs are not permitted'}},{status:400});
  calls.push({system:body.system,user:body.messages[0].content,temperature:body.temperature,structured:!!body.output_config});
  assert.equal(body.stream,true);
  return providerStream(providerFixture(body.system,body.messages[0].content),truncated);
};
const analyze=(await import('../app/api/analyze/route.ts')).POST;
const terms=(await import('../app/api/extract_terms/route.ts')).POST;
const chat=(await import('../app/api/chat/route.ts')).POST;
const revise=(await import('../app/api/revise/route.ts')).POST;
const rental=(await import('../app/api/rental/extract/route.ts')).POST;
const rentalCheck=(await import('../app/api/rental/check/route.ts')).POST;
const spec=await readFile('docs/UPGRADE_SPEC.md','utf8');const text=spec.slice(spec.indexOf('## Phase 7:')).match(/```\r?\n([\s\S]*?)```/)![1].trim();
const agreement=requestSchema.parse({pages:[{number:1,text}],documentName:'Fictional test',agreementType:'Freelance',jurisdiction:'India',perspective:'Freelancer',consent:true});
const request=(path:string,body:unknown,origin='http://fixture.invalid')=>new Request('http://fixture.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
test('three concurrent analysis passes traverse real validation, prompts, SDK and source checks',async()=>{
  const start=calls.length;const results=await Promise.all([0,1,2].map(async()=>{const r=await analyze(request('/api/analyze',{...agreement,temperature:.7}));assert.equal(r.status,200);return resultSchema.parse(await r.json());}));
  assert.equal(calls.length-start,3);const merged=combineAnalysisPasses(results,agreement.pages,null,3);assert.equal(merged.report.findings.length,5);assert.ok(merged.report.findings.every(f=>f.confidence?.agree===3&&f.confidence.total===3));
  const turns=calls.slice(start);assert.ok(turns.every(t=>t.temperature===undefined));assert.equal(new Set(turns.map(t=>t.user.match(/contract_document_([a-f0-9]+)/)?.[1])).size,3);
});
test('terms route returns source-validated sample terms and deterministic expected outcomes',async()=>{
  const r=await terms(request('/api/extract_terms',agreement));assert.equal(r.status,200);const t=await r.json() as ReturnType<typeof import('../shared/terms.ts').validateTerms>;
  assert.equal(t.totalFee.value,120000);assert.equal(t.milestones.length,3);assert.equal(t.paymentDueDays.value,90);assert.equal(t.lateFeePercentPerMonth.value,0);assert.equal(t.ipTransfersOn.value,'signing');
  assert.equal(cancellationOutcome(t,{completedMilestoneIds:['m1'],percentWorkDone:0,alreadyPaid:30000}).stillToBePaid,0);assert.equal(latePayment(t,{amount:30000,invoiceDate:'2026-12-14',daysLate:90}).lateFee,0);assert.equal(liabilityExposure(t,{claimAmount:1000000,feesPaidSoFar:30000}).unlimited,true);assert.equal(calls.at(-1)?.temperature,undefined);
});
test('chat route verifies citations and keeps history and questions after the document boundary',async()=>{
  const r=await chat(request('/api/chat',{agreement,question:'What is the payment deadline?',history:[],documentVersion:'original'}));assert.equal(r.status,200);const answer=await r.json() as {citations:unknown[];warnings:string[]};assert.equal(answer.citations.length,1);assert.equal(answer.warnings.length,0);
  const turn=calls.at(-1)!;assert.ok(turn.user.indexOf('What is the payment deadline?')>turn.user.indexOf('</contract_document_'));
});
test('revision route composes only the selected verified replacement',async()=>{
  const first=await analyze(request('/api/analyze',agreement));const report=resultSchema.parse(await first.json());
  const r=await revise(request('/api/revise',{agreement,findings:report.report.findings.filter(f=>f.category==='Termination'),preferences:'Preserve price.'}));assert.equal(r.status,200);const result=await r.json() as {proposals:Parameters<typeof composeDraft>[1]};assert.equal(result.proposals.length,1);
  const draft=composeDraft(agreement.pages,result.proposals);assert.equal(draft,text.replace(result.proposals[0].original,result.proposals[0].replacement));assert.ok(draft.includes('INR 1,20,000'));assert.ok(draft.includes('without limit'));
});
test('routes reject missing consent and foreign origin before any provider call',async()=>{
  const start=calls.length;assert.equal((await terms(request('/api/extract_terms',{...agreement,consent:false}))).status,400);assert.equal((await analyze(request('/api/analyze',agreement,'http://foreign.invalid'))).status,403);assert.equal(calls.length,start);
});
test('an interrupted provider stream never returns a partial verified report and releases the request slot',async()=>{
  truncated=true;
  try{const r=await analyze(request('/api/analyze',agreement));assert.equal(r.status,502);assert.equal((await r.json() as {report?:unknown}).report,undefined);}
  finally{truncated=false;}
  assert.equal((await analyze(request('/api/analyze',agreement))).status,200);
});
test('rental extraction validates the complete nullable JSON shape without provider grammar limits and rejects invented source quotes',async()=>{
 const r=await rental(request('/api/rental/extract',{...agreement,agreementType:'Rental',pages:[{number:1,text:'RESIDENTIAL LEASE. The property is a residential apartment in Bengaluru. Monthly rent is INR 20,000. Deposit is INR 2,00,000 and the term is eighteen months.'}]}));assert.equal(r.status,200);
 const data=await r.json()as {terms:{city:{value:string};deposit:{value:null};rent:{value:number}};unverifiedFields:string[]};assert.equal(data.terms.city.value,'Bengaluru');assert.equal(data.terms.rent.value,20000);assert.equal(data.terms.deposit.value,null);assert.ok(data.unverifiedFields.includes('deposit'));assert.equal(calls.at(-1)?.structured,false);assert.match(calls.at(-1)!.system,/untrusted/);
});
test('rental rule route makes no model call and rejects oversized bodies and client-supplied findings',async()=>{
 const{emptyRentalTerms}=await import('../shared/rental/terms.ts');const start=calls.length;
 const r=await rentalCheck(request('/api/rental/check',emptyRentalTerms()));assert.equal(r.status,200);assert.equal((await r.json()as {message:string}).message,'No rules available for this agreement');
 assert.equal((await rentalCheck(request('/api/rental/check',{...emptyRentalTerms(),findings:[]}))).status,400);
 assert.equal((await rentalCheck(new Request('http://fixture.invalid/api/rental/check',{method:'POST',headers:{'Content-Type':'application/json'},body:' '.repeat(300001)}))).status,413);assert.equal(calls.length,start);
});
