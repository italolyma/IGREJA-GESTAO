const { app, BrowserWindow, shell, Menu, ipcMain, safeStorage, Notification, dialog, screen, globalShortcut } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");
const SITE = "https://iasd-central-imperatriz.pages.dev/";
const P = global.PAINEL || { dir: __dirname, versao: "dev", maior: () => false, abriuBem() {}, dirAtual: null };
const DIR = P.dir; // pasta do código em uso (instalador ou atualização baixada)
const INICIO = SITE + "#painel";
let win;

// O nome "Painel da Mídia" vai no User-Agent; o "í" quebra o login do Supabase (erro de UTF-8). Usa só ASCII.
app.userAgentFallback = app.userAgentFallback.normalize("NFD").replace(/[^\x20-\x7E]/g, "");
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// ===== credencial do dispositivo (pareamento) =====
const arqDisp = () => path.join(app.getPath("userData"), "dispositivo.bin");
function lerDisp() {
  try {
    const b = fs.readFileSync(arqDisp());
    return JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString());
  } catch { return null; }
}
function gravarDisp(o) {
  const t = JSON.stringify(o);
  fs.writeFileSync(arqDisp(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : Buffer.from(t));
}
ipcMain.handle("disp:ler", () => {
  let d = lerDisp();
  if (!d || !d.segredo) { d = { segredo: crypto.randomBytes(32).toString("hex") }; gravarDisp(d); }
  return d;
});
ipcMain.handle("disp:salvar", (e, dados) => { const d = { ...(lerDisp() || {}), ...dados }; gravarDisp(d); return true; });
ipcMain.handle("disp:limpar", () => { gravarDisp({ segredo: crypto.randomBytes(32).toString("hex") }); return true; });
ipcMain.handle("disp:nome", () => os.hostname());

// ===== Liturgias: o pacote do Louvor JA vai sempre para Documentos\Liturgia\<data - culto>\ =====
const limpaNome = t => t.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim().slice(0, 80) || "Culto";
function pastaDaLiturgia(arquivo) {
  // nome gerado pelo site: Liturgia_<titulo>_<dd-mm-aaaa>_llja.zip
  const m = arquivo.match(/^Liturgia_(.*)_(\d{2})-(\d{2})-(\d{4})(?:_llja\.zip|\.llja)$/i);
  const nome = m ? `${m[4]}-${m[3]}-${m[2]} - ${limpaNome(m[1])}` : limpaNome(arquivo.replace(/\.zip$/i, ""));
  return path.join(app.getPath("documents"), "Liturgia", nome);
}
// lê o .llja (zip) sem biblioteca externa: só zlib do próprio Node
function lerZip(buf) {
  const zlib = require("zlib");
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error("arquivo da liturgia inválido (zip)");
  const total = buf.readUInt16LE(fim + 10); let p = buf.readUInt32LE(fim + 16);
  const itens = [];
  for (let k = 0; k < total; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("zip corrompido");
    const flags = buf.readUInt16LE(p + 8), metodo = buf.readUInt16LE(p + 10), tam = buf.readUInt32LE(p + 20);
    const ln = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), loc = buf.readUInt32LE(p + 42);
    const nome = buf.slice(p + 46, p + 46 + ln).toString(flags & 0x800 ? "utf8" : "latin1");
    p += 46 + ln + le + lc;
    const ini = loc + 30 + buf.readUInt16LE(loc + 26) + buf.readUInt16LE(loc + 28);
    itens.push({ nome, dados: () => { const d = buf.slice(ini, ini + tam); if (metodo === 0) return d; if (metodo === 8) return zlib.inflateRawSync(d); throw new Error("compressão não suportada: " + nome); } });
  }
  return itens;
}
async function extrairArquivos(zipPath, pasta) {
  const itens = lerZip(fs.readFileSync(zipPath)).filter(x => /^arquivos\/[^/]/i.test(x.nome) && !x.nome.endsWith("/"));
  for (const x of itens) fs.writeFileSync(path.join(pasta, limpaNome(path.basename(x.nome))), x.dados());
  return itens.length;
}

// ===== Vídeos do YouTube: baixa com o yt-dlp para a pasta da liturgia =====
const ytBin = () => app.isPackaged ? path.join(process.resourcesPath, "bin", "yt-dlp.exe") : path.join(DIR, "bin", "yt-dlp.exe");
let ytAtualizado = false;
function rodaYt(args, aoLer) {
  return new Promise((ok, erro) => {
    const p = spawn(ytBin(), args, { windowsHide: true });
    let resto = "", erros = [];
    const ler = d => String(d).split(/\r?\n|\r/).forEach(l => { l = l.trim(); if (!l) return; if (/^ERROR/i.test(l)) erros.push(l); aoLer && aoLer(l); });
    p.stdout.on("data", ler); p.stderr.on("data", ler);
    p.on("error", erro);
    p.on("close", c => c === 0 ? ok() : erro(new Error((erros.pop() || "falha ao baixar (código " + c + ")").replace(/^ERROR:\s*/i, ""))));
  });
}
const ehYouTube = u => /^https?:\/\/([a-z]+\.)?(youtube\.com|youtu\.be)\//i.test(u || "");
ipcMain.handle("yt:baixar", async (e, { url, arquivoLiturgia, nome, formato, idioma, voz: pediuVoz }) => {
  if (!ehYouTube(url)) throw new Error("Não é um link do YouTube");
  const soAudio = formato === "audio";
  const lang = ["pt", "en", "es"].includes(idioma) ? idioma : null; // null = original
  const pasta = pastaDaLiturgia(arquivoLiturgia);
  fs.mkdirSync(pasta, { recursive: true });
  const base = limpaNome((nome || "video") + (soAudio ? " (áudio)" : "") + (idioma && idioma !== "pt" ? " [" + idioma + "]" : ""));
  const exts = soAudio ? /\.(m4a|mp3|opus|webm)$/i : /\.(mp4|webm|mkv)$/i;
  const achar = () => fs.readdirSync(pasta).find(f => f.startsWith(base + ".") && exts.test(f) && !/\.f\d+\./.test(f));
  const voz = !!pediuVoz && !soAudio;
  const marcaVoz = f => path.join(pasta, ".voz-" + f); // vídeo já baixado antes: realça só uma vez
  const jaTem = achar();
  if (jaTem) {
    const f = path.join(pasta, jaTem);
    if (voz && !fs.existsSync(marcaVoz(jaTem))) {
      e.sender.send("yt:progresso", { url, pct: 100, volume: true, voz });
      try { await igualarVolume(f, null, { voz }); fs.writeFileSync(marcaVoz(jaTem), ""); } catch (err) { console.error("voz:", err.message); }
    }
    return f;
  }
  if (!ytAtualizado) { ytAtualizado = true; try { await rodaYt(["-U"]); } catch (err) { /* segue com a versão atual */ } }
  // faixa de áudio: idioma pedido; se não existir, a faixa original (a padrão do YouTube)
  const original = "ba[format_note*=original]/ba";
  const audio = lang ? `ba[language^=${lang}]/${original}` : original;
  const args = ["--no-playlist", "--newline", "--no-part", "--ffmpeg-location", path.dirname(ytBin()),
    "-o", path.join(pasta, base + ".%(ext)s")];
  if (soAudio) args.push("-S", "acodec:m4a", "-f", audio, "-x", "--audio-format", "m4a");
  else args.push("-S", "res:1080,vcodec:h264,acodec:m4a", "-f",
    // Full HD H.264 + áudio no idioma escolhido; se não der, o melhor que houver
    (lang ? `bv*+ba[language^=${lang}]/` : "") + "bv*+ba[format_note*=original]/bv*+ba/b", "--merge-output-format", "mp4");
  args.push(url);
  await rodaYt(args, l => { const m = l.match(/\[download\]\s+([\d.]+)%/); if (m) e.sender.send("yt:progresso", { url, pct: parseFloat(m[1]) }); else if (/^\[(Merger|ExtractAudio)\]/.test(l)) e.sender.send("yt:progresso", { url, pct: 100, juntando: true }); });
  const f = achar();
  if (!f) throw new Error("O arquivo não foi salvo");
  const final = path.join(pasta, f);
  if (lerVol().ativo || voz) {
    e.sender.send("yt:progresso", { url, pct: 100, volume: true, voz });
    try { await igualarVolume(final, null, { voz }); if (voz) fs.writeFileSync(marcaVoz(f), ""); } catch (err) { console.error("volume:", err.message); } // se falhar, fica o arquivo como veio
  }
  return final;
});


// ===== Volume igual em todos os vídeos (normalização de loudness, EBU R128 / "loudnorm" do ffmpeg) =====
// A referência é um vídeo com o volume ideal (ex.: Provai e Vede). O programa mede o volume dele (LUFS)
// e deixa cada vídeo baixado com o mesmo volume percebido. Só o áudio é refeito; a imagem é copiada.
const ffBin = () => path.join(path.dirname(ytBin()), "ffmpeg.exe");
const volArq = () => path.join(app.getPath("userData"), "volume.json");
const VOL_PADRAO = { ativo: true, alvo: -14, pico: -1.5, referencia: null };
function lerVol() { try { return { ...VOL_PADRAO, ...JSON.parse(fs.readFileSync(volArq(), "utf8")) }; } catch (e) { return { ...VOL_PADRAO }; } }
function gravarVol(v) { fs.writeFileSync(volArq(), JSON.stringify(v, null, 1)); return v; }
function rodaFF(args, aoLer) {
  return new Promise((ok, erro) => {
    const p = spawn(ffBin(), ["-hide_banner", "-nostdin", ...args], { windowsHide: true });
    let saida = ""; const ler = d => { const t = String(d); saida += t; if (saida.length > 400000) saida = saida.slice(-200000); aoLer && aoLer(t); };
    p.stdout.on("data", ler); p.stderr.on("data", ler); p.on("error", erro);
    p.on("close", c => c === 0 ? ok(saida) : erro(new Error("ffmpeg falhou (código " + c + "): " + saida.trim().split(/\r?\n/).slice(-2).join(" "))));
  });
}
// "Realçar voz": tira um pouco do grave da trilha, destaca a faixa da fala e equilibra os trechos aos poucos
const FILTRO_VOZ = "highpass=f=70,equalizer=f=180:t=o:w=1.5:g=-5,equalizer=f=2500:t=o:w=1.4:g=4,dynaudnorm=f=300:g=15:p=0.9:m=6";
async function medirVolume(arq, alvo = -14, pico = -1.5, pre = "") {
  const out = await rodaFF(["-i", arq, "-vn", "-sn", "-dn", "-af", pre + `loudnorm=I=${alvo}:TP=${pico}:LRA=11:print_format=json`, "-f", "null", "-"]);
  const j = out.slice(out.lastIndexOf("{"), out.lastIndexOf("}") + 1);
  const m = JSON.parse(j);
  return { i: parseFloat(m.input_i), tp: parseFloat(m.input_tp), lra: parseFloat(m.input_lra), thresh: parseFloat(m.input_thresh), offset: parseFloat(m.target_offset) };
}
// devolve true se mexeu no arquivo
async function igualarVolume(arq, aoProgresso, op = {}) {
  const v = lerVol(); const pre = op.voz ? FILTRO_VOZ + "," : "";
  const med = await medirVolume(arq, v.alvo, v.pico, pre);
  if (!isFinite(med.i) || med.i < -70) return false;              // sem áudio / silêncio
  if (!op.voz && Math.abs(med.i - v.alvo) < 0.8 && med.tp <= v.pico + 0.5) return false; // já está no volume
  const ext = path.extname(arq).toLowerCase();
  // mp3/wav/ogg: este ffmpeg não grava mp3, então o resultado sai em .m4a (mesmo nome), que toca em qualquer lugar
  const destino = /\.(mp3|wav|ogg|wma|flac)$/i.test(ext) ? arq.slice(0, -ext.length) + ".m4a" : arq;
  const extD = path.extname(destino), tmp = destino.slice(0, -extD.length) + ".ajustando" + extD;
  const filtro = pre + `loudnorm=I=${v.alvo}:TP=${v.pico}:LRA=11:measured_I=${med.i}:measured_TP=${med.tp}:measured_LRA=${med.lra}:measured_thresh=${med.thresh}:offset=${med.offset}:linear=true:print_format=summary`;
  const soAudio = /\.(m4a|mp3|aac|wav|ogg|opus|wma|flac)$/i.test(ext);
  const args = ["-y", "-i", arq, "-map", "0:v?", "-map", "0:a:0", "-c:v", "copy", "-af", filtro, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp];
  if (soAudio) args.splice(args.indexOf("-map"), 2); // sem faixa de vídeo
  try { await rodaFF(args, t => { const m = t.match(/time=(\d+):(\d+):([\d.]+)/); if (m && aoProgresso) aoProgresso(+m[1] * 3600 + +m[2] * 60 + +m[3]); }); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} throw e; }
  fs.renameSync(tmp, destino);
  return destino !== arq ? destino : true;
}
ipcMain.handle("vol:config", () => lerVol());
ipcMain.handle("vol:ativar", (e, ativo) => gravarVol({ ...lerVol(), ativo: !!ativo }));
// configuração que veio do servidor (vale para todos os PCs)
ipcMain.handle("vol:salvar", (e, c) => { const a = parseFloat(c?.alvo), pk = parseFloat(c?.pico); return gravarVol({ ...lerVol(), ativo: c?.ativo !== false, ...(isFinite(a) ? { alvo: Math.max(-30, Math.min(-8, a)) } : {}), ...(isFinite(pk) ? { pico: Math.max(-9, Math.min(0, pk)) } : {}), referencia: c?.referencia || null }); });
ipcMain.handle("vol:alvo", (e, alvo) => { const a = Math.max(-30, Math.min(-8, parseFloat(alvo))); if (!isFinite(a)) throw new Error("Valor inválido"); return gravarVol({ ...lerVol(), alvo: Math.round(a * 10) / 10, referencia: null }); });
// escolhe um vídeo de referência (ex.: Provai e Vede) e passa a usar o volume dele como alvo
ipcMain.handle("vol:referencia", async e => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: "Escolha o vídeo com o volume ideal", properties: ["openFile"], filters: [{ name: "Vídeo ou áudio", extensions: ["mp4", "mov", "mkv", "webm", "m4a", "mp3", "wav"] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const med = await medirVolume(r.filePaths[0]);
  if (!isFinite(med.i) || med.i < -60) throw new Error("Esse arquivo não tem áudio suficiente para medir");
  return gravarVol({ ...lerVol(), alvo: Math.round(med.i * 10) / 10, pico: Math.min(-1, Math.round(med.tp * 10) / 10), referencia: path.basename(r.filePaths[0]) });
});
// ajusta arquivos que já estão no PC (o original fica guardado na subpasta "_originais")
ipcMain.handle("vol:ajustarArquivos", (e, op) => ajustarNoPC(e, op || {}));
ipcMain.handle("vol:realcarVoz", e => ajustarNoPC(e, { voz: true }));
async function ajustarNoPC(e, op) {
  const lit = path.join(app.getPath("documents"), "Liturgia");
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: op.voz ? "Vídeos para realçar a voz" : "Vídeos para igualar o volume", defaultPath: fs.existsSync(lit) ? lit : undefined, properties: ["openFile", "multiSelections"], filters: [{ name: "Vídeo ou áudio", extensions: ["mp4", "mov", "m4a", "mp3", "wav", "ogg", "wma", "flac"] }] });
  if (r.canceled) return [];
  const res = [];
  for (const [k, f] of r.filePaths.entries()) {
    e.sender.send("vol:progresso", { arquivo: path.basename(f), n: k + 1, total: r.filePaths.length });
    try {
      const bk = path.join(path.dirname(f), "_originais"); fs.mkdirSync(bk, { recursive: true });
      const copia = path.join(bk, path.basename(f)); if (!fs.existsSync(copia)) fs.copyFileSync(f, copia);
      const mudou = await igualarVolume(f, null, op);
      if (!mudou) fs.unlinkSync(copia);
      else if (typeof mudou === "string") fs.unlinkSync(f); // virou .m4a; o mp3 original fica em _originais
      res.push({ arquivo: path.basename(f), mudou: !!mudou, novo: typeof mudou === "string" ? path.basename(mudou) : null });
    } catch (err) { res.push({ arquivo: path.basename(f), erro: err.message }); }
  }
  return res;
}

// ===== Atualização automática do programa =====
// Só quando a pessoa clica em "Atualizar programa": baixa app/painel/versao.json + arquivos do site, confere o SHA-256 e reinicia.
let avisouAtualizacao = false;
ipcMain.handle("app:versao", () => P.versao);
ipcMain.handle("app:atualizar", () => { avisouAtualizacao = false; return verificarAtualizacao(true); });
async function verificarAtualizacao(manual) {
  if (!P.dirAtual) return;
  try {
    const base = SITE + "app/painel/";
    const info = await (await fetch(base + "versao.json?t=" + Date.now(), { cache: "no-store" })).json();
    const jaBaixada = (() => { try { return fs.readFileSync(path.join(P.dirAtual, "versao.txt"), "utf8").trim(); } catch (e) { return null; } })();
    const atual = jaBaixada && P.maior(jaBaixada, P.versao) ? jaBaixada : P.versao;
    if (!info.versao || !P.maior(info.versao, atual)) { if (manual) dialog.showMessageBox(win, { type: "info", message: atual !== P.versao ? "A versão " + atual + " já foi baixada. Feche e abra o programa para usar." : "O programa já está na versão mais nova (" + P.versao + ")." }); return; }
    if (info.minimoInstalador && P.maior(info.minimoInstalador, P.embutida)) { // mudança grande: precisa do instalador novo
      if (!avisouAtualizacao) { avisouAtualizacao = true; dialog.showMessageBox(win, { type: "info", message: "Há uma versão nova do Painel da Mídia que precisa ser instalada de novo.", detail: info.aviso || "Peça o instalador novo ao responsável pelo sistema." }); }
      return;
    }
    const tmp = P.dirAtual + "-novo";
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const f of info.arquivos) {
      if (f.nome.includes("..")) throw new Error("nome de arquivo inválido");
      const buf = Buffer.from(await (await fetch(base + info.versao + "/" + f.nome + "?t=" + Date.now(), { cache: "no-store" })).arrayBuffer());
      if (crypto.createHash("sha256").update(buf).digest("hex") !== f.sha256) throw new Error("arquivo corrompido: " + f.nome);
      fs.mkdirSync(path.dirname(path.join(tmp, f.nome)), { recursive: true });
      fs.writeFileSync(path.join(tmp, f.nome), buf);
    }
    fs.writeFileSync(path.join(tmp, "versao.txt"), info.versao);
    fs.rmSync(P.dirAtual, { recursive: true, force: true });
    fs.renameSync(tmp, P.dirAtual);
    if (!avisouAtualizacao) {
      avisouAtualizacao = true;
      const r = await dialog.showMessageBox(win, { type: "info", buttons: ["Reiniciar agora", "Depois"], defaultId: 1, cancelId: 1,
        message: "Atualização " + info.versao + " baixada.", detail: (info.novidades || "") + "\n\nO programa precisa reiniciar para usar a versão nova." });
      if (r.response === 0) { app.relaunch(); app.exit(0); }
    }
  } catch (e) { console.error("atualização:", e); if (manual) dialog.showMessageBox(win, { type: "warning", message: "Não consegui verificar atualizações.", detail: String(e.message || e) }); }
}

function prepararDownloads(ses) {
  ses.on("will-download", (e, item) => {
    const nome = item.getFilename();
    if (!/(_llja\.zip|\.llja)$/i.test(nome)) return; // outros downloads: pergunta onde salvar, como sempre
    const pasta = pastaDaLiturgia(nome);
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, nome);
    item.setSavePath(destino);
    item.once("done", async (ev, estado) => {
      if (estado !== "completed") return;
      let n = 0;
      let falhou = null;
      try { n = await extrairArquivos(destino, pasta); } catch (err) { console.error(err); falhou = err; }
      if (falhou) dialog.showMessageBox({ type: "warning", message: "Não consegui tirar os arquivos (áudios, slides) de dentro da liturgia.", detail: String(falhou.message || falhou) });
      shell.openPath(pasta);
      if (Notification.isSupported()) new Notification({ title: "Liturgia salva", body: `Documentos\\Liturgia\\${path.basename(pasta)}` + (n ? ` · ${n} arquivo(s)` : "") + ". No Louvor JA: Importar Avulsa." }).show();
    });
  });
}

// ===== Barra flutuante: janela pequena, sempre por cima, mostra o que está acontecendo e o próximo =====
let barra = null;
const arqBarra = () => path.join(app.getPath("userData"), "barra.json");
function alternarBarra() {
  if (barra && !barra.isDestroyed()) { barra.close(); return false; }
  let pos = {}; try { pos = JSON.parse(fs.readFileSync(arqBarra(), "utf8")); } catch (e) {}
  const area = screen.getPrimaryDisplay().workArea;
  const w = Math.min(pos.w || 760, area.width);
  const dentro = pos.x != null && screen.getAllDisplays().some(d => pos.x >= d.bounds.x && pos.x < d.bounds.x + d.bounds.width && pos.y >= d.bounds.y && pos.y < d.bounds.y + d.bounds.height);
  barra = new BrowserWindow({
    width: w, height: pos.h || 58, x: dentro ? pos.x : Math.round(area.x + (area.width - w) / 2), y: dentro ? pos.y : area.y + 8,
    frame: false, transparent: true, resizable: true, minWidth: 380, minHeight: 46, maxHeight: 110,
    alwaysOnTop: true, skipTaskbar: true, hasShadow: false, fullscreenable: false, maximizable: false, minimizable: false,
    backgroundColor: "#00000000", title: "Barra da mídia",
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(DIR, "preload.js") }
  });
  barra.setAlwaysOnTop(true, "screen-saver");
  barra.setVisibleOnAllWorkspaces(true);
  barra.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  barra.loadURL(SITE + "#barra");
  const salva = () => { if (!barra || barra.isDestroyed()) return; const b = barra.getBounds(); fs.writeFileSync(arqBarra(), JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height })); };
  barra.on("moved", salva); barra.on("resized", salva);
  barra.on("closed", () => { barra = null; });
  return true;
}
ipcMain.handle("barra:alternar", () => alternarBarra());
ipcMain.handle("barra:fechar", () => { if (barra && !barra.isDestroyed()) barra.close(); });

function criar() {
  require("electron").session.defaultSession.setUserAgent(app.userAgentFallback);
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 800, minHeight: 500, backgroundColor: "#f5f4f0",
    title: "Painel da Mídia", icon: path.join(DIR, "build/icon.png"), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(DIR, "preload.js") }
  });
  win.maximize();
  prepararDownloads(win.webContents.session);
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: "Painel", submenu: [
    { label: "Ir para o Painel", accelerator: "F2", click: () => win.loadURL(INICIO) },
    { label: "Início do sistema", accelerator: "F3", click: () => win.loadURL(SITE + "#inicio") },
    { label: "Atualizar", accelerator: "F5", click: () => win.webContents.reloadIgnoringCache() },
    { label: "Tela cheia", accelerator: "F11", click: () => win.setFullScreen(!win.isFullScreen()) },
    { label: "Barra flutuante (liga/desliga) — Ctrl+Shift+B", click: () => alternarBarra() },
    { label: "Aumentar", accelerator: "CmdOrCtrl+=", click: () => win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5) },
    { label: "Diminuir", accelerator: "CmdOrCtrl+-", click: () => win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5) },
    { label: "Tamanho normal", accelerator: "CmdOrCtrl+0", click: () => win.webContents.setZoomLevel(0) },
    { type: "separator" },
    { label: "Procurar atualização", click: () => verificarAtualizacao(true) },
    { label: "Versão " + P.versao, enabled: false },
    { role: "quit", label: "Sair" }
  ] }]));
  // links externos (YouTube, Drive...) abrem no navegador padrão
  const externo = u => !u.startsWith(SITE) && !u.startsWith("file:");
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (externo(url)) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow" }; // links de download assinados do Supabase também caem aqui
  });
  win.webContents.on("will-navigate", (e, url) => { if (externo(url) && !/supabase\.co/.test(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on("did-fail-load", (e, code, desc, url, main) => {
    if (main && code !== -3) win.loadFile(path.join(DIR, "offline.html"));
  });
  win.webContents.once("did-finish-load", () => P.abriuBem());
  win.on("closed", () => { if (barra && !barra.isDestroyed()) barra.destroy(); app.quit(); });
  // atalho que funciona mesmo com outro programa em foco (ex.: Louvor JA)
  try { globalShortcut.register("CommandOrControl+Shift+B", () => alternarBarra()); } catch (e) {}
  win.loadURL(INICIO);
}
app.setAppUserModelId("br.iasd.central.imperatriz.painel");
app.whenReady().then(criar);
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => globalShortcut.unregisterAll());
