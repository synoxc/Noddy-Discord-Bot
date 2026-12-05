import { State } from '../app.js'
import { renderHeader, renderFooter, DISCORD_INVITE_URL } from '../components/layout.js'

const faqs = [
  ['Como adiciono o Nodi ao meu servidor?', 'Usa o botão “Adicionar ao Discord”, escolhe um servidor onde tenhas permissão para gerir o servidor e confirma as permissões apresentadas pelo Discord.'],
  ['O que acontece quando o Nodi entra pela primeira vez?', 'O Nodi cria um canal privado de guia para a administração. Se for removido e voltar mais tarde, reutiliza a configuração já existente em vez de criar outro guia.'],
  ['Quem pode abrir o dashboard?', 'O dono do servidor e membros com permissão de Administrador ou Gerir Servidor podem entrar através do Discord.'],
  ['Como funcionam os comandos novos?', 'Os comandos estão reunidos em dez hubs e 63 ações. Sempre que uma tarefa precisa de contexto, o Noddy mostra um painel com o impacto e os próximos passos antes de executar.'],
  ['Como controlo os meus dados de voz?', 'As funções de voz exigem consentimento. Usa /audio consentimento-voz para escolher e /audio apagar-os-meus-dados para eliminar os teus dados associados.'],
  ['Os dados de servidores diferentes ficam misturados?', 'Não. XP, tickets, sorteios, eventos, configurações e registos são associados ao identificador de cada servidor.'],
]

export function renderSupportPage() {
  const dashHref = State.authenticated ? '#dashboard' : '/api/auth/login'
  return `
    ${renderHeader('support')}
    <main class="nv-site nv-inner-page">
      <section class="nv-support-hero">
        <div class="nv-support-copy nv-reveal"><span class="nv-section-index">CENTRO DE AJUDA</span><h1>Não fiques<br><em>preso.</em></h1><p>Encontra o caminho certo: instalar, aprender os comandos ou configurar um servidor que já usa o Nodi.</p></div>
        <div class="nv-support-character nv-reveal"><div></div><img src="/img/emotes/box.png" alt="Nodi dentro de uma caixa"><span>OLÁ! PRECISAS DE AJUDA?</span></div>
      </section>

      <section class="nv-help-paths">
        <a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-help-path nv-path-blue nv-reveal"><span><i data-lucide="plus"></i></span><div><small>AINDA NÃO TENHO O NODI</small><h2>Instalar no servidor</h2><p>Abre o processo oficial do Discord e escolhe o teu servidor.</p></div></a>
        <a href="#docs" class="nv-help-path nv-path-yellow nv-reveal"><span><i data-lucide="book-open"></i></span><div><small>ESTOU A COMEÇAR</small><h2>Seguir o guia</h2><p>Aprende os primeiros passos e percebe como funcionam os hubs.</p></div></a>
        <a href="${dashHref}" class="nv-help-path nv-path-coral nv-reveal"><span><i data-lucide="layout-dashboard"></i></span><div><small>JÁ TENHO O NODI</small><h2>Abrir o painel</h2><p>Entra com o Discord e escolhe o servidor que queres gerir.</p></div></a>
      </section>

      <section id="faq-section" class="nv-faq-section">
        <div class="nv-faq-title nv-reveal"><span class="nv-section-index">PERGUNTAS FREQUENTES</span><h2>Respostas diretas,<br><em>sem linguagem técnica.</em></h2><img src="/img/emotes/shy.png" alt="Nodi curioso"></div>
        <div class="nv-faq-list">${faqs.map(([question,answer],index) => `<details class="nv-faq-item nv-reveal" ${index === 0 ? 'open' : ''}><summary><span>${question}</span><i data-lucide="plus"></i></summary><p>${answer}</p></details>`).join('')}</div>
      </section>

      <section class="nv-support-note"><div class="nv-support-note-card nv-reveal"><img src="/img/emotes/wave.png" alt="Nodi a acenar"><div><span>NÃO ENCONTRASTE A RESPOSTA?</span><h2>Consulta o guia completo de comandos.</h2><p>Cada hub mostra as ações disponíveis e indica por onde começar.</p></div><a href="#commands" class="nv-button nv-button-sun">Ver os comandos</a></div></section>
    </main>
    ${renderFooter()}
  `
}

export function renderLegalPage(type = 'terms') {
  const privacy = type === 'privacy'
  const sections = privacy ? [
    ['Dados guardados', 'O Nodi guarda apenas os dados necessários aos módulos usados em cada servidor, como identificadores, XP, tickets, eventos, sorteios e configurações.'],
    ['Voz, áudio e consentimento', 'O processamento de voz depende do consentimento do utilizador. O comando /audio apagar-os-meus-dados permite eliminar os dados pessoais associados a estas funções.'],
    ['Dashboard', 'A autenticação do painel utiliza o Discord. O acesso ao servidor é limitado a pessoas com permissões adequadas.'],
  ] : [
    ['Utilização do serviço', 'O Nodi oferece ferramentas de gestão, moderação, comunidade, suporte e entretenimento para servidores Discord.'],
    ['Responsabilidade da equipa', 'As ações confirmadas por administradores e moderadores são da responsabilidade da equipa autorizada do respetivo servidor.'],
    ['Disponibilidade', 'O serviço recebe melhorias contínuas e poderá ter interrupções temporárias durante manutenção ou atualizações.'],
  ]
  return `
    ${renderHeader('support')}
    <main class="nv-site nv-legal-page"><section class="nv-legal-wrap"><span class="nv-section-index">INFORMAÇÃO LEGAL</span><h1>${privacy ? 'Privacidade' : 'Termos de serviço'}<br><em>em linguagem clara.</em></h1><p class="nv-legal-lead">Última atualização: novembro de 2026.</p><div class="nv-legal-card">${sections.map(([title,copy]) => `<section><h2>${title}</h2><p>${copy}</p></section>`).join('')}</div></section></main>
    ${renderFooter()}
  `
}
