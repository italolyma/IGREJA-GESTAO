// Ferramentas do assistente (cópia gerada de assistente/index.ts — mantenha as duas iguais).
const TZ = "-03:00";
const semAcento = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
const local = (ts: string) => { const d = new Date(new Date(ts).getTime() - 3 * 3600e3); return d.toISOString().slice(0, 16).replace("T", " "); };
const DSEM = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
// ---------- ferramentas ----------
const S = (props: Record<string, unknown>, req: string[] = []) => ({ type: "object", properties: props, required: req });
const str = (d: string) => ({ type: "string", description: d });
const int = (d: string) => ({ type: "integer", description: d });
const SUB = { type: "object", properties: { tipo: { type: "string", enum: ["hino", "musica", "video", "texto"], description: "hino = Hinário Adventista; musica = outras músicas; video; texto = linha livre" }, titulo: str("Ex.: 'NÃO TARDARÁ (HA 458)', 'SANTO ESPÍRITO (ADORADORES 5)', 'VÍDEO PROVAI E VEDE'") }, required: ["tipo", "titulo"] };
const PARTE = { type: "object", properties: {
  titulo: str("Nome da parte em MAIÚSCULAS. Ex.: BOAS-VINDAS, ORAÇÃO, LOUVOR, SERMÃO"),
  horario: str("HH:MM em que começa (opcional)"), duracao_min: int("Duração em minutos (opcional)"),
  responsavel: str("Quem faz (nome, em maiúsculas)"), secao: str("Título de seção que começa nesta parte (só na primeira parte de cada bloco). Ex.: '09:00 ESCOLA SABATINA'"),
  observacao: str("Texto curto que aparece embaixo da parte no programa"), texto_fala: str("Texto que a pessoa vai ler (ex.: boas-vindas), sai no PDF"),
  midia: str("Orientação só para a equipe de mídia"),
  subitens: { type: "array", items: SUB, description: "Hinos, músicas e vídeos dentro da parte, em ordem" },
}, required: ["titulo"] };
const TOOLS = [
  { name: "listar_eventos", description: "Lista cultos/eventos num período (datas AAAA-MM-DD). Sem datas: dos últimos 7 dias aos próximos 45.", parameters: S({ de: str("AAAA-MM-DD"), ate: str("AAAA-MM-DD") }) },
  { name: "ver_programa", description: "Mostra o programa completo de um evento: partes (com id e ordem), subitens, equipe do dia.", parameters: S({ evento_id: str("id do evento") }, ["evento_id"]) },
  { name: "criar_evento", description: "Cria um culto/evento.", parameters: S({ titulo: str("Ex.: Culto de Adoração"), data: str("AAAA-MM-DD"), hora: str("HH:MM"), chegada: str("HH:MM de chegada da equipe (opcional)"), tipo: { type: "string", enum: ["culto", "ensaio", "reuniao", "evento"] } }, ["titulo", "data", "hora"]) },
  { name: "adicionar_partes", description: "Adiciona partes ao programa de um evento, na ordem dada. Por padrão vão para o fim; use apos_ordem para inserir no meio.", parameters: S({ evento_id: str("id do evento"), partes: { type: "array", items: PARTE }, apos_ordem: int("Inserir depois da parte com esta ordem (0 = no começo)") }, ["evento_id", "partes"]) },
  { name: "editar_parte", description: "Altera campos de uma parte existente (só os informados).", parameters: S({ item_id: str("id da parte"), titulo: str(""), horario: str("HH:MM"), duracao_min: int(""), responsavel: str(""), secao: str(""), observacao: str(""), texto_fala: str(""), midia: str("") }, ["item_id"]) },
  { name: "remover_parte", description: "Remove uma parte (e o que está dentro dela).", parameters: S({ item_id: str("id da parte") }, ["item_id"]) },
  { name: "adicionar_subitens", description: "Coloca hinos/músicas/vídeos dentro de uma parte.", parameters: S({ item_id: str("id da parte"), subitens: { type: "array", items: SUB } }, ["item_id", "subitens"]) },
  { name: "remover_subitem", description: "Tira um hino/música/vídeo de dentro de uma parte.", parameters: S({ subitem_id: str("id do subitem") }, ["subitem_id"]) },
  { name: "ajustar_horarios", description: "Soma (ou subtrai) minutos nos horários das partes a partir de uma ordem.", parameters: S({ evento_id: str(""), minutos: int("positivo atrasa, negativo adianta"), a_partir_da_ordem: int("padrão 1") }, ["evento_id", "minutos"]) },
  { name: "definir_equipe", description: "Define a equipe do dia (funções e nomes que saem no rodapé do PDF).", parameters: S({ evento_id: str(""), equipe: { type: "array", items: { type: "object", properties: { funcao: str("Ex.: SOM, MÍDIA, ANCIÃO DO SÁBADO"), nome: str("") }, required: ["funcao", "nome"] } }, substituir_tudo: { type: "boolean", description: "true apaga a equipe atual antes" } }, ["evento_id", "equipe"]) },
  { name: "ver_escala", description: "Mostra a escala de um mês: funções, cultos, quem está em cada função, bloqueios e quem pode fazer cada função.", parameters: S({ mes: str("AAAA-MM") }, ["mes"]) },
  { name: "escalar", description: "Põe uma pessoa numa função de um culto na escala.", parameters: S({ evento_id: str(""), funcao: str("nome da função"), nome: str("nome da pessoa") }, ["evento_id", "funcao", "nome"]) },
  { name: "tirar_da_escala", description: "Tira uma pessoa (ou todos, sem nome) de uma função de um culto.", parameters: S({ evento_id: str(""), funcao: str(""), nome: str("opcional") }, ["evento_id", "funcao"]) },
  { name: "preencher_escala", description: "Preenche automaticamente os lugares vazios da escala do mês, revezando e respeitando bloqueios.", parameters: S({ mes: str("AAAA-MM") }, ["mes"]) },
  { name: "cadastrar_voluntario", description: "Cadastra uma pessoa que serve e as funções que ela faz (ou atualiza as funções se já existir).", parameters: S({ nome: str(""), funcoes: { type: "array", items: { type: "string" } }, telefone: str("") }, ["nome"]) },
  { name: "bloquear_dias", description: "Marca dias em que uma pessoa não pode servir.", parameters: S({ nome: str(""), datas: { type: "array", items: { type: "string" }, description: "AAAA-MM-DD" } }, ["nome", "datas"]) },
];

type Ctx = { sb: any; acoes: string[]; adm?: any; uid?: string; politica?: Record<string, string>; pendentes?: any[]; lote?: string; chamadas?: any[] };
const LEITURA = new Set(["listar_eventos", "ver_programa", "ver_escala"]);
const politicaDe = (c: Ctx, nome: string) => (c.politica || {})[nome] || (LEITURA.has(nome) ? "livre" : "confirmar");
function resumoDe(nome: string, a: any): string {
  const n = (x: any) => Array.isArray(x) ? x.length : 0;
  switch (nome) {
    case "criar_evento": return `Criar o evento "${a.titulo}" em ${a.data} às ${a.hora}`;
    case "adicionar_partes": return `Adicionar ${n(a.partes)} parte(s): ${(a.partes || []).map((p: any) => p.titulo).slice(0, 12).join(", ")}${n(a.partes) > 12 ? "…" : ""}`;
    case "editar_parte": { const { item_id, ...r } = a; return `Alterar uma parte (${Object.entries(r).map(([k, v]) => k + ": " + v).join("; ").slice(0, 160)})`; }
    case "remover_parte": return "Remover uma parte do programa";
    case "adicionar_subitens": return `Colocar dentro da parte: ${(a.subitens || []).map((x: any) => x.titulo).join(", ")}`;
    case "remover_subitem": return "Tirar um hino/música/vídeo de uma parte";
    case "ajustar_horarios": return `${a.minutos > 0 ? "Atrasar" : "Adiantar"} os horários em ${Math.abs(a.minutos)} min${a.a_partir_da_ordem ? " a partir da parte " + a.a_partir_da_ordem : ""}`;
    case "definir_equipe": return `Equipe do dia: ${(a.equipe || []).map((x: any) => x.funcao + " " + x.nome).join(", ").slice(0, 200)}`;
    case "escalar": return `Escalar ${a.nome} em ${a.funcao}`;
    case "tirar_da_escala": return `Tirar ${a.nome || "todos"} de ${a.funcao}`;
    case "preencher_escala": return `Preencher automaticamente a escala de ${a.mes}`;
    case "cadastrar_voluntario": return `Cadastrar/atualizar ${a.nome}${a.funcoes?.length ? " (" + a.funcoes.join(", ") + ")" : ""}`;
    case "bloquear_dias": return `Bloquear ${n(a.datas)} dia(s) de ${a.nome}`;
  }
  return nome;
}
// troca "$p2.evento_id" pelo resultado real da ação 2 do mesmo lote
function substituir(v: any, res: Record<number, any>): any {
  if (typeof v === "string") { const m = v.match(/^\$p(\d+)\.(\w+)$/); if (m) { const r = res[+m[1]]; if (!r || r[m[2]] === undefined) throw new Error("Resultado da ação " + m[1] + " não disponível"); return r[m[2]]; } return v; }
  if (Array.isArray(v)) return v.map(x => substituir(x, res));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, substituir(x, res)]));
  return v;
}
// toda chamada da IA passa por aqui: aplica as regras do administrador
async function chamar(c: Ctx, nome: string, args: any): Promise<unknown> {
  if (!TOOLS.some(t => t.name === nome)) return { erro: "Ferramenta inexistente" };
  const pol = politicaDe(c, nome);
  c.chamadas?.push({ ferramenta: nome, politica: pol });
  if (pol === "bloqueado") return { erro: "Esta ação foi desativada pelo administrador. Explique à pessoa que ela precisa fazer isso pelo app." };
  if (pol === "confirmar") {
    const ordem = (c.pendentes || []).length + 1;
    const resumo = resumoDe(nome, args);
    c.pendentes!.push({ lote: c.lote, ordem, user_id: c.uid, ferramenta: nome, args, resumo });
    const ref: Record<string, string> = {};
    if (nome === "criar_evento") ref.evento_id = `$p${ordem}.evento_id`;
    if (nome === "cadastrar_voluntario") ref.id = `$p${ordem}.id`;
    return { status: "aguardando_confirmacao", acao: ordem, ...ref, aviso: "Ação preparada, ainda NÃO feita. A pessoa vai confirmar num botão. Se precisar do resultado desta ação em outra, use as referências indicadas (ex.: evento_id). Ao final, diga o que preparou e peça para confirmar." };
  }
  return await executar(c, nome, args);
}
async function chk(p: any) { const r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
async function evento(c: Ctx, id: string) { const e = await chk(c.sb.from("eventos").select("id,titulo,inicio").eq("id", id).maybeSingle()); if (!e) throw new Error("Evento não encontrado"); return e; }
const linhaParte = (p: any) => {
  const o: Record<string, unknown> = { titulo: p.titulo };
  if (p.horario) o.horario = p.horario; if (p.duracao_min) o.duracao_min = p.duracao_min;
  if (p.responsavel !== undefined) o.responsavel_nome = p.responsavel || null;
  if (p.secao !== undefined) o.secao = p.secao || null; if (p.observacao !== undefined) o.obs = p.observacao || null;
  if (p.texto_fala !== undefined) o.roteiro = p.texto_fala || null; if (p.midia !== undefined) o.midia = p.midia || null;
  return o;
};
const somaHora = (h: string, m: number) => { const [a, b] = h.split(":").map(Number); const t = ((a * 60 + b + m) % 1440 + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); };

async function executar(c: Ctx, nome: string, a: any): Promise<unknown> {
  const sb = c.sb;
  switch (nome) {
    case "listar_eventos": {
      const de = a.de ? new Date(a.de + "T00:00" + TZ) : new Date(Date.now() - 7 * 864e5);
      const ate = a.ate ? new Date(a.ate + "T23:59" + TZ) : new Date(Date.now() + 45 * 864e5);
      const ev = await chk(sb.from("eventos").select("id,titulo,inicio,chegada").gte("inicio", de.toISOString()).lte("inicio", ate.toISOString()).order("inicio"));
      const its = ev.length ? await chk(sb.from("programa_itens").select("evento_id").in("evento_id", ev.map((e: any) => e.id)).is("pai_id", null)) : [];
      return ev.map((e: any) => ({ id: e.id, titulo: e.titulo, quando: local(e.inicio) + " (" + DSEM[new Date(new Date(e.inicio).getTime() - 3 * 3600e3).getUTCDay()] + ")", chegada: e.chegada, partes: its.filter((i: any) => i.evento_id === e.id).length }));
    }
    case "ver_programa": {
      const e = await evento(c, a.evento_id);
      const its = await chk(sb.from("programa_itens").select("*").eq("evento_id", e.id).order("ordem"));
      const eq = await chk(sb.from("equipe_dia").select("funcao,nome").eq("evento_id", e.id).order("ordem"));
      const an = await chk(sb.from("anexos").select("item_id,titulo,tipo").eq("evento_id", e.id));
      return { evento: { ...e, inicio: local(e.inicio) }, partes: its.filter((i: any) => !i.pai_id).map((p: any) => ({ id: p.id, ordem: p.ordem, horario: p.horario, titulo: p.titulo, duracao_min: p.duracao_min, responsavel: p.responsavel_nome, secao: p.secao, obs: p.obs, texto_fala: p.roteiro ? p.roteiro.slice(0, 200) : null, midia: p.midia,
        subitens: its.filter((s: any) => s.pai_id === p.id).map((s: any) => ({ id: s.id, tipo: s.tipo_sub, titulo: s.titulo })), anexos: an.filter((x: any) => x.item_id === p.id).map((x: any) => x.titulo) })), equipe: eq };
    }
    case "criar_evento": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(a.data) || !/^\d{2}:\d{2}$/.test(a.hora)) throw new Error("Data/hora inválida");
      const ini = new Date(a.data + "T" + a.hora + TZ);
      const e = await chk(sb.from("eventos").insert({ titulo: a.titulo, tipo: a.tipo || "culto", inicio: ini.toISOString(), fim: new Date(ini.getTime() + 2 * 36e5).toISOString(), chegada: a.chegada || null }).select("id").single());
      c.acoes.push(`Criou o evento ${a.titulo} (${a.data} ${a.hora})`);
      return { evento_id: e.id };
    }
    case "adicionar_partes": {
      const e = await evento(c, a.evento_id);
      const atuais = await chk(sb.from("programa_itens").select("id,ordem").eq("evento_id", e.id).is("pai_id", null).order("ordem"));
      const partes = a.partes || [];
      let base = atuais.length ? atuais[atuais.length - 1].ordem : 0;
      if (a.apos_ordem !== undefined && a.apos_ordem !== null) {
        base = a.apos_ordem;
        const mover = atuais.filter((i: any) => i.ordem > base);
        for (const i of mover.reverse()) await chk(sb.from("programa_itens").update({ ordem: i.ordem + partes.length }).eq("id", i.id));
      }
      const criados = [];
      for (const [k, p] of partes.entries()) {
        const it = await chk(sb.from("programa_itens").insert({ evento_id: e.id, ordem: base + k + 1, ...linhaParte(p) }).select("id").single());
        if (p.subitens?.length) await chk(sb.from("programa_itens").insert(p.subitens.map((s: any, j: number) => ({ evento_id: e.id, pai_id: it.id, ordem: j + 1, titulo: s.titulo, tipo_sub: s.tipo || "texto" }))));
        criados.push({ id: it.id, titulo: p.titulo });
      }
      c.acoes.push(`Adicionou ${partes.length} parte(s) em ${e.titulo}`);
      return { criadas: criados };
    }
    case "editar_parte": {
      const { item_id, ...resto } = a; const d = linhaParte({ titulo: resto.titulo, ...resto }); if (!resto.titulo) delete d.titulo;
      const r = await chk(sb.from("programa_itens").update(d).eq("id", item_id).select("titulo"));
      if (!r.length) throw new Error("Parte não encontrada ou sem permissão");
      c.acoes.push(`Alterou a parte ${r[0].titulo}`); return { ok: true };
    }
    case "remover_parte": {
      const r = await chk(sb.from("programa_itens").delete().eq("id", a.item_id).select("titulo"));
      if (!r.length) throw new Error("Parte não encontrada ou sem permissão");
      c.acoes.push(`Removeu a parte ${r[0].titulo}`); return { ok: true };
    }
    case "adicionar_subitens": {
      const p = await chk(sb.from("programa_itens").select("id,evento_id,titulo").eq("id", a.item_id).maybeSingle()); if (!p) throw new Error("Parte não encontrada");
      const ja = await chk(sb.from("programa_itens").select("ordem").eq("pai_id", p.id));
      const n = ja.reduce((m: number, x: any) => Math.max(m, x.ordem), 0);
      await chk(sb.from("programa_itens").insert(a.subitens.map((s: any, j: number) => ({ evento_id: p.evento_id, pai_id: p.id, ordem: n + j + 1, titulo: s.titulo, tipo_sub: s.tipo || "texto" }))));
      c.acoes.push(`Colocou ${a.subitens.length} item(ns) em ${p.titulo}`); return { ok: true };
    }
    case "remover_subitem": {
      const r = await chk(sb.from("programa_itens").delete().eq("id", a.subitem_id).not("pai_id", "is", null).select("titulo"));
      if (!r.length) throw new Error("Subitem não encontrado"); c.acoes.push(`Tirou ${r[0].titulo}`); return { ok: true };
    }
    case "ajustar_horarios": {
      const its = await chk(sb.from("programa_itens").select("id,ordem,horario").eq("evento_id", a.evento_id).is("pai_id", null).gte("ordem", a.a_partir_da_ordem || 1));
      let n = 0; for (const i of its) if (i.horario && /^\d{2}:\d{2}$/.test(i.horario)) { await chk(sb.from("programa_itens").update({ horario: somaHora(i.horario, a.minutos) }).eq("id", i.id)); n++; }
      c.acoes.push(`Mudou ${n} horário(s) em ${a.minutos > 0 ? "+" : ""}${a.minutos} min`); return { alterados: n };
    }
    case "definir_equipe": {
      const e = await evento(c, a.evento_id);
      const atual = await chk(sb.from("equipe_dia").select("id,funcao,ordem").eq("evento_id", e.id));
      const novos = a.equipe.map((x: any) => ({ ...x, funcao: semAcento(x.funcao) === x.funcao ? x.funcao : String(x.funcao).toUpperCase() }));
      if (a.substituir_tudo) await chk(sb.from("equipe_dia").delete().eq("evento_id", e.id));
      else { const ids = atual.filter((q: any) => novos.some((n: any) => semAcento(n.funcao) === semAcento(q.funcao))).map((q: any) => q.id); if (ids.length) await chk(sb.from("equipe_dia").delete().in("id", ids)); }
      const base = a.substituir_tudo ? 0 : atual.reduce((m: number, x: any) => Math.max(m, x.ordem), 0);
      await chk(sb.from("equipe_dia").insert(novos.map((x: any, k: number) => ({ evento_id: e.id, funcao: x.funcao, nome: x.nome, ordem: base + k + 1 }))));
      c.acoes.push(`Atualizou a equipe do dia de ${e.titulo}`); return { ok: true };
    }
    case "ver_escala": return await dadosEscala(c, a.mes, true);
    case "escalar": {
      const D = await dadosEscalaEv(c, a.evento_id);
      const f = D.funcoes.find((x: any) => semAcento(x.nome) === semAcento(a.funcao)); if (!f) throw new Error(`Função ${a.funcao} não existe. Funções: ${D.funcoes.map((x: any) => x.nome).join(", ")}`);
      await exigeFuncao(c, f);
      const v = D.vols.find((x: any) => semAcento(x.nome) === semAcento(a.nome));
      await chk(sb.from("escala_celulas").insert({ evento_id: a.evento_id, funcao_id: f.id, voluntario_id: v?.id || null, nome: v?.nome || String(a.nome).toUpperCase() }));
      c.acoes.push(`Escalou ${a.nome} em ${f.nome}`); return { ok: true, cadastrado: !!v };
    }
    case "tirar_da_escala": {
      const D = await dadosEscalaEv(c, a.evento_id);
      const f = D.funcoes.find((x: any) => semAcento(x.nome) === semAcento(a.funcao)); if (!f) throw new Error("Função não encontrada");
      await exigeFuncao(c, f);
      const cs = await chk(sb.from("escala_celulas").select("id,nome").eq("evento_id", a.evento_id).eq("funcao_id", f.id));
      const ids = cs.filter((x: any) => !a.nome || semAcento(x.nome) === semAcento(a.nome)).map((x: any) => x.id);
      if (ids.length) await chk(sb.from("escala_celulas").delete().in("id", ids));
      c.acoes.push(`Tirou ${ids.length} da escala de ${f.nome}`); return { removidos: ids.length };
    }
    case "preencher_escala": return await preencher(c, a.mes);
    case "cadastrar_voluntario": {
      const vols = await chk(sb.from("voluntarios").select("id,nome"));
      let v = vols.find((x: any) => semAcento(x.nome) === semAcento(a.nome));
      if (!v) { v = await chk(sb.from("voluntarios").insert({ nome: String(a.nome).toUpperCase().trim(), telefone: a.telefone || null }).select("id,nome").single()); }
      if (a.funcoes?.length) {
        const fs = await chk(sb.from("funcoes_escala").select("id,nome"));
        const ids = a.funcoes.map((n: string) => fs.find((f: any) => semAcento(f.nome) === semAcento(n))?.id).filter(Boolean);
        if (ids.length) await chk(sb.from("voluntario_funcoes").upsert(ids.map((id: string) => ({ voluntario_id: v.id, funcao_id: id })), { onConflict: "voluntario_id,funcao_id" }));
      }
      c.acoes.push(`Cadastrou/atualizou ${v.nome}`); return { ok: true, id: v.id };
    }
    case "bloquear_dias": {
      const vols = await chk(sb.from("voluntarios").select("id,nome"));
      const v = vols.find((x: any) => semAcento(x.nome) === semAcento(a.nome)); if (!v) throw new Error("Pessoa não cadastrada na escala");
      await chk(sb.from("bloqueios").upsert(a.datas.map((d: string) => ({ voluntario_id: v.id, data: d, motivo: "pelo assistente" })), { onConflict: "voluntario_id,data" }));
      c.acoes.push(`Bloqueou ${a.datas.length} dia(s) de ${v.nome}`); return { ok: true };
    }
  }
  throw new Error("Ferramenta desconhecida: " + nome);
}
// cada líder mexe só na escala da própria equipe (o banco também trava)
async function exigeFuncao(c: Ctx, f: any) { if (!(await chk(c.sb.rpc("lidera_funcao", { p_funcao: f.id })))) throw new Error(`${f.nome} é de outra equipe. Só o líder dela ou o administrador pode mexer nessa escala.`); }
async function dadosEscalaEv(c: Ctx, evento_id: string) {
  const [funcoes, vols] = await Promise.all([chk(c.sb.from("funcoes_escala").select("*").order("ordem")), chk(c.sb.from("voluntarios").select("id,nome,ativo"))]);
  return { funcoes, vols, evento_id };
}
async function dadosEscala(c: Ctx, mes: string, resumo = false) {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new Error("Mês inválido (AAAA-MM)");
  const [y, m] = mes.split("-").map(Number);
  const ini = new Date(Date.UTC(y, m - 1, 1, 3)), fim = new Date(Date.UTC(y, m, 1, 3));
  const sb = c.sb;
  const [funcoes, vols, vf, bloq, eventos] = await Promise.all([
    chk(sb.from("funcoes_escala").select("*").eq("ativo", true).order("ordem")), chk(sb.from("voluntarios").select("id,nome,ativo")),
    chk(sb.from("voluntario_funcoes").select("*")), chk(sb.from("bloqueios").select("*").gte("data", mes + "-01").lt("data", `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`)),
    chk(sb.from("eventos").select("id,titulo,inicio").gte("inicio", ini.toISOString()).lt("inicio", fim.toISOString()).order("inicio")),
  ]);
  const celulas = eventos.length ? await chk(sb.from("escala_celulas").select("*").in("evento_id", eventos.map((e: any) => e.id))) : [];
  const D = { funcoes, vols, vf, bloq, eventos, celulas };
  if (!resumo) return D;
  const vale = (f: any, e: any) => !f.dias?.length || f.dias.includes(new Date(new Date(e.inicio).getTime() - 3 * 3600e3).getUTCDay());
  return {
    funcoes: funcoes.map((f: any) => ({ nome: f.nome, pessoas_por_culto: f.qtd, mensal: f.mensal, quem_faz: vf.filter((x: any) => x.funcao_id === f.id).map((x: any) => vols.find((v: any) => v.id === x.voluntario_id)?.nome).filter(Boolean) })),
    cultos: eventos.map((e: any) => ({ evento_id: e.id, culto: e.titulo, quando: local(e.inicio), escala: Object.fromEntries(funcoes.filter((f: any) => vale(f, e)).map((f: any) => [f.nome, celulas.filter((x: any) => x.evento_id === e.id && x.funcao_id === f.id).map((x: any) => x.nome + (x.status === "confirmado" ? " ✓" : x.status === "troca" ? " (pediu troca)" : "")).join(" / ") || "(vazio)"])) })),
    bloqueios: bloq.map((b: any) => ({ pessoa: vols.find((v: any) => v.id === b.voluntario_id)?.nome, data: b.data })),
  };
}
async function preencher(c: Ctx, mes: string) {
  const D: any = await dadosEscala(c, mes);
  const posso = await Promise.all(D.funcoes.map((f: any) => chk(c.sb.rpc("lidera_funcao", { p_funcao: f.id }))));
  D.funcoes = D.funcoes.filter((_: any, k: number) => posso[k]);
  if (!D.funcoes.length) throw new Error("Você não lidera nenhuma equipe da escala.");
  const dia = (e: any) => new Date(new Date(e.inicio).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
  const vale = (f: any, e: any) => !f.dias?.length || f.dias.includes(new Date(new Date(e.inicio).getTime() - 3 * 3600e3).getUTCDay());
  const pode = (v: string, f: string) => D.vf.some((x: any) => x.voluntario_id === v && x.funcao_id === f);
  const bl = (v: string, d: string) => D.bloq.some((b: any) => b.voluntario_id === v && b.data === d);
  const cont: Record<string, number> = {}; D.celulas.forEach((x: any) => { if (x.voluntario_id) cont[x.voluntario_id] = (cont[x.voluntario_id] || 0) + 1; });
  const novos: any[] = [], vazios: string[] = [], mensal: Record<string, string> = {};
  for (const f of D.funcoes.filter((f: any) => f.mensal)) { const x = D.celulas.find((x: any) => x.funcao_id === f.id && x.voluntario_id); if (x) mensal[f.id] = x.voluntario_id; }
  for (const e of D.eventos) for (const f of D.funcoes) {
    if (!vale(f, e)) continue;
    let falta = f.qtd - [...D.celulas, ...novos].filter((x: any) => x.evento_id === e.id && x.funcao_id === f.id).length;
    while (falta-- > 0) {
      const ja = new Set([...D.celulas, ...novos].filter((x: any) => x.evento_id === e.id).map((x: any) => x.voluntario_id));
      let cs = D.vols.filter((v: any) => v.ativo && pode(v.id, f.id) && !bl(v.id, dia(e)) && !ja.has(v.id));
      if (f.mensal && mensal[f.id]) cs = cs.filter((v: any) => v.id === mensal[f.id]);
      if (!cs.length) { vazios.push(`${dia(e)} ${f.nome}`); break; }
      cs.sort((x: any, y: any) => (cont[x.id] || 0) - (cont[y.id] || 0) || Math.random() - .5);
      const v = cs[0]; if (f.mensal) mensal[f.id] = v.id;
      novos.push({ evento_id: e.id, funcao_id: f.id, voluntario_id: v.id, nome: v.nome }); cont[v.id] = (cont[v.id] || 0) + 1;
    }
  }
  if (novos.length) await chk(c.sb.from("escala_celulas").insert(novos));
  c.acoes.push(`Preencheu ${novos.length} lugar(es) da escala de ${mes}`);
  return { preenchidos: novos.length, sem_ninguem: vazios.slice(0, 40) };
}


export { TOOLS, chamar, executar, substituir, politicaDe, resumoDe };
export type { Ctx };
