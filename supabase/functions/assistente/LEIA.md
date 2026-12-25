# Publicar o assistente
O envio tem limite de 64 KB. Compacte cada arquivo e publique os seis (index, ferramentas, manual, motor, provedores, prova):

    npx esbuild ARQUIVO.ts --minify --charset=utf8 --target=esnext --format=esm --outfile=build/ARQUIVO.ts

- `manual.ts`: o que a IA sabe sobre o sistema. Mudou uma tela ou um botão? Atualize aqui.
- `ferramentas.ts`: ações. Copie para `../mcp/ferramentas.ts` quando mudar.
- `motor.ts`: conversa, reserva e conferência.
- `provedores.ts`: chamadas ao Gemini, Claude e OpenAI, com repetição.
- `prova.ts`: pedidos de teste num banco em memória. Falha real de uso vira um caso novo aqui.
