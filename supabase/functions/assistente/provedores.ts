// Conversa com cada provedor de IA (Gemini, OpenAI, Anthropic) num formato só. A chave vem do servidor.
import { TOOLS } from "./ferramentas.ts";
export const PADRAO: Record<string, string> = { gemini: "gemini-3.5-flash-lite", anthropic: "claude-sonnet-5-5", openai: "gpt-4.1-mini" };
export type Msg = { role: "user" | "assistant"; text: string };
export type Arq = { nome: string; tipo: string; base64: string };
export type Call = { id: string; nome: string; args: any };
export type Item = { t: "user"; texto: string; arqs?: Arq[] } | { t: "ia"; texto: string; calls: Call[]; raw: any } | { t: "ferr"; res: { id: string; nome: string; r: unknown; erro?: boolean }[] };
export type Passo = { texto: string; calls: Call[]; raw: any };
export class ErroIA extends Error { constructor(m: string, public status = 0) { super(m); } }
const dorme = (ms: number) => new Promise(r => setTimeout(r, ms));

// chamada HTTP com repetição para instabilidade e excesso de pedidos
async function http(nome: string, url: string, headers: Record<string, string>, body: unknown, fim: number): Promise<any> {
  for (let k = 0; ; k++) {
    let st = 0, msg = "";
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(Math.max(1000, Math.min(50e3, fim - Date.now()))) });
      const j = await r.json().catch(() => ({})); if (r.ok) return j; st = r.status; msg = j.error?.message || String(r.status);
    } catch (e) { msg = (e as Error).name === "TimeoutError" ? "demorou demais para responder" : (e as Error).message; }
    if ((st && st !== 429 && st < 500) || k >= 2 || fim - Date.now() < 12e3) throw new ErroIA(nome + ": " + msg, st);
    await dorme(k ? 4000 : 1500);
  }
}
export async function passo(prov: string, chave: string, modelo: string, sistema: string, itens: Item[], ferramentas: boolean, fim: number): Promise<Passo> {
  if (prov === "anthropic") {
    const messages = itens.map(i => i.t === "user" ? { role: "user", content: [...(i.arqs || []).map(a => ({ type: a.tipo === "application/pdf" ? "document" : "image", source: { type: "base64", media_type: a.tipo, data: a.base64 } })), { type: "text", text: i.texto || "…" }] }
      : i.t === "ia" ? { role: "assistant", content: i.raw || [{ type: "text", text: i.texto || "…" }] } : { role: "user", content: i.res.map(x => ({ type: "tool_result", tool_use_id: x.id, content: JSON.stringify(x.r), ...(x.erro ? { is_error: true } : {}) })) });
    const j = await http("Claude", "https://api.anthropic.com/v1/messages", { "x-api-key": chave, "anthropic-version": "2023-06-01" }, { model: modelo, max_tokens: 8000, system: sistema, messages, ...(ferramentas ? { tools: TOOLS.map(t => ({ name: t.name, description: t.description, input_schema: t.parameters })) } : {}) }, fim);
    const b = j.content || []; return { texto: b.filter((x: any) => x.type === "text").map((x: any) => x.text).join("").trim(), calls: b.filter((x: any) => x.type === "tool_use").map((x: any) => ({ id: x.id, nome: x.name, args: x.input })), raw: b.length ? b : null };
  }
  if (prov === "openai") {
    const messages: any[] = [{ role: "system", content: sistema }];
    for (const i of itens) {
      if (i.t === "user") messages.push({ role: "user", content: i.arqs?.length ? [{ type: "text", text: i.texto || "…" }, ...i.arqs.map(a => a.tipo === "application/pdf" ? { type: "file", file: { filename: a.nome || "arquivo.pdf", file_data: `data:${a.tipo};base64,${a.base64}` } } : { type: "image_url", image_url: { url: `data:${a.tipo};base64,${a.base64}` } })] : i.texto || "…" });
      else if (i.t === "ia") messages.push(i.raw || { role: "assistant", content: i.texto || "…" });
      else for (const x of i.res) messages.push({ role: "tool", tool_call_id: x.id, content: JSON.stringify(x.r) });
    }
    const j = await http("OpenAI", "https://api.openai.com/v1/chat/completions", { Authorization: "Bearer " + chave }, { model: modelo, messages, ...(ferramentas ? { tools: TOOLS.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } })) } : {}) }, fim);
    const m = j.choices?.[0]?.message || {}; return { texto: (m.content || "").trim(), calls: (m.tool_calls || []).map((x: any) => ({ id: x.id, nome: x.function.name, args: x.function.arguments })), raw: m.role ? m : null };
  }
  const contents = itens.map(i => i.t === "user" ? { role: "user", parts: [{ text: i.texto || "…" }, ...(i.arqs || []).map(a => ({ inlineData: { mimeType: a.tipo, data: a.base64 } }))] }
    : i.t === "ia" ? i.raw || { role: "model", parts: [{ text: i.texto || "…" }] } : { role: "user", parts: i.res.map(x => ({ functionResponse: { name: x.nome, response: { resultado: x.r } } })) });
  const j = await http("Gemini", `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, { "x-goog-api-key": chave }, { systemInstruction: { parts: [{ text: sistema }] }, contents, ...(ferramentas ? { tools: [{ functionDeclarations: TOOLS.map(t => ({ name: t.name, description: t.description, parameters: t.parameters })) }] } : {}), generationConfig: { temperature: 0.2 } }, fim);
  const c = j.candidates?.[0]?.content, ps = c?.parts || [];
  if (!ps.length && j.promptFeedback?.blockReason) throw new ErroIA("Gemini recusou o pedido (" + j.promptFeedback.blockReason + ")", 400);
  return { texto: ps.filter((p: any) => !p.thought).map((p: any) => p.text || "").join("").trim(), calls: ps.filter((p: any) => p.functionCall).map((p: any, k: number) => ({ id: "g" + k, nome: p.functionCall.name, args: p.functionCall.args || {} })), raw: ps.length ? c : null };
}
export async function testarModelo(prov: string, chave: string, modelo: string) { return (await passo(prov, chave, modelo, "Responda curto.", [{ t: "user", texto: "Responda só: OK" }], false, Date.now() + 40e3)).texto; }
export async function listarModelos(prov: string, chave: string) {
  if (prov === "gemini") {
    const out: { id: string; nome: string }[] = []; let pt = "";
    for (let k = 0; k < 5; k++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200${pt ? "&pageToken=" + pt : ""}`, { headers: { "x-goog-api-key": chave } });
      const j = await r.json(); if (!r.ok) throw new Error("Gemini: " + (j.error?.message || r.status));
      for (const m of j.models || []) if ((m.supportedGenerationMethods || []).includes("generateContent") && /gemini/i.test(m.name) && !/embedding|image|tts|audio|live|robotics/i.test(m.name))
        out.push({ id: m.name.replace(/^models\//, ""), nome: m.displayName || m.name });
      pt = j.nextPageToken; if (!pt) break;
    }
    return out;
  }
  if (prov === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": chave, "anthropic-version": "2023-06-01" } });
    const j = await r.json(); if (!r.ok) throw new Error("Claude: " + (j.error?.message || r.status));
    return (j.data || []).map((m: any) => ({ id: m.id, nome: m.display_name || m.id }));
  }
  const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: "Bearer " + chave } });
  const j = await r.json(); if (!r.ok) throw new Error("OpenAI: " + (j.error?.message || r.status));
  return (j.data || []).map((m: any) => m.id).filter((id: string) => /^(gpt-|o\d|chatgpt)/.test(id) && !/audio|realtime|tts|transcribe|image|search|instruct/.test(id)).sort().reverse().map((id: string) => ({ id, nome: id }));
}

