import Anthropic from '@anthropic-ai/sdk';
import type {Message,MessageCreateParamsNonStreaming} from '@anthropic-ai/sdk/resources/messages';
import {AI_SERVER_TIMEOUT_MS} from '../shared/request-limits.ts';

// Consume the provider stream on the server. Callers still validate the complete
// response before returning JSON; partial reports are never shown as verified.
export async function completeMessage(
  client:Anthropic,
  params:MessageCreateParamsNonStreaming,
  options:{signal?:AbortSignal;timeoutMs?:number}={},
):Promise<Message>{
  const controller=new AbortController();
  let timedOut=false;
  const cancel=()=>controller.abort();
  if(options.signal?.aborted)cancel();
  else options.signal?.addEventListener('abort',cancel,{once:true});
  const timeoutMs=options.timeoutMs??AI_SERVER_TIMEOUT_MS;
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
  try{
    return await client.messages.stream(params,{signal:controller.signal,timeout:timeoutMs}).finalMessage();
  }catch(error){
    if(timedOut)throw new Anthropic.APIConnectionTimeoutError();
    throw error;
  }finally{
    clearTimeout(timer);
    options.signal?.removeEventListener('abort',cancel);
  }
}
