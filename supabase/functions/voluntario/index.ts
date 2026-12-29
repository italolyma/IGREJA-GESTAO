// Link pessoal do voluntário (sem conta no app): vê as próprias escalas, confirma, pede troca
// e bloqueia os dias em que não pode servir. Só age sobre o voluntário dono do token.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const diaBR = (ts: string) => new Date(new Date(ts).getTime() - 3 * 3600e3).toISOString().slice(0, 10);

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const b = await req.json();
    const token = String(b.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return resp({ erro: "Link inválido" }, 400);
    const { data: v } = await sb.from("voluntarios").select("id,nome,ativo,grupo").eq("token", token).maybeSingle();
    if (!v || !v.ativo) return resp({ erro: "Este link não está mais ativo. Peça um novo ao líder da escala." }, 404);

    const estado = async () => {
      const desde = new Date(Date.now() - 12 * 3600e3).toISOString();
      const { data: cel } = await sb.from("escala_celulas")
        .select("id,status,motivo,funcao:funcoes_escala(nome),evento:eventos!inner(id,titulo,inicio)")
        .eq("voluntario_id", v.id).gte("evento.inicio", desde);
      const { data: bl } = await sb.from("bloqueios").select("data,motivo").eq("voluntario_id", v.id).gte("data", hojeBR()).order("data");
      const escalas = (cel || []).map((c: any) => ({ id: c.id, status: c.status, motivo: c.motivo, funcao: c.funcao?.nome, evento: c.evento?.titulo, inicio: c.evento?.inicio }))
        .sort((x, y) => x.inicio.localeCompare(y.inicio));
      return { nome: v.nome, grupo: v.grupo, escalas, bloqueios: bl || [] };
    };
    const minhaCelula = async (id: string) => {
      const { data } = await sb.from("escala_celulas").select("id,evento:eventos(inicio)").eq("id", id).eq("voluntario_id", v.id).maybeSingle();
      return data;
    };

    if (b.acao === "ver") return resp(await estado());

    if (b.acao === "bloquear" || b.acao === "desbloquear") {
      const data = String(b.data || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hojeBR()) return resp({ erro: "Data inválida" }, 400);
      if (b.acao === "bloquear") {
        await sb.from("bloqueios").upsert({ voluntario_id: v.id, data, motivo: String(b.motivo || "").slice(0, 200) || null }, { onConflict: "voluntario_id,data" });
        // se já estava escalado nesse dia, vira pedido de troca para o líder resolver
        const { data: cel } = await sb.from("escala_celulas").select("id,status,evento:eventos(inicio)").eq("voluntario_id", v.id);
        const ids = (cel || []).filter((c: any) => c.evento && diaBR(c.evento.inicio) === data && c.status !== "troca").map((c: any) => c.id);
        if (ids.length) await sb.from("escala_celulas").update({ status: "troca", motivo: "Bloqueou o dia" + (b.motivo ? ": " + String(b.motivo).slice(0, 150) : "") }).in("id", ids);
      } else {
        await sb.from("bloqueios").delete().eq("voluntario_id", v.id).eq("data", data);
      }
      return resp(await estado());
    }
    if (b.acao === "confirmar" || b.acao === "troca" || b.acao === "desfazer") {
      const c = await minhaCelula(String(b.id || ""));
      if (!c) return resp({ erro: "Escala não encontrada" }, 404);
      const upd = b.acao === "confirmar" ? { status: "confirmado", motivo: null }
        : b.acao === "troca" ? { status: "troca", motivo: String(b.motivo || "").slice(0, 200) || null }
        : { status: "pendente", motivo: null };
      await sb.from("escala_celulas").update(upd).eq("id", c.id);
      return resp(await estado());
    }
    return resp({ erro: "Ação inválida" }, 400);
  } catch (e) {
    return resp({ erro: (e as Error).message || "Erro" }, 500);
  }
});
