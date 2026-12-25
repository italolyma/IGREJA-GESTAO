// Assistente de IA do sistema da igreja. Conversa com líderes e mexe no programa e na escala
// usando o acesso da própria pessoa (as regras do banco valem igual). A chave do provedor fica
// em config_segredos, que só o servidor lê.
import { createClient } from "npm:@supabase/supabase-js@2";
import { executarLote, type Ctx } from "./ferramentas.ts";
import { conversar, contexto, instrucoes } from "./motor.ts";
import { PADRAO, listarModelos, testarModelo, type Msg, type Arq } from "./provedores.ts";
import { CASOS, provar } from "./prova.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const sbU = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: u } = await sbU.auth.getUser(); if (!u?.user) return resp({ erro: "Entre no app primeiro." }, 401);
    const { data: lider } = await sbU.rpc("is_lider"); if (!lider) return resp({ erro: "O assistente é só para líderes e administradores." }, 403);
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: cfg } = await adm.from("config_segredos").select("chave,valor").in("chave", ["ia_provedor", "ia_modelo", "ia_chave"]);
    const C = Object.fromEntries((cfg || []).map((x: any) => [x.chave, x.valor]));
    const b = await req.json();
    if (b.acao === "modelos") {
      const { data: adm2 } = await sbU.rpc("is_admin"); if (!adm2) return resp({ erro: "Só o administrador" }, 403);
      const prov = b.provedor || C.ia_provedor || "gemini";
      const chave = (b.chave || "").trim() || (prov === (C.ia_provedor || "gemini") ? C.ia_chave : "");
      if (!chave) return resp({ erro: "Cole a chave deste provedor para ver os modelos." }, 400);
      return resp({ modelos: await listarModelos(prov, chave), padrao: PADRAO[prov] });
    }
    if (b.acao === "testar") {
      if (!C.ia_chave) return resp({ erro: "Nenhuma chave configurada." }, 400);
    } else if (!C.ia_chave) return resp({ erro: "A IA ainda não foi configurada. Um administrador precisa colocar a chave em Perfil → Inteligência artificial." }, 400);
    const { data: cfgIa } = await adm.from("config_ia").select("*").eq("id", 1).maybeSingle();
    const politica = (cfgIa?.ferramentas || {}) as Record<string, string>;
    if (b.acao === "confirmar" || b.acao === "cancelar") {
      const { data: pend } = await adm.from("ia_pendencias").select("*").eq("lote", b.lote).eq("user_id", u.user.id).eq("status", "pendente").order("ordem");
      if (!pend?.length) return resp({ erro: "Nada para confirmar (já foi feito, cancelado ou expirou)." }, 400);
      if (b.acao === "cancelar") { await adm.from("ia_pendencias").update({ status: "cancelado" }).eq("lote", b.lote); return resp({ ok: true }); }
      if (Date.now() - new Date(pend[0].created_at).getTime() > 30 * 60e3) { await adm.from("ia_pendencias").update({ status: "cancelado" }).eq("lote", b.lote); return resp({ erro: "Passou muito tempo (30 min). Peça de novo ao assistente." }, 400); }
      const c: Ctx = { sb: sbU, acoes: [], politica };
      const { falhas, falta } = await executarLote(c, pend, (p, res, erro) => adm.from("ia_pendencias").update(erro ? { status: "erro", resultado: { erro } } : { status: "feito", resultado: res }).eq("id", p.id));
      await adm.from("ia_log").insert({ user_id: u.user.id, modelo: "confirmação", pergunta: "Confirmou " + pend.length + " ação(ões)", resposta: c.acoes.join(" | "), ferramentas: pend.map((p: any) => ({ ferramenta: p.ferramenta, resumo: p.resumo })), erro: falhas.join(" | ") || null });
      return resp({ acoes: c.acoes, falhas, falta, envios: c.envios });
    }
    const prov = C.ia_provedor || "gemini", modelo = C.ia_modelo || PADRAO[prov], reserva = cfgIa?.modelo_reserva || "";
    if (b.acao === "testar") { await testarModelo(prov, C.ia_chave, modelo); return resp({ modelo: prov + " · " + modelo }); }
    if (b.acao === "prova") { // pedidos reais em banco de mentira, um por chamada
      const { data: adm2 } = await sbU.rpc("is_admin"); if (!adm2) return resp({ erro: "Só o administrador" }, 403);
      const n = Number(b.n) || 0; if (n < 0 || n >= CASOS.length) return resp({ erro: "Fim" }, 400);
      return resp(await provar(n, prov, C.ia_chave, [String(b.modelo || modelo).slice(0, 100)], cfgIa?.instrucoes));
    }
    {
      const desde = new Date(Date.now() - 3 * 3600e3); desde.setUTCHours(3, 0, 0, 0);
      const { count } = await adm.from("ia_log").select("id", { count: "exact", head: true }).eq("user_id", u.user.id).gte("created_at", desde.toISOString());
      if ((count || 0) >= (cfgIa?.limite_dia || 60)) return resp({ erro: "Você chegou ao limite de mensagens de hoje para o assistente. Amanhã libera de novo." }, 429);
    }
    const { data: me } = await sbU.from("profiles").select("nome").eq("id", u.user.id).maybeSingle();
    const hist: Msg[] = (b.mensagens || []).slice(-16).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", text: String(m.text || "").slice(0, 8000) }));
    if (!hist.length || hist[hist.length - 1].role !== "user") return resp({ erro: "Mensagem vazia" }, 400);
    let arqs: Arq[] = (b.arquivos || []).slice(0, 4).filter((a: any) => a?.base64 && /^(application\/pdf|image\/(png|jpeg|webp|gif)|audio\/(webm|ogg|mp4|mpeg|wav|aac|x-m4a))$/.test(String(a.tipo).split(";")[0]))
      .map((a: any) => ({ ...a, tipo: String(a.tipo).split(";")[0] }));
    if (arqs.some(a => a.tipo.startsWith("audio/"))) {
      if (prov !== "gemini") return resp({ erro: "Mensagem de voz gravada só funciona com o Gemini. Use o ditado do celular ou escreva." }, 400);
      hist[hist.length - 1].text = (hist[hist.length - 1].text || "") + "\n(A pessoa mandou uma mensagem de VOZ em anexo: ouça o áudio e atenda o pedido. No começo da resposta, escreva em uma linha o que você entendeu, entre aspas.)";
    }
    const c: Ctx = { sb: sbU, acoes: [], adm, uid: u.user.id, politica, pendentes: [], lote: crypto.randomUUID(), chamadas: [],
      arquivos: (Array.isArray(b.anexos) ? b.anexos : []).slice(0, 30).map((x: any) => ({ n: Number(x.n) || 0, nome: String(x.nome || "").replace(/[\r\n|]/g, " ").slice(0, 120), tipo: String(x.tipo || "").slice(0, 60), tamanho: Number(x.tamanho) || 0, dur: Number(x.dur) || undefined, texto: x.texto ? String(x.texto).slice(0, 12000) : undefined, novo: x.novo === true, posto: x.posto ? String(x.posto).slice(0, 100) : undefined })) };
    let texto = "", erro: string | null = null, usado = modelo;
    try {
      const ctx = await contexto(c, hist, /^[0-9a-f-]{36}$/i.test(b.evento || "") ? b.evento : undefined);
      const r = await conversar({ prov, chave: C.ia_chave, modelos: [modelo, reserva], sistema: instrucoes(me?.nome || "líder", ctx, cfgIa?.instrucoes, String(b.tela || "").replace(/[^\wà-ú ]/gi, "").slice(0, 40)), hist, arqs, c });
      texto = r.texto; usado = r.modelo;
    } catch (e) { erro = (e as Error).message; c.pendentes!.length = 0; }
    if (c.pendentes!.length) await adm.from("ia_pendencias").insert(c.pendentes);
    let logId: string | null = null;
    { const { data: lg } = await adm.from("ia_log").insert({ user_id: u.user.id, modelo: prov + " · " + usado, pergunta: hist[hist.length - 1].text.slice(0, 4000) + (c.arquivos!.length ? ` [arquivos: ${c.arquivos!.map(x => x.nome).join(", ").slice(0, 400)}]` : ""), resposta: texto.slice(0, 8000), ferramentas: c.chamadas, erro, conversa_id: /^[0-9a-f-]{36}$/i.test(b.conversa_id || "") ? b.conversa_id : null, tela: String(b.tela || "").slice(0, 60) || null }).select("id").single(); logId = lg?.id || null; }
    if (erro) return resp({ erro }, 500);
    return resp({ id: logId, texto, acoes: c.acoes, envios: c.envios, opcoes: c.pendentes!.length ? undefined : c.opcoes, modelo: prov + " · " + usado, ...(c.pendentes!.length ? { pendentes: { lote: c.lote, itens: c.pendentes!.map(p => p.resumo) } } : {}) });
  } catch (e) {
    return resp({ erro: (e as Error).message || "Erro" }, 500);
  }
});
