# Alojamento do XPK na Quaxly

## Estado confirmado

A página pública da Quaxly declara suporte a Node.js/discord.js, deploy de código, segredos encriptados em variáveis de ambiente, logs/console, métricas e reinício automático. O plano gratuito indica até três bots e 512 MB de RAM partilhados, com execução 24/7. Node 24 é necessário para a configuração atual do projeto (`node:sqlite`); `package.json` declara essa versão.

A informação pública consultada não especifica a versão Node instalada pelo builder, a disponibilidade de armazenamento persistente, a instalação de dependências nativas/binários, nem comandos de build personalizados. Os Termos dizem que podem existir limites de CPU, RAM, armazenamento, rede e duração, que o plano gratuito pode ter prioridade reduzida e que o utilizador é responsável pelos backups. Não assumir que a pasta do projeto sobrevive a rebuild/redeploy.

## Valores do processo

- Arranque: `npm start` (definido em `package.json`).
- Dependências: lockfile npm; usar `npm ci` se o painel disponibilizar um campo de instalação/build. Quaxly diz que deteta dependências, mas a configuração exata desse campo não está publicada na página consultada.
- Runtime: Node.js 24.x.
- Variáveis não secretas: `XPK_DATA_DIR` deve apontar para uma pasta persistente fornecida/confirmada pela Quaxly; `YOUTUBE_DL_SKIP_PYTHON_CHECK=1` permite instalar a dependência yt-dlp sem exigir Python só para o teste prévio; `FFMPEG_PATH` e `YOUTUBE_DL_PATH` só se forem necessários caminhos do sistema.
- Segredos: `DISCORD_TOKEN` obrigatório; `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY` e `TRACEX_WEBHOOK_SECRET` apenas quando as funções respetivas forem usadas. Inserir no campo secreto da Quaxly, nunca no repositório.

`XPK_DB_PATH` sobrepõe `XPK_DATA_DIR`; se o primeiro não existir, a base é criada em `XPK_DATA_DIR/xpk-manager.sqlite`. Sem ambos, fica ao lado do projeto, o que pode ser efémero. A configuração carrega variáveis antes de abrir a SQLite.

## Armazenamento e dados existentes

Antes de ligar o bot, confirmar no painel/apoio da Quaxly se existe volume persistente e qual é o caminho absoluto montado. Definir esse caminho em `XPK_DATA_DIR`, executar `npm run host:check` no console e confirmar que o teste de escrita/SQLite passa. Fazer também um restart controlado do container e confirmar que o ficheiro de dados permanece. `host:check` valida acesso e binários; não consegue provar que o volume sobrevive a eliminação/recriação do serviço.

Não enviar `.env`, tokens, `node_modules`, WAL/SHM avulsos ou a base original para Git. Para preservar dados atuais, criar uma cópia consistente da base original com o backup do projeto, transferir apenas o ficheiro de backup pelo mecanismo seguro disponibilizado pelo painel, restaurar para o volume persistente e validar integridade antes do primeiro arranque. Esta preparação não copia nem altera a base original.

## Multimédia

O projeto depende de `ffmpeg-static` e `youtube-dl-exec`; o segundo descarrega yt-dlp no postinstall e normalmente verifica Python antes de instalar. Configurar `YOUTUBE_DL_SKIP_PYTHON_CHECK=1` também no ambiente de build, se o builder permitir variáveis de build. Confirmar nos logs que os binários Linux foram instalados. `FFMPEG_PATH` e `YOUTUBE_DL_PATH` permitem indicar executáveis existentes, e `npm run host:check` verifica ambos sem iniciar o bot ou aceder a serviços externos.

Se o builder bloquear scripts de instalação ou não permitir binários Linux, reprodução/transcrição multimédia não está validada na Quaxly: pedir suporte para dependências nativas/build scripts ou mover o bot para um serviço/worker com Node 24, FFmpeg e yt-dlp. Não desativar funcionalidades no código como atalho.

## Backups

O bot não agenda cópias sozinho. Definir um procedimento externo (por exemplo, periodicidade semanal e antes de cada atualização) que execute no servidor:

```sh
npm run db:backup
```

Com `XPK_DATA_DIR`, a cópia é criada em `XPK_DATA_DIR/backups`. Transferir cópias para fora da instância Quaxly; uma cópia guardada no mesmo disco não cobre perda do volume. O script usa a API de backup SQLite, valida `integrity_check` e não sobrescreve destinos existentes. A página pública não documenta agendador nem armazenamento de backup da Quaxly.

## Deploy manual seguro

1. No painel oficial, criar serviço Node e escolher o código do bot pelo método que o painel disponibilizar. Não conceder token ao repositório.
2. Definir Node 24.x, `npm start` e as variáveis listadas acima; primeiro configurar `XPK_DATA_DIR` após confirmar o volume.
3. Adicionar `DISCORD_TOKEN` como segredo encriptado. Adicionar chaves de IA só se necessárias.
4. Instalar dependências e correr `npm run host:check`. Resolver qualquer erro de `XPK_DATA_DIR`, ffmpeg ou yt-dlp antes de iniciar o bot.
5. Iniciar o bot pelo painel; confirmar logs de login, memória e permanência da SQLite após restart.
6. Publicar comandos slash apenas depois da autorização do proprietário e executar `npm run deploy-commands` com o `GUILD_ID` de teste. Este comando substitui o catálogo da guild indicada.

## Avaliação do plano gratuito

É adequado para uma prova de conceito de um bot, mas não é possível garantir produção 24/7: 512 MB é partilhado entre até três bots e o XPK combina Discord.js, SQLite, IA, voz, TTS, FFmpeg e yt-dlp. Voz/multimédia podem elevar RAM/CPU. A Quaxly não publica nesta página cotas exatas de CPU/disco nem compromisso de SLA, e os Termos permitem limites e prioridade reduzida. Monitorizar gráficos com apenas o XPK no pool; se houver pressão de memória/CPU ou reinícios, subir de plano/recursos ou escolher um host com limites e disco persistente publicados.

## Fontes oficiais

- [Página e FAQ da Quaxly](https://quaxly.com/)
- [Termos da Quaxly](https://quaxly.com/terms.html)
