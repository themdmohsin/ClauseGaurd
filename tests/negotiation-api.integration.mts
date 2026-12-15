import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{sqliteD1}from'./support/sqlite-d1.ts';import{emptyRentalTerms}from'../shared/rental/terms.ts';
import{decryptText,tokenHash}from'../lib/negotiation/crypto.ts';
const{db,database}=sqliteD1();database.exec(readFileSync('drizzle/0000_negotiation.sql','utf8'));
const secret=btoa('k'.repeat(32));
(globalThis as unknown as {__clauseGuardTestEnv:unknown}).__clauseGuardTestEnv={DB:db,NEGOTIATION_ENCRYPTION_KEY:secret,NEGOTIATION_CLEANUP_TOKEN:'cleanup-fixture-only'};
globalThis.fetch=async()=>{throw new Error('Real network is disabled in negotiation integration tests.');};
const api=await import('../lib/negotiation/api.ts');
const source='The tenant must give sixty days notice before ending the tenancy.\n\nThe landlord may enter the property without giving any prior notice.\n\nMonthly rent is INR 20,000 for this residential apartment in Bengaluru.';
const original=source.split('\n\n')[0],replacement='Both parties must give thirty days written notice before ending the tenancy.';
const body={document:{name:'Fictional rental contract',pages:[{number:1,text:source}]},baseTerms:emptyRentalTerms(),termsReviewed:true,storageConsent:true,proposals:[]};
const request=(method:string,path:string,token?:string,payload?:unknown)=>new Request('http://fixture.invalid'+path,{method,headers:{Origin:'http://fixture.invalid','Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
async function create(payload=body){const r=await api.createNegotiation(request('POST','/api/negotiations',undefined,payload));assert.equal(r.status,201);const data=await r.json()as {room:{id:string;version:number};initiatorLink:string;counterpartyLink:string};return{id:data.room.id,a:data.initiatorLink.split('#')[1],b:data.counterpartyLink.split('#')[1]};}
test('strict creation and server projection exclude all private analysis and persist only encrypted document text and token hashes',async()=>{
 assert.equal((await api.createNegotiation(request('POST','/api/negotiations',undefined,{...body,analysis:'PRIVATE_ANALYSIS_SENTINEL',chat:['PRIVATE_CHAT_SENTINEL'],calculations:{private:42}}))).status,400);
 const{id,a,b}=await create();const row=database.prepare('SELECT * FROM negotiation_rooms WHERE id = ?').get(id)as Record<string,string>;
 assert.equal(row.initiator_hash,await tokenHash(id,a));assert.equal(row.counterparty_hash,await tokenHash(id,b));assert.ok(!JSON.stringify(row).includes(a));assert.ok(!JSON.stringify(row).includes(b));assert.ok(!row.ciphertext.includes('sixty days'));
 await assert.rejects(decryptText(row.ciphertext,secret,'wrong-room-and-version'));
 const other=await api.readNegotiation(request('GET','/api/negotiations/'+id,b),id);assert.equal(other.status,200);const data=await other.json()as Record<string,unknown>;
 assert.equal(data.party,'counterparty');for(const key of ['analysis','report','chat','notes','calculations','attention','initiatorLink','counterpartyLink','initiator_hash','counterparty_hash'])assert.equal(data[key],undefined);
 assert.ok(!JSON.stringify(data).includes('PRIVATE_'));assert.equal((await api.readNegotiation(request('GET','/api/negotiations/'+id,'x'.repeat(43)),id)).status,404);
 assert.equal((await api.deleteNegotiation(request('DELETE','/api/negotiations/'+id,b),id)).status,403);
});
test('real API handlers support counter, exact acceptance, comments, two final confirmations and authenticated download',async()=>{
 const{id,a,b}=await create();let version=0,contentRevision=0;
 async function act(token:string,payload:Record<string,unknown>){const r=await api.actNegotiation(request('POST','/actions',token,{...payload,expectedVersion:version}),id);assert.equal(r.status,200,await r.clone().text());const data=await r.json()as {version:number;contentRevision:number;finalDraft:string|null;proposals:{versions:{law:{result:{message:string}}}[]}[]};version=data.version;contentRevision=data.contentRevision;return data;}
 const proposed=await act(a,{type:'propose',page:1,original,wording:replacement,reason:'Use reciprocal notice.',reviewedTerms:emptyRentalTerms(),lawReviewed:true});assert.equal(proposed.proposals[0].versions[0].law.result.message,'No rules available for this agreement');
 const counter=replacement.replace('thirty','forty-five');await act(b,{type:'counter',proposalId:'clause-1',revision:1,wording:counter,reason:'Provide more time.',reviewedTerms:emptyRentalTerms(),lawReviewed:true});
 assert.equal((await api.actNegotiation(request('POST','/actions',a,{type:'accept',expectedVersion:0,proposalId:'clause-1',revision:1,wording:replacement,lawAcknowledged:true}),id)).status,409);
 await act(a,{type:'accept',proposalId:'clause-1',revision:2,wording:counter,lawAcknowledged:true});await act(b,{type:'comment',proposalId:'clause-1',message:'This works for me. <script>alert(1)</script>'});
 assert.equal((await api.downloadNegotiation(request('GET','/download',b),id)).status,409);
 await act(a,{type:'confirm',contentRevision,reviewAcknowledged:true});const finished=await act(b,{type:'confirm',contentRevision,reviewAcknowledged:true});assert.equal(finished.finalDraft,source.replace(original,counter));
 const download=await api.downloadNegotiation(request('GET','/download',b),id);assert.equal(download.status,200);const text=await download.text();assert.ok(text.startsWith('AGREED DRAFT, NOT SIGNED'));assert.ok(text.includes(counter));assert.ok(text.includes('The landlord may enter'));assert.ok(!text.includes('alert(1)'));
 assert.equal((await api.deleteNegotiation(request('DELETE','/room',a),id)).status,200);assert.equal((await api.readNegotiation(request('GET','/room',b),id)).status,404);
});
test('optimistic storage concurrency rejects a lost update and expired rooms are deleted',async()=>{
 const{id,a,b}=await create();const payload={type:'comment',expectedVersion:0,message:'Concurrent action'};
 const responses=await Promise.all([api.actNegotiation(request('POST','/actions',a,payload),id),api.actNegotiation(request('POST','/actions',b,payload),id)]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 database.prepare('UPDATE negotiation_rooms SET expires_at = 1 WHERE id = ?').run(id);assert.equal((await api.readNegotiation(request('GET','/room',a),id)).status,410);assert.equal(database.prepare('SELECT id FROM negotiation_rooms WHERE id = ?').get(id),undefined);
});
test('scheduled cleanup rejects unauthenticated callers and deletes expired encrypted rows',async()=>{const{id}=await create();database.prepare('UPDATE negotiation_rooms SET expires_at = 1 WHERE id = ?').run(id);assert.equal((await api.cleanupNegotiations(request('POST','/cleanup'))).status,401);assert.equal((await api.cleanupNegotiations(request('POST','/cleanup','cleanup-fixture-only'))).status,200);assert.equal(database.prepare('SELECT id FROM negotiation_rooms WHERE id = ?').get(id),undefined);});
test('every candidate is checked server-side; counterparty cannot disable a known Bengaluru scope or supply findings',async()=>{
 const terms=emptyRentalTerms();terms.city={value:'Bengaluru',quote:null,page:null,provenance:'user'};terms.propertyUse={value:'residential',quote:null,page:null,provenance:'user'};terms.agreementType={value:'lease',quote:null,page:null,provenance:'user'};
 const{id,b}=await create({...body,baseTerms:terms});const preview=await api.previewNegotiation(request('POST','/law-preview',b,{type:'propose',expectedVersion:0,page:1,original,wording:replacement,extract:false}),id);assert.equal(preview.status,200);assert.equal((await preview.json() as {scopeFrozen:boolean}).scopeFrozen,true);
 const altered=structuredClone(terms);altered.city.value='Mumbai';altered.propertyUse.value='commercial';altered.agreementType.value='other';const payload={type:'propose',expectedVersion:0,page:1,original,wording:replacement,reason:'A reciprocal term.',reviewedTerms:altered,lawReviewed:true};
 assert.equal((await api.actNegotiation(request('POST','/actions',b,{...payload,findings:[]}),id)).status,400);
 const r=await api.actNegotiation(request('POST','/actions',b,payload),id);assert.equal(r.status,200);const data=await r.json()as {proposals:{versions:{law:{terms:typeof terms;result:{applicable:boolean}}}[]}[]};const law=data.proposals[0].versions[0].law;assert.equal(law.terms.city.value,'Bengaluru');assert.equal(law.terms.propertyUse.value,'residential');assert.equal(law.result.applicable,true);
});
test('persistent link-route rate limit counts requests atomically in SQLite',async()=>{const{rateLimit}=await import('../lib/negotiation/store.ts');const r=request('GET','/room');await rateLimit(db,r,'rate-test',2,60000,'test-capability');await rateLimit(db,r,'rate-test',2,60000,'test-capability');await assert.rejects(rateLimit(db,r,'rate-test',2,60000,'test-capability'),(e:unknown)=>e instanceof Error&&'status'in e&&e.status===429);});
