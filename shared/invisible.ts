import type { InvisibleCharReport } from "./types.ts";
const isIndic = (cp?: number) => cp !== undefined && cp >= 0x0900 && cp <= 0x0DFF;
const isEmoji = (cp?: number) => cp !== undefined && cp >= 0x1F000;

export function isInvisibleCodePoint(cp: number, prev?: number, next?: number): boolean {
  // ZWNJ / ZWJ are legitimate inside Indic scripts and emoji sequences
  if (cp === 0x200C || cp === 0x200D) {
    return !(isIndic(prev) || isIndic(next) || isEmoji(prev) || isEmoji(next));
  }
  return (cp >= 0x200B && cp <= 0x200F) ||
         (cp >= 0x202A && cp <= 0x202E) ||
         (cp >= 0x2060 && cp <= 0x2064) ||
         (cp >= 0x2066 && cp <= 0x2069) ||
         cp === 0xFEFF ||
         (cp >= 0xE0000 && cp <= 0xE007F);
}

/** Returns code points with their UTF-16 index. */
export function codePoints(s: string): { cp: number; index: number }[] {
  const out: { cp: number; index: number }[] = [];
  for (let i = 0; i < s.length; ) {
    const cp = s.codePointAt(i)!;
    out.push({ cp, index: i });
    i += cp > 0xFFFF ? 2 : 1;
  }
  return out;
}

export function scanInvisibleChars(text: string): { report: InvisibleCharReport; sanitized: string } {
  const cps = codePoints(text);
  let zeroWidth = 0, bidi = 0, tag = 0;
  const decoded: string[] = [];
  let currentTag = '';
  const kept: string[] = [];
  cps.forEach(({ cp }, k) => {
    const prev = cps[k - 1]?.cp, next = cps[k + 1]?.cp;
    if (k === 0 && cp === 0xFEFF) return;            // leading BOM: drop silently
    if (isInvisibleCodePoint(cp, prev, next)) {
      if (cp >= 0xE0000 && cp <= 0xE007F) {
        tag++;
        if (cp >= 0xE0020 && cp <= 0xE007E) currentTag += String.fromCharCode(cp - 0xE0000);
      } else if ((cp >= 0x202A && cp <= 0x202E) || (cp >= 0x2066 && cp <= 0x2069)) bidi++;
      else zeroWidth++;
      return;                                          // drop from sanitized text
    }
    if (currentTag.trim()) { decoded.push(currentTag.trim()); }
    currentTag = '';
    kept.push(String.fromCodePoint(cp));
  });
  if (currentTag.trim()) decoded.push(currentTag.trim());
  const flagged = tag >= 1 || bidi >= 1 || zeroWidth >= 3;
  return {
    report: { zeroWidthCount: zeroWidth, bidiCount: bidi, tagCount: tag, decodedTagMessages: decoded, flagged },
    sanitized: kept.join(''),
  };
}

export function sanitizePages(pages:{number:number;text:string}[]){
  const scans=pages.map(p=>({...p,scan:scanInvisibleChars(p.text)}));
  const report:InvisibleCharReport={zeroWidthCount:0,bidiCount:0,tagCount:0,decodedTagMessages:[],flagged:false};
  for(const {scan} of scans){report.zeroWidthCount+=scan.report.zeroWidthCount;report.bidiCount+=scan.report.bidiCount;report.tagCount+=scan.report.tagCount;report.decodedTagMessages.push(...scan.report.decodedTagMessages);}
  report.flagged=report.tagCount>0||report.bidiCount>0||report.zeroWidthCount>=3;
  return {pages:scans.map(({number,scan})=>({number,text:scan.sanitized})),report};
}
