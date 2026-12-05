# 🌐 Plataforma Web Oficial XPK OS & Dashboard — Guia de Configuração e Deploy

A plataforma web oficial do **XPK Bot** oferece uma **Landing Page moderna (estilo Apple/Linear)** com métricas em tempo real e documentação interativa dos 44 comandos, além de um **Dashboard de Gestão Administrativa** completo para 10 módulos com autenticação OAuth2 do Discord.

---

## 1. Variáveis de Ambiente (`.env`)

No ficheiro `.env` na raiz do bot, adiciona ou atualiza as seguintes variáveis:

```env
# Configurações Web
WEB_PORT=3000
WEB_BASE_URL=http://localhost:3000
CLIENT_SECRET=o_teu_discord_client_secret
SESSION_SECRET=uma_chave_longa_e_aleatoria_para_hmac_sha256

# Link do convite público do bot
DISCORD_INVITE_URL=https://discord.com/oauth2/authorize?client_id=1173015093693403136&permissions=8&scope=bot%20applications.commands
```

> 💡 **Como obter o `CLIENT_SECRET`**:
> 1. Acede ao [Discord Developer Portal](https://discord.com/developers/applications).
> 2. Clica na aplicação do XPK Bot.
> 3. Vai a **OAuth2** -> **General**.
> 4. Em **Client Secret**, clica em "Reset Secret" ou copia o secret existente.

---

## 2. Configurar os Redirect URIs no Discord Developer Portal

No painel de Developers do Discord:
1. No menu lateral, clica em **OAuth2**.
2. Na secção **Redirects**, adiciona os URLs de callback:
   - Para testes locais: `http://localhost:3000/api/auth/callback`
   - Para produção: `https://o-teu-dominio.com/api/auth/callback`
3. Clica em **Save Changes**.

---

## 3. Como Iniciar a Plataforma Web

### Opção A: Arranque Conjunto (Bot + Dashboard Web)
Podes executar o script habitual do Windows ou via terminal:
- Dá duplo clique em `Iniciar XPK Bot.cmd`
- Ou no terminal:
  ```bash
  npm start
  ```
Ambos o Bot do Discord e o Servidor Web (porta 3000) arrancarão em simultâneo com sincronização direta de base de dados e cache de canais.

### Opção B: Servidor Web Standalone (Apenas Website & Dashboard)
Se quiseres executar o site sem inicializar as conexões de voz/gateway do bot:
```bash
npm run web
```
O website ficará acessível imediatamente em: `http://localhost:3000`

---

## 4. Estrutura de Módulos do Dashboard

Quando um utilizador com permissão de **Administrador** ou **Gerir Servidor** entra com Discord, tem acesso a gerir os 10 módulos:

1. **Moderação & Memória Forense**: Ativação de Anti-Raid Shield, consulta de registos de auditoria e inspeção de alertas forenses TraceX.
2. **Sistema de Tickets**: Visualização de tickets em aberto, estado, responsáveis e configuração de categorias.
3. **XP & Níveis**: Leaderboard dos utilizadores com mais mensagens e tempo de voz, e mapeamento de Cargos por Nível (Level Roles).
4. **Sorteios & Giveaways**: Criação e encerramento em tempo real de sorteios com temporizador.
5. **Eventos & Torneios**: Criação de eventos com limite de participantes e gestão de slots.
6. **LFG (Procura de Equipa)**: Visualização de salas ativas de Valorant, FC 26, Fortnite e Roblox.
7. **Música & Áudio**: Ajuste do volume padrão do bot, role de DJ e retenção de áudio.
8. **Inteligência Artificial (Nody)**: Configuração do canal de respostas, modelo (Groq LLaMA 3.3, Gemini 2.5 Flash, OpenAI GPT-4o) e tom da persona.
9. **Alertas & Notificações**: Configuração de canais para Patch Notes do Valorant e Jogos Grátis da Epic Games.
10. **Definições Gerais**: Configuração de canais de boas-vindas, logs e canal de voz AFK.

---

## 5. Arquitetura de Segurança & Proteção de Dados

- **Proteção CSRF**: Tokens double-submit validados em todas as mutações (`POST`, `PUT`, `DELETE`).
- **Sessões Assinadas (HMAC-SHA256)**: Sem exposição de tokens do Discord ao frontend; cookies `HttpOnly` e `SameSite=Lax`.
- **RBAC Estrito**: Apenas donos de servidores ou utilizadores com permissões de gestão (`0x8` ou `0x20`) conseguem consultar ou modificar definições de um servidor.
- **Rate Limiting**: Sliding window por IP e utilizador para prevenir abuso e brute-force.
- **Registo de Auditoria**: Qualquer alteração efetuada no dashboard é automaticamente registada no SQLite `moderation_log`.
