import{actNegotiation}from'@/lib/negotiation/api';
export async function POST(r:Request,c:{params:Promise<{id:string}>}){return actNegotiation(r,(await c.params).id);}
