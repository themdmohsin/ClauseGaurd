import {buildAnalysisRequest} from "../../../shared/prompts/analysis.ts";
import {DEFAULT_MODEL} from '../../../shared/model.ts';
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { requestSchema, modelReportSchema, verifyReport, PROMPT_VERSION } from "@/lib/analysis";
import { runtimeValue } from "@/lib/runtime";
import {completeMessage} from '@/lib/claude-response';
import {AI_SERVER_TIMEOUT_MS} from '../../../shared/request-limits.ts';
// Best-effort per-isolate budget protection. Keep owner-private until distributed limits are added.
const attempts = new Map<string, number[]>();
const busy = new Map<string,number>();
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Please submit the agreement from ClauseGuard." }, 403);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Send a JSON agreement." }, 415);
  const apiKey = runtimeValue("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Live analysis is not configured yet. The site owner needs to add ANTHROPIC_API_KEY as a server secret. Explore the sample report meanwhile." }, 503);
  const reader = request.body?.getReader();
  if (!reader) return json({ error: "The agreement is empty." }, 400);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 500_000) { await reader.cancel(); return json({ error: "This request is too large. Use an agreement under 60,000 characters." }, 413); }
    chunks.push(value);
  }
  let parsed;
  try {
    const data = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length; }
    parsed = requestSchema.safeParse(JSON.parse(new TextDecoder().decode(data)));
  } catch { return json({ error: "The request could not be read. Please try again." }, 400); }
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Check your agreement and consent." }, 400);
  const identity = request.headers.get("oai-authenticated-user-id") ?? "private-owner";
  const now = Date.now();
  if (attempts.size > 500) for (const [key, times] of attempts) if (times.every(t => t < now - 3_600_000)) attempts.delete(key);
  const recent = (attempts.get(identity) ?? []).filter(t => t > now - 3_600_000);
  if (recent.length >= 30 || (busy.get(identity)??0)>=5) return json({ error: "Please wait before another review. Up to 30 passes per hour and five at a time are available on this server." }, 429, { "Retry-After": "60" });
  attempts.set(identity, [...recent, now]); busy.set(identity,(busy.get(identity)??0)+1);
  const model = runtimeValue("ANTHROPIC_MODEL") || DEFAULT_MODEL;
  try {
    const client = new Anthropic({ apiKey, timeout: AI_SERVER_TIMEOUT_MS, maxRetries: 0 });
    const prompt=buildAnalysisRequest({documentText:parsed.data.pages.map(p=>p.text).join("\n\n"),pages:parsed.data.pages,integrity:parsed.data.integrity,context:{agreementType:parsed.data.agreementType,jurisdiction:parsed.data.jurisdiction||"Not specified",perspective:parsed.data.perspective}});
    // Current Messages API rejects temperature; use provider sampling defaults.
    const message = await completeMessage(client,{ model, max_tokens: 10000, system: prompt.system+'\nThe normal AI review must describe contractual wording and practical concerns only. Do not cite statutes, invent statutory thresholds, declare a legal violation or claim enforceability. The separate Bengaluru screening applies its explicitly sourced rules in code; this model does not perform that legal check.',
      messages: [{ role: "user", content: prompt.user }],
      output_config: { format: zodOutputFormat(modelReportSchema) },
    },{signal:request.signal});
    if (message.stop_reason !== "end_turn") return json({ error: "Claude could not complete a reliable report. Try a shorter agreement; no partial report has been shown." }, 502);
    const output = message.content.filter(block => block.type === "text").map(block => block.text).join("");
    const report = modelReportSchema.parse(JSON.parse(output));
    return json({ ...verifyReport(report, parsed.data.pages), mode: "live", model, promptVersion: PROMPT_VERSION });
  } catch (error) {
    // Never log agreement contents, upstream errors, or credentials.
    if (error instanceof Anthropic.AuthenticationError) return json({ error: "Claude rejected the server API key. Ask the site owner to check the key and API access." }, 502);
    if (error instanceof Anthropic.RateLimitError) return json({ error: "Claude's usage limit has been reached. Please try again later." }, 429);
    if (error instanceof Anthropic.APIConnectionTimeoutError) return json({ error: "Claude did not finish within four minutes. Your document is still here. Try Quick review or retry when Claude is less busy." }, 504);
    if (error instanceof Anthropic.APIUserAbortError) return json({error:"The review was cancelled."},499);
    return json({ error: "The analysis could not be completed or verified. Please retry. Your agreement has not been saved by ClauseGuard." }, 502);
  } finally { const count=(busy.get(identity)??1)-1;if(count>0)busy.set(identity,count);else busy.delete(identity); }
}
