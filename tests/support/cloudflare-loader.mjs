// Node-only integration harness. Never imported by the application or Worker.
export async function resolve(specifier,context,next){
  if(specifier==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__clauseGuardTestEnv??{ANTHROPIC_API_KEY:"fixture-local-only",ANTHROPIC_MODEL:"claude-sonnet-4-6"}',shortCircuit:true};
  return next(specifier,context);
}
