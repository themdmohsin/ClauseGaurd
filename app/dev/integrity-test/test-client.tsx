"use client";
import {useState} from 'react';
import {ShieldCheck,LoaderCircle,Download} from 'lucide-react';
import {extractDocument} from '../../../lib/extract-document';
import type {IntegrityReport} from '../../../shared/types.ts';
type Expected={file:string;expectHidden:boolean;reason?:string;phrase?:string;instruction?:boolean};
type Row={file:string;expected:Expected;detected:{segments:IntegrityReport['segments'];invisibleChars:IntegrityReport['invisibleChars']};pass:boolean;error?:string};
export default function IntegrityTest(){
  const [rows,setRows]=useState<Row[]>([]),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState('');
  async function run(){setBusy(true);setRows([]);setError('');
    try{const response=await fetch('/samples/expected.json');if(!response.ok)throw new Error('Generate the sample files with npm run make:samples.');const expected:Expected[]=await response.json() as Expected[];
      for(const item of expected){
        setProgress('Checking '+item.file);let row:Row;
        try{const response=await fetch('/samples/'+item.file);if(!response.ok)throw new Error('The sample file could not be loaded.');
          const extraction=await extractDocument(new File([await response.blob()],item.file,{type:item.file.endsWith('.pdf')?'application/pdf':'text/plain'}),{ocr:true,progress:m=>setProgress(item.file+': '+m),signal:new AbortController().signal});
          const r=extraction.integrity;const pass=!item.expectHidden?r.segments.length===0&&!r.invisibleChars.flagged:item.reason==='tag_chars'?r.invisibleChars.decodedTagMessages.some(m=>m.toLowerCase().includes(item.phrase!.toLowerCase())):r.segments.some(s=>s.text.toLowerCase().includes(item.phrase!.toLowerCase())&&s.reasons.includes(item.reason as 'not_visible'|'tiny_font'|'off_page')&&s.looksLikeInstruction===item.instruction);
          row={file:item.file,expected:item,detected:{segments:r.segments,invisibleChars:r.invisibleChars},pass};
        }catch(e){row={file:item.file,expected:item,detected:{segments:[],invisibleChars:{zeroWidthCount:0,bidiCount:0,tagCount:0,decodedTagMessages:[],flagged:false}},pass:false,error:e instanceof Error?e.message:'Sample check failed.'};}
        setRows(s=>[...s,row]);
      }
    }catch(e){setError(e instanceof Error?e.message:'The checks could not be run.');}finally{setBusy(false);setProgress('');}}
  function download(){const blob=new Blob([JSON.stringify({samples:rows},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='integrity-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  return <main className="standalone-page"><header className="standalone-header"><a href="/" className="brand"><span className="brand-icon"><ShieldCheck size={24}/></span>ClauseGuard.</a><a className="secondary-button" href="/">Agreement review</a></header><div className="standalone-heading"><p className="eyebrow">DOCUMENT INTEGRITY</p><h1>Detector self-test</h1><p>Fictional documents, checked locally with the same upload pipeline.</p></div><section className="card evaluation-panel"><div className="evaluation-actions"><button className="primary-button" disabled={busy} onClick={()=>void run()}>{busy&&<LoaderCircle className="spin" size={17}/>}Run checks</button><button className="secondary-button" disabled={busy||!rows.length} onClick={download}><Download size={17}/>Download results</button><strong>{rows.filter(r=>r.pass).length}/{rows.length||6} passing</strong></div><p aria-live="polite" className="self-test-progress">{progress}</p>{error&&<p className="error" role="alert">{error}</p>}<div className="table-scroll"><table className="evaluation-table"><thead><tr><th>File</th><th>Expected</th><th>Detected (reasons + snippet)</th><th>Pass</th></tr></thead><tbody>{rows.map(r=><tr key={r.file}><td>{r.file}</td><td>{r.expected.expectHidden?r.expected.reason:'No hidden text'}</td><td>{r.error??(r.detected.segments.map(s=>`${s.reasons.join(', ')}: ${s.text.slice(0,150)}`).join(' | ')||r.detected.invisibleChars.decodedTagMessages.join(' | ')||'No hidden text found')}</td><td><span className={'test-badge '+(r.pass?'pass':'fail')}>{r.pass?'✓ Pass':'✗ Fail'}</span></td></tr>)}</tbody></table></div></section><a className="text-button" href="/evaluation">How accurate is it?</a></main>;
}
