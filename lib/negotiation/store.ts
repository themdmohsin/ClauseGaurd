import{env}from'cloudflare:workers';
import{runtimeValue}from'../runtime.ts';
import{RoomError,type NegotiationRoom,type Party}from'../../shared/negotiation.ts';
import{encryptText,decryptText,tokenHash,constantMatch,digest}from'./crypto.ts';
type Row={id:string;initiator_hash:string;counterparty_hash:string;ciphertext:string;version:number;created_at:number;expires_at:number};
export function storage(){const db=(env as unknown as {DB?:D1Database}).DB,key=runtimeValue('NEGOTIATION_ENCRYPTION_KEY');if(!db||!key)throw new RoomError('Negotiation needs its database and encryption key configured. Normal review is still available.',503);return{db,key};}
const aad=(id:string,version:number)=>`clauseguard:negotiation:${id}:${version}`;
export async function purgeExpired(db:D1Database,now=Date.now()){await db.batch([db.prepare('DELETE FROM negotiation_rooms WHERE expires_at <= ?').bind(now),db.prepare('DELETE FROM negotiation_limits WHERE expires_at <= ?').bind(now)]);}
export async function rateLimit(db:D1Database,request:Request,scope:string,limit:number,windowMs:number,capability?:string){
 const now=Date.now(),bucket=Math.floor(now/windowMs),identity=capability??request.headers.get('cf-connecting-ip')??'local-anonymous';
 const key=await digest(`${scope}:${identity}:${bucket}`);
 const row=await db.prepare('INSERT INTO negotiation_limits (key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count').bind(key,(bucket+1)*windowMs).first<{count:number}>();
 if(!row||row.count>limit)throw new RoomError('Please wait before using this negotiation link again.',429);
}
export async function insertRoom(room:NegotiationRoom,initiatorToken:string,counterpartyToken:string){const{db,key}=storage();await purgeExpired(db);await db.prepare('INSERT INTO negotiation_rooms (id, initiator_hash, counterparty_hash, ciphertext, version, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(room.id,await tokenHash(room.id,initiatorToken),await tokenHash(room.id,counterpartyToken),await encryptText(JSON.stringify(room),key,aad(room.id,room.version)),room.version,room.createdAt,room.expiresAt).run();}
export async function loadRoom(id:string,request:Request,write=false){
 const{db,key}=storage();if(!/^[a-f\d-]{36}$/i.test(id))throw new RoomError('Room or link not found.',404);
 const token=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 await rateLimit(db,request,'room-access',180,60000);if(!token)throw new RoomError('Room or link not found.',404);
 const row=await db.prepare('SELECT * FROM negotiation_rooms WHERE id = ?').bind(id).first<Row>();if(!row)throw new RoomError('Room or link not found.',404);
 const provided=await tokenHash(id,token);let party:Party;
 if(constantMatch(provided,row.initiator_hash))party='initiator';else if(constantMatch(provided,row.counterparty_hash))party='counterparty';else throw new RoomError('Room or link not found.',404);
 if(row.expires_at<=Date.now()){await db.prepare('DELETE FROM negotiation_rooms WHERE id = ?').bind(id).run();throw new RoomError('This room expired after 30 days.',410);}
 await rateLimit(db,request,write?'room-write':'room-read',write?30:120,60000,provided);
 await purgeExpired(db);
 const room=JSON.parse(await decryptText(row.ciphertext,key,aad(id,row.version)))as NegotiationRoom;
 if(room.id!==id||room.version!==row.version)throw new RoomError('Room integrity check failed.',503);
 return{db,key,room,party,capability:provided};
}
export async function saveRoom(previous:NegotiationRoom,next:NegotiationRoom){
 const{db,key}=storage(),cipher=await encryptText(JSON.stringify(next),key,aad(next.id,next.version));
 const result=await db.prepare('UPDATE negotiation_rooms SET ciphertext = ?, version = ? WHERE id = ? AND version = ? AND expires_at > ?').bind(cipher,next.version,next.id,previous.version,Date.now()).run();
 if(result.meta.changes!==1)throw new RoomError('The other party changed this room. Refresh and review the latest version.',409);
}
