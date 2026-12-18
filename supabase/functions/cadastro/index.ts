// Link de cadastro por equipe: quem serve se cadastra sozinho (nome, WhatsApp e funções da equipe)
// e já recebe o link pessoal da escala. Só cria/atualiza voluntários e as funções daquela equipe.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const norm = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const b = await req.json();
    const token = String(b.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return resp({ erro: "Link inválido" }, 400);
    const { data: m } = await sb.from("ministerios").select("id,nome").eq("token_cadastro", token).maybeSingle();
    if (!m) return resp({ erro: "Este link de cadastro não existe mais. Peça um novo ao líder." }, 404);
    let { data: funcoes } = await sb.from("funcoes_escala").select("id,nome").eq("ministerio_id", m.id).eq("ativo", true).order("ordem");
    if (!funcoes?.length) ({ data: funcoes } = await sb.from("funcoes_escala").select("id,nome").eq("ativo", true).order("ordem"));
    if (b.acao === "ver") return resp({ equipe: m.nome, funcoes });

    if (b.acao === "enviar") {
      const nome = String(b.nome || "").replace(/\s+/g, " ").trim().toUpperCase().slice(0, 80);
      const fone = String(b.telefone || "").replace(/\D/g, "").slice(0, 13);
      if (nome.length < 2) return resp({ erro: "Escreva seu nome" }, 400);
      if (fone.length < 10) return resp({ erro: "Escreva seu WhatsApp com DDD" }, 400);
      const ids = (b.funcoes || []).filter((id: string) => funcoes!.some((f: any) => f.id === id));
      if (!ids.length) return resp({ erro: "Marque pelo menos uma função" }, 400);
      const { data: vols } = await sb.from("voluntarios").select("id,nome,telefone,token");
      // mesma pessoa: mesmo WhatsApp, ou mesmo nome sem telefone cadastrado
      let v = (vols || []).find((x: any) => x.telefone && x.telefone.replace(/\D/g, "").slice(-9) === fone.slice(-9))
        || (vols || []).find((x: any) => norm(x.nome) === norm(nome) && !x.telefone);
      let novo = false;
      if (v) await sb.from("voluntarios").update({ telefone: fone, ativo: true }).eq("id", v.id);
      else { const r = await sb.from("voluntarios").insert({ nome, telefone: fone }).select("id,nome,token").single(); if (r.error) throw r.error; v = r.data; novo = true; }
      // as funções desta equipe passam a ser as marcadas agora
      await sb.from("voluntario_funcoes").delete().eq("voluntario_id", v.id).in("funcao_id", funcoes!.map((f: any) => f.id));
      const ins = await sb.from("voluntario_funcoes").insert(ids.map((id: string) => ({ voluntario_id: v.id, funcao_id: id })));
      if (ins.error) throw ins.error;
      return resp({ ok: true, novo, nome: v.nome, token: v.token });
    }
    return resp({ erro: "Ação inválida" }, 400);
  } catch (e) {
    return resp({ erro: (e as Error).message || "Erro" }, 500);
  }
});
