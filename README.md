# XPK Discord Bot

Bot multifuncional para gestão de comunidades Discord: inclui IA, moderação, tickets, XP e níveis, cargos, eventos, giveaways, LFG, jogos gratuitos, música/voz e cópias de estrutura de servidor.

## Requisitos e arranque

- Node.js 24 (versão usada nas verificações desta tranche).
- Uma aplicação e bot Discord configurados no Developer Portal.
- Ativar os intents privilegiados necessários ao projeto: **Server Members**, **Message Content** e **Voice States**.
- Usar uma conta de teste para validar comandos e permissões antes de convidar o bot para uma comunidade real.

```powershell
npm ci
Copy-Item .env.example .env
# Preencher .env localmente, sem partilhar o ficheiro
npm test
npm run start
```

O bot não deve receber `Administrator` por defeito. Concede apenas permissões necessárias às funções que vais usar. As operações estruturais exigem dono/admin da guild; `/limpar` exige `ManageMessages`. O cargo do bot tem de estar acima dos cargos que precisa de gerir.

## Configuração

Obrigatório para executar: `DISCORD_TOKEN`. O deployment guild-scoped exige também `CLIENT_ID` e `GUILD_ID`. Configura `GROQ_API_KEY`, `GEMINI_API_KEY` ou `OPENAI_API_KEY` apenas para fornecedores que pretendes usar. Nunca coloques chaves no `.env.example` ou em logs.

| Variável | Uso |
|---|---|
| `DISCORD_TOKEN` | Autenticação do bot; manter apenas no `.env` |
| `CLIENT_ID`, `GUILD_ID` | Registo de comandos na guild de desenvolvimento |
| `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY` | Fornecedores opcionais de IA/transcrição |
| `VOICE_ASSISTANT_CHANNEL_ID` | Canal dedicado à função de voz |
| `WEBHOOK_PORT` | Porta local do listener TraceX (predefinição 4545) |
| `TRACEX_WEBHOOK_HOST` | Endereço local do TraceX (predefinição `127.0.0.1`) |
| `TRACEX_WEBHOOK_SECRET` | Segredo HMAC; sem ele, o listener não inicia |
| `XPK_DB_PATH` | Caminho opcional para a SQLite; por omissão usa `xpk-manager.sqlite` na raiz |
| `FFMPEG_PATH` | Caminho opcional para FFmpeg, se a distribuição local exigir |
| `VISUAL_UI_ENABLED` | Ativa o motor global de imagens dos comandos |
| `VISUAL_UI_CACHE_TTL_MS`, `VISUAL_UI_CACHE_MAX` | Tempo e limite do cache LRU de PNGs |
| `VISUAL_UI_MAX_CONCURRENCY` | Máximo de renders simultâneos (predefinição 2) |
| `VISUAL_UI_RENDER_TIMEOUT_MS` | Timeout interno do Chrome/Sharp |
| `VISUAL_UI_RESPONSE_BUDGET_MS` | Orçamento máximo antes de usar o fallback textual |
| `VISUAL_UI_BROWSER_PATH` | Caminho opcional para Chrome/Chromium em alojamento |

Os comandos de deployment substituem o catálogo de comandos da guild indicada. Executa `npm run deploy-commands` apenas depois de confirmar que `GUILD_ID` identifica uma guild de teste. Nenhum comando é publicado automaticamente durante os testes.

## Interfaces visuais e Components V2

- Todas as respostas de slash commands, botões e modais passam pela camada global em `src/services/interaction-ui.js`.
- `src/services/visual-renderer.js` converte HTML/CSS em PNG com uma única instância reutilizada do Puppeteer e otimização final pelo Sharp.
- O cache LRU evita renders repetidos; a concorrência é limitada para proteger RAM e CPU.
- Se o renderizador exceder o orçamento ou falhar, a ação continua em texto/embeds. Moderação e configurações nunca dependem da imagem para funcionar.
- `/noddy` abre uma aplicação Components V2 navegável que atualiza a mesma mensagem.
- A preferência visual pode ser alterada por servidor no dashboard. O texto acessível e as validações de permissões nunca são desativados.

## Áudio e privacidade

- `/audio consentimento-voz autorizar:true` controla a transcrição de voz em chamadas.
- `/audio consentimento-audio autorizar:true` controla o envio de anexos de áudio para transcrição.
- As autorizações são independentes e podem ser revogadas com `autorizar:false`; a revogação bloqueia processamento futuro.
- `/audio apagar-os-meus-dados confirmar:true` apaga apenas as transcrições de voz do próprio utilizador nesta guild e regista a operação sem guardar o conteúdo.
- Anexos maiores que 8 MB são recusados. O consentimento informa que áudio pode sair para um fornecedor externo.

Os registos existentes não são apagados por migrações nem pela revogação. A retenção automática é configurável por servidor.

## Segurança e limites atuais

- O TraceX usa bind local por omissão, HMAC, janela temporal, nonce anti-replay, validação do payload, rate limit, timeout e limite de corpo.
- Snapshots importados não transportam permissões `Administrator` nem overwrites individuais da origem; a importação é limitada a 2 MB e 10 segundos.
- Controlos administrativos por voz exigem dono ou Administrator da guild. IDs administrativos fixos foram removidos do código.
- `.env`, SQLite, WAL/SHM, logs e temporários estão excluídos pelo `.gitignore`.
- Continua pendente a rotação manual do token Discord e da chave Groq que estavam no `.env.example` original. O bot não tenta revogá-los.
- A base SQLite de produção não foi apagada ou migrada nesta tranche. Mantém cópias verificadas antes de qualquer manutenção operacional.

## Testes

`npm test` executa verificação do catálogo/handlers, integração HTTP TraceX em localhost, consentimentos e eliminação de dados em SQLite temporária, permissões de voz, memória/moderação e sistemas existentes. O teste TraceX precisa de permitir loopback local no ambiente. As verificações da tranche foram executadas com Node 24.22.3; `npm audit` ainda não foi executado neste ambiente.

## Estado

O projeto tem serviços e comandos existentes, mas não está concluído como plataforma de produção. Entre os próximos trabalhos prioritários estão: permissões consistentes por handler e por guild; proteção SSRF/timeout para fontes de mídia; cobertura de integração de comandos e listeners; migrations versionadas e backups/restauro testados; política de retenção; logs sanitizados; e evolução de analytics, tickets, automações e LFG. Ver os relatórios de auditoria entregues separadamente para achados e roadmap detalhados.
