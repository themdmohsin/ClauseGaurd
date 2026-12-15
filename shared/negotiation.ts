import{z}from'zod/v4';
import{pageSchema,MAX_CHARACTERS}from'../lib/analysis.ts';
import{locateQuote,normalizeWithMap}from'./normalize.ts';
import{rentalTermsSchema,type RentalTerms}from'./rental/terms.ts';
import{evaluateRental}from'./rental/evaluate.ts';
export type Party='initiator'|'counterparty';
export class RoomError extends Error{status:number;constructor(message:string,status=400){super(message);this.status=status;}}
export const sharedDocumentSchema=z.object({name:z.string().trim().min(1).max(180),pages:z.array(pageSchema).min(1).max(30)}).strict().superRefine((d,ctx)=>{const n=d.pages.reduce((n,p)=>n+p.text.length,0);if(n<100||n>MAX_CHARACTERS)ctx.addIssue({code:'custom',message:'Use between 100 and 60,000 characters.'});if(new Set(d.pages.map(p=>p.number)).size!==d.pages.length)ctx.addIssue({code:'custom',message:'Page numbers must be unique.'});});
export type SharedDocument=z.infer<typeof sharedDocumentSchema>;
export type LawSnapshot={terms:RentalTerms;result:ReturnType<typeof evaluateRental>;candidateHash:string;at:number;by:Party};
export type WordingVersion={number:number;text:string;reason:string;by:Party;at:number;acceptedBy:Party[];law:LawSnapshot};
export type ClauseProposal={id:string;page:number;start:number;end:number;original:string;status:'pending'|'agreed'|'rejected';versions:WordingVersion[]};
export type RoomEvent={id:number;type:string;by:Party;at:number;proposalId?:string;revision?:number;message?:string};
export type NegotiationRoom={id:string;version:number;createdAt:number;expiresAt:number;document:SharedDocument;baseTerms:RentalTerms;proposals:ClauseProposal[];history:RoomEvent[];contentRevision:number;confirmations:Record<Party,number|null>;finalDraft:string|null};
const sharedProposal={page:z.number().int().positive(),original:z.string().min(20).max(5000),wording:z.string().trim().min(20).max(6000),reason:z.string().trim().min(1).max(1500),reviewedTerms:rentalTermsSchema,lawReviewed:z.literal(true)};
export const initialProposalSchema=z.object(sharedProposal).strict();
export const createRoomSchema=z.object({document:sharedDocumentSchema,baseTerms:rentalTermsSchema,termsReviewed:z.literal(true),storageConsent:z.literal(true),proposals:z.array(initialProposalSchema).max(12)}).strict();
const expected={expectedVersion:z.number().int().nonnegative()};
export const roomActionSchema=z.discriminatedUnion('type',[
 z.object({...expected,type:z.literal('propose'),...sharedProposal}).strict(),
 z.object({...expected,type:z.literal('counter'),proposalId:z.string().max(80),revision:z.number().int().positive(),wording:sharedProposal.wording,reason:sharedProposal.reason,reviewedTerms:rentalTermsSchema,lawReviewed:z.literal(true)}).strict(),
 z.object({...expected,type:z.literal('accept'),proposalId:z.string().max(80),revision:z.number().int().positive(),wording:z.string().max(6000),lawAcknowledged:z.literal(true)}).strict(),
 z.object({...expected,type:z.literal('reject'),proposalId:z.string().max(80),revision:z.number().int().positive(),reason:z.string().trim().min(1).max(1500)}).strict(),
 z.object({...expected,type:z.literal('comment'),proposalId:z.string().max(80).optional(),message:z.string().trim().min(1).max(1500)}).strict(),
 z.object({...expected,type:z.literal('confirm'),contentRevision:z.number().int().nonnegative(),reviewAcknowledged:z.literal(true)}).strict(),
]);
export type RoomAction=z.infer<typeof roomActionSchema>;
export function newRoom(id:string,document:SharedDocument,baseTerms:RentalTerms,now=Date.now()):NegotiationRoom{return{id,version:0,createdAt:now,expiresAt:now+30*86400000,document:sharedDocumentSchema.parse(document),baseTerms:rentalTermsSchema.parse(baseTerms),proposals:[],history:[],contentRevision:0,confirmations:{initiator:null,counterparty:null},finalDraft:null};}
export function anchor(document:SharedDocument,pageNo:number,original:string){
 const page=document.pages.find(p=>p.number===pageNo);if(!page)throw new RoomError('The source page does not exist.');
 const range=locateQuote(page.text,original),normal=normalizeWithMap(original).text,full=normalizeWithMap(page.text).text;
 if(!range||full.split(normal).length-1!==1||normalizeWithMap(page.text.slice(range.start,range.end)).text!==normal)throw new RoomError('Choose one unique, contiguous original clause. Ellipses and ambiguous matches cannot be replaced.');
 return{page:pageNo,start:range.start,end:range.end,original:page.text.slice(range.start,range.end)};
}
export function currentVersion(p:ClauseProposal){return p.versions[p.versions.length-1];}
export function composeRoom(room:NegotiationRoom,extra?:{page:number;start:number;end:number;text:string;exclude?:string}):string{
 const edits=room.proposals.filter(p=>p.status==='agreed'&&p.id!==extra?.exclude).map(p=>({page:p.page,start:p.start,end:p.end,text:currentVersion(p).text}));if(extra)edits.push(extra);
 const output=room.document.pages.map(page=>{let text=page.text;const here=edits.filter(e=>e.page===page.number).sort((a,b)=>b.start-a.start);let bound=page.text.length+1;for(const e of here){if(e.end>bound||e.start<0||e.end>page.text.length)throw new RoomError('Clause replacements overlap.');text=text.slice(0,e.start)+e.text+text.slice(e.end);bound=e.start;}return text;}).join('\n\n');
 if(output.length>MAX_CHARACTERS)throw new RoomError('The agreed draft would exceed 60,000 characters.');return output;
}
export function proposalCandidate(room:NegotiationRoom,action:{type:'propose';page:number;original:string;wording:string}|{type:'counter';proposalId:string;wording:string}){
 if(action.type==='propose'){const a=anchor(room.document,action.page,action.original);if(room.proposals.some(p=>p.page===a.page&&a.start<p.end&&a.end>p.start))throw new RoomError('This clause overlaps an existing proposal. Counter that proposal instead.');return composeRoom(room,{...a,text:action.wording});}
 const p=room.proposals.find(p=>p.id===action.proposalId);if(!p)throw new RoomError('Proposal not found.',404);return composeRoom(room,{...p,text:action.wording,exclude:p.id});
}
export function applyRoomAction(input:NegotiationRoom,by:Party,action:RoomAction,law?:LawSnapshot,now=Date.now()):NegotiationRoom{
 if(now>=input.expiresAt)throw new RoomError('This room has expired.',410);
 if(input.version!==action.expectedVersion)throw new RoomError('The room changed. Refresh and review the latest wording.',409);
 if(input.finalDraft!==null)throw new RoomError('This agreed draft is final. The room is read-only.',409);
 if(input.history.length>=240)throw new RoomError('This room has reached its history limit. Download the record and start another room.',409);
 const room=structuredClone(input);let proposalId:string|undefined,revision:number|undefined,message:string|undefined;
 if(action.type==='propose'){
  if(room.proposals.length>=24)throw new RoomError('At most 24 clauses can be negotiated in one room.');
  proposalCandidate(room,action);if(!law)throw new RoomError('Review the candidate law check before proposing.');
  const a=anchor(room.document,action.page,action.original);proposalId=`clause-${room.proposals.length+1}`;revision=1;
  room.proposals.push({...a,id:proposalId,status:'pending',versions:[{number:1,text:action.wording,reason:action.reason,by,at:now,acceptedBy:[by],law}]});
 }else if(action.type==='counter'||action.type==='accept'||action.type==='reject'){
  const p=room.proposals.find(p=>p.id===action.proposalId);if(!p)throw new RoomError('Proposal not found.',404);const v=currentVersion(p);
  if(v.number!==action.revision)throw new RoomError('A newer wording version exists. Refresh before responding.',409);
  proposalId=p.id;revision=v.number;
  if(action.type==='counter'){
   proposalCandidate(room,action);if(!law)throw new RoomError('Review the candidate law check before countering.');
   revision++;p.versions.push({number:revision,text:action.wording,reason:action.reason,by,at:now,acceptedBy:[by],law});p.status='pending';
  }else if(action.type==='accept'){
   if(p.status==='rejected')throw new RoomError('This wording was rejected. Counter with a new version to reopen it.',409);
   if(action.wording!==v.text)throw new RoomError('Acceptance must match the exact current wording.',409);
   if(v.acceptedBy.includes(by))throw new RoomError('You already accepted this wording.',409);
   v.acceptedBy.push(by);p.status=v.acceptedBy.length===2?'agreed':'pending';
  }else{p.status='rejected';v.acceptedBy=[];message=action.reason;}
 }else if(action.type==='comment'){
  if(action.proposalId&&!room.proposals.some(p=>p.id===action.proposalId))throw new RoomError('Proposal not found.',404);proposalId=action.proposalId;message=action.message;
 }else{
  if(!room.proposals.length||room.proposals.some(p=>p.status==='pending'))throw new RoomError('Resolve every proposal before confirming the draft.',409);
  if(action.contentRevision!==room.contentRevision)throw new RoomError('The draft changed. Review it again.',409);
  room.confirmations[by]=room.contentRevision;
  if(room.confirmations.initiator===room.contentRevision&&room.confirmations.counterparty===room.contentRevision)room.finalDraft=composeRoom(room);
 }
 if(action.type!=='confirm'){room.contentRevision++;room.confirmations={initiator:null,counterparty:null};}
 room.version++;room.history.push({id:room.history.length+1,type:action.type,by,at:now,proposalId,revision,message});return room;
}
export function publicRoom(room:NegotiationRoom,party:Party){
 // An explicit server projection: no spread of incoming analysis or app state.
 return{id:room.id,version:room.version,createdAt:room.createdAt,expiresAt:room.expiresAt,document:room.document,baseTerms:room.baseTerms,proposals:room.proposals,history:room.history,contentRevision:room.contentRevision,confirmations:room.confirmations,finalDraft:room.finalDraft,party,label:room.finalDraft!==null?'Agreed draft, not signed':'Negotiation in progress'};
}
export type PublicRoom=ReturnType<typeof publicRoom>;
