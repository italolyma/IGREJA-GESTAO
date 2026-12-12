#!/bin/bash
# Publica o código do Painel da Mídia no site para a atualização automática.
# Uso: ./publicar-atualizacao.sh 1.7.1 "O que mudou"   (depois: commit/push do igreja-gestao)
set -e
V="$1"; NOV="$2"; MIN="${3:-1.7.0}"
SITE=/home/claude/igreja-gestao/app/painel
mkdir -p "$SITE/$V/build"
cp main.js preload.js offline.html "$SITE/$V/"; cp build/icon.png "$SITE/$V/build/"
python3 - "$SITE" "$V" "$NOV" "$MIN" <<'PY'
import json,hashlib,os,sys
site,v,nov,mn=sys.argv[1:]
arqs=[]
for nome in ["main.js","preload.js","offline.html","build/icon.png"]:
    arqs.append({"nome":nome,"sha256":hashlib.sha256(open(os.path.join(site,v,nome),'rb').read()).hexdigest()})
json.dump({"versao":v,"minimoInstalador":mn,"novidades":nov,"arquivos":arqs},open(os.path.join(site,"versao.json"),"w"),ensure_ascii=False,indent=2)
PY
echo "publicado $V"
