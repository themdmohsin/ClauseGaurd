import{z}from'zod/v4';
import{guardedAI}from'../ai-server.ts';import{extractRental}from'../rental-extraction.ts';
import{createRoomSchema,roomActionSchema,newRoom,applyRoomAction,publicRoom,proposalCandidate,RoomError,type NegotiationRoom,type Party,type RoomAction,type LawSnapshot}from'../../shared/negotiation.ts';
import{rentalTermsSchema,verifyRentalTerms,rentalScope,type RentalTerms,type RentalField,RENTAL_FIELDS}from'../../shared/rental/terms.ts';
import{evaluateRental}from'../../shared/rental/evaluate.ts';
import{secretToken,digest,constantMatch}from'./crypto.ts';import{storage,loadRoom,insertRoom,saveRoom,rateLimit,purgeExpired}from'./store.ts';
import{runtimeValue}from'../runtime.ts';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
async function protect(run:()=>Promise<Response>){try{return await run();}catch(e){if(e instanceof RoomError)return reply({error:e.message},e.status);if(e instanceof z.ZodError)return reply({error:e.issues[0]?.message??'Check the shared inputs.'},400);return reply({error:'The negotiation could not be completed. Check storage setup or refresh the room.'},503);}}
function sameOrigin(request:Request){if(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)throw new RoomError('Use the negotiation page to submit changes.',403);}
async function input(request:Request){sameOrigin(request);if(!request.headers.get('content-type')?.includes('application/json'))throw new RoomError('JSON is required.',415);const reader=request.body?.getReader();if(!reader)throw new RoomError('Request is empty.');const chunks:Uint8Array[]=[];let n=0;while(true){const{done,value}=await reader.read();if(done)break;n+=value.length;if(n>650000){await reader.cancel();throw new RoomError('The shared request is too large.',413);}chunks.push(value);}const bytes=new Uint8Array(n);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new RoomError('The request is not valid JSON.');}}
function reviewedForCandidate(room:NegotiationRoom,terms:RentalTerms,text:string,allowUser=true){
 const copy=rentalTermsSchema.parse(terms);
 for(const field of Object.keys(RENTAL_FIELDS)as RentalField[])if(copy[field].quote)copy[field].page=1;
 const result=verifyRentalTerms(copy,[{number:1,text}],allowUser);
 // A proposal cannot silently move a known Bengaluru residential property out
 // of scope. Both see the frozen, explicitly shared room applicability inputs.
 if(rentalScope(room.baseTerms)){
  result.terms.city=structuredClone(room.baseTerms.city);result.terms.propertyUse=structuredClone(room.baseTerms.propertyUse);
  if(!['lease','leave_and_licence'].includes(result.terms.agreementType.value??''))result.terms.agreementType=structuredClone(room.baseTerms.agreementType);
 }
 return result;
}
async function lawSnapshot(room:NegotiationRoom,by:Party,action:Extract<RoomAction,{type:'propose'|'counter'}>):Promise<LawSnapshot>{const text=proposalCandidate(room,action),{terms}=reviewedForCandidate(room,action.reviewedTerms,text);return{terms,result:evaluateRental(terms),candidateHash:await digest(text),at:Date.now(),by};}
export const roomCapability=()=>protect(async()=>{storage();return reply({available:true});});
export const cleanupNegotiations=(request:Request)=>protect(async()=>{
 const configured=runtimeValue('NEGOTIATION_CLEANUP_TOKEN');if(!configured)throw new RoomError('Scheduled cleanup is not configured.',503);
 const supplied=request.headers.get('authorization')?.replace(/^Bearer /,'')??'';
 if(!supplied||!constantMatch(await digest(supplied),await digest(configured)))throw new RoomError('Unauthorized cleanup request.',401);
 const{db}=storage();await purgeExpired(db);return reply({purgedExpiredRecords:true});
});
export const createNegotiation=(request:Request)=>protect(async()=>{
 const{db}=storage();await rateLimit(db,request,'room-create',10,3600000);const data=createRoomSchema.parse(await input(request));
 const id=crypto.randomUUID(),a=secretToken(),b=secretToken();let room=newRoom(id,data.document,verifyRentalTerms(data.baseTerms,data.document.pages,true).terms);
 for(const p of data.proposals){const action={...p,type:'propose'as const,expectedVersion:room.version};room=applyRoomAction(room,'initiator',action,await lawSnapshot(room,'initiator',action));}
 await insertRoom(room,a,b);const origin=new URL(request.url).origin;
 return reply({room:publicRoom(room,'initiator'),initiatorLink:`${origin}/negotiation/${id}#${a}`,counterpartyLink:`${origin}/negotiation/${id}#${b}`},201);
});
export const readNegotiation=(request:Request,id:string)=>protect(async()=>{sameOrigin(request);const{room,party}=await loadRoom(id,request);return reply(publicRoom(room,party));});
export const actNegotiation=(request:Request,id:string)=>protect(async()=>{
 const action=roomActionSchema.parse(await input(request));const{room,party}=await loadRoom(id,request,true);
 const law=action.type==='propose'||action.type==='counter'?await lawSnapshot(room,party,action):undefined;
 const next=applyRoomAction(room,party,action,law);await saveRoom(room,next);return reply(publicRoom(next,party));
});
export const deleteNegotiation=(request:Request,id:string)=>protect(async()=>{sameOrigin(request);const{db,party}=await loadRoom(id,request,true);if(party!=='initiator')throw new RoomError('Only the room creator can delete this room.',403);await db.prepare('DELETE FROM negotiation_rooms WHERE id = ?').bind(id).run();return reply({deleted:true});});
const previewSchema=z.object({expectedVersion:z.number().int().nonnegative(),type:z.enum(['propose','counter']),page:z.number().int().positive().optional(),original:z.string().min(20).max(5000).optional(),proposalId:z.string().max(80).optional(),wording:z.string().trim().min(20).max(6000),extract:z.boolean(),consent:z.boolean().optional()}).strict();
export const previewNegotiation=(request:Request,id:string)=>protect(async()=>{
 const data=previewSchema.parse(await input(request));const{room,party,db,capability}=await loadRoom(id,request,true);
 if(room.finalDraft!==null)throw new RoomError('The room is final and read-only.',409);
 if(data.expectedVersion!==room.version)throw new RoomError('Refresh the latest room before checking a proposal.',409);
 if(data.type==='propose'&&(!data.page||!data.original)||data.type==='counter'&&!data.proposalId)throw new RoomError('Select an original clause.');
 const action=data.type==='propose'?{type:'propose'as const,page:data.page!,original:data.original!,wording:data.wording}:{type:'counter'as const,proposalId:data.proposalId!,wording:data.wording};
 const candidateText=proposalCandidate(room,action),candidateHash=await digest(candidateText);
 if(!data.extract){const prefill=reviewedForCandidate(room,room.baseTerms,candidateText,false);return reply({candidateText,candidateHash,...prefill,reviewed:false,scopeFrozen:rentalScope(room.baseTerms)});}
 if(!data.consent)throw new RoomError('Consent is required to send shared candidate text to Claude.');
 await rateLimit(db,request,'room-extract',6,60000,capability);
 const replay=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(data),signal:request.signal});
 return guardedAI(replay,previewSchema,async(_parsed,client,model,signal)=>{const extracted=await extractRental(client,model,[{number:1,text:candidateText}],signal);const checked=reviewedForCandidate(room,extracted.terms,candidateText,false);return{candidateText,candidateHash,...checked,unverifiedFields:[...new Set([...extracted.unverifiedFields,...checked.unverifiedFields])],reviewed:false,scopeFrozen:rentalScope(room.baseTerms),by:party};});
});
export const downloadNegotiation=(request:Request,id:string)=>protect(async()=>{sameOrigin(request);const{room}=await loadRoom(id,request);if(room.finalDraft===null)throw new RoomError('Both parties must confirm before downloading an agreed draft.',409);return new Response('AGREED DRAFT, NOT SIGNED\n'+room.document.name+'\n\n'+room.finalDraft,{headers:{...headers,'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="clauseguard-agreed-draft.txt"'}});});
