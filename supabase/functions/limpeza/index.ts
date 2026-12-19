// Limpeza diária: apaga os ARQUIVOS anexados aos cultos que aconteceram há mais de N dias (padrão 15).
// Links (YouTube, Drive) ficam. Chamado pelo agendamento do banco (pg_cron) com uma senha própria.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async req => {
  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: seg } = await adm.from("config_segredos").select("valor").eq("chave", "limpeza_senha").maybeSingle();
  if (!seg?.valor || req.headers.get("x-limpeza") !== seg.valor) return new Response("não autorizado", { status: 401 });
  const { data: cfg } = await adm.from("config").select("dias_anexos").eq("id", 1).maybeSingle();
  const dias = Math.max(1, cfg?.dias_anexos || 15);
  const corte = new Date(Date.now() - dias * 864e5).toISOString();
  const { data: evs } = await adm.from("eventos").select("id").lt("inicio", corte);
  const ids = (evs || []).map((e: any) => e.id);
  let apagados = 0, bytes = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const { data: an } = await adm.from("anexos").select("id,storage_path,tamanho").in("evento_id", ids.slice(i, i + 100)).not("storage_path", "is", null);
    for (let j = 0; j < (an || []).length; j += 100) {
      const lote = an!.slice(j, j + 100);
      const { error } = await adm.storage.from("anexos").remove(lote.map((x: any) => x.storage_path));
      if (error) continue;
      await adm.from("anexos").delete().in("id", lote.map((x: any) => x.id));
      apagados += lote.length; bytes += lote.reduce((t: number, x: any) => t + (x.tamanho || 0), 0);
    }
  }
  return new Response(JSON.stringify({ dias, apagados, mb: Math.round(bytes / 1048576) }), { headers: { "Content-Type": "application/json" } });
});
