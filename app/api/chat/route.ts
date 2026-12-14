import {guardedAI,structuredAnswer} from '@/lib/ai-server';
import {buildChatRequest,chatAnswerSchema,chatRequestSchema,verifyCitations} from '@/lib/collaboration';
export async function POST(request:Request){
  return guardedAI(request,chatRequestSchema,async(data,client,model,signal)=>{
    const prompt=buildChatRequest(data.agreement.pages,{documentVersion:data.documentVersion,context:{role:data.agreement.perspective,jurisdiction:data.agreement.jurisdiction,type:data.agreement.agreementType},history:data.history,question:data.question});
    const answer=await structuredAnswer(client,model,chatAnswerSchema,prompt.system,prompt.user,4000,signal);
    return verifyCitations(answer,data.agreement.pages);
  });
}
