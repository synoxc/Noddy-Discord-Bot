# 🚀 GUIA DE IMPLEMENTAÇÃO PASSO A PASSO — XPK GAMING COMMUNITY

Criámos a infraestrutura completa de automação e o bot próprio da **XPK** na pasta:
📂 `c:\Users\pedro1\.gemini\antigravity-ide\scratch\XPK_Discord_Bot`

Segue este guia de 5 minutos para transformar o teu servidor ao vivo:

---

## Passo 1: Criar o Bot no Portal de Desenvolvedores do Discord

1. Acede a: **[Discord Developer Portal](https://discord.com/developers/applications)**
2. Clica em **"New Application"** no canto superior direito e dá o nome `XPK Manager` (ou `XPK Bot`).
3. Clica na aba **"Bot"** no menu à esquerda:
   * Clica em **"Reset Token"** e copia o teu **Token**.
   * Rola a página para baixo até **"Privileged Gateway Intents"** e ativa:
     * ✅ **Presence Intent**
     * ✅ **Server Members Intent**
     * ✅ **Message Content Intent**
   * Clica em **"Save Changes"**.
4. Clica na aba **"OAuth2" > "URL Generator"**:
   * Em *SCOPES*, marca: `bot` e `applications.commands`.
   * Em *BOT PERMISSIONS*, marca: `Administrator` (ou *Manage Channels*, *Manage Roles*, *Send Messages*, *Embed Links*, *Manage Messages*, *Move Members*).
   * Copia o link gerado no fundo da página, cola no teu browser e adiciona o bot ao teu servidor `omonymouz | Valorant Portugal`.

---

## Passo 2: Configurar o Ficheiro `.env`

Abre o ficheiro criado em:
[`c:\Users\pedro1\.gemini\antigravity-ide\scratch\XPK_Discord_Bot\.env`](file:///c:/Users/pedro1/.gemini/antigravity-ide/scratch/XPK_Discord_Bot/.env)

Substitui os valores:
```env
DISCORD_TOKEN=cola_aqui_o_teu_token_do_passo_1
CLIENT_ID=cola_aqui_o_id_da_aplicacao
GUILD_ID=1027300263318519900
WEBHOOK_PORT=4545
```

---

## Passo 3: Executar o Setup Automático do Servidor

No teu terminal (PowerShell), corre os seguintes comandos dentro da pasta do bot:

```powershell
cd c:\Users\pedro1\.gemini\antigravity-ide\scratch\XPK_Discord_Bot
npm install
npm run setup-guild
```

> ⚡ **O que este comando faz automaticamente:**
> 1. Cria ou valida todos os cargos oficiais (`👑 Fundador`, `🛡️ Moderador`, `🎯 Valorant`, `🔥 Fortnite`, `🧱 Roblox`, `⚽ FC`, `🖥️ PC`, `🎮 PlayStation`, etc.).
> 2. Cria todas as categorias limpas e organizadas (`📌・INFORMAÇÃO`, `🎉・COMUNIDADE`, `🏆・RANKINGS`, `🔎・LFG`, `🎯・HUB VALORANT`, `🔥・HUB FORTNITE`, etc.).
> 3. Envia os painéis visuais com botões interativos para `#abrir-ticket`, `#como-procurar` e `#regras`.

---

## Passo 4: Ligar o Bot XPK (24/7)

Para colocar o bot a funcionar com o sistema de LFG, Tickets, Níveis e Salas de Voz automáticas:

```powershell
npm start
```

### Funcionalidades que ficam ativas de imediato:
* **/lfg**: Comando interativo para criar e responder a procuras de equipa em qualquer jogo.
* **/rank & /leaderboard**: Consulta de níveis, XP e ranking de mensagens e voz.
* **➕ Salas de Voz Temporárias (Duo, Trio, Squad)**: Cria a sala privada quando o membro clica e apaga-a automaticamente quando todos saem.
* **Sistema de Tickets**: Botões interativos em `#abrir-ticket` que criam canais privados e encerram com registo.
* **Auditorias TraceX**: Alertas forenses recebidos em `http://localhost:4545/tracex-alert` são postados instantaneamente em `#auditorias-tracex`.

---

## Passo 5: Ativar o Onboarding Nativo do Discord (Nas Definições do Servidor)

Como o teu servidor tem mais de 11.000 membros e é parceiro/comunitário:
1. No Discord, vai a **Configurações do Servidor > Integração / Onboarding**.
2. Cria as 3 perguntas de triagem:
   * **"Quais são os teus jogos favoritos?"** ➔ Atribui os cargos `@Valorant`, `@Fortnite`, `@Roblox`, `@FC` (e associa os canais de cada categoria).
   * **"Qual é a tua plataforma de jogo?"** ➔ Atribui os cargos `@PC`, `@PlayStation`, `@Xbox`, `@Mobile`.
   * **"Que notificações desejas receber?"** ➔ Atribui `@Anúncios`, `@Eventos`, `@Sorteios`, `@LFG Ping`.

Desta forma, cada novo membro tem uma experiência limpa e personalizada sem canais duplicados ou poluição visual!
