# Painel da Mídia (programa Windows)

Código do programa instalado no PC da mídia (Electron). O instalador é gerado com electron-builder (`--win dir`) + `makensis setup.nsi`.
A pasta `bin/` (yt-dlp.exe, ffmpeg) não fica no repositório.

## Atualizar o programa sem reinstalar
1. Mude `main.js` / `preload.js` / `offline.html`.
2. `./publicar-atualizacao.sh 1.7.1 "o que mudou"` — copia os arquivos para `../app/painel/1.7.1/` e gera `../app/painel/versao.json` com SHA-256.
3. Commit e push do repositório. Na mídia: botão **⟳ Atualizar programa** (Painel da mídia ou Perfil).

Mudanças no `bootstrap.js`, no `package.json` ou nas ferramentas da pasta `bin/` exigem instalador novo (suba o 3º parâmetro, `minimoInstalador`).
