import {readFileSync,existsSync} from 'node:fs';
// An explicit local .env wins over a stale inherited shell value.
if(existsSync('.env'))for(const line of readFileSync('.env','utf8').split(/\r?\n/)){
  const clean=line.trim();if(!clean||clean.startsWith('#'))continue;const at=clean.indexOf('=');if(at<1)continue;
  const key=clean.slice(0,at).trim();let value=clean.slice(at+1).trim();if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))continue;
  if((value.startsWith('"')&&value.endsWith('"'))||(value.startsWith("'")&&value.endsWith("'")))value=value.slice(1,-1);
  process.env[key]=value;
}
