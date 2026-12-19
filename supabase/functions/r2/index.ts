// Arquivos grandes no Cloudflare R2. O navegador nunca vê a chave: esta função gera links
// assinados de envio (PUT) e de download (GET) válidos por pouco tempo.
// Quem pode: pessoa logada (mesmas regras dos anexos) ou convidado com link (token do convite).
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const LIMITE = 150 * 1024 * 1024;
const limpo = (n: string) => String(n || "arquivo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-100);

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: seg } = await adm.from("config_segredos").select("chave,valor").in("chave", ["r2_conta", "r2_chave", "r2_segredo", "r2_bucket"]);
    const C = Object.fromEntries((seg || []).map((x: any) => [x.chave, x.valor]));
    if (!C.r2_conta || !C.r2_chave || !C.r2_segredo || !C.r2_bucket) return resp({ erro: "O armazenamento de arquivos grandes (R2) ainda não foi configurado. Peça ao administrador (Perfil → Arquivos grandes)." }, 400);
    const r2 = new AwsClient({ accessKeyId: C.r2_chave, secretAccessKey: C.r2_segredo, service: "s3", region: "auto" });
    const base = `https://${C.r2_conta}.r2.cloudflarestorage.com/${C.r2_bucket}`;
    const objUrl = (k: string) => base + "/" + k.split("/").map(encodeURIComponent).join("/");
    const assinar = async (k: string, metodo: string, segundos: number, extra = "") => (await r2.sign(objUrl(k) + `?X-Amz-Expires=${segundos}` + extra, { method: metodo, aws: { signQuery: true } })).url;

    const b = await req.json();
    // quem está pedindo: convidado (token) ou pessoa logada
    let convite: any = null, sbU: any = null, uid: string | null = null;
    if (b.convite) {
      const { data } = await adm.from("convites_envio").select("*").eq("token", String(b.convite)).eq("ativo", true).maybeSingle();
      if (!data) return resp({ erro: "Link de envio inválido" }, 403); convite = data;
    } else {
      sbU = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
      const { data: u } = await sbU.auth.getUser(); if (!u?.user) return resp({ erro: "Entre no app primeiro" }, 401); uid = u.user.id;
    }

    if (b.acao === "configurar") { // admin: libera o site para enviar direto ao R2 (CORS do bucket)
      const { data: a } = await sbU.rpc("is_admin"); if (!a) return resp({ erro: "Só o administrador" }, 403);
      const xml = `<CORSConfiguration><CORSRule><AllowedOrigin>*</AllowedOrigin><AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule></CORSConfiguration>`;
      const md5 = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("MD5", new TextEncoder().encode(xml)).catch(() => new ArrayBuffer(0)))));
      // tenta configurar o CORS (só funciona com chave de administrador; com chave de objetos, ele é feito no painel)
      const r = await r2.fetch(base + "?cors", { method: "PUT", body: xml, headers: { "Content-Type": "application/xml", ...(md5 ? { "Content-MD5": md5 } : {}) } });
      // teste de verdade: grava, confere e apaga um arquivo pequeno
      const k = "_teste/ping-" + crypto.randomUUID() + ".txt";
      const w = await r2.fetch(objUrl(k), { method: "PUT", body: "ok", headers: { "Content-Type": "text/plain" } });
      if (!w.ok) return resp({ erro: "A chave não conseguiu gravar no bucket (" + w.status + "). Confira se a permissão é Object Read & Write e o bucket é " + C.r2_bucket + "." }, 400);
      const h = await r2.fetch(objUrl(k), { method: "HEAD" }); await r2.fetch(objUrl(k), { method: "DELETE" });
      if (!h.ok) return resp({ erro: "Gravou mas não conseguiu ler (" + h.status + ")" }, 400);
      return resp({ ok: true, cors: r.ok ? "automatico" : "painel" });

    }
    if (b.acao === "upload") {
      const tam = Number(b.tamanho || 0);
      if (!tam || tam > LIMITE) return resp({ erro: "Arquivo maior que 150 MB. Mande como link (YouTube, Google Drive)." }, 400);
      const evento_id = convite ? convite.evento_id : String(b.evento_id || "");
      if (!convite) { const { data: ev } = await sbU.from("eventos").select("id").eq("id", evento_id).maybeSingle(); if (!ev) return resp({ erro: "Evento não encontrado" }, 404); }
      const chave = `${evento_id}/${convite ? "convite-" : ""}${crypto.randomUUID()}-${limpo(b.nome)}`;
      return resp({ chave, url: await assinar(chave, "PUT", 3600) });
    }
    if (b.acao === "confirmar") {
      const chave = String(b.chave || "");
      const evento_id = convite ? convite.evento_id : String(b.evento_id || "");
      if (!chave.startsWith(evento_id + "/") || (convite && !chave.startsWith(evento_id + "/convite-"))) return resp({ erro: "Arquivo inválido" }, 400);
      const h = await r2.fetch(objUrl(chave), { method: "HEAD" });
      if (!h.ok) return resp({ erro: "O arquivo não chegou. Tente de novo." }, 400);
      const tam = Number(h.headers.get("content-length") || 0);
      if (tam > LIMITE) { await r2.fetch(objUrl(chave), { method: "DELETE" }); return resp({ erro: "Arquivo maior que 150 MB" }, 400); }
      const linha = { evento_id, item_id: convite ? convite.item_id : (b.item_id || null), tipo: "arquivo", titulo: String(b.titulo || b.nome || chave).slice(0, 160), storage_path: chave, tamanho: tam, armazenamento: "r2" };
      if (convite) { const { error } = await adm.from("anexos").insert({ ...linha, convite_id: convite.id, enviado_nome: convite.nome || "Convidado" }); if (error) throw error; }
      else { const { error } = await sbU.from("anexos").insert({ ...linha, enviado_por: uid }); if (error) throw error; }
      return resp({ ok: true });
    }
    if (b.acao === "baixar") {
      const q = convite ? adm.from("anexos").select("*").eq("id", b.id).eq("convite_id", convite.id) : sbU.from("anexos").select("*").eq("id", b.id);
      const { data: x } = await q.maybeSingle();
      if (!x || x.armazenamento !== "r2") return resp({ erro: "Arquivo não encontrado" }, 404);
      const nome = encodeURIComponent(x.titulo || "arquivo");
      return resp({ url: await assinar(x.storage_path, "GET", 3600, b.download ? `&response-content-disposition=${encodeURIComponent("attachment; filename*=UTF-8''" + nome)}` : "") });
    }
    if (b.acao === "remover") {
      let x: any;
      if (convite) ({ data: x } = await adm.from("anexos").select("*").eq("id", b.id).eq("convite_id", convite.id).maybeSingle());
      else { const { data } = await sbU.from("anexos").delete().eq("id", b.id).select("*"); x = data?.[0]; } // regras do banco decidem se pode
      if (!x) return resp({ erro: "Sem permissão ou não encontrado" }, 403);
      if (x.armazenamento === "r2") await r2.fetch(objUrl(x.storage_path), { method: "DELETE" });
      if (convite) await adm.from("anexos").delete().eq("id", x.id);
      return resp({ ok: true });
    }
    return resp({ erro: "Ação inválida" }, 400);
  } catch (e) {
    return resp({ erro: (e as Error).message || "Erro" }, 500);
  }
});
