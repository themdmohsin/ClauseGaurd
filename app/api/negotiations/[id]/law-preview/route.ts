import{previewNegotiation}from'@/lib/negotiation/api';
export async function POST(r:Request,c:{params:Promise<{id:string}>}){return previewNegotiation(r,(await c.params).id);}
