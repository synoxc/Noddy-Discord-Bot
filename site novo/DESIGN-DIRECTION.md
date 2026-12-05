# Noddy — direção visual 4

## Pesquisa visual verificada

As primeiras dobras das dez referências foram abertas num browser real a 1440 px
e guardadas em `runtime/design-references/`. A decisão não foi copiar o aspeto de
uma biblioteca, mas separar princípios úteis de padrões genéricos:

| Referência | O que foi aproveitado | O que foi rejeitado |
|---|---|---|
| Linear | O produto real é a principal prova; densidade e contraste disciplinados | O preto integral, porque apaga a identidade calorosa do Noddy |
| Raycast | Um único gesto visual dominante e texto muito direto | O vermelho dramático e o fundo gráfico sem relação com Discord |
| Sapphire | A mensagem de bot multifunções é imediatamente compreensível | Formas flutuantes, brilho e hero genérico de bot |
| Vercel | Tipografia radical e composição assimétrica | Minimalismo monocromático sem personalidade da mascote |
| Mobbin | Espaço, ritmo e uma promessa por dobra | Hero centralizado genérico |
| 21st / React Bits / Aceternity | Demonstrações do produto, profundidade e movimento contextual | Gradientes, glassmorphism e galerias de cartões como identidade |
| Magic UI | Clareza e hierarquia previsível | Estrutura de documentação usada como landing page |
| Awwwards | Ambição editorial e escala | O modal de cookies impediu avaliar a primeira dobra completa |

O screenshot do Awwwards foi capturado, mas ficou coberto pelo consentimento. Esta
limitação está documentada em vez de se inferir um layout que não foi visto.

## Tese

O Noddy não é uma galeria de imagens nem uma coleção de cartões. É um sistema
amigável que vive dentro do Discord. O site deve mostrar o produto a trabalhar:
uma mensagem transforma-se numa interface, as decisões ficam visíveis e todos os
módulos pertencem à mesma linha de controlo.

## Sistema

- **Paper** `#F6F9FC`: base fria e silenciosa; ocupa a maior parte da página.
- **Ink** `#101828`: texto e estrutura principal.
- **Noddy blue** `#176BEE`: ações, ligações e estado ativo — nunca como parede.
- **Bell yellow** `#FFC83D`: confirmação e momentos de atenção.
- **Scarf red** `#E84C45`: microacento raro, não uma secção inteira.
- **Mist** `#DCE8F8`: separação suave sem sombras genéricas.
- **Tipo**: Onest para toda a interface; peso, largura e escala criam a hierarquia.

### Escala e espaçamento

- Grelha máxima: `1240px`; margem fluida: `32px`, reduzida para `18px` no móvel.
- Espaçamento estrutural: `140 / 95 / 65px`; interior de controlos: `8 / 12 / 16 / 24px`.
- Títulos: `48–112px`, entrelinha `0.86–0.98`; texto: `16–20px`, entrelinha `1.5–1.7`.
- Linhas de separação usam `Mist`; sombras só elevam as duas superfícies que
  representam o Discord, nunca cada bloco de conteúdo.

### Formas, ícones e estados

- Botões e superfícies interativas usam um canto cortado (`15px 15px 15px 6px`).
- Secções editoriais não recebem cartões. Listas usam linhas e espaço negativo.
- Ícones são SVG lineares com `1.8px`; nenhum emoji é ícone de interface.
- Foco: contorno azul de `3px`; ativo: Ink ou Blue; confirmação: Yellow; perigo:
  Scarf Red apenas em estados reais.
- Hover só existe em dispositivos que suportam hover; o estado pressionado usa
  uma redução curta de escala.

### Movimento

- Entrada inicial: `600–760ms`, curva `cubic-bezier(.23, 1, .32, 1)`.
- Microinteração: `140–220ms`; transições de contexto: `350–520ms`.
- Apenas `transform` e `opacity` movem elementos. O scroll revela conteúdo uma vez.
- O hero encena `/noddy → centro do servidor`; o botão “Repetir” devolve controlo.
- `prefers-reduced-motion` remove loops e revela tudo imediatamente.

## Layout

```text
┌─────────────────────────────────────────────────────────────────────┐
│ marca      comandos · segurança · preços                 dashboard │
├─────────────────────────────────────────────────────────────────────┤
│  Um bot.                         ┌ Discord / #geral ──────────────┐ │
│  O servidor inteiro.             │ /noddy                        │ │
│  prova curta + ação              │ interface transforma-se       │ │
│                                  └────────────────────────────────┘ │
├──────── linha viva do servidor ─────────────────────────────────────┤
│ frase editorial                 estado real / módulos em linha      │
├─────────────────────────────────────────────────────────────────────┤
│ laboratório de comandos: uma única superfície mutável               │
├─────────────────────────────────────────────────────────────────────┤
│ segurança como fluxo de decisão, não como conjunto de cartões       │
├─────────────────────────────────────────────────────────────────────┤
│ daily → week → comunidade: continuidade visual                      │
├─────────────────────────────────────────────────────────────────────┤
│ gratuito / premium em duas faixas editoriais                        │
└─────────────────────────────────────────────────────────────────────┘
```

No telemóvel, a interface do Discord aparece antes da explicação longa. A linha
do servidor torna-se vertical e mantém a ordem de leitura do DOM.

## Assinatura

Uma linha contínua, inspirada num cabo de ligação, atravessa a experiência. O seu
progresso acompanha o scroll e termina em pontos funcionais: comando, confirmação,
automação e comunidade. É o elemento memorável; o resto fica disciplinado.

## Regras

1. Nenhuma ilustração gerada por IA em ecrã inteiro.
2. Recortes pequenos do Noddy apenas quando acrescentam voz ou orientação.
3. Bordas arredondadas pertencem a controlos e superfícies interativas; secções não
   são todas caixas.
4. Uma animação de explicação no primeiro ecrã; o resto responde ao utilizador ou
   ao scroll. Nada flutua só para decorar.
5. Sem etiquetas em maiúsculas acima de cada título, gradientes decorativos,
   vidro ou cartões repetidos. Linhas circulares só podem representar um ciclo
   real: progresso, semana ou fluxo do servidor.
6. Mostrar interfaces reais antes de fazer promessas de marketing.

## Autocrítica da proposta anterior

A versão anterior falhou por depender de quatro imagens 16:9 visualmente
semelhantes, alternar grandes blocos escuros e claros e usar o mesmo padrão
“etiqueta + título gigante + parágrafo + botão”. A personalidade vinha das imagens,
não da interface. Esta direção remove essa dependência e faz o próprio produto ser
a identidade.
