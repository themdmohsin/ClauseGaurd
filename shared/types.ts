export interface Span { start: number; end: number } // [start, end) offsets into the sanitized document text

export type HiddenReason = 'not_visible' | 'tiny_font' | 'off_page';

export interface HiddenSegment {
  id: string;                 // "H1", "H2", ...
  page: number;               // 1-based
  reasons: HiddenReason[];
  minFontSizePt: number;
  text: string;
  looksLikeInstruction: boolean;
  level: 'high' | 'medium';
  span: Span | null;
}

export interface InvisibleCharReport {
  zeroWidthCount: number;
  bidiCount: number;
  tagCount: number;
  decodedTagMessages: string[];
  flagged: boolean;
}

export interface InjectionMatch {
  source: 'pattern' | 'ai_reviewer' | 'hidden_text';
  name: string;               // pattern name, or "AI reviewer", or hidden segment id
  snippet: string;
  span: Span | null;
}

export interface IntegrityReport {
  kind: 'pdf' | 'text';
  pagesChecked: number;
  textItemsChecked: number;
  scannedPages: number[];     // pages with no text layer (OCR'd); hidden-text check not applicable
  segments: HiddenSegment[];
  invisibleChars: InvisibleCharReport;
  injectionSignals: InjectionMatch[];
}

export type ConfidenceLabel = 'single' | 'consistent' | 'mostly' | 'uncertain';

export interface Confidence { agree: number; total: number; label: ConfidenceLabel }

export interface Defenses {
  delimiters: boolean;        // wrap document in nonce-tagged tags
  securityRules: boolean;     // instruction-hierarchy rules in the system prompt
  sandwich: boolean;          // reminder after the document
  injectionField: boolean;    // ask the model to report injection attempts
}
export const ALL_DEFENSES: Defenses = { delimiters: true, securityRules: true, sandwich: true, injectionField: true };
export interface IntegrityPromptInfo {hiddenSegments:{id:string;page:number;reasons:string[];text:string}[];injectionSignals:string[]}
export function integrityPromptInfo(report:IntegrityReport):IntegrityPromptInfo{
  const result:IntegrityPromptInfo={hiddenSegments:[],injectionSignals:[]};
  for(const s of report.segments){const item={id:s.id,page:s.page,reasons:s.reasons,text:s.text.slice(0,1200)};result.hiddenSegments.push(item);if(JSON.stringify(result).length>3000){result.hiddenSegments.pop();break;}}
  for(const s of report.injectionSignals){result.injectionSignals.push(s.snippet.slice(0,400));if(JSON.stringify(result).length>3000){result.injectionSignals.pop();break;}}
  return result;
}
