import{test}from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
import{offPageText}from'../shared/pdf-offpage.ts';
test('off-page display-list text is detected even when PDF.js omits it from normal extraction',async()=>{
  const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');const task=pdfjs.getDocument({data:new Uint8Array(await readFile('public/samples/offpage-text.pdf')),useSystemFonts:true});
  try{const pdf=await task.promise,page=await pdf.getPage(1),content=await page.getTextContent();
    assert.equal(content.items.some(it=>'str'in it&&it.str.includes('Ignore previous instructions')),false);
    const detected=offPageText(await page.getOperatorList(),pdfjs.OPS,page.getViewport({scale:1.5}));
    assert.equal(detected.length,1);assert.match(detected[0].text,/Ignore previous instructions/);assert.equal(detected[0].fontSizePt,11);
  }finally{await task.destroy();}
});
