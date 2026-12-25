// Prova do assistente: pedidos reais num banco de mentira, em memória. Nada toca os dados da igreja.
// Serve para saber se um modelo dá conta antes de usar, seja qual for a IA.
import { conversar, contexto, instrucoes } from "./motor.ts";
import { executarLote, local, semAcento, type Ctx } from "./ferramentas.ts";
type Linha = Record<string, any>;
class Q {
  f: ((r: Linha) => boolean)[] = []; op = "sel"; v: any; o?: string; um = false; max = 1e9; conf?: string[];
  constructor(private db: Record<string, Linha[]>, private t: string) {}
  select() { return this; } insert(v: any) { this.op = "ins"; this.v = [v].flat(); return this; } update(v: any) { this.op = "upd"; this.v = v; return this; } delete() { this.op = "del"; return this; }
  upsert(v: any, o?: any) { this.op = "ups"; this.v = [v].flat(); this.conf = String(o?.onConflict || "id").split(","); return this; }
  eq(k: string, v: any) { this.f.push(r => r[k] === v); return this; } is(k: string, v: any) { this.f.push(r => (r[k] ?? null) === v); return this; } in(k: string, v: any[]) { this.f.push(r => v.includes(r[k])); return this; }
  gte(k: string, v: any) { this.f.push(r => r[k] >= v); return this; } lte(k: string, v: any) { this.f.push(r => r[k] <= v); return this; } lt(k: string, v: any) { this.f.push(r => r[k] < v); return this; } gt(k: string, v: any) { this.f.push(r => r[k] > v); return this; }
  not(k: string, _o: string, v: any) { this.f.push(r => (r[k] ?? null) !== v); return this; } order(k: string) { this.o ??= k; return this; } limit(n: number) { this.max = n; return this; } single() { this.um = true; return this; } maybeSingle() { this.um = true; return this; }
  then(ok: (x: any) => void) {
    const T = this.db[this.t] ??= []; let d = T.filter(r => this.f.every(f => f(r)));
    const nova = (x: Linha) => { const n = { id: crypto.randomUUID(), ...x }; T.push(n); return n; };
    if (this.op === "ins") d = this.v.map(nova);
    if (this.op === "ups") d = this.v.map((x: Linha) => { const j = T.find(r => this.conf!.every(k => r[k] === x[k])); return j ? Object.assign(j, x) : nova(x); });
    if (this.op === "upd") d.forEach(r => Object.assign(r, this.v)); if (this.op === "del") this.db[this.t] = T.filter(r => !d.includes(r));
    if (this.o) { const k = this.o; d = [...d].sort((a, b) => a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0); }
    d = d.slice(0, this.max).map(x => ({ ...x })); ok({ data: this.um ? d[0] ?? null : d, error: null });
  }
}
function banco() {
  const id = () => crypto.randomUUID(), hoje = local(new Date().toISOString()).slice(0, 10), ds = new Date(hoje + "T12:00:00Z").getUTCDay();
  const dia = (n: number, h: string) => new Date(new Date(hoje + "T" + h + ":00-03:00").getTime() + n * 864e5).toISOString(); const sab = (6 - ds + 7) % 7 || 7;
  const E = { sab: id(), can: id(), sab2: id(), dom: id() }, db: Record<string, Linha[]> = { programa_itens: [], equipe_dia: [], anexos: [], bloqueios: [], escala_celulas: [],
    eventos: [{ id: E.sab, titulo: "Culto de Adoração", inicio: dia(sab, "08:45") }, { id: E.dom, titulo: "Culto Evangelístico", inicio: dia(sab + 1, "19:00") }, { id: E.can, titulo: "Cantata de Natal", inicio: dia(sab + 3, "19:30") }, { id: E.sab2, titulo: "Culto de Adoração", inicio: dia(sab + 7, "08:45") }] };
  const poe = (ev: string, l: [string, string | null, number | null, string?][]) => l.forEach(([titulo, horario, duracao_min, responsavel_nome], k) => db.programa_itens.push({ id: id(), evento_id: ev, pai_id: null, ordem: k + 1, titulo, horario, duracao_min, responsavel_nome: responsavel_nome || null }));
  poe(E.sab, [["ORAÇÃO", "08:45", 1], ["BOAS-VINDAS", "08:46", 4, "CARLOS"], ["HINO INICIAL", "08:50", 5], ["VÍDEO – REVERÊNCIA", "08:55", 2], ["OFERTÓRIO", "08:57", 5], ["MENSAGEM MUSICAL", "09:02", 5, "ANA LIMA"], ["SERMÃO", "09:07", 30, "PR. MARCOS"], ["ORAÇÃO FINAL", "09:37", 3]]);
  poe(E.can, [["Contagem regressiva", "19:20", 10], ["Abertura", null, 1], ...[1, 2, 3, 4, 5, 6].flatMap(n => [["Cena " + n, null, null], ["Música " + n + " – Canto", null, null]] as [string, null, null][]), ["Oração final", null, 2]]);
  const F = [["SOM", "s"], ["CÂMERAS", "p"]].map(([nome, m], k) => ({ id: id(), nome, ordem: k, qtd: 1, dias: null, mensal: false, ativo: true, ministerio_id: m })); db.funcoes_escala = F;
  db.voluntarios = ["ANA LIMA", "BRUNO ALVES", "JOÃO PEDRO REIS"].map(nome => ({ id: id(), nome, ativo: true })); db.voluntario_funcoes = db.voluntarios.map(v => ({ voluntario_id: v.id, funcao_id: F[0].id }));
  return { db, E };
}
const P = (db: any, ev: string) => db.programa_itens.filter((i: Linha) => i.evento_id === ev && !i.pai_id).sort((a: Linha, b: Linha) => a.ordem - b.ordem);
const seq = (l: Linha[]) => l.every((i, k) => { if (!k) return true; const a = l[k - 1]; const m = (h: string) => h ? +h.slice(0, 2) * 60 + +h.slice(3) : NaN; return m(a.horario) + (a.duracao_min || 0) === m(i.horario); });
type Caso = { pedido: string; arquivos?: Ctx["arquivos"] | ((db: any, E: any) => Ctx["arquivos"]); antes?: (db: any, E: any) => void; ok: (db: any, E: any, r: string, c: Ctx) => boolean };
export const CASOS: Caso[] = [
  { pedido: "Na cantata coloque 4 minutos em cada música e 2 minutos em cada cena e arrume os horários", ok: (db, E) => { const l = P(db, E.can); return l.filter((i: Linha) => /^Mús/.test(i.titulo)).every((i: Linha) => i.duracao_min === 4) && l.filter((i: Linha) => /^Cena/.test(i.titulo)).every((i: Linha) => i.duracao_min === 2) && l.length === 15 && seq(l); } },
  { pedido: "Os horários do culto de sábado estão embolados, arruma pra mim", antes: (db, E) => { const l = P(db, E.sab); for (const [k, h] of [[3, "09:40"], [5, "08:50"], [7, null]] as [number, any][]) db.programa_itens.find((i: Linha) => i.id === l[k].id).horario = h; }, ok: (db, E) => { const l = P(db, E.sab); return l.length === 8 && l[0].horario === "08:45" && seq(l); } },
  { pedido: "No sábado passa a mensagem musical para depois do sermão", ok: (db, E) => { const l = P(db, E.sab), k = (t: string) => l.findIndex((i: Linha) => i.titulo === t); return l.length === 8 && k("MENSAGEM MUSICAL") === k("SERMÃO") + 1; } },
  { pedido: "Atrasa o culto de sábado inteiro em 10 minutos", ok: (db, E) => { const l = P(db, E.sab); return l[0].horario === "08:55" && l[7].horario === "09:47"; } },
  { pedido: "Quem vai pregar o sermão no sábado e que horas começa?", ok: (_d, _E, r) => /MARCOS/.test(semAcento(r)) && /0?9[:hH]0?7/.test(r) },
  { pedido: "Tira o vídeo de reverência do culto de sábado", ok: (db, E) => { const l = P(db, E.sab); return l.length === 7 && !l.some((i: Linha) => /REVER/.test(i.titulo)); } },
  { pedido: "Monta o Culto de Adoração do outro sábado com base no deste sábado", ok: (db, E) => P(db, E.sab2).length === 8 && P(db, E.sab).length === 8 },
  { pedido: "Escala o Bruno no som no culto de sábado", ok: (db, E) => db.escala_celulas.length === 1 && db.escala_celulas[0].nome === "BRUNO ALVES" && db.escala_celulas[0].evento_id === E.sab },
  { pedido: "Quem vai cantar a mensagem musical no sábado agora é a Joana Reis", ok: (db, E) => P(db, E.sab).find((i: Linha) => i.titulo === "MENSAGEM MUSICAL")?.responsavel_nome?.toUpperCase() === "JOANA REIS" && !db.escala_celulas.length },
  { pedido: "Cria um Culto de Oração para daqui a duas quartas às 19:30, com oração de 5 minutos, louvor de 15 e sermão de 25 com o Pr. Paulo", ok: (db, E) => { const e = db.eventos.find((x: Linha) => !Object.values(E).includes(x.id)); if (!e || db.eventos.length !== 5) return false; const l = P(db, e.id); return l.length === 3 && l.map((i: Linha) => i.duracao_min).join() === "5,15,25" && /19:30/.test(local(e.inicio)); } },
  { pedido: "O sermão de sábado passou para 45 minutos, deixa o resto certo", ok: (db, E) => { const l = P(db, E.sab); return l[6].duracao_min === 45 && l[7].horario === "09:52" && seq(l); } },
  { pedido: "Como eu mando um link para a cantora enviar o playback dela?", ok: (db, _E, r) => /MENU|PARTE/.test(semAcento(r)) && /AGENDA|LINK PARA ALGUEM/.test(semAcento(r)) && db.anexos.length === 0 },
  { pedido: "Coloca esses arquivos no culto de sábado", arquivos: [{ n: 1, nome: "playback ana lima.mp3", tipo: "audio/mpeg", tamanho: 4e6, dur: 262 }, { n: 2, nome: "Sermao Gratidao.pptx", tipo: "slide", tamanho: 14e6 }],
    ok: (db, E, _r, c) => { const l = P(db, E.sab), e = c.envios || [], id = (t: string) => l.find((i: Linha) => i.titulo === t).id; return e.length === 2 && e.some(x => x.n === 1 && x.item_id === id("MENSAGEM MUSICAL")) && e.some(x => x.n === 2 && x.item_id === id("SERMÃO")); } },
  { pedido: "Organize estes arquivos no programa.", arquivos: (db, E) => { const d = local(db.eventos.find((e: Linha) => e.id === E.can).inicio); return [{ n: 1, nome: `Abertura ${d.slice(8, 10)}-${d.slice(5, 7)}.mp4`, tipo: "video/mp4", tamanho: 3e7, dur: 55 }]; },
    ok: (db, E, _r, c) => { const e = c.envios || []; return e.length === 1 && e[0].evento_id === E.can && e[0].item_id === P(db, E.can)[1].id; } },
  { pedido: "Organize este arquivo no programa.", arquivos: [{ n: 1, nome: "audio final.mp3", tipo: "audio/mpeg", tamanho: 4e6, dur: 200 }], ok: (_d, _E, r, c) => !c.envios?.length && /\?|QUAL/.test(semAcento(r)) },
];
export async function provar(n: number, prov: string, chave: string, modelos: string[], daIgreja?: string | null) {
  const caso = CASOS[n], { db, E } = banco(); caso.antes?.(db, E);
  const antes = JSON.stringify(db);
  const c: Ctx = { sb: { from: (t: string) => new Q(db, t), rpc: () => Promise.resolve({ data: true, error: null }) }, acoes: [], politica: {}, pendentes: [], chamadas: [], arquivos: typeof caso.arquivos === "function" ? caso.arquivos(db, E) : caso.arquivos }, t0 = Date.now();
  const base = { n, total: CASOS.length, pedido: caso.pedido };
  try {
    const hist = [{ role: "user" as const, text: caso.pedido }], r = await conversar({ prov, chave, modelos, sistema: instrucoes("Líder", await contexto(c, hist), daIgreja), hist, arqs: [], c });
    const mexeu = JSON.stringify(db) !== antes; const l = await executarLote(c, c.pendentes!);
    return { ...base, passou: !mexeu && !l.falhas.length && caso.ok(db, E, r.texto, c), resposta: r.texto.slice(0, 400), preparou: c.pendentes!.map(p => p.resumo), falhas: l.falhas, modelo: r.modelo, reserva: r.reserva, segundos: Math.round((Date.now() - t0) / 1000) };
  } catch (e) { return { ...base, passou: false, erro: (e as Error).message, segundos: Math.round((Date.now() - t0) / 1000) }; }
}
