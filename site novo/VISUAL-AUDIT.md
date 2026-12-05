# Auditoria visual do novo site Noddy

## O que foi validado

- Rotas: início, comandos, Daily, Week, Premium, segurança e dashboard.
- Viewports: 1440 × 900, 1024 × 768, 768 × 1024 e 390 × 844.
- Em cada combinação foram verificados o estado HTTP, overflow horizontal, imagens partidas, cenas invisíveis e erros do browser.
- As interações do laboratório de comandos, replay, pesquisa, filtros, menu responsivo, tecla Escape, devolução do foco e `prefers-reduced-motion` foram testadas num browser real.

## Ciclo 1 — estrutura e identidade

Problema observado: o site anterior dependia de cartões repetidos, ilustrações grandes com aspeto gerado e pouca demonstração do produto.

Correções:

- reconstrução da composição como uma página editorial de produto;
- pré-visualização honesta do comando `/noddy` no primeiro ecrã;
- remoção das imagens gigantes das páginas carregadas;
- sistema cromático reduzido a papel, tinta, azul Noddy, amarelo e vermelho apenas como microacento;
- eliminação de estatísticas inventadas e uso dos 10 centros e 74 ações presentes no registo real de comandos.

## Ciclo 2 — páginas e navegação

Problema observado: as páginas internas ainda precisavam de uma identidade própria e o menu não cobria bem o intervalo tablet/portátil.

Correções:

- introduções próprias para Comandos, Daily, Week, Premium e Segurança;
- pesquisa e filtros funcionais na página de comandos;
- menu responsivo abaixo de 1080 px, fecho com Escape e devolução de foco;
- logo corrigido para usar a mascote Noddy completa;
- dashboard mantida sobre os endpoints de autenticação e servidores já existentes.

## Ciclo 3 — inspeção em quatro larguras

Problemas observados nas capturas: sobreposição decorativa em Week e Segurança, colisão entre o anel e o título de Daily no telemóvel, demasiado espaço vazio a 768 px e uma animação que podia deixar o gráfico da Week invisível durante a captura.

Correções:

- reposicionamento das decorações e do anel em ecrãs estreitos;
- ajuste do ritmo vertical a 768 px;
- gráfico da Week tornado imediatamente legível;
- mascotes repetidas convertidas para WebP entre 12 e 22 KB;
- auditoria repetida nas 28 combinações sem overflow, imagens partidas, cenas invisíveis ou erros de browser.

## Resultado verificável

- Relatório estrutural: `runtime/site-audit/report.json`
- Medição de carregamento: `runtime/site-audit/performance.json`
- Capturas: `runtime/site-audit/*.png`
- Teste visual: `node scripts/audit-new-site.js`
- Teste de interação: `node scripts/test-site-interactions.js`
- Medição: `node scripts/measure-site-performance.js`
