// Ferramentas do assistente. Valem para QUALQUER modelo: aceitam nome, data ou número no lugar de códigos,
// arrumam formatos errados ("9h", "4 min", "sábado"), conferem antes de preparar e devolvem erro que ensina.
// mcp/ferramentas.ts é uma cópia deste arquivo (cp assistente/ferramentas.ts mcp/).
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
  { name: "ver_programa", description: "Mostra o programa completo de um evento: partes (com id e ordem), subitens, equipe do dia.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado") }, ["evento_id"]) },
  { name: "criar_evento", description: "Cria um culto/evento.", parameters: S({ titulo: str("Ex.: Culto de Adoração"), data: str("AAAA-MM-DD"), hora: str("HH:MM"), chegada: str("HH:MM de chegada da equipe (opcional)"), tipo: { type: "string", enum: ["culto", "ensaio", "reuniao", "evento"] } }, ["titulo", "data", "hora"]) },
  { name: "editar_evento", description: "Muda título, data ou hora de início de um culto. Se mudar a hora, os horários das partes andam junto.", parameters: S({ evento_id: str("nome ou data atual do culto"), titulo: str("novo título"), data: str("nova data"), hora: str("nova hora de início HH:MM") }, ["evento_id"]) },
  { name: "anexar_link", description: "Coloca um link (YouTube, Drive...) numa parte do programa.", parameters: S({ evento_id: str("nome ou data do culto"), item_id: str("número ou título da parte"), url: str("o link, igual ao que a pessoa mandou"), titulo: str("nome do vídeo (opcional)") }, ["evento_id", "item_id", "url"]) },
  { name: "anexar_arquivos", description: "Guarda no programa os arquivos que a pessoa mandou na conversa (áudio, slide, vídeo, PDF), cada um na parte certa. Mande todos numa chamada só.", parameters: S({ evento_id: str("nome ou data do culto"), itens: { type: "array", items: { type: "object", properties: { arquivo: str("número ou nome do arquivo na lista de arquivos da conversa"), parte: str("número ou título da parte; 'geral' se for do culto todo") }, required: ["arquivo", "parte"] } } }, ["evento_id", "itens"]) },
  { name: "adicionar_partes", description: "Adiciona partes ao programa de um evento, na ordem dada. Por padrão vão para o fim; use apos_ordem para inserir no meio.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), partes: { type: "array", items: PARTE }, apos_ordem: int("Inserir depois da parte com esta ordem (0 = no começo)") }, ["evento_id", "partes"]) },
  { name: "editar_parte", description: "Altera campos de uma parte existente (só os informados).", parameters: S({ evento_id: str("nome ou data do culto"), item_id: str("número (ordem) ou título da parte. Ex.: 7 ou SERMÃO"), titulo: str(""), horario: str("HH:MM"), duracao_min: int(""), responsavel: str(""), secao: str(""), observacao: str(""), texto_fala: str(""), midia: str("") }, ["item_id"]) },
  { name: "editar_partes", description: "Altera VÁRIAS partes de uma vez (use sempre esta quando for mais de uma). Mande TODAS as partes que mudam numa única chamada, identificadas pela ordem mostrada em ver_programa.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), alteracoes: { type: "array", items: { type: "object", properties: { ordem: int("ordem da parte em ver_programa"), duracao_min: int("minutos"), horario: str("HH:MM"), titulo: str(""), responsavel: str(""), secao: str(""), observacao: str(""), midia: str("") }, required: ["ordem"] } }, recalcular_horarios: { type: "boolean", description: "true = depois refaz os horários em sequência. Use true sempre que mudar durações." } }, ["evento_id", "alteracoes"]) },
  { name: "definir_duracoes", description: "Põe duração por tipo de parte, com regras simples. Ex.: música 4 min, cena 2 min. Já refaz os horários em sequência. É a melhor para 'coloque X min em cada música'.", parameters: S({ evento_id: str("nome ou data do culto"), regras: { type: "array", items: { type: "object", properties: { contem: str("texto que o título da parte contém. Ex.: MÚSICA"), duracao_min: int("minutos") }, required: ["contem", "duracao_min"] } }, demais_min: int("minutos para as partes que não entram em nenhuma regra (opcional)"), so_vazias: { type: "boolean", description: "true = só mexe em partes sem duração" } }, ["evento_id", "regras"]) },
  { name: "copiar_programa", description: "Monta o programa de um culto copiando as partes de outro (com horários ajustados). É a melhor para 'monte o culto com base no último'.", parameters: S({ para_evento: str("nome ou data do culto que vai receber (precisa estar sem partes)"), de_evento: str("culto de onde copiar; sem isso usa o último do mesmo dia da semana"), manter_nomes: { type: "boolean", description: "true copia também os responsáveis" }, manter_musicas: { type: "boolean", description: "true copia também hinos, músicas e vídeos" } }, ["para_evento"]) },
  { name: "analisar_programa", description: "Confere o programa de um culto e lista os problemas: horários que não batem, partes sem duração ou sem responsável, hora de término.", parameters: S({ evento_id: str("nome ou data do culto") }, ["evento_id"]) },
  { name: "recalcular_horarios", description: "Refaz os horários em sequência: cada parte começa quando a anterior termina (horário + duração). É a ferramenta certa para horários embolados, errados ou em branco.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), a_partir_da_ordem: int("padrão 1; partes antes dela não mudam"), inicio: str("HH:MM da primeira parte recalculada (opcional; padrão: o horário que ela já tem ou o início do evento)") }, ["evento_id"]) },
  { name: "mover_parte", description: "Muda uma parte de posição no programa. Depois use recalcular_horarios.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), ordem: int("ordem atual da parte"), depois_da_ordem: int("vai ficar logo depois da parte com esta ordem; 0 = no começo") }, ["evento_id", "ordem", "depois_da_ordem"]) },
  { name: "remover_parte", description: "Remove uma parte (e o que está dentro dela).", parameters: S({ evento_id: str("nome ou data do culto"), item_id: str("número (ordem) ou título da parte. Ex.: 7 ou SERMÃO") }, ["item_id"]) },
  { name: "adicionar_subitens", description: "Coloca hinos/músicas/vídeos dentro de uma parte.", parameters: S({ evento_id: str("nome ou data do culto"), item_id: str("número (ordem) ou título da parte. Ex.: 7 ou SERMÃO"), subitens: { type: "array", items: SUB } }, ["item_id", "subitens"]) },
  { name: "remover_subitem", description: "Tira um hino/música/vídeo de dentro de uma parte.", parameters: S({ subitem_id: str("id do subitem") }, ["subitem_id"]) },
  { name: "ajustar_horarios", description: "Só para atrasar ou adiantar: soma (ou subtrai) os mesmos minutos em todos os horários a partir de uma ordem. Não serve para arrumar horários embolados (use recalcular_horarios).", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), minutos: int("positivo atrasa, negativo adianta"), a_partir_da_ordem: int("padrão 1") }, ["evento_id", "minutos"]) },
  { name: "definir_equipe", description: "Define a equipe do dia (funções e nomes que saem no rodapé do PDF).", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), equipe: { type: "array", items: { type: "object", properties: { funcao: str("Ex.: SOM, MÍDIA, ANCIÃO DO SÁBADO"), nome: str("") }, required: ["funcao", "nome"] } }, substituir_tudo: { type: "boolean", description: "true apaga a equipe atual antes" } }, ["evento_id", "equipe"]) },
  { name: "ver_escala", description: "Mostra a escala de um mês: funções, cultos, quem está em cada função, bloqueios e quem pode fazer cada função.", parameters: S({ mes: str("AAAA-MM") }, ["mes"]) },
  { name: "escalar", description: "Põe uma pessoa numa função de um culto na escala.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), funcao: str("nome da função"), nome: str("nome da pessoa") }, ["evento_id", "funcao", "nome"]) },
  { name: "tirar_da_escala", description: "Tira uma pessoa (ou todos, sem nome) de uma função de um culto.", parameters: S({ evento_id: str("nome ou data do culto. Ex.: Cantata, 2026-12-26, sábado"), funcao: str(""), nome: str("opcional") }, ["evento_id", "funcao"]) },
  { name: "preencher_escala", description: "Preenche automaticamente os lugares vazios da escala do mês, revezando e respeitando bloqueios.", parameters: S({ mes: str("AAAA-MM") }, ["mes"]) },
  { name: "cadastrar_voluntario", description: "Cadastra uma pessoa que serve e as funções que ela faz (ou atualiza as funções se já existir).", parameters: S({ nome: str(""), funcoes: { type: "array", items: { type: "string" } }, telefone: str("") }, ["nome"]) },
  { name: "bloquear_dias", description: "Marca dias em que uma pessoa não pode servir.", parameters: S({ nome: str(""), datas: { type: "array", items: { type: "string" }, description: "AAAA-MM-DD" } }, ["nome", "datas"]) },
];

type Ctx = { sb: any; acoes: string[]; adm?: any; uid?: string; politica?: Record<string, string>; pendentes?: any[]; lote?: string; chamadas?: any[]; eventoAtual?: string; arquivos?: { n: number; nome: string; tipo?: string; tamanho: number; dur?: number; texto?: string; posto?: string; novo?: boolean; pista?: { id: string | null; culto: string; forte: boolean; por: string } }[]; envios?: { n: number; nome: string; evento_id: string; item_id: string | null; parte: string; culto?: string }[]; ditos?: string[]; naTela?: string; opcoes?: { rotulo: string; valor: string }[] };
const LEITURA = new Set(["listar_eventos", "ver_programa", "ver_escala", "analisar_programa"]);
const politicaDe = (c: Ctx, nome: string) => (c.politica || {})[nome === "definir_duracoes" ? "editar_partes" : nome] || (LEITURA.has(nome) ? "livre" : "confirmar");
function resumoDe(nome: string, a: any): string {
  const n = (x: any) => Array.isArray(x) ? x.length : 0;
  switch (nome) {
    case "criar_evento": return `Criar o evento "${a.titulo}" em ${a.data} às ${a.hora}`;
    case "editar_evento": return `Mudar o culto ${a.nome}: ${[a.titulo && "título " + a.titulo, a.data && "dia " + a.data, a.hora && "às " + a.hora].filter(Boolean).join(", ")}`;
    case "anexar_link": return `Pôr o link ${String(a.url).slice(0, 80)} em ${a.nome}`;
    case "anexar_arquivos": return `Guardar ${n(a.itens)} arquivo(s) na programação ${a.culto || "nova"}: ${(a.itens || []).map((x: any) => `${x.nome} em ${x.parte}`).join("; ")}`;
    case "adicionar_partes": return `Adicionar ${n(a.partes)} parte(s): ${(a.partes || []).map((p: any) => p.titulo).slice(0, 12).join(", ")}${n(a.partes) > 12 ? "…" : ""}`;
    case "editar_parte": { const { item_id, nome: np, ...r } = a; return `Alterar ${np || "uma parte"} (${Object.entries(r).map(([k, v]) => k + ": " + v).join("; ").slice(0, 160)})`; }
    case "editar_partes": return `Alterar ${n(a.alteracoes)} parte(s): ${(a.alteracoes || []).map((x: any) => { const { ordem, item_id, nome, ...r } = x; return `${nome || "parte " + ordem} (${Object.entries(r).map(([k, v]) => k === "duracao_min" ? v + " min" : k === "horario" ? "às " + v : k + ": " + v).join(", ")})`; }).join(", ").slice(0, 1500)}${a.recalcular_horarios ? " e refazer os horários em sequência" : ""}`;
    case "copiar_programa": return `Montar o programa de ${a.para_nome || a.para_evento} copiando de ${a.de_nome}${a.manter_nomes ? ", com os nomes" : ", sem os nomes"}${a.manter_musicas ? " e com as músicas" : " e sem as músicas"}`;
    case "recalcular_horarios": return `Refazer os horários em sequência${a.a_partir_da_ordem > 1 ? " a partir da parte " + a.a_partir_da_ordem : ""}${a.inicio ? ", começando às " + a.inicio : ""}`;
    case "mover_parte": return `Mover ${a.nome || "a parte " + a.ordem} para ${a.depois_nome ? "depois de " + a.depois_nome : "o começo"}`;
    case "remover_parte": return `Remover a parte ${a.nome || ""}`.trim();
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
// ---------- entender o que a IA mandou (qualquer formato razoável) ----------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ref = (v: any) => typeof v === "string" && /^\$p\d+\./.test(v);
const hojeLocal = () => local(new Date().toISOString()).slice(0, 10);
const somaDias = (d: string, n: number) => new Date(new Date(d + "T12:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
const diaSem = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const DIAS_N = DSEM.map(semAcento), MESES_N = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
function lerHora(v: any): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const t = String(v).trim(); const m = t.match(/^(\d{1,2})\s*[:hH.]\s*(\d{1,2})?/) || t.match(/^(\d{1,2})(\d{2})$/) || t.match(/^(\d{1,2})$/);
  const h = m ? +m[1] : 99, mi = m && m[2] ? +m[2] : 0; if (h > 23 || mi > 59) throw new Error(`Horário inválido: "${v}". Use HH:MM, ex.: 09:30`);
  return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
}
const lerInt = (v: any) => { if (v === undefined || v === null || v === "") return undefined; const m = String(v).match(/-?\d+/); if (!m) throw new Error(`Número inválido: "${v}"`); return parseInt(m[0]); };
// acha uma data dentro do texto: 2026-12-26, 26/12, hoje, amanhã, sábado (o próximo)
function acharData(v: any): string | null {
  const t = semAcento(String(v ?? "")), hoje = hojeLocal();
  let m = t.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  m = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (m) { const p = (a: number) => `${a}-${m![2].padStart(2, "0")}-${m![1].padStart(2, "0")}`; if (m[3]) return p(m[3].length === 2 ? 2000 + +m[3] : +m[3]);
    const y = +hoje.slice(0, 4); return [y - 1, y, y + 1].map(p).sort((a, b) => Math.abs(+new Date(a) - +new Date(hoje)) - Math.abs(+new Date(b) - +new Date(hoje)))[0]; }
  if (/\bDEPOIS DE AMANHA\b/.test(t)) return somaDias(hoje, 2); if (/\bAMANHA\b/.test(t)) return somaDias(hoje, 1); if (/\bHOJE\b/.test(t)) return hoje; if (/\bONTEM\b/.test(t)) return somaDias(hoje, -1);
  const k = DIAS_N.findIndex(d => new RegExp("\\b" + d + "\\b").test(t));
  if (k >= 0) { let n = (k - diaSem(hoje) + 7) % 7; if (/PASSAD|ULTIM/.test(t)) n = n === 0 ? -7 : n - 7; else if (/\bOUTRO\b|QUE VEM|\bSEGUINTE\b/.test(t)) n += 7; return somaDias(hoje, n); }
  return null;
}
const lerData = (v: any) => { const d = acharData(v); if (!d) throw new Error(`Data inválida: "${v}". Use AAAA-MM-DD`); return d; };
function lerMes(v: any): string {
  const t = semAcento(String(v ?? "")), hoje = hojeLocal(); let m = t.match(/(\d{4})-(\d{1,2})/); if (m) return m[1] + "-" + m[2].padStart(2, "0");
  m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m) return m[2] + "-" + m[1].padStart(2, "0");
  const y = +hoje.slice(0, 4), mh = +hoje.slice(5, 7), f = (a: number, b: number) => { const d = new Date(Date.UTC(a, b - 1, 1)); return d.toISOString().slice(0, 7); };
  const k = MESES_N.findIndex(x => t.includes(x)); if (k >= 0) { const a = t.match(/\d{4}/); return f(a ? +a[0] : k + 1 < mh - 5 ? y + 1 : y, k + 1); }
  return /QUE VEM|PROXIM|SEGUINTE/.test(t) ? f(y, mh + 1) : f(y, mh);
}
const lista = (v: any): any[] => { if (typeof v === "string") { try { v = JSON.parse(v); } catch { v = v.split(/[,;\n]/).map(x => x.trim()).filter(Boolean); } } return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; };
const palavras = (t: string) => semAcento(t).replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 1 && !/^(DE|DA|DO|DAS|DOS|EM|NO|NA|O|A|E|DIA|PARTE)$/.test(w));
const quandoEv = (e: any) => `${e.titulo} em ${local(e.inicio).slice(0, 10)} (${DSEM[diaSem(local(e.inicio).slice(0, 10))]}) às ${local(e.inicio).slice(11, 16)}`;
const cultoCurto = (e: any) => { const l = local(e.inicio); return `${e.titulo}, ${DSEM[diaSem(l.slice(0, 10))]} ${l.slice(8, 10)}/${l.slice(5, 7)} às ${l.slice(11, 16)}`; };
// data escrita num nome de arquivo ou texto: 26-12, 26.12.2026, 2026-12-26, 26 de dezembro. certa = com ano ou mês por extenso
function dataEscrita(t: string): { d: string; certa: boolean } | null {
  t = semAcento(t); const y = +hojeLocal().slice(0, 4), ok = (a: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  const perto = (m: number, d: number) => { const h = +new Date(hojeLocal()); return [y - 1, y, y + 1].map(a => ok(a, m, d)).filter(Boolean).sort((p, q) => Math.abs(+new Date(p!) - h) - Math.abs(+new Date(q!) - h))[0] || null; };
  let m = t.match(/(?<!\d)(20\d\d)[-_.\/ ](\d{1,2})[-_.\/ ](\d{1,2})(?!\d)/), d = m && ok(+m[1], +m[2], +m[3]); if (d) return { d, certa: true };
  m = t.match(/(?<!\d)(\d{1,2})[-_.\/ ](\d{1,2})[-_.\/ ](20\d\d|\d\d)(?!\d)/); d = m && ok(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]); if (d) return { d, certa: true };
  m = t.match(new RegExp("(?<!\\d)(\\d{1,2})[ _-]*(?:DE[ _-]*)?(" + MESES_N.join("|") + ")")); d = m && perto(MESES_N.indexOf(m[2]) + 1, +m[1]); if (d) return { d, certa: true };
  m = t.match(/(?<!\d)(\d{1,2})[-_.\/](\d{1,2})(?!\d)/); d = m && perto(+m[2], +m[1]); return d ? { d, certa: false } : null;
}
// de qual programação é cada arquivo: a data manda; nome do culto e pessoa são só indício
async function acharPistas(c: Ctx) {
  const ev = await chk(c.sb.from("eventos").select("id,titulo,inicio").gte("inicio", new Date(Date.now() - 12 * 36e5).toISOString()).lte("inicio", new Date(Date.now() + 60 * 864e5).toISOString()).order("inicio"));
  const its = ev.length ? await chk(c.sb.from("programa_itens").select("evento_id,responsavel_nome").in("evento_id", ev.map((e: any) => e.id))) : [];
  const so = (l: any[]) => { const s = [...new Set(l)]; return s.length === 1 ? ev.find((e: any) => e.id === s[0]) : null; };
  for (const z of c.arquivos || []) {
    const nome = z.nome.replace(/\.\w{2,5}$/, ""), w = palavras(nome.replace(/[_\-.]/g, " ")), cab = (z.texto || "").slice(0, 600);
    for (const [t, por] of [[nome, "data no nome do arquivo"], [cab, "data dentro do arquivo"]]) {
      const x = dataEscrita(t); if (!x) continue; const l = ev.filter((e: any) => local(e.inicio).slice(0, 10) === x.d);
      if (l.length) { const e = l.find((e: any) => palavras(e.titulo).some(p => p.length > 4 && p !== "CULTO" && w.includes(p))) || l[0]; z.pista = { id: e.id, culto: l.length > 1 && e === l[0] ? l.map(cultoCurto).join(" ou ") : cultoCurto(e), forte: l.length === 1, por }; break; }
      if (x.certa && por.includes("nome")) { z.pista = { id: null, culto: `${x.d.slice(8)}/${x.d.slice(5, 7)}, sem programação futura cadastrada nesse dia`, forte: true, por }; break; }
    }
    if (z.pista) continue;
    const pt = so(ev.filter((e: any) => palavras(e.titulo).some(p => p.length > 4 && !/^(CULTO|ESPECIAL|PROGRAMA)$/.test(p) && w.includes(p))).map((e: any) => e.id));
    const pp = so(its.filter((i: any) => { const r = palavras(i.responsavel_nome || "").filter(p => p.length > 2 && !/^(PR|PASTOR|IRMAO|IRMA|EQUIPE|GRUPO|MINISTERIO)$/.test(p)); return r.length && r.slice(0, 2).every(p => w.includes(p)); }).map((i: any) => i.evento_id));
    const e = pt || pp; if (e) z.pista = { id: e.id, culto: cultoCurto(e), forte: false, por: pt ? "nome do culto no arquivo" : "nome da pessoa, que só está nesse culto" };
  }
}
// quem escolhe a programação é a pessoa. Sem ela dizer, o sistema pergunta; a pista só vira a primeira sugestão
async function perguntaDestino(c: Ctx, zs: any[]) {
  const fut = await chk(c.sb.from("eventos").select("id,titulo,inicio").gte("inicio", new Date(Date.now() - 12 * 36e5).toISOString()).lte("inicio", new Date(Date.now() + 60 * 864e5).toISOString()).order("inicio"));
  const cp = zs.filter(z => z.pista?.id).sort((x, y) => +y.pista.forte - +x.pista.forte), sug = [...new Set([...cp.map(z => z.pista.id), c.naTela])];
  const l = [...sug.map(id => fut.find((e: any) => e.id === id)).filter(Boolean), ...fut.filter((e: any) => !sug.includes(e.id))].slice(0, 6);
  const opcoes = l.map((e: any) => { const d = local(e.inicio); return { rotulo: cultoCurto(e), valor: `Para: ${e.titulo}, ${DSEM[diaSem(d.slice(0, 10))]} ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` }; });
  if (zs.some(z => /pdf|image\/|word|\.docx?$/i.test((z.tipo || "") + " " + z.nome))) opcoes.push({ rotulo: "Criar uma programação nova com o arquivo", valor: "É uma programação nova. Crie o culto a partir do arquivo." });
  const pistas = cp.slice(0, 4).map(z => `${z.nome}: parece ser de ${z.pista.culto} (${z.pista.por}).`).join("\n");
  c.opcoes = opcoes;
  return `Para qual programação ${zs.length > 1 ? "são estes arquivos" : "é este arquivo"}?${pistas ? "\n" + pistas : ""}${zs.length > 1 ? "\nSe forem de programações diferentes, escreva qual vai para cada uma." : ""}`;
}
async function conferirDestino(c: Ctx, e: any, zs: any[]) {
  if (c.ditos?.includes(e.id) || c.pendentes?.some(p => p.args.evento_id === e.id && !/anexar/.test(p.ferramenta))) return;
  throw new Error(`A pessoa não disse que ${zs.map(z => z.nome).join(", ")} vai para ${cultoCurto(e)}. Não escolha por ela, nem pela pista. Responda só com esta pergunta: ${await perguntaDestino(c, zs)}`);
}
// culto pelo id, nome, data ou os dois; sem nada, o último de que se falou
async function resolverEvento(c: Ctx, v: any): Promise<any> {
  if (v === undefined || v === null || v === "") { if (!c.eventoAtual) throw new Error("Diga qual culto (nome ou data)."); v = c.eventoAtual; }
  if (UUID.test(v)) { const e = await chk(c.sb.from("eventos").select("id,titulo,inicio").eq("id", v).maybeSingle()); if (e) { c.eventoAtual = e.id; return e; } }
  const ev = await chk(c.sb.from("eventos").select("id,titulo,inicio").gte("inicio", new Date(Date.now() - 70 * 864e5).toISOString()).lte("inicio", new Date(Date.now() + 200 * 864e5).toISOString()).order("inicio"));
  const dia = acharData(v), agora = Date.now() - 6 * 36e5;
  const ps = palavras(String(v).replace(/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\d{1,2}[:h]\d{0,2}/gi, " ")).filter(w => !DIAS_N.some(d => d.startsWith(w)) && !/^(HOJE|AMANHA|ONTEM|DEPOIS|PROXIMO|PROXIMA|ULTIMO|ULTIMA|PASSADO|PASSADA|FEIRA|OUTRO|QUE|VEM|DESTE|ESTE|SEGUINTE|UUID|ID|AS)$/.test(w));
  const bate = (e: any) => { const t = palavras(e.titulo); return ps.filter(w => t.some(x => x === w || x.startsWith(w) || w.startsWith(x) && x.length > 3)).length; };
  let cs = dia ? ev.filter((e: any) => local(e.inicio).slice(0, 10) === dia) : ev;
  if (ps.length) { const so = ps.filter(w => !/^(CULTO|EVENTO|PROGRAMA|PROGRAMACAO)$/.test(w)).length, melhor = Math.max(0, ...cs.map(bate)); let f = melhor ? cs.filter((e: any) => bate(e) === melhor) : [];
    if (!dia && so && melhor < ps.length) f = cs.filter((e: any) => { const t = palavras(e.titulo); return ps.filter(w => !/^(CULTO|EVENTO|PROGRAMA|PROGRAMACAO)$/.test(w)).every(w => t.some(x => x.startsWith(w) || w.startsWith(x) && x.length > 3)); }); // nome que não existe não pode cair em outro culto
    if (f.length) cs = f; else if (!dia) cs = []; }
  else if (!dia && !/PROXIM|ULTIM/.test(semAcento(String(v)))) cs = [];
  const perto = ev.filter((e: any) => Math.abs(+new Date(e.inicio) - Date.now()) < 25 * 864e5).map(quandoEv).join("; ");
  if (!cs.length) throw new Error(`Não achei o culto "${v}". Cultos próximos: ${perto || "nenhum"}`);
  if (dia && cs.length > 1) throw new Error(`Há mais de um culto nesse dia: ${cs.map(quandoEv).join("; ")}. Diga o nome.`);
  const fut = cs.filter((e: any) => +new Date(e.inicio) >= agora), pas = cs.filter((e: any) => +new Date(e.inicio) < agora);
  const e = /ULTIM|PASSAD/.test(semAcento(String(v))) ? pas[pas.length - 1] || fut[0] : fut[0] || pas[pas.length - 1];
  c.eventoAtual = e.id; return e;
}
const partesDe = async (c: Ctx, ev: string) => await chk(c.sb.from("programa_itens").select("*").eq("evento_id", ev).is("pai_id", null).order("ordem"));
// parte pela ordem, título ou id
function acharParte(its: any[], v: any): any {
  const t = semAcento(String(v ?? "")).replace(/^(PARTE|ORDEM|ITEM|N[Oº]?\.?)\s*(?=\d+$)/, "");
  const lst = () => its.map(i => i.ordem + " " + i.titulo).join("; ");
  if (/^\d+$/.test(t)) { const p = its.find(i => i.ordem === +t); if (p) return p; throw new Error(`Não existe a parte ${t}. Partes: ${lst()}`); }
  const id = its.find(i => i.id === v); if (id) return id;
  const ps = palavras(t); let cs = its.filter(i => semAcento(i.titulo) === t);
  if (!cs.length && t) cs = its.filter(i => semAcento(i.titulo).includes(t));
  if (!cs.length && ps.length) cs = its.filter(i => { const x = palavras(i.titulo); return ps.every(w => x.some(z => z.startsWith(w) || w.startsWith(z) && z.length > 3)); });
  if (cs.length === 1) return cs[0];
  throw new Error(cs.length ? `Mais de uma parte com "${v}": ${cs.map(i => i.ordem + " " + i.titulo).join("; ")}. Use o número.` : `Não achei a parte "${v}". Partes: ${lst()}`);
}
// também acha pelo nome do hino/vídeo que está dentro de uma parte
async function acharAlvo(c: Ctx, ev: string, v: any): Promise<{ id: string | null; titulo: string }> {
  if (v === undefined || v === null || /^(GERAL|CULTO|TODO|NENHUMA)/.test(semAcento(String(v)))) return { id: null, titulo: "arquivos gerais" };
  const t = await chk(c.sb.from("programa_itens").select("*").eq("evento_id", ev).order("ordem"));
  try { return acharParte(t.filter((i: any) => !i.pai_id), v); }
  catch (e) { try { return acharParte(t.filter((i: any) => i.pai_id && i.titulo).map((i: any) => ({ ...i, ordem: -1 })), v); } catch { throw e; } }
}
function acharNome(l: any[], v: any, oque: string, livre = false): any {
  const t = semAcento(String(v ?? "")), ps = palavras(t); let cs = l.filter(x => semAcento(x.nome) === t);
  if (!cs.length && ps.length) cs = l.filter(x => { const y = palavras(x.nome); return ps.every(w => y.some(z => z.startsWith(w))); });
  if (cs.length === 1) return cs[0]; if (!cs.length && livre) return null;
  throw new Error(cs.length ? `Mais de um resultado para "${v}": ${cs.map(x => x.nome).join(", ")}. Diga o nome completo.` : `${oque} "${v}" não existe. Opções: ${l.map(x => x.nome).join(", ")}`);
}
const lerSub = (x: any) => { if (typeof x === "string") x = { titulo: x }; const t = semAcento(x.titulo || x.nome || ""); return { titulo: x.titulo || x.nome || "", tipo: ["hino", "musica", "video", "texto"].includes(x.tipo) ? x.tipo : /\bHA \d+/.test(t) ? "hino" : /^VIDEO/.test(t) ? "video" : "musica" }; };
const lerParte = (x: any) => { if (typeof x === "string") x = { titulo: x }; const o = { ...x };
  if (o.duracao_min === undefined && o.duracao !== undefined) { o.duracao_min = o.duracao; delete o.duracao; }
  for (const k of ["duracao_min", "ordem"]) if (o[k] !== undefined) { const n = lerInt(o[k]); if (n === undefined) delete o[k]; else o[k] = n; }
  if (o.horario !== undefined) { const h = lerHora(o.horario); if (h) o.horario = h; else delete o.horario; }
  if (o.duracao_min < 0 || o.duracao_min > 600) throw new Error("Duração inválida: " + o.duracao_min);
  for (const k of Object.keys(o)) if (o[k] === null || o[k] === "") delete o[k]; // modelo preenchendo campo vazio não apaga dado
  if (o.subitens) o.subitens = lista(o.subitens).map(lerSub); return o; };
const APELIDOS: Record<string, string> = { evento: "evento_id", id_evento: "evento_id", event_id: "evento_id", culto: "evento_id", parte: "item_id", parte_id: "item_id", id_parte: "item_id", item: "item_id", duracao: "duracao_min" };

// problemas de um programa, sem depender da IA
function analisar(e: any, its: any[], subs: any[] = [], anexos: any[] = []) {
  const p: string[] = [], hOk = (h: any) => /^\d{2}:\d{2}$/.test(h || "");
  const semDur = its.slice(0, -1).filter(i => i.duracao_min == null), semHor = its.filter(i => !hOk(i.horario));
  if (semDur.length) p.push(`Sem duração: ${semDur.map(i => i.ordem + " " + i.titulo).join(", ")}`);
  if (semHor.length) p.push(`Sem horário: ${semHor.map(i => i.ordem + " " + i.titulo).join(", ")}`);
  const mal = its.filter((i, k) => { const a = its[k - 1]; return a && hOk(a.horario) && a.duracao_min != null && hOk(i.horario) && somaHora(a.horario, a.duracao_min) !== i.horario; });
  if (mal.length) p.push(`Horário não bate com a parte de cima: ${mal.map(i => { const a = its[its.indexOf(i) - 1]; return `${i.ordem} ${i.titulo} está ${i.horario}, seria ${somaHora(a.horario, a.duracao_min)}`; }).join("; ")}`);
  const vaz = its.filter(i => /[–-]\s*$/.test(i.titulo || "") && !subs.some(s => s.pai_id === i.id)); if (vaz.length) p.push(`Sem o nome do hino ou vídeo: ${vaz.map(i => i.ordem + " " + i.titulo).join(", ")}`);
  const semR = its.filter(i => !i.responsavel_nome && !i.responsavel_id && !/^(HINO|V[IÍ]DEO|SLIDE|CONTAGEM)/i.test(i.titulo || "")); if (semR.length) p.push(`Sem responsável: ${semR.map(i => i.ordem + " " + i.titulo).join(", ")}`);
  const u = its[its.length - 1];
  return { culto: quandoEv(e), partes: its.length, termina: u && hOk(u.horario) ? somaHora(u.horario, u.duracao_min || 0) : null, problemas: p, sem_duracao: semDur.length, fora_de_sequencia: mal.length };
}

// arruma os argumentos, confere se tudo existe e troca nomes por ids, antes de fazer ou de pedir confirmação
async function preparar(c: Ctx, nome: string, bruto: any): Promise<{ nome: string; args: any }> {
  if (typeof bruto === "string") { try { bruto = JSON.parse(bruto); } catch { bruto = {}; } }
  const a: any = {}; for (const [k, v] of Object.entries(bruto || {})) { const n = APELIDOS[k]; a[n && bruto[n] === undefined ? n : k] = v; }
  for (const k of ["apos_ordem", "a_partir_da_ordem", "minutos", "demais_min"]) if (a[k] !== undefined) a[k] = lerInt(a[k]);
  const ok = (args: any, n = nome) => ({ nome: n, args });
  const ev = async () => { if (ref(a.evento_id)) return null; const e = await resolverEvento(c, a.evento_id); a.evento_id = e.id; return e; };
  // parte indicada sozinha: pode vir id direto, ou nome/número dentro do culto
  const parte = async () => {
    if (UUID.test(a.item_id || "")) { const p = await chk(c.sb.from("programa_itens").select("*").eq("id", a.item_id).maybeSingle()); if (p) { a.evento_id = p.evento_id; c.eventoAtual = p.evento_id; return p; } }
    if (a.item_id === undefined && a.ordem !== undefined) { a.item_id = a.ordem; delete a.ordem; }
    const e = await ev(); if (!e) throw new Error("Este culto ainda não foi criado. Coloque os dados direto em adicionar_partes.");
    const p = acharParte(await partesDe(c, e.id), a.item_id); a.item_id = p.id; return p;
  };
  switch (nome) {
    case "listar_eventos": { if (a.de) a.de = lerData(a.de); if (a.ate) a.ate = lerData(a.ate); return ok(a); }
    case "ver_programa": case "analisar_programa": await ev(); return ok(a);
    case "ver_escala": case "preencher_escala": a.mes = lerMes(a.mes); return ok(a);
    case "criar_evento": { a.data = lerData(a.data); a.hora = lerHora(a.hora); if (!a.titulo || !a.hora) throw new Error("Faltou o título ou a hora do culto."); if (a.chegada) a.chegada = lerHora(a.chegada);
      const ini = new Date(a.data + "T00:00" + TZ), mesmo = await chk(c.sb.from("eventos").select("id,titulo,inicio").gte("inicio", ini.toISOString()).lt("inicio", new Date(+ini + 864e5).toISOString()));
      const j = mesmo.find((e: any) => semAcento(e.titulo) === semAcento(a.titulo)); if (j) throw new Error(`Já existe: ${quandoEv(j)}. Use este culto em vez de criar outro.`); return ok(a); }
    case "editar_evento": { const e = await ev(); if (!e) throw new Error("Este culto ainda não foi criado."); const o: any = { evento_id: e.id, nome: quandoEv(e) }; if (a.titulo && a.titulo !== e.titulo) o.titulo = a.titulo; if (a.data) { const d = lerData(a.data); if (d !== local(e.inicio).slice(0, 10)) o.data = d; } if (a.hora) { const h = lerHora(a.hora); if (h !== local(e.inicio).slice(11, 16)) o.hora = h; } if (Object.keys(o).length < 3) throw new Error("Nada muda com esses dados. Diga o novo título, data ou hora."); return ok(o); }
    case "anexar_link": { const p = await parte(); let u: URL; try { u = new URL(String(a.url).trim()); } catch { throw new Error("Link inválido. Copie o link completo, começando com https://"); } if (!/^https?:$/.test(u.protocol)) throw new Error("Link inválido"); return ok({ evento_id: a.evento_id, item_id: p.id, nome: p.titulo, url: u.href, titulo: a.titulo || u.href.replace(/^https?:\/\/(www\.)?/, "").slice(0, 80) }); }
    case "anexar_arquivos": {
      const arq = c.arquivos || []; if (!arq.length) throw new Error("Nenhum arquivo foi mandado nesta conversa. Peça para a pessoa mandar pelo clipe.");
      const e = await ev(), its = lista(a.itens ?? a.arquivos); if (!its.length) throw new Error("Diga cada arquivo e a parte.");
      const vem = c.pendentes?.some(p => /adicionar_partes|copiar_programa/.test(p.ferramenta) && (p.args.evento_id ?? p.args.para_evento) === a.evento_id); // partes que ainda vão ser criadas neste lote
      const out: any[] = [], zs: any[] = []; for (const x of its) {
        const q = semAcento(String(x.arquivo ?? x.nome ?? "")), num = q.match(/^(?:ARQUIVO\s*)?(\d+)$/), f = arq.filter(z => semAcento(z.nome) === q), g = f.length ? f : arq.filter(z => q.length > 2 && semAcento(z.nome).includes(q));
        const z = f.length === 1 ? f[0] : num ? arq.find(z => z.n === +num[1]) : g.length === 1 ? g[0] : null; if (!z) throw new Error(`Não achei o arquivo "${x.arquivo}". Arquivos: ${arq.map(z => z.n + " " + z.nome).join("; ")}`);
        zs.push(z); let p: any = null; if (e) try { p = await acharAlvo(c, e.id, x.parte); } catch (er) { if (!vem) throw er; }
        out.push({ n: z.n, nome: z.nome, item_id: p ? p.id : undefined, parte: p ? p.titulo : String(x.parte) });
      }
      if (e) await conferirDestino(c, e, zs);
      const novo = !e && c.pendentes?.find(p => p.ferramenta === "criar_evento" && `$p${p.ordem}.evento_id` === a.evento_id);
      return ok({ evento_id: a.evento_id, culto: e ? cultoCurto(e) : novo ? `${novo.args.titulo}, ${novo.args.data.slice(8)}/${novo.args.data.slice(5, 7)}` : undefined, itens: out });
    }
    case "adicionar_partes": await ev(); a.partes = lista(a.partes).map(lerParte); if (!a.partes.length || a.partes.some((p: any) => !p.titulo)) throw new Error("Toda parte precisa de título."); return ok(a);
    case "editar_parte": { const p = await parte(); const { evento_id: _e, ...x } = lerParte(a); if (Object.keys(x).length < 2) throw new Error("Diga o que mudar na parte."); return ok({ ...x, nome: p.titulo }); }
    case "remover_parte": { const p = await parte(); return ok({ item_id: p.id, nome: p.titulo }); }
    case "adicionar_subitens": { const p = await parte(); a.subitens = lista(a.subitens).map(lerSub).filter((x: any) => x.titulo); if (!a.subitens.length) throw new Error("Diga o hino, música ou vídeo."); return ok({ item_id: p.id, subitens: a.subitens, nome: p.titulo }); }
    case "remover_subitem": { if (UUID.test(a.subitem_id || "")) return ok(a); const e = await ev(); const ss = (await chk(c.sb.from("programa_itens").select("id,titulo,pai_id,ordem").eq("evento_id", e.id))).filter((x: any) => x.pai_id).map((x: any) => ({ ...x, nome: x.titulo })); const x = acharNome(ss, a.subitem_id ?? a.titulo, "Hino/vídeo"); return ok({ subitem_id: x.id, nome: x.titulo }); }
    case "ajustar_horarios": await ev(); if (!a.minutos) throw new Error("0 minutos não muda nada. Para arrumar horários embolados use recalcular_horarios."); return ok(a);
    case "recalcular_horarios": await ev(); if (a.inicio) a.inicio = lerHora(a.inicio); return ok(a);
    case "mover_parte": { const e = await ev(); if (!e) throw new Error("Crie o culto primeiro."); const its = await partesDe(c, e.id); const p = acharParte(its, a.ordem ?? a.item_id), z = a.depois_da_ordem ?? a.depois_de, zero = z === 0 || z === "0" || z === undefined, d = zero ? null : acharParte(its, z);
      if (d && d.id === p.id) throw new Error("A parte não pode ir depois dela mesma."); return ok({ evento_id: e.id, item_id: p.id, nome: p.titulo, depois_id: d?.id || null, depois_nome: d?.titulo || null }); }
    case "editar_partes": case "definir_duracoes": {
      const e = await ev(); if (!e) throw new Error("O culto ainda não foi criado. Coloque as durações em adicionar_partes.");
      const its = await partesDe(c, e.id); if (!its.length) throw new Error("Este culto ainda não tem partes."); let alt: any[];
      if (nome === "definir_duracoes") {
        const rg = lista(a.regras).map((x: any) => ({ t: semAcento(x.contem ?? x.titulo ?? x.tipo ?? "").replace(/S$/, ""), m: lerInt(x.duracao_min ?? x.duracao ?? x.minutos) }));
        if (!rg.length && a.demais_min === undefined) throw new Error("Informe as regras, ex.: [{contem:'MÚSICA', duracao_min:4}]");
        const nada = rg.filter((g: any) => !g.t || !its.some((i: any) => semAcento(i.titulo).includes(g.t))); if (nada.length) throw new Error(`Nenhuma parte tem "${nada.map((g: any) => g.t).join('", "')}" no título. Partes: ${its.map((i: any) => i.ordem + " " + i.titulo).join("; ")}`);
        alt = its.filter((i: any) => !a.so_vazias || i.duracao_min == null).map((i: any) => { const g = rg.find((g: any) => semAcento(i.titulo).includes(g.t)); return { i, m: g ? g.m : a.demais_min }; }).filter((x: any) => x.m !== undefined && x.m !== x.i.duracao_min).map((x: any) => ({ ordem: x.i.ordem, item_id: x.i.id, nome: x.i.titulo, duracao_min: x.m }));
        a.recalcular_horarios = true; if (!alt.length) return ok({ evento_id: e.id }, "recalcular_horarios");
      } else {
        alt = lista(a.alteracoes ?? a.partes).map((x: any) => { if (typeof x !== "object" || !x) throw new Error("Cada alteração precisa da ordem da parte e do que muda."); const { ordem: _o, ...sem } = x; const y = lerParte(sem); const p = acharParte(its, x.item_id ?? x.ordem ?? x.titulo); const { item_id: _i, id: _d, nome: _n, ...m } = y; if (m.titulo && x.ordem === undefined && x.item_id === undefined) delete m.titulo; return { ordem: p.ordem, item_id: p.id, nome: p.titulo, ...m }; }).filter((x: any) => Object.keys(x).length > 3);
        if (!alt.length) throw new Error("Informe o que muda em cada parte.");
        if (a.recalcular_horarios === undefined) a.recalcular_horarios = alt.some((x: any) => x.duracao_min !== undefined) && !alt.some((x: any) => x.horario);
      }
      return ok({ evento_id: e.id, alteracoes: alt, recalcular_horarios: !!a.recalcular_horarios }, "editar_partes");
    }
    case "copiar_programa": {
      const para = a.para_evento ?? a.para ?? a.evento_id, atual = c.eventoAtual; const d = ref(para) ? null : await resolverEvento(c, para);
      if (d && (await partesDe(c, d.id)).length) throw new Error(`${quandoEv(d)} já tem programa. Não dá para copiar por cima.`);
      let o: any; const de = a.de_evento ?? a.de;
      if (de) o = await resolverEvento(c, de);
      else { const evs = await chk(c.sb.from("eventos").select("id,titulo,inicio").gte("inicio", new Date(Date.now() - 70 * 864e5).toISOString()).lte("inicio", d ? d.inicio : new Date().toISOString()).order("inicio")); const its = await chk(c.sb.from("programa_itens").select("evento_id").in("evento_id", evs.map((x: any) => x.id)));
        const com = evs.filter((x: any) => x.id !== d?.id && its.some((i: any) => i.evento_id === x.id)); const mesmoDia = d ? com.filter((x: any) => diaSem(local(x.inicio).slice(0, 10)) === diaSem(local(d.inicio).slice(0, 10))) : com; o = mesmoDia[mesmoDia.length - 1]; if (!o) throw new Error("Não achei um culto anterior com programa para copiar. Diga de qual culto copiar."); }
      if (d && o.id === d.id) throw new Error("A origem e o destino são o mesmo culto."); if (!(await partesDe(c, o.id)).length) throw new Error(`${quandoEv(o)} não tem partes para copiar.`);
      c.eventoAtual = d?.id || atual; return ok({ para_evento: d?.id || para, para_nome: d ? quandoEv(d) : "o culto novo", de_evento: o.id, de_nome: quandoEv(o), manter_nomes: !!a.manter_nomes, manter_musicas: !!a.manter_musicas });
    }
    case "definir_equipe": await ev(); a.equipe = lista(a.equipe).filter((x: any) => x?.funcao && x?.nome); if (!a.equipe.length) throw new Error("Informe função e nome."); return ok(a);
    case "escalar": case "tirar_da_escala": { const e = await ev(); if (!e) throw new Error("O culto ainda não foi criado."); const D = await dadosEscalaEv(c, e.id); const f = acharNome(D.funcoes, a.funcao, "Função"); await exigeFuncao(c, f);
      const v = a.nome ? acharNome(D.vols, a.nome, "Pessoa", true) : null; if (nome === "escalar" && !a.nome) throw new Error("Diga quem escalar.");
      if (nome === "escalar" && v) { const dia = local(e.inicio).slice(0, 10); const b = (await chk(c.sb.from("bloqueios").select("*").eq("voluntario_id", v.id))).some((x: any) => x.data === dia); if (b) throw new Error(`${v.nome} bloqueou o dia ${dia}. Escolha outra pessoa ou pergunte se é para escalar mesmo assim pelo app.`); }
      return ok({ evento_id: e.id, funcao: f.nome, ...(a.nome ? { nome: v?.nome || a.nome } : {}) }); }
    case "cadastrar_voluntario": if (!a.nome) throw new Error("Diga o nome."); a.funcoes = lista(a.funcoes); return ok(a);
    case "bloquear_dias": { const vs = await chk(c.sb.from("voluntarios").select("id,nome")); a.nome = acharNome(vs, a.nome, "Pessoa").nome; a.datas = lista(a.datas).map(lerData); if (!a.datas.length) throw new Error("Diga os dias."); return ok(a); }
  }
  return ok(a);
}
async function recalcular(c: Ctx, evento_id: string, de = 1, inicio?: string) {
  const e = await evento(c, evento_id);
  const its = await chk(c.sb.from("programa_itens").select("id,ordem,titulo,horario,duracao_min").eq("evento_id", e.id).is("pai_id", null).order("ordem"));
  const hOk = (h: any) => /^\d{2}:\d{2}$/.test(h || "");
  let prox: string | null = hOk(inicio) ? inicio! : null, n = 0; const sem: string[] = [];
  for (const [k, i] of its.entries()) {
    if (i.ordem < de) continue;
    if (!prox) prox = hOk(i.horario) ? i.horario : k === 0 ? local(e.inicio).slice(11, 16) : null; // depois de parte sem duração, retoma do próximo horário que existir
    if (prox && prox !== i.horario) { await chk(c.sb.from("programa_itens").update({ horario: prox }).eq("id", i.id)); n++; }
    if (i.duracao_min == null && k < its.length - 1) sem.push(i.titulo);
    prox = prox && i.duracao_min != null ? somaHora(prox, i.duracao_min) : null;
  }
  return { horarios_mudados: n, partes_sem_duracao: sem, termina: prox };
}
// toda chamada da IA passa por aqui: aplica as regras do administrador
async function chamar(c: Ctx, nome: string, bruto: any): Promise<unknown> {
  if (!TOOLS.some(t => t.name === nome)) return { erro: `A ferramenta ${nome} não existe. Use uma destas: ${TOOLS.map(t => t.name).join(", ")}` };
  const pol = politicaDe(c, nome);
  c.chamadas?.push({ ferramenta: nome, politica: pol });
  if (pol === "bloqueado") return { erro: "Esta ação foi desativada pelo administrador. Explique à pessoa que ela precisa fazer isso pelo app." };
  const p = await preparar(c, nome, bruto); nome = p.nome; const args = p.args;
  if (pol !== "confirmar") return await executar(c, nome, args);
  const igual = c.pendentes!.find(x => x.ferramenta === nome && JSON.stringify(x.args) === JSON.stringify(args));
  if (igual) return { status: "aguardando_confirmacao", acao: igual.ordem, aviso: "Esta ação já estava preparada. Não repita." };
  const ordem = c.pendentes!.length + 1, resumo = resumoDe(nome, args);
  c.pendentes!.push({ lote: c.lote, ordem, user_id: c.uid, ferramenta: nome, args, resumo });
  const out: any = { status: "aguardando_confirmacao", acao: ordem, preparado: resumo };
  if (nome === "criar_evento") out.evento_id = `$p${ordem}.evento_id`;
  if (nome === "cadastrar_voluntario") out.id = `$p${ordem}.id`;
  if (nome === "editar_partes") { const its = await partesDe(c, args.evento_id); const f = its.slice(0, -1).filter((i: any) => i.duracao_min == null && !c.pendentes!.some(x => x.ferramenta === "editar_partes" && x.args.alteracoes.some((y: any) => y.item_id === i.id && y.duracao_min !== undefined))); if (f.length) out.atencao = `Continuam SEM duração: ${f.map((i: any) => i.ordem + " " + i.titulo).join(", ")}. Se o pedido era para todas, prepare estas também.`; }
  if (nome === "anexar_arquivos") for (const x of args.itens) { const z = c.arquivos!.find(z => z.n === x.n)!; if (z.pista && z.pista.id !== args.evento_id) (out.avise_a_pessoa ??= []).push(`${z.nome} parece ser de ${z.pista.culto} (${z.pista.por})`); }
  if (nome === "anexar_arquivos") { const f = c.arquivos!.filter(x => !x.posto && !c.pendentes!.some(p => p.ferramenta === "anexar_arquivos" && p.args.itens.some((y: any) => y.n === x.n))); if (f.length) out.atencao = `Arquivos ainda sem lugar: ${f.map(x => x.n + " " + x.nome).join(", ")}. Coloque também ou pergunte de quem são (não precisa anexar o arquivo que era só a programação).`; }
  out.aviso = "Preparado, ainda NÃO feito: a pessoa vai tocar em Confirmar. Se faltar algo do pedido, chame a próxima ferramenta; senão, diga em uma frase o que preparou.";
  return out;
}
// executa um lote confirmado; depois confere o programa e diz o que ainda falta
async function executarLote(c: Ctx, pend: any[], aoFim?: (p: any, r: any, erro?: string) => Promise<unknown>) {
  const res: Record<number, any> = {}, falhas: string[] = [], evs = new Set<string>();
  for (const p of pend) {
    if (politicaDe(c, p.ferramenta) === "bloqueado") { falhas.push(p.resumo + ": desativado"); continue; }
    try { const args = substituir(p.args, res); res[p.ordem] = await executar(c, p.ferramenta, args); const e = args.para_evento || args.evento_id; if (e && /partes|horarios|mover|copiar/.test(p.ferramenta)) evs.add(e); await aoFim?.(p, res[p.ordem]); }
    catch (e) { falhas.push(p.resumo + ": " + (e as Error).message); await aoFim?.(p, null, (e as Error).message); }
  }
  const falta: string[] = [];
  for (const id of evs) { const r = analisar(await evento(c, id), await partesDe(c, id)); falta.push(...r.problemas.filter(x => /^(Sem duração|Horário não bate)/.test(x))); }
  return { res, falhas, falta };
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
    case "editar_evento": {
      const e = await chk(sb.from("eventos").select("*").eq("id", a.evento_id).maybeSingle()); if (!e) throw new Error("Culto não encontrado");
      const de = local(e.inicio), ini = new Date((a.data || de.slice(0, 10)) + "T" + (a.hora || de.slice(11, 16)) + TZ), d: any = { inicio: ini.toISOString() };
      if (a.titulo) d.titulo = a.titulo; if (e.fim) d.fim = new Date(+ini + (+new Date(e.fim) - +new Date(e.inicio))).toISOString();
      const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5), dif = a.hora ? min(a.hora) - min(de.slice(11, 16)) : 0;
      if (dif && /^\d{2}:\d{2}/.test(e.chegada || "")) d.chegada = somaHora(e.chegada.slice(0, 5), dif);
      const r = await chk(sb.from("eventos").update(d).eq("id", e.id).select("id")); if (!r.length) throw new Error("Sem permissão para mudar o culto");
      if (dif) for (const i of await partesDe(c, e.id)) if (/^\d{2}:\d{2}$/.test(i.horario || "")) await chk(sb.from("programa_itens").update({ horario: somaHora(i.horario, dif) }).eq("id", i.id));
      c.acoes.push(`Mudou o culto ${a.titulo || e.titulo}`); return { ok: true };
    }
    case "anexar_link": { await chk(sb.from("anexos").insert({ evento_id: a.evento_id, item_id: a.item_id, tipo: "link", titulo: a.titulo, url: a.url })); c.acoes.push(`Pôs o link em ${a.nome}`); return { ok: true }; }
    case "anexar_arquivos": { // quem envia o arquivo é o aparelho da pessoa, depois de confirmar; aqui só sai o destino de cada um
      const e = await evento(c, a.evento_id); const l = []; for (const x of a.itens) { const p = x.item_id !== undefined ? { id: x.item_id, titulo: x.parte } : await acharAlvo(c, e.id, x.parte); l.push({ n: x.n, nome: x.nome, evento_id: e.id, item_id: p.id, parte: p.titulo, culto: cultoCurto(e) }); }
      (c.envios ??= []).push(...l); return { arquivos: l.length };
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
      const { item_id, nome: _n, ...resto } = a; const d = linhaParte({ titulo: resto.titulo, ...resto }); if (!resto.titulo) delete d.titulo;
      const r = await chk(sb.from("programa_itens").update(d).eq("id", item_id).select("titulo"));
      if (!r.length) throw new Error("Parte não encontrada ou sem permissão");
      c.acoes.push(`Alterou a parte ${r[0].titulo}`); return { ok: true };
    }
    case "editar_partes": {
      for (const x of a.alteracoes) {
        const id = x.item_id || (await chk(sb.from("programa_itens").select("id").eq("evento_id", a.evento_id).is("pai_id", null).eq("ordem", x.ordem).maybeSingle()))?.id;
        const d = linhaParte(x); if (!x.titulo) delete d.titulo; if (!Object.keys(d).length) continue;
        const r = id ? await chk(sb.from("programa_itens").update(d).eq("id", id).select("titulo")) : [];
        if (!r.length) throw new Error(`Parte ${x.nome || x.ordem} não encontrada ou sem permissão`);
      }
      c.acoes.push(`Alterou ${a.alteracoes.length} parte(s)`);
      if (!a.recalcular_horarios) return { alteradas: a.alteracoes.length };
      const h = await recalcular(c, a.evento_id); c.acoes.push("Refez os horários em sequência" + (h.termina ? ` (termina às ${h.termina})` : ""));
      return { alteradas: a.alteracoes.length, ...h };
    }
    case "analisar_programa": { const e = await evento(c, a.evento_id), t = await chk(sb.from("programa_itens").select("*").eq("evento_id", e.id).order("ordem")); return analisar(e, t.filter((i: any) => !i.pai_id), t.filter((i: any) => i.pai_id)); }
    case "copiar_programa": {
      const d = await evento(c, a.para_evento), o = await evento(c, a.de_evento); if ((await partesDe(c, d.id)).length) throw new Error("O culto já tem programa");
      const t = await chk(sb.from("programa_itens").select("*").eq("evento_id", o.id).order("ordem")), min = (x: string) => { const [h, m] = local(x).slice(11, 16).split(":").map(Number); return h * 60 + m; }, dif = min(d.inicio) - min(o.inicio);
      const its = t.filter((i: any) => !i.pai_id);
      for (const [k, i] of its.entries()) {
        const n = await chk(sb.from("programa_itens").insert({ evento_id: d.id, ordem: k + 1, titulo: i.titulo, duracao_min: i.duracao_min, horario: /^\d{2}:\d{2}$/.test(i.horario || "") ? somaHora(i.horario, dif) : null, secao: i.secao, obs: i.obs, roteiro: i.roteiro, so_midia: i.so_midia ?? false, fora_liturgia: i.fora_liturgia ?? false, ...(a.manter_nomes ? { responsavel_id: i.responsavel_id, responsavel_nome: i.responsavel_nome } : {}), ...(a.manter_musicas ? { midia: i.midia } : {}) }).select("id").single());
        const ss = t.filter((x: any) => x.pai_id === i.id && (a.manter_musicas || x.tipo_sub === "texto"));
        if (ss.length) await chk(sb.from("programa_itens").insert(ss.map((x: any, j: number) => ({ evento_id: d.id, pai_id: n.id, ordem: j + 1, titulo: x.titulo, tipo_sub: x.tipo_sub, ja_id: x.ja_id ?? null, ja_tipo: x.ja_tipo ?? null, ja_desc: x.ja_desc ?? null }))));
      }
      c.acoes.push(`Montou ${d.titulo} com ${its.length} partes`); return { criadas: its.length };
    }
    case "recalcular_horarios": {
      const h = await recalcular(c, a.evento_id, a.a_partir_da_ordem || 1, a.inicio);
      c.acoes.push(`Refez os horários em sequência: ${h.horarios_mudados} mudaram` + (h.termina ? `, termina às ${h.termina}` : "") + (h.partes_sem_duracao.length ? `. Sem duração: ${h.partes_sem_duracao.join(", ")}` : "")); return h;
    }
    case "mover_parte": {
      const its = await chk(sb.from("programa_itens").select("id,ordem,titulo").eq("evento_id", a.evento_id).is("pai_id", null).order("ordem"));
      const id = a.item_id || its.find((i: any) => i.ordem === a.ordem)?.id, p = its.find((i: any) => i.id === id); if (!p) throw new Error("Parte não encontrada");
      const depois = a.depois_id !== undefined ? a.depois_id : its.find((i: any) => i.ordem === a.depois_da_ordem)?.id;
      const l = its.filter((i: any) => i.id !== id); l.splice(depois ? l.findIndex((i: any) => i.id === depois) + 1 : 0, 0, p);
      for (const [k, i] of l.entries()) if (i.ordem !== k + 1) await chk(sb.from("programa_itens").update({ ordem: k + 1 }).eq("id", i.id));
      c.acoes.push(`Moveu ${p.titulo}`); return { ok: true };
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


export { TOOLS, chamar, executar, executarLote, substituir, politicaDe, resumoDe, analisar, resolverEvento, partesDe, acharData, acharPistas, perguntaDestino, quandoEv, palavras, semAcento, local, chk, DSEM };
export type { Ctx };
