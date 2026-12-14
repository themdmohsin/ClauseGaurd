// Integer micro-USD avoids rounding drift. No retries; unresolved requests keep
// their full reservation because a failed connection may still incur charges.
export type BudgetEntry={id:string;reservedMicros:number;chargedMicros?:number;status:'reserved'|'settled'|'unknown'};
export class PilotBudget{
  entries:BudgetEntry[];
  readonly capMicros:number;
  constructor(capUsd:number,entries:BudgetEntry[]=[]){if(!Number.isFinite(capUsd)||capUsd<=0||capUsd>5)throw new Error('Pilot cap must be greater than zero and at most USD 5.');this.capMicros=Math.floor(capUsd*1e6);this.entries=entries;}
  get accountedMicros(){return this.entries.reduce((sum,e)=>sum+(e.chargedMicros??e.reservedMicros),0);}
  reserve(id:string,text:string,maxOutputTokens:number){
    if(this.entries.some(e=>e.id===id))throw new Error('Request already accounted for; do not repeat unknown charges.');
    // UTF-8 bytes conservatively bound text tokens, plus 4096 framing tokens.
    // Published standard Sonnet 4.6 rates: $3 input / $15 output per MTok.
    const bound=(new TextEncoder().encode(text).length+4096)*3+maxOutputTokens*15;
    if(this.accountedMicros+bound>this.capMicros)return false;
    this.entries.push({id,reservedMicros:bound,status:'reserved'});return true;
  }
  settle(id:string,inputTokens:number,outputTokens:number){
    const entry=this.entries.find(e=>e.id===id);if(!entry)throw new Error('Missing reservation.');
    const actual=Math.ceil(inputTokens*3+outputTokens*15);
    if(actual>entry.reservedMicros)throw new Error('Token charge exceeded conservative reservation; stop the pilot.');
    entry.chargedMicros=actual;entry.status='settled';
  }
  unknown(id:string){const entry=this.entries.find(e=>e.id===id);if(entry)entry.status='unknown';}
  snapshot(){return{capUsd:this.capMicros/1e6,accountedUsd:this.accountedMicros/1e6,actualKnownUsd:this.entries.reduce((s,e)=>s+(e.chargedMicros??0),0)/1e6,entries:this.entries};}
}
