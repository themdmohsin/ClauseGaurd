import{existsSync,readFileSync,appendFileSync}from'node:fs';import{parseEnv}from'node:util';import{randomBytes}from'node:crypto';
const path='.dev.vars',vars=existsSync(path)?parseEnv(readFileSync(path,'utf8')):{};
if(!vars.NEGOTIATION_ENCRYPTION_KEY){appendFileSync(path,'\nNEGOTIATION_ENCRYPTION_KEY='+randomBytes(32).toString('base64')+'\n');console.log('Created the ignored local negotiation encryption key. Keep it stable for existing rooms.');}else console.log('Kept the existing local negotiation encryption key.');
if(!vars.NEGOTIATION_CLEANUP_TOKEN){appendFileSync(path,'\nNEGOTIATION_CLEANUP_TOKEN='+randomBytes(32).toString('base64url')+'\n');console.log('Created the ignored local cleanup token. Configure it separately on the host for a scheduled purge.');}else console.log('Kept the existing local cleanup token.');
console.log('Next: build, apply drizzle/0000_negotiation.sql to local D1, then restart preview. See docs/NEGOTIATION_SETUP.md.');
