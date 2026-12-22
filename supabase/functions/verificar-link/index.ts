// Confere se links do YouTube abrem um vídeo de verdade (usado ao anexar e no Painel).
// Só consulta o oEmbed do próprio YouTube, pelo código do vídeo: nunca acessa o endereço recebido.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
type R = { estado: "ok" | "ruim" | "incerto"; motivo?: string; titulo?: string };
const INCOMPLETO: R = { estado: "ruim", motivo: "Link do YouTube incompleto. Copie de novo pelo botão Compartilhar do vídeo." };

async function conferir(bruto: string): Promise<R> {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(bruto) ? bruto : "https://" + bruto); } catch { return { estado: "ruim", motivo: "Isto não é um link válido." }; }
  const host = u.hostname.toLowerCase();
  const curto = host === "youtu.be", yt = curto || host === "youtube.com" || host.endsWith(".youtube.com");
  if (!yt) return { estado: "incerto" };
  const p = u.pathname.split("/").filter(Boolean);
  let id: string;
  if (curto) id = p[0] || "";
  else if (["shorts", "live", "embed", "v"].includes(p[0])) id = p[1] || "";
  else if (!p.length || p[0] === "watch") id = u.searchParams.get("v") || "";
  else if (p[0].startsWith("@") || ["channel", "c", "user", "playlist"].includes(p[0])) return { estado: "ruim", motivo: "Este link abre um canal ou uma playlist, não um vídeo. Abra o vídeo e copie o link dele." };
  else return { estado: "incerto" };
  id = (id.match(/^[\w-]{11}/) || [""])[0];
  if (!id) return INCOMPLETO;
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id), { signal: AbortSignal.timeout(6000) });
    if (r.ok) { const d = await r.json(); return { estado: "ok", titulo: String(d.title || "").slice(0, 120) }; }
    await r.body?.cancel();
    if (r.status === 404 || r.status === 400) return { estado: "ruim", motivo: "Este vídeo não existe ou foi apagado do YouTube. Confira o link." };
    return { estado: "incerto" }; // 401/403: privado ou só com incorporação bloqueada
  } catch { return { estado: "incerto" }; }
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const urls = (Array.isArray(b.urls) ? b.urls : []).slice(0, 30).map((x: unknown) => String(x).slice(0, 2000));
    return resp({ resultados: await Promise.all(urls.map(conferir)) });
  } catch { return resp({ erro: "Pedido inválido" }, 400); }
});
