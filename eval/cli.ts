export function argumentsFor(argv=process.argv.slice(2)){
  const arg=(prefix:string)=>argv.find(a=>a.startsWith(prefix))?.slice(prefix.length);
  const n=arg('--n=');if(n&&(!/^\d+$/.test(n)||Number(n)<1||Number(n)>100))throw new Error('--n must be an integer from 1 to 100.');
  return {n:n?Number(n):undefined,yes:argv.includes('--yes'),dry:argv.includes('--dry-run'),variants:arg('--variants=')?.split(',').filter(Boolean)};
}
export function printPlan(name:string,calls:number,charsPerCall:number,inputPrice:number,outputPrice:number){
  const input=Math.ceil(calls*charsPerCall/3.5),output=calls*800,cost=input/1e6*inputPrice+output/1e6*outputPrice;
  console.table([{test:name,calls,inputTokensEstimate:input,outputTokensEstimate:output,estimatedUsd:cost.toFixed(2)}]);
  console.log('Planning estimate only (chars / 3.5 and ~800 output tokens/call); real usage and retries may differ. No API call without --yes; --dry-run always prevents calls.');
  return {calls,input,output,cost};
}
