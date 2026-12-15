import{test}from'node:test';import assert from'node:assert/strict';
import{newRoom,applyRoomAction,composeRoom,currentVersion,proposalCandidate,createRoomSchema,type LawSnapshot,type RoomAction}from'../shared/negotiation.ts';
import{emptyRentalTerms}from'../shared/rental/terms.ts';import{evaluateRental}from'../shared/rental/evaluate.ts';
const original='The tenant must give sixty days notice before ending the tenancy.';
const text=original+'\n\nThe landlord may enter the property without giving any prior notice.\n\nThe rent is INR 20,000 per month.';
const wording='Both parties must give thirty days written notice before ending the tenancy.';
const base=()=>newRoom('fixture',{name:'Agreement',pages:[{number:1,text}]},emptyRentalTerms());
const law:LawSnapshot={terms:emptyRentalTerms(),result:evaluateRental(emptyRentalTerms()),candidateHash:'fixture',at:Date.now(),by:'initiator'};
const propose=(version=0):RoomAction=>({type:'propose',expectedVersion:version,page:1,original,wording,reason:'Use reciprocal notice.',reviewedTerms:emptyRentalTerms(),lawReviewed:true});
test('both must accept identical current wording; counter clears earlier acceptance',()=>{
 let r=applyRoomAction(base(),'initiator',propose(),law);assert.equal(r.proposals[0].status,'pending');assert.deepEqual(currentVersion(r.proposals[0]).acceptedBy,['initiator']);
 assert.throws(()=>applyRoomAction(r,'counterparty',{type:'accept',expectedVersion:r.version,proposalId:'clause-1',revision:1,wording:wording+' Different.',lawAcknowledged:true}),/exact/);
 r=applyRoomAction(r,'counterparty',{type:'counter',expectedVersion:r.version,proposalId:'clause-1',revision:1,wording:wording.replace('thirty','forty-five'),reason:'More time to relocate.',reviewedTerms:emptyRentalTerms(),lawReviewed:true},law);
 assert.deepEqual(currentVersion(r.proposals[0]).acceptedBy,['counterparty']);assert.equal(r.proposals[0].versions.length,2);
 assert.throws(()=>applyRoomAction(r,'initiator',{type:'accept',expectedVersion:r.version,proposalId:'clause-1',revision:1,wording,lawAcknowledged:true}),/newer/);
 r=applyRoomAction(r,'initiator',{type:'accept',expectedVersion:r.version,proposalId:'clause-1',revision:2,wording:currentVersion(r.proposals[0]).text,lawAcknowledged:true});assert.equal(r.proposals[0].status,'agreed');
});
test('rejection keeps original; exact code composition preserves all surrounding wording',()=>{let r=applyRoomAction(base(),'initiator',propose(),law);r=applyRoomAction(r,'counterparty',{type:'reject',expectedVersion:r.version,proposalId:'clause-1',revision:1,reason:'Keep this clause.'});assert.equal(composeRoom(r),text);assert.equal(r.history[1].type,'reject');});
test('no finalization while pending; comments reset confirmations; two final confirmations freeze the agreed text',()=>{
 let r=applyRoomAction(base(),'initiator',propose(),law);assert.throws(()=>applyRoomAction(r,'initiator',{type:'confirm',expectedVersion:r.version,contentRevision:r.contentRevision,reviewAcknowledged:true}),/Resolve/);
 r=applyRoomAction(r,'counterparty',{type:'accept',expectedVersion:r.version,proposalId:'clause-1',revision:1,wording,lawAcknowledged:true});
 r=applyRoomAction(r,'initiator',{type:'confirm',expectedVersion:r.version,contentRevision:r.contentRevision,reviewAcknowledged:true});assert.equal(r.finalDraft,null);
 r=applyRoomAction(r,'counterparty',{type:'comment',expectedVersion:r.version,message:'I have checked the final text.'});assert.equal(r.confirmations.initiator,null);
 for(const by of ['initiator','counterparty']as const)r=applyRoomAction(r,by,{type:'confirm',expectedVersion:r.version,contentRevision:r.contentRevision,reviewAcknowledged:true});
 assert.equal(r.finalDraft,text.replace(original,wording));assert.throws(()=>applyRoomAction(r,'initiator',{type:'comment',expectedVersion:r.version,message:'Change this.'}),/read-only/);
});
test('stale updates, expired rooms, overlapping and noncontiguous anchors are rejected',()=>{
 const r=applyRoomAction(base(),'initiator',propose(),law);assert.throws(()=>applyRoomAction(r,'counterparty',{type:'comment',expectedVersion:0,message:'Stale.'}),/changed/);
 assert.throws(()=>proposalCandidate(r,{type:'propose',page:1,original,wording}),/overlaps/);
 assert.throws(()=>proposalCandidate(base(),{type:'propose',page:1,original:'The tenant must give ... ending the tenancy.',wording}),/contiguous/);
 const expired={...base(),expiresAt:1};assert.throws(()=>applyRoomAction(expired,'initiator',propose(),law),/expired/);
});
test('creation rejects accidental private analysis and chat fields',()=>{const clean={document:base().document,baseTerms:emptyRentalTerms(),termsReviewed:true,storageConsent:true,proposals:[]};assert.ok(createRoomSchema.safeParse(clean).success);assert.equal(createRoomSchema.safeParse({...clean,analysis:{summary:'PRIVATE'},chat:['PRIVATE']}).success,false);});
