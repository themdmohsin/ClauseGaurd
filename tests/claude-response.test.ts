import{test}from'node:test';
import assert from'node:assert/strict';
import Anthropic from'@anthropic-ai/sdk';
import{completeMessage}from'../lib/claude-response.ts';
import{providerStream}from'./support/provider-stream.ts';
import{AI_BROWSER_TIMEOUT_MS,AI_SERVER_TIMEOUT_MS}from'../shared/request-limits.ts';

const params={model:'claude-sonnet-4-6',max_tokens:100,messages:[{role:'user' as const,content:'Test only; no network.'}]};
test('provider stream chunks are collected before a complete message is returned',async()=>{
  const client=new Anthropic({apiKey:'fixture',maxRetries:0,fetch:async()=>providerStream({answer:'Complete answer'})});
  const result=await completeMessage(client,params);
  assert.equal(result.stop_reason,'end_turn');
  assert.deepEqual(result.content,[{type:'text',text:'{"answer":"Complete answer"}'}]);
  assert.equal(AI_SERVER_TIMEOUT_MS,240000);assert.ok(AI_BROWSER_TIMEOUT_MS>AI_SERVER_TIMEOUT_MS);
});
function pendingProvider(){
  let upstreamAborted=false,start!:()=>void;
  const started=new Promise<void>(resolve=>{start=resolve;});
  const client=new Anthropic({apiKey:'fixture',maxRetries:0,fetch:async(_input,init)=>new Promise<Response>((_resolve,reject)=>{
    const signal=init?.signal;
    const abort=()=>{upstreamAborted=true;reject(new DOMException('Aborted','AbortError'));};
    if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
    start();
  })});
  return{client,started,wasAborted:()=>upstreamAborted};
}
test('server deadline stops the upstream request and returns a timeout error',async()=>{
  const provider=pendingProvider();
  await assert.rejects(completeMessage(provider.client,params,{timeoutMs:40}),Anthropic.APIConnectionTimeoutError);
  assert.equal(provider.wasAborted(),true);
});
test('browser cancellation stops the upstream request without being mislabeled a timeout',async()=>{
  const provider=pendingProvider(),controller=new AbortController();
  const result=completeMessage(provider.client,params,{signal:controller.signal});
  const rejected=assert.rejects(result,Anthropic.APIUserAbortError);
  await provider.started;controller.abort();await rejected;
  assert.equal(provider.wasAborted(),true);
});
