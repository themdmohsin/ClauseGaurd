import{downloadNegotiation}from'@/lib/negotiation/api';
export async function GET(r:Request,c:{params:Promise<{id:string}>}){return downloadNegotiation(r,(await c.params).id);}
