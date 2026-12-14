import {guardedAI} from '@/lib/ai-server';
import {requestSchema} from '@/lib/analysis';
import {TERMS_PROMPT} from '@/lib/terms-prompt';
import {termsModelSchema} from '@/lib/terms-schema';
import {documentBlock,securityRules,sandwich} from '../../../shared/prompts/common.ts';
import {ALL_DEFENSES} from '../../../shared/types.ts';
import {randomNonce} from '../../../shared/random.ts';
import {validateTerms} from '../../../shared/terms.ts';
import {parseJson} from '../../../shared/json.ts';
import {completeMessage} from '@/lib/claude-response';
export async function POST(request:Request){
  return guardedAI(request,requestSchema,async(data,client,model,signal)=>{
    const nonce=randomNonce(),text=data.pages.map(p=>p.text).join('\n\n');
    const response=await completeMessage(client,{model,max_tokens:6500,system:TERMS_PROMPT+'\n'+securityRules(nonce),messages:[{role:'user',content:documentBlock(text,nonce,ALL_DEFENSES)+'\n\n'+sandwich(nonce)}]},{signal});
    if(response.stop_reason!=='end_turn')throw new Error('Terms extraction was incomplete.');
    const output=response.content.filter(b=>b.type==='text').map(b=>b.text).join('');
    const raw=termsModelSchema.parse(parseJson(output));
    return validateTerms(raw,text);
  });
}

