// Inicializador fixo do Painel da Mídia: carrega a versão mais nova do código do app.
// O código atualizado fica em %APPDATA%\Painel da Mídia IASD\app-atual\ e é baixado pelo próprio app.
const { app } = require("electron");
const path = require("path");
const fs = require("fs");
const Module = require("module");
Module.globalPaths.push(path.join(__dirname, "node_modules")); // código atualizado usa as bibliotecas que vieram no instalador

const maior = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
const embutida = require("./versao.json").versao;
const dirAtual = path.join(app.getPath("userData"), "app-atual");
const marca = path.join(dirAtual, ".abrindo");
let alvo = __dirname, versao = embutida;
try {
  if (fs.existsSync(marca)) { fs.rmSync(dirAtual, { recursive: true, force: true }); } // a última atualização não abriu: volta para a versão do instalador
  else {
    const v = fs.readFileSync(path.join(dirAtual, "versao.txt"), "utf8").trim();
    if (maior(v, embutida) && fs.existsSync(path.join(dirAtual, "main.js"))) { alvo = dirAtual; versao = v; fs.writeFileSync(marca, String(Date.now())); }
  }
} catch (e) { /* sem atualização baixada */ }
global.PAINEL = {
  dir: alvo, versao, embutida, dirAtual, maior,
  abriuBem() { try { fs.rmSync(marca, { force: true }); } catch (e) {} }
};
require(path.join(alvo, "main.js"));
