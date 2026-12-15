import{guardedAI}from'@/lib/ai-server';
import{requestSchema}from'@/lib/analysis';
import{extractRental}from'@/lib/rental-extraction';
export async function POST(request:Request){return guardedAI(request,requestSchema,(data,client,model,signal)=>extractRental(client,model,data.pages,signal));}
