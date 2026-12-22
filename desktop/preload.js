const { contextBridge, ipcRenderer } = require("electron");
// Ponte mínima para o site: credencial deste PC guardada criptografada pelo Windows (DPAPI)
contextBridge.exposeInMainWorld("iasdDispositivo", {
  versao: 6,
  ler: () => ipcRenderer.invoke("disp:ler"),
  salvar: dados => ipcRenderer.invoke("disp:salvar", dados),
  limpar: () => ipcRenderer.invoke("disp:limpar"),
  nomePC: () => ipcRenderer.invoke("disp:nome"),
  versaoPrograma: () => ipcRenderer.invoke("app:versao"),
  atualizarPrograma: () => ipcRenderer.invoke("app:atualizar"),
  alternarBarra: () => ipcRenderer.invoke("barra:alternar"),
  fecharBarra: () => ipcRenderer.invoke("barra:fechar"),
  // baixa um vídeo do YouTube para Documentos\Liturgia\<culto>\ e devolve o caminho
  baixarVideo: dados => ipcRenderer.invoke("yt:baixar", dados),
  // um anexo da liturgia: baixa só se ainda não estiver na pasta
  baixarItem: dados => ipcRenderer.invoke("lit:baixar", dados),
  statusItens: dados => ipcRenderer.invoke("lit:status", dados),
  lerItem: dados => ipcRenderer.invoke("lit:ler", dados),
  mostrarItem: dados => ipcRenderer.invoke("lit:mostrar", dados),
  // volume igual em todos os vídeos
  volume: {
    config: () => ipcRenderer.invoke("vol:config"),
    ativar: ativo => ipcRenderer.invoke("vol:ativar", ativo),
    salvar: cfg => ipcRenderer.invoke("vol:salvar", cfg),
    definirAlvo: lufs => ipcRenderer.invoke("vol:alvo", lufs),
    escolherReferencia: () => ipcRenderer.invoke("vol:referencia"),
    ajustarArquivos: () => ipcRenderer.invoke("vol:ajustarArquivos"),
    realcarVoz: () => ipcRenderer.invoke("vol:realcarVoz"),
    aoProgresso: cb => { const f = (e, d) => cb(d); ipcRenderer.on("vol:progresso", f); return () => ipcRenderer.removeListener("vol:progresso", f); },
  },
  aoProgressoVideo: cb => { const f = (e, d) => cb(d); ipcRenderer.on("yt:progresso", f); return () => ipcRenderer.removeListener("yt:progresso", f); }
});
