# Auditoria de produto — XPK / Noddy

Data: 26 de novembro de 2026

## Diagnóstico

O projeto já contém serviços úteis (XP, tickets, cargos, eventos, LFG, giveaways, música, IA e administração), mas ainda não se comporta como um produto único e coeso. É, hoje, um conjunto de funcionalidades ligadas por 44 comandos e um dashboard visualmente cuidado, mas pouco orientado a tarefas.

O objetivo deve mudar de “ter muitos comandos” para “permitir que uma comunidade seja configurada, moderada e dinamizada a partir de poucos fluxos claros”.

## Problemas prioritários

### P0 — confiança e ações reais

1. Algumas ações do dashboard registavam dados sem os publicar no Discord. Isto cria uma diferença grave entre o que a interface promete e o que acontece. O fluxo de giveaways foi corrigido nesta etapa: criar e encerrar no painel agora publica/atualiza a mensagem no canal Discord.
2. A lista de guilds marcava o bot como instalado em todos os servidores. Passa agora a verificar a cache real do cliente Discord.
3. Existem rotas que interpolam dados da base de dados diretamente em `innerHTML`. Antes de expor o painel a utilizadores reais, os campos de utilizador devem ser escapados ou renderizados através de nós DOM, para evitar XSS armazenado.
4. OAuth precisa de estado verificável por sessão e o CORS deve deixar de aceitar qualquer origem com cookies. Isto deve ser fechado antes do lançamento público.

### P1 — experiência Discord

1. Os 44 comandos estão todos ao mesmo nível. O autocomplete torna-se ruidoso e os nomes administrativos técnicos (`roles-config`, `paineis-atualizar`, `server-reset-roles`) não ensinam o utilizador a concluir a tarefa.
2. A documentação diverge do catálogo real: apresenta argumentos que não existem, como limites no `/leaderboard` e filtros no `/limpar`.
3. Vários fluxos dependem de o administrador saber IDs e nomes internos, em vez de o bot apresentar seletores, modais e pré-visualizações.
4. A permissão visível e a permissão aplicada não são sempre a mesma: a matriz central exige Administrator em casos onde o comando anuncia Manage Guild/Manage Messages. É preciso definir uma política por capacidade.

### P1 — experiência web e marca

1. A marca alterna entre XPK, Noddy, Nody e “XPK OS”; o tom alterna entre PT-PT e inglês. Escolher um nome de produto e um idioma base é obrigatório.
2. A landing apresenta contadores estáticos (“44”, “10”) como argumento principal. Isso comunica quantidade, não valor nem resultados para uma comunidade.
3. O dashboard é uma coleção de cartões e formulários. Falta-lhe uma home operacional: estado do servidor, alertas, onboarding, tarefas recomendadas e métricas acionáveis.
4. O frontend usa Tailwind CDN e templates grandes com handlers globais no `window`. Funciona para protótipo, mas dificulta consistência, testes, performance e evolução.

## Nova arquitetura de comandos proposta

Reduzir o menu para seis comandos principais e conservar os nomes antigos temporariamente como compatibilidade/deprecação:

| Comando | Subcomandos iniciais | Substitui |
| --- | --- | --- |
| `/perfil` | `ver`, `ranking`, `conquistas` | rank, leaderboard, achievements |
| `/comunidade` | `equipa`, `evento`, `sorteio`, `jogos-gratis` | lfg, evento-create, giveaway, jogos-gratis |
| `/suporte` | `abrir`, `painel`, `parcerias` | ticket, tickets-setup, parcerias-* |
| `/moderar` | `limpar`, `histórico`, `nota`, `privacidade` | limpar, mhistory, mevent, mforget |
| `/configurar` | `início`, `cargos`, `xp`, `tickets`, `alertas`, `voz` | roles-*, levelroles-*, afk, patchnotes, ia-canal |
| `/servidor` | `analisar`, `modelo`, `exportar`, `importar` | server-* |

Cada comando deve responder primeiro com uma interface: escolha guiada, modal com validação, preview e confirmação onde houver impacto. Ações destrutivas mantêm confirmação explícita e uma auditoria compreensível.

## Funcionalidades que tornam o bot uma alternativa real a vários bots

1. **Onboarding inteligente:** wizard ao entrar, mensagem de boas-vindas personalizada, perguntas de interesse, cargos e canais recomendados.
2. **AutoMod configurável:** filtros, anti-raid, limites, alertas para staff, casos e apelatório via ticket.
3. **Economia e engagement:** missões diárias/semanais, moedas, loja de cargos/cosméticos, streaks, desafios de voz e equipas.
4. **Eventos completos:** calendário, inscrições, lista de espera, lembretes, check-in e resultados; não apenas criação do registo.
5. **Automations:** gatilho → condição → ação (por exemplo, “quando alguém recebe o cargo X, enviar esta mensagem e criar ticket”).
6. **Analytics úteis:** retenção 7/30 dias, horários ativos, novos vs. regressados, saúde de tickets, eventos e moderação — sempre com privacidade e opt-out.
7. **Integrações por módulo:** Twitch/YouTube, RSS/patch notes, calendário, formulários e webhooks, com tokens isolados por guild.

## Estrutura recomendada para o site

1. **Landing:** promessa curta (“um bot modular para gerir e fazer crescer a comunidade”), prova social real, três casos de uso e CTA de instalação. Não tentar explicar todos os módulos na home.
2. **Setup wizard:** escolher tipo de comunidade, objetivos e módulos; gerar uma configuração inicial reversível em menos de cinco minutos.
3. **Overview do servidor:** health score, ações pendentes, atividade, módulos ativos e atalhos para tarefas frequentes.
4. **Módulos:** cada módulo tem estado, configuração, pré-visualização, permissões requeridas, logs e ligação direta ao canal Discord afetado.
5. **Centro de automações e auditoria:** histórico de alterações, ator, resultado, rollback quando possível.

## Sequência de implementação

1. Fechar ações falsas, segurança web e consistência de dados.
2. Criar o wizard de onboarding e o overview operacional.
3. Migrar comandos para grupos/subcomandos mantendo aliases temporários.
4. Entregar AutoMod, eventos completos e automações — os módulos com maior impacto na adoção.
5. Reescrever a landing e o sistema visual depois de a proposta de valor e os fluxos estarem estabilizados.

## Critérios de qualidade

- Nenhum botão do painel pode gravar um estado que não exista no Discord.
- O utilizador não deve precisar de conhecer IDs para uma tarefa normal.
- Todas as ações de alto impacto devem ter preview, confirmação e registo.
- O painel deve comunicar resultados e próximos passos, não apenas configurações.
- A documentação deve derivar do mesmo catálogo que regista os comandos.
