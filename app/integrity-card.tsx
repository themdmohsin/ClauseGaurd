"use client";
import {useRef,useState} from 'react';
import {ShieldCheck,TriangleAlert} from 'lucide-react';
import type {IntegrityReport,HiddenSegment} from '../shared/types.ts';
export const reasonLabels=(s:HiddenSegment)=>s.reasons.map(r=>r==='tiny_font'?`Printed at ${s.minFontSizePt} pt (normal text is 10–12 pt)`:r==='off_page'?'Placed outside the printable page':"Can't be seen on the page (e.g. white or covered text)").join(' · ');
export default function IntegrityCard({report,text}:{report:IntegrityReport;text:string}){
  const [open,setOpen]=useState(false);const viewer=useRef<HTMLDetailsElement>(null);
  const issues=report.segments.length+Number(report.invisibleChars.flagged);const inv=report.invisibleChars;
  const sorted=report.segments.filter(s=>s.span).sort((a,b)=>a.span!.start-b.span!.start);let end=0;
  const parts:React.ReactNode[]=[];
  for(const s of sorted){const span=s.span!;if(span.start<end)continue;parts.push(text.slice(end,span.start));parts.push(<mark className="cg-hidden" id={`seg-${s.id}`} key={s.id}><small>Hidden in original file</small>{text.slice(span.start,span.end)}</mark>);end=span.end;}
  parts.push(text.slice(end));
  function show(id:string){setOpen(true);if(viewer.current)viewer.current.open=true;requestAnimationFrame(()=>{const el=document.getElementById(`seg-${id}`);el?.scrollIntoView({block:'center',behavior:'smooth'});el?.animate([{opacity:.3},{opacity:1}],{duration:800});});}
  return <section className={`integrity-card ${issues?'issues':'clean'}`} aria-label="Document integrity check"><h3>{issues?<TriangleAlert size={19}/>:<ShieldCheck size={19}/>} {issues?`${issues} hidden item(s) found in this file`:'No hidden text found'}</h3><p>{issues?"This text is part of the file, so it may count as part of the agreement, but a person reading the page can't see it.":report.kind==='text'?'Checked the text for hidden characters. Nothing unusual found.':`Checked ${report.pagesChecked} pages and ${report.textItemsChecked} pieces of text. This check runs on your device; nothing is uploaded.`}</p>
    {report.segments.map(s=><div className="integrity-item" key={s.id}><strong>Page {s.page} · {reasonLabels(s)}</strong>{s.looksLikeInstruction&&<span className="badge high">Instruction aimed at AI</span>}<code>{s.text.slice(0,200)}{s.text.length>200?'…':''}</code><button className="text-button" disabled={!s.span} title={!s.span?"Couldn't locate this in the extracted text":undefined} onClick={()=>show(s.id)}>Show in document</button></div>)}
    {inv.flagged&&<div className="integrity-item"><strong>Hidden characters in the text</strong><p>{inv.zeroWidthCount} zero-width, {inv.bidiCount} direction-control, {inv.tagCount} tag characters. They were removed before analysis.</p>{inv.decodedTagMessages.map((m,i)=><p key={i}>They spell out: &quot;{m}&quot;</p>)}</div>}
    {report.scannedPages.length>0&&<p className="muted">Pages {report.scannedPages.join(', ')} are scanned images, so this check doesn&apos;t apply to them.</p>}
    {issues>0&&<details><summary>Why this matters</summary><p>Some documents hide text that people can&apos;t see but software can read. It can be used to slip in extra terms, or to tell AI review tools to ignore problems. ClauseGuard compares what&apos;s in the file with what&apos;s actually visible on each rendered page.</p></details>}
    <details ref={viewer} open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>View extracted text ({text.trim()?text.trim().split(/\s+/).length:0} words)</summary><pre className="integrity-text">{parts}</pre></details>
  </section>;
}
