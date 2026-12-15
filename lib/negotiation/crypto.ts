import{RoomError}from'../../shared/negotiation.ts';
const encoder=new TextEncoder();
function base64(bytes:Uint8Array){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
const bytes=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
export function secretToken(){return base64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');}
export async function digest(text:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
export const tokenHash=(id:string,token:string)=>digest(id+':'+token);
export function constantMatch(a:string,b:string){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
async function key(raw:string){try{const value=bytes(raw);if(value.length!==32)throw new Error();return await crypto.subtle.importKey('raw',value,{name:'AES-GCM'},false,['encrypt','decrypt']);}catch{throw new RoomError('Negotiation encryption is not configured. The owner must set a stable 32-byte encryption key.',503);}}
export async function encryptText(text:string,rawKey:string,aad:string){
 if(encoder.encode(text).length>700000)throw new RoomError('This room has reached its storage limit. Download its history before starting another room.',409);
 const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(aad)},await key(rawKey),encoder.encode(text));return base64(iv)+'.'+base64(new Uint8Array(cipher));
}
export async function decryptText(text:string,rawKey:string,aad:string){try{const [iv,cipher]=text.split('.');return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:encoder.encode(aad)},await key(rawKey),bytes(cipher)));}catch{throw new RoomError('This room could not be opened with the server encryption key.',503);}}
