import type {HiddenSegment,IntegrityReport,InvisibleCharReport} from '../shared/types.ts';
import {findInjectionSignals,dedupeBySpan} from '../shared/injection.ts';
import {locateQuote} from '../shared/normalize.ts';
import {offPageText} from '../shared/pdf-offpage.ts';
export type PdfIntegrity=Omit<IntegrityReport,'invisibleChars'|'injectionSignals'>;
type Item={page:number;reasons:HiddenSegment['reasons'];fontSizePt:number;text:string;x:number;y:number;h:number};
const luminance=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b;
function noInk(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
  const left=Math.max(0,Math.floor(x)),top=Math.max(0,Math.floor(y));
  const right=Math.min(ctx.canvas.width,Math.ceil(x+w)),bottom=Math.min(ctx.canvas.height,Math.ceil(y+h));
  if((right-left)*(bottom-top)<6)return false;
  const bx=Math.max(0,left-2),by=Math.max(0,top-2),br=Math.min(ctx.canvas.width,right+2),bb=Math.min(ctx.canvas.height,bottom+2);
  const img=ctx.getImageData(bx,by,br-bx,bb-by);const bw=img.width;
  const lum=(xx:number,yy:number)=>{const i=((yy-by)*bw+xx-bx)*4;return luminance(img.data[i],img.data[i+1],img.data[i+2]);};
  const ring:number[]=[];
  for(let yy=by;yy<bb;yy++)for(let xx=bx;xx<br;xx++)if(xx<left||xx>=right||yy<top||yy>=bottom)ring.push(lum(xx,yy));
  ring.sort((a,b)=>a-b);const bg=ring.length?ring[Math.floor(ring.length/2)]:255;
  let count=0,ink=0;const stride=Math.max(1,Math.ceil(Math.sqrt((right-left)*(bottom-top)/4000)));
  for(let yy=top;yy<bottom;yy+=stride)for(let xx=left;xx<right;xx+=stride){count++;if(Math.abs(lum(xx,yy)-bg)>40)ink++;}
  return count>0&&ink/count<.01;
}
export async function scanPdf(buffer:ArrayBuffer,onProgress:(page:number,total:number)=>void):Promise<PdfIntegrity>{
  const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker-6.5.438.min.mjs';
  const task=pdfjs.getDocument({data:buffer.slice(0),useSystemFonts:true});const pdf=await task.promise;
  const items:Item[]=[],scannedPages:number[]=[];let textItemsChecked=0;const total=Math.min(pdf.numPages,60);
  try{
    for(let pageNo=1;pageNo<=total;pageNo++){
      const page=await pdf.getPage(pageNo);const base=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:Math.min(1.5,Math.sqrt(6_000_000/(base.width*base.height)))});
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      try{
        const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Your browser could not check this PDF.');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        await page.render({canvas,canvasContext:ctx,viewport,background:'white'}).promise;
        const content=await page.getTextContent();const chars=content.items.reduce((n,it)=>n+('str'in it?it.str.replace(/\s/g,'').length:0),0);
        const ops=await page.getOperatorList();const image=ops.fnArray.some(op=>[pdfjs.OPS.paintImageXObject,pdfjs.OPS.paintInlineImageXObject].includes(op));
        const offpage=offPageText(ops,pdfjs.OPS,viewport);textItemsChecked+=offpage.length;
        for(const it of offpage)items.push({...it,page:pageNo,reasons:['off_page']});
        const modes=ops.fnArray.flatMap((op,i)=>op===pdfjs.OPS.setTextRenderingMode?[ops.argsArray[i][0]]:[]);
        // Invisible OCR text aligned over a scanned image is an accessibility layer.
        if(chars<20||(image&&modes.length>0&&modes.every(m=>m===3))){scannedPages.push(pageNo);continue;}
        for(const item of content.items){
          if(!('str'in item)||item.str.replace(/\s/g,'').length<2)continue;textItemsChecked++;
          const fontSizePt=Math.hypot(item.transform[2],item.transform[3]);const tx=pdfjs.Util.transform(viewport.transform,item.transform);
          const h=Math.hypot(tx[2],tx[3]),w=item.width*viewport.scale,x=tx[4],y=tx[5]-h;
          const rotated=Math.abs(item.transform[1])>.01||Math.abs(item.transform[2])>.01;
          const reasons:HiddenSegment['reasons']=[];
          if(fontSizePt<4)reasons.push('tiny_font');
          if(x+w<=0||y+h<=0||x>=canvas.width||y>=canvas.height)reasons.push('off_page');
          else if(!rotated&&noInk(ctx,x,y,w,h))reasons.push('not_visible');
          if(reasons.length&&!items.some(it=>it.page===pageNo&&it.text===item.str&&it.reasons.includes('off_page')))items.push({page:pageNo,reasons,fontSizePt,text:item.str,x,y,h});
        }
      }finally{canvas.width=0;canvas.height=0;page.cleanup();onProgress(pageNo,total);await new Promise(r=>setTimeout(r,0));}
    }
    const groups:(Item&{parts:string[];minFontSizePt:number})[]=[];
    for(const it of items.sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x)){
      const prev=groups.at(-1);
      if(prev&&prev.page===it.page&&it.reasons.some(r=>prev.reasons.includes(r))&&Math.abs(it.y-prev.y)<=2*Math.max(it.h,prev.h)){
        prev.parts.push(it.text);prev.reasons=[...new Set([...prev.reasons,...it.reasons])];prev.minFontSizePt=Math.min(prev.minFontSizePt,it.fontSizePt);prev.y=it.y;prev.h=it.h;
      }else groups.push({...it,parts:[it.text],minFontSizePt:it.fontSizePt});
    }
    const segments:HiddenSegment[]=groups.filter(g=>g.parts.join(' ').replace(/\s/g,'').length>=3).map((g,i)=>{
      const text=g.parts.join(' '),looksLikeInstruction=findInjectionSignals(text).length>0;
      return {id:`H${i+1}`,page:g.page,reasons:g.reasons,text,minFontSizePt:Math.round(g.minFontSizePt*10)/10,looksLikeInstruction,level:looksLikeInstruction||text.split(/\s+/).length>=8?'high':'medium',span:null};
    });
    return {kind:'pdf',pagesChecked:total,textItemsChecked,scannedPages,segments};
  }finally{await task.destroy();}
}
export function buildIntegrityReport(kind:'pdf'|'text',pdfPart:PdfIntegrity|null,sanitizedText:string,invisibleReport:InvisibleCharReport):IntegrityReport{
  const segments=(pdfPart?.segments??[]).map(s=>({...s,span:locateQuote(sanitizedText,s.text)}));
  const injectionSignals=dedupeBySpan([...findInjectionSignals(sanitizedText),...segments.filter(s=>s.looksLikeInstruction).map(s=>({source:'hidden_text' as const,name:s.id,snippet:s.text,span:s.span}))]);
  return {kind,pagesChecked:pdfPart?.pagesChecked??0,textItemsChecked:pdfPart?.textItemsChecked??0,scannedPages:pdfPart?.scannedPages??[],segments,invisibleChars:invisibleReport,injectionSignals};
}
