import{rentalTermsSchema}from'../../../../shared/rental/terms.ts';
import{evaluateRental}from'../../../../shared/rental/evaluate.ts';
export async function POST(request:Request){
 if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Use ClauseGuard to submit terms.'},{status:403});
 try{
  const reader=request.body?.getReader();if(!reader)throw new Error();const chunks:Uint8Array[]=[];let length=0;
  while(true){const{done,value}=await reader.read();if(done)break;length+=value.length;if(length>300000){await reader.cancel();return Response.json({error:'Terms are too large.'},{status:413});}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const terms=rentalTermsSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));return Response.json(evaluateRental(terms),{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Check the reviewed rental terms.'},{status:400});}
}
