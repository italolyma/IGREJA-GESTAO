// Link de envio para convidados: quem recebe o link (sem conta no app) anexa arquivos ou links
// na parte do programa para a qual foi convidado. Tudo passa por aqui, com a chave de serviço,
// e só o que o token permite: ver a própria parte e anexar/remover os próprios envios.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const LIMITE = 50 * 1024 * 1024;

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const b = await req.json();
    const token = String(b.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return resp({ erro: "Link inválido" }, 400);
    const { data: c } = await sb.from("convites_envio").select("*").eq("token", token).maybeSingle();
    if (!c || !c.ativo) return resp({ erro: "Este link não está mais ativo. Peça um novo a quem mandou." }, 404);
    const { data: ev } = await sb.from("eventos").select("id,titulo,inicio,fim").eq("id", c.evento_id).single();
    const fim = new Date(ev.fim || ev.inicio).getTime() + 2 * 86400000;
    if (Date.now() > fim) return resp({ erro: "Este evento já passou, o link expirou." }, 410);

    const meusAnexos = async () => {
      const { data } = await sb.from("anexos").select("id,tipo,titulo,url,tamanho,created_at,armazenamento").eq("convite_id", c.id).order("created_at");
      return data || [];
    };
    const base = { evento_id: c.evento_id, item_id: c.item_id, convite_id: c.id, enviado_nome: c.nome || "Convidado" };

    if (b.acao === "ver") {
      let item = null;
      if (c.item_id) {
        const { data } = await sb.from("programa_itens").select("titulo,horario,responsavel_nome,duracao_min").eq("id", c.item_id).maybeSingle();
        item = data;
      }
      return resp({ nome: c.nome, evento: { titulo: ev.titulo, inicio: ev.inicio }, item, anexos: await meusAnexos() });
    }
    if (b.acao === "link") {
      let u = String(b.url || "").trim();
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      try { new URL(u); } catch { return resp({ erro: "Link inválido" }, 400); }
      const yt = /(youtube\.com|youtu\.be)\//i.test(u);
      const titulo = String(b.titulo || "").trim().slice(0, 120) || u.replace(/^https?:\/\//, "").slice(0, 60);
      const { error } = await sb.from("anexos").insert({ ...base, tipo: "link", titulo, url: u.slice(0, 2000), ...(yt ? { formato: b.formato === "audio" ? "audio" : "video", idioma: ["pt", "original", "en", "es"].includes(b.idioma) ? b.idioma : "pt" } : {}) });
      if (error) throw error;
      return resp({ ok: true, anexos: await meusAnexos() });
    }
    if (b.acao === "upload") {
      const tam = Number(b.tamanho || 0);
      if (!tam || tam > LIMITE) return resp({ erro: "Arquivo maior que 50 MB. Mande como link (Google Drive, YouTube…)." }, 400);
      const limpo = String(b.nome || "arquivo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-100);
      const path = `${c.evento_id}/convite-${crypto.randomUUID()}-${limpo}`;
      const { data, error } = await sb.storage.from("anexos").createSignedUploadUrl(path);
      if (error) throw error;
      return resp({ path, token: data.token });
    }
    if (b.acao === "confirmar") {
      const path = String(b.path || "");
      if (!path.startsWith(`${c.evento_id}/convite-`)) return resp({ erro: "Arquivo inválido" }, 400);
      const pasta = path.slice(0, path.lastIndexOf("/")), arq = path.slice(path.lastIndexOf("/") + 1);
      const { data: l } = await sb.storage.from("anexos").list(pasta, { search: arq, limit: 5 });
      const obj = (l || []).find(o => o.name === arq);
      if (!obj) return resp({ erro: "O arquivo não chegou. Tente de novo." }, 400);
      const tam = Number(obj.metadata?.size || b.tamanho || 0);
      if (tam > LIMITE) { await sb.storage.from("anexos").remove([path]); return resp({ erro: "Arquivo maior que 50 MB" }, 400); }
      const titulo = String(b.titulo || b.nome || arq).trim().slice(0, 160);
      const { error } = await sb.from("anexos").insert({ ...base, tipo: "arquivo", titulo, storage_path: path, tamanho: tam });
      if (error) throw error;
      return resp({ ok: true, anexos: await meusAnexos() });
    }
    if (b.acao === "remover") {
      const { data: x } = await sb.from("anexos").select("id,storage_path").eq("id", b.id).eq("convite_id", c.id).maybeSingle();
      if (!x) return resp({ erro: "Não encontrado" }, 404);
      if (x.storage_path) await sb.storage.from("anexos").remove([x.storage_path]);
      await sb.from("anexos").delete().eq("id", x.id);
      return resp({ ok: true, anexos: await meusAnexos() });
    }
    return resp({ erro: "Ação inválida" }, 400);
  } catch (e) {
    return resp({ erro: (e as Error).message || "Erro" }, 500);
  }
});
