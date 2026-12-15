import{readNegotiation,deleteNegotiation}from'@/lib/negotiation/api';
type Context={params:Promise<{id:string}>};
export async function GET(r:Request,c:Context){return readNegotiation(r,(await c.params).id);}
export async function DELETE(r:Request,c:Context){return deleteNegotiation(r,(await c.params).id);}
