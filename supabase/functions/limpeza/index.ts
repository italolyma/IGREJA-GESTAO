// Limpeza diária: apaga os ARQUIVOS anexados aos cultos que aconteceram há mais de N dias (padrão 15).
// Links (YouTube, Drive) ficam. Chamado pelo agendamento do banco (pg_cron) com uma senha própria.
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsClient } from "npm:aws4fetch@1.0.20";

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
  const { data: seg2 } = await adm.from("config_segredos").select("chave,valor").in("chave", ["r2_conta", "r2_chave", "r2_segredo", "r2_bucket"]);
  const R = Object.fromEntries((seg2 || []).map((x: any) => [x.chave, x.valor]));
  const r2 = R.r2_chave && R.r2_segredo ? new AwsClient({ accessKeyId: R.r2_chave, secretAccessKey: R.r2_segredo, service: "s3", region: "auto" }) : null;
  const apagarR2 = async (k: string) => { if (!r2) return false; const r = await r2.fetch(`https://${R.r2_conta}.r2.cloudflarestorage.com/${R.r2_bucket}/` + k.split("/").map(encodeURIComponent).join("/"), { method: "DELETE" }); return r.ok || r.status === 404; };
  for (let i = 0; i < ids.length; i += 100) {
    const { data: an } = await adm.from("anexos").select("id,storage_path,tamanho,armazenamento").in("evento_id", ids.slice(i, i + 100)).not("storage_path", "is", null);
    for (let j = 0; j < (an || []).length; j += 100) {
      const pedaco = an!.slice(j, j + 100);
      const sup = pedaco.filter((x: any) => x.armazenamento !== "r2");
      if (sup.length) { const { error } = await adm.storage.from("anexos").remove(sup.map((x: any) => x.storage_path)); if (error) continue; }
      const lote = [...sup];
      for (const x of pedaco.filter((x: any) => x.armazenamento === "r2")) if (await apagarR2(x.storage_path)) lote.push(x);
      if (!lote.length) continue;
      await adm.from("anexos").delete().in("id", lote.map((x: any) => x.id));
      apagados += lote.length; bytes += lote.reduce((t: number, x: any) => t + (x.tamanho || 0), 0);
    }
  }
  return new Response(JSON.stringify({ dias, apagados, mb: Math.round(bytes / 1048576) }), { headers: { "Content-Type": "application/json" } });
});
