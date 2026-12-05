# Exploração de direção artística — Noddy

Esta pasta é uma superfície de protótipo independente. Nada aqui é importado pelo site atual e nenhuma rota ou API do bot foi alterada.

## Pesquisa visual

| Referência | Evidência capturada | Leitura útil | Limitação |
|---|---|---|---|
| Active Theory | desktop, movimento e mobile | profundidade escura, foco único, partículas e objeto central | redirecionou o Playwright para `/unsupported`; apenas a experiência de fallback ficou acessível |
| Lusion | desktop, movimento e mobile | transições geométricas que funcionam como montagem e não como decoração; WebGL e tipografia Aeonik | alguns pedidos devolveram 401/CSP e a captura apanhou fases da transição |
| Bruno Simon | desktop, movimento e mobile | o site é um espaço navegável e não uma página convencional; interação é a narrativa | o canvas permaneceu no carregamento em parte das capturas e uma captura longa excedeu o timeout |
| Studio Freight | desktop, movimento e mobile | composição por imagens soltas, grande área vazia, frase editorial central e reordenação forte no mobile | hydration mismatch reportado pela própria página |
| Immersive Garden | desktop, movimento e mobile | silêncio visual, serif de alto contraste, carregamento tratado como uma cena e grande uso de canvas | as capturas apanharam o contador de carregamento antes da cena completa |
| Awwwards | desktop, movimento e mobile | escala tipográfica extrema, imagem de projeto como palco e navegação discreta | o modal de cookies cobriu parte da primeira captura |
| SiteInspire | desktop, movimento e mobile | hierarquia calma, curadoria por imagem, filtros subordinados ao conteúdo e adaptação mobile rigorosa | sem limitação material |
| Godly / Recent Design | desktop, movimento e mobile | densidade editorial assimétrica, conteúdo visual heterogéneo e navegação lateral | `godly.website` redirecionou para `recent.design`; alguns pedidos devolveram 400/401 |
| Lapa Ninja | tentativa desktop, movimento e mobile | não foi possível fazer análise visual da referência real | Cloudflare devolveu 403 e bloqueou o Playwright |

Capturas: `output/playwright/art-direction-references/`.

### Síntese visual

- **Composição:** Active Theory, Lusion, Bruno Simon e Immersive Garden tratam o viewport como palco; Studio Freight usa imagens soltas e vazio para construir tensão; Awwwards usa uma manchete que ocupa quase toda a largura; SiteInspire e Godly deixam a própria curadoria visual definir o ritmo. A conclusão não foi “usar mais secções”, mas escolher uma única regra espacial forte por conceito.
- **Identidade:** as referências mais memoráveis têm uma ideia reconhecível antes de se ler o texto — objeto central, mundo navegável, mosaico editorial ou escala tipográfica extrema. Nenhuma depende de uma coleção de cartões iguais para criar marca.
- **Movimento:** o movimento bem-sucedido altera a relação com o espaço: câmara, montagem, navegação num mundo, transição de cena ou resposta ao ponteiro. Os protótipos limitam a animação a uma entrada principal e a feedback das interações reais.
- **Tipografia:** o contraste entre grotesca e serif aparece como hierarquia, não como decoração. A escala tipográfica participa na arquitetura da página; no mobile a composição é refeita em vez de apenas encolhida.
- **Direção artística:** imagem, canvas, SVG e fotografia suportam o conceito. CSS organiza esses materiais, mas não tenta substituir os materiais visuais.

## Direções divergentes

### 1. Cinemático — eixo: profundidade e narrativa

- Paleta: `#020617`, `#071A52`, `#1F6BFF`, `#FFC72C`, `#F7FAFF`.
- Tipo: Bricolage Grotesque para voz; Instrument Serif apenas como contraponto humano.
- Composição: palco 16:9, título vertical à esquerda, Noddy em grande escala à direita e uma única transmissão de comando no fundo.
- Movimento: entrada única de câmara, órbita lenta e resposta à abertura da transmissão.
- Memória visual: o sino do gorro transforma-se numa órbita que liga a personagem ao comando.

### 2. Playground — eixo: exploração e manipulação

- Paleta: `#F7F3E8`, `#1676FF`, `#FF4D3D`, `#FFD338`, `#12224A`.
- Tipo: Fredoka para títulos e DM Sans para leitura.
- Composição: mapa ilustrado em vez de secções; Noddy ocupa o centro e as funcionalidades são objetos físicos à volta dele.
- Movimento: os controlos reagem como autocolantes, mas a informação não se move enquanto é lida.
- Memória visual: uma linha desenhada à mão liga moderação, tickets, alertas e Daily ao personagem.

### 3. Atelier — eixo: marca e precisão editorial

- Paleta: `#F1F3F6`, `#101114`, `#154CFF`, `#E7442E`, `#C7CFDA`.
- Tipo: Archivo Black para o nome e Manrope para produto.
- Composição: cartaz tipográfico assimétrico; o personagem invade a grelha editorial e a interface real aparece como legenda, não como cartão.
- Movimento: cortina tipográfica na entrada e seleção direta dos sistemas no rail inferior.
- Memória visual: o enorme nome NODDY funciona como arquitetura e não como logótipo pequeno.

## Autocrítica antes de construir

- Nenhuma direção usa fundo creme + cartões arredondados + gradiente como sistema.
- Cinemático corre o risco de esconder o produto; por isso inclui um comando legível no primeiro ecrã.
- Playground corre o risco de parecer infantil; por isso usa desenho gráfico plano e texto curto, não uma coleção de emojis.
- Atelier corre o risco de ser frio; por isso o recorte do Noddy quebra a grelha e mantém a personalidade.
- Os três conceitos diferem em composição, interação, densidade, tipografia e ritmo; não são skins do mesmo layout.
