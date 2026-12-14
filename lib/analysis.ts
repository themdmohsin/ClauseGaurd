import { z } from "zod/v4";
import { locateQuote as locateShared } from "../shared/normalize.ts";
import {scanInvisibleChars} from '../shared/invisible.ts';
export {BASE_ANALYSIS_PROMPT as SYSTEM_PROMPT} from '../shared/prompts/base.ts';
export const MAX_CHARACTERS = 60_000;
export const MAX_PAGES = 30;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const PROMPT_VERSION = "clauseguard-v1.1";
export const pageSchema = z.object({ number: z.number().int().positive(), text: z.string().max(MAX_CHARACTERS).transform(text=>scanInvisibleChars(text).sanitized) });
export const requestSchema = z.object({
  pages: z.array(pageSchema).min(1).max(MAX_PAGES),
  documentName: z.string().trim().min(1).max(180),
  agreementType: z.enum(["Auto-detect", "Rental", "Freelance", "Employment", "Service"]),
  jurisdiction: z.string().trim().max(100),
  perspective: z.enum(["Individual signing", "Tenant", "Freelancer", "Employee", "Customer"]),
  consent: z.literal(true),
  // Accept older clients, but never forward this removed provider option.
  temperature:z.number().transform(n=>Math.max(0,Math.min(1,n))).optional(),
  integrity:z.object({hiddenSegments:z.array(z.object({id:z.string().max(20),page:z.number().int().positive(),reasons:z.array(z.string().max(40)).max(3),text:z.string().max(1200)})).max(30),injectionSignals:z.array(z.string().max(400)).max(30)}).refine(v=>JSON.stringify(v).length<=3000,'The integrity report is too large.').optional(),
}).superRefine((value, ctx) => {
  const length = value.pages.reduce((total, page) => total + page.text.length, 0);
  if (length < 100 || length > MAX_CHARACTERS) ctx.addIssue({ code: "custom", message: "Use between 100 and 60,000 characters.", path: ["pages"] });
  if (new Set(value.pages.map(p => p.number)).size !== value.pages.length) ctx.addIssue({ code: "custom", message: "Page numbers must be unique.", path: ["pages"] });
});
export const findingSchema = z.object({
  title: z.string().min(1).max(150), severity: z.enum(["high", "medium", "low"]),
  category: z.string().min(1).max(100), quote: z.string().min(15).max(2000), page: z.number().int().positive(),
  explanation: z.string().min(1).max(1800), implication: z.string().min(1).max(1800), question: z.string().min(1).max(700),
  span: z.object({start:z.number().int().nonnegative(),end:z.number().int().nonnegative()}).nullable().optional(),
  source:z.enum(["ai","integrity_scan"]).optional(),
  confidence:z.object({agree:z.number().int().positive(),total:z.number().int().positive(),label:z.enum(["single","consistent","mostly","uncertain"])}).optional(),
});
export const reportSchema = z.object({
  documentType: z.string().min(1).max(150), summary: z.string().min(1).max(2500),
  obligations: z.array(z.string().max(600)).max(12), findings: z.array(findingSchema).max(20),
  missingInformation: z.array(z.string().max(600)).max(10), limitations: z.array(z.string().max(600)).max(10),
  injection_attempts:z.array(z.object({quote:z.string().min(8).max(2000),why:z.string().min(1).max(700)})).max(30).optional().default([]),
});
export type Page = z.infer<typeof pageSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type Report = z.infer<typeof reportSchema>;
export type AnalysisRequest = z.infer<typeof requestSchema>;
export type InjectionAttempt={quote:string;why:string;span:{start:number;end:number}};
export type AnalysisResult = { report: Omit<Report,'injection_attempts'> & {injection_attempts?:Report['injection_attempts']}; mode: "demo" | "live"; model: string; promptVersion: string; warnings: string[];injectionAttempts?:InjectionAttempt[];reviewPasses?:number;requestedPasses?:number };
export const resultSchema = z.object({ report: reportSchema, mode: z.enum(["demo", "live"]), model: z.string(), promptVersion: z.string(), warnings: z.array(z.string()),injectionAttempts:z.array(z.object({quote:z.string(),why:z.string(),span:z.object({start:z.number(),end:z.number()})})).optional().default([]) });
export const modelReportSchema=reportSchema.extend({findings:z.array(findingSchema.omit({source:true,confidence:true,span:true})).max(20)});
export function attentionLevel(findings: Finding[]) {
  if (findings.some(f => f.severity === "high")) return "High";
  if (findings.some(f => f.severity === "medium")) return "Medium";
  return findings.length ? "Low" : "No flags";
}
export function locateQuote(text: string, quote: string): [number, number] | null {
  const range=locateShared(text,quote);
  return range?[range.start,range.end]:null;
}
export function verifyReport(report: Omit<Report,'injection_attempts'> & {injection_attempts?:Report['injection_attempts']}, pages: Page[]) {
  const warnings: string[] = [];
  const findings = report.findings.filter(finding => {
    const page = pages.find(p => p.number === finding.page);
    const range=page?locateShared(page.text,finding.quote):null;
    if(page&&range){const offset=pages.slice(0,pages.indexOf(page)).reduce((n,p)=>n+p.text.length+2,0);finding.span={start:offset+range.start,end:offset+range.end};finding.source='ai';delete finding.confidence;return true;}
    warnings.push(`A finding ("${finding.title}") was omitted because its quotation could not be verified on the cited page. Review the original agreement.`);
    return false;
  });
  const text=pages.map(p=>p.text).join('\n\n');
  const injectionAttempts=(report.injection_attempts??[]).flatMap(a=>{const span=locateShared(text,a.quote);return span?[{...a,span}]:[];});
  return { report: { ...report, findings,injection_attempts:injectionAttempts.map(({quote,why})=>({quote,why})) }, warnings,injectionAttempts };
}

