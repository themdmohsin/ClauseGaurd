// Test-only D1 adapter over real SQLite. Never imported by application code.
import{DatabaseSync}from'node:sqlite';
export function sqliteD1(){
 const database=new DatabaseSync(':memory:');
 class Statement{
  constructor(private sql:string,private values:unknown[]=[]){ }
  bind(...values:unknown[]){return new Statement(this.sql,values);}
  syncRun(){const result=database.prepare(this.sql).run(...this.values as (string|number|null)[]);return{success:true,results:[],meta:{changes:Number(result.changes)}};}
  async run(){return this.syncRun();}
  async first(column?:string){const row=database.prepare(this.sql).get(...this.values as (string|number|null)[])as Record<string,unknown>|undefined;return row?column?row[column]:row:null;}
  async all(){return{success:true,results:database.prepare(this.sql).all(...this.values as (string|number|null)[]),meta:{changes:0}};}
 }
 return{database,db:{prepare:(sql:string)=>new Statement(sql),batch:async(statements:Statement[])=>{database.exec('BEGIN');try{const result=statements.map(s=>s.syncRun());database.exec('COMMIT');return result;}catch(e){database.exec('ROLLBACK');throw e;}}}as unknown as D1Database};
}
