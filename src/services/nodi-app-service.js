import { AttachmentBuilder, ButtonStyle, MessageFlags } from 'discord.js'
import { renderVisualResponse } from './visual-renderer.js'
import { Database } from '../core/database.js'
import { getLevelFromTotalXp } from './xp-service.js'

const PAGES = Object.freeze({
  home: {
    root: 'nodi', label: 'Nodi OS', title: 'O teu servidor, numa só aplicação',
    description: 'Escolhe uma área abaixo. O painel, os dados e a imagem atualizam na mesma mensagem — sem encher o canal.',
    fields: [{ name: 'ÁREAS', value: '8 centros ligados' }, { name: 'INTERAÇÃO', value: 'A mesma mensagem' }, { name: 'MODO', value: 'Components V2' }],
    progress: 100,
  },
  perfil: {
    root: 'perfil', label: 'Perfil', title: 'Identidade, níveis e conquistas',
    description: 'Consulta progresso, XP, atividade, posições no ranking e conquistas desbloqueadas pela comunidade.',
    fields: [{ name: 'COMANDO', value: '/perfil ver' }, { name: 'RANKING', value: '/perfil ranking' }, { name: 'CONQUISTAS', value: '/perfil conquistas' }],
    progress: 76,
  },
  comunidade: {
    root: 'comunidade', label: 'Comunidade', title: 'Eventos que mantêm o servidor vivo',
    description: 'Equipas, giveaways, eventos, criadores e jogos gratuitos reunidos num centro de comunidade.',
    fields: [{ name: 'SORTEIOS', value: 'Criação guiada' }, { name: 'EQUIPAS', value: 'LFG interativo' }, { name: 'EVENTOS', value: 'Inscrições ao vivo' }],
    progress: 84,
  },
  servidor: {
    root: 'servidor', label: 'Servidor', title: 'Estrutura com preview antes de aplicar',
    description: 'Analisa, desenha, exporta ou recupera a organização do servidor com confirmação e histórico.',
    fields: [{ name: 'ANÁLISE', value: '/servidor analisar' }, { name: 'PLANO', value: '/servidor desenhar' }, { name: 'SEGURANÇA', value: 'Preview + confirmação' }],
    progress: 68,
  },
  configurar: {
    root: 'configurar', label: 'Configurar', title: 'Todos os módulos, sem adivinhar opções',
    description: 'Cargos, recompensas, IA, retenção, AFK e painéis com contexto claro sobre o que vai mudar.',
    fields: [{ name: 'PERMISSÃO', value: 'Administrador' }, { name: 'ALTERAÇÕES', value: 'Validadas' }, { name: 'PAINÉIS', value: 'Atualizáveis' }],
    progress: 62,
  },
  suporte: {
    root: 'suporte', label: 'Suporte', title: 'Ajuda privada e organizada',
    description: 'Tickets, pedidos e parcerias com estados claros, equipa responsável e ações na própria mensagem.',
    fields: [{ name: 'TICKETS', value: 'Privados' }, { name: 'PARCERIAS', value: 'Revisão da staff' }, { name: 'ESTADO', value: 'Sempre visível' }],
    progress: 73,
  },
  moderar: {
    root: 'moderar', label: 'Moderação', title: 'Segurança explicável e com memória',
    description: 'Ferramentas de limpeza e histórico com permissões verificadas, confirmação e registo de auditoria.',
    fields: [{ name: 'ACESSO', value: 'Staff autorizada' }, { name: 'AUDITORIA', value: 'Ativa' }, { name: 'ERROS', value: 'Fallback seguro' }],
    progress: 89,
  },
  audio: {
    root: 'audio', label: 'Áudio', title: 'Música, voz e privacidade',
    description: 'Controla reprodução e consentimentos de voz com alternativas textuais e estado atualizado.',
    fields: [{ name: 'MÚSICA', value: 'Fila interativa' }, { name: 'VOZ', value: 'Consentimento' }, { name: 'DADOS', value: 'Eliminação própria' }],
    progress: 58,
  },
  assistente: {
    root: 'assistente', label: 'Assistente', title: 'Ajuda contextual para a comunidade',
    description: 'O assistente usa o contexto permitido do servidor e responde sem esconder os controlos importantes.',
    fields: [{ name: 'COMANDO', value: '/assistente' }, { name: 'CONTEXTO', value: 'Do servidor' }, { name: 'CANAL', value: 'Configurável' }],
    progress: 66,
  },
  utilidade: {
    root: 'utilidade', label: 'Utilidades', title: 'Informação e ferramentas em segundos',
    description: 'Consulta membros, servidor, canais, cargos, permissões, avatares, datas, escolhas e dados sem sair do Discord.',
    fields: [{ name: 'FERRAMENTAS', value: '12 ações' }, { name: 'DADOS', value: 'Em tempo real' }, { name: 'ACESSO', value: 'Toda a comunidade' }],
    progress: 92,
  },
  pulse: {
    root: 'servidor', label: 'Noddy Pulse', title: 'Estado ao vivo do servidor',
    description: 'Um diagnóstico real da comunidade, das configurações e da ligação ao Discord.', fields: [], progress: 0,
  },
  me: {
    root: 'perfil', label: 'O meu espaço', title: 'A tua vida nesta comunidade',
    description: 'Progresso, atividade e posição reunidos num único cartão pessoal.', fields: [], progress: 0,
  },
  discover: {
    root: 'assistente', label: 'Descobrir', title: 'O que vale a pena fazer agora',
    description: 'Sugestões ajustadas ao estado atual do servidor, sem uma lista gigante de comandos.', fields: [], progress: 0,
  },
})

const NAVIGATION = [
  ['home', 'Início', '🏠'], ['perfil', 'Perfil', '✨'], ['comunidade', 'Comunidade', '🎉'],
  ['servidor', 'Servidor', '🧩'], ['configurar', 'Configurar', '⚙️'], ['suporte', 'Suporte', '🎫'],
  ['moderar', 'Moderação', '🛡️'], ['audio', 'Áudio', '🎵'], ['assistente', 'Assistente', '🤖'], ['utilidade', 'Utilidades', '🧰'],
]

function button(page, key, label, emoji) {
  return {
    type: 2,
    style: page === key ? ButtonStyle.Primary : ButtonStyle.Secondary,
    custom_id: `nodi_nav:${key}`,
    label,
    emoji: { name: emoji },
    disabled: page === key,
  }
}

function rows(page) {
  return [NAVIGATION.slice(0, 5), NAVIGATION.slice(5)].map((items) => ({
    type: 1,
    components: items.map(([key, label, emoji]) => button(page, key, label, emoji)),
  }))
}

function actionRows(page) {
  if (page === 'home') {
    return [{
      type: 1,
      components: [
        { type: 2, style: ButtonStyle.Success, custom_id: 'nodi_action:pulse', label: 'Pulse do servidor', emoji: { name: '📡' } },
        { type: 2, style: ButtonStyle.Primary, custom_id: 'nodi_action:me', label: 'O meu espaço', emoji: { name: '👤' } },
        { type: 2, style: ButtonStyle.Secondary, custom_id: 'nodi_action:discover', label: 'O que fazer agora', emoji: { name: '✨' } },
      ],
    }]
  }
  if (['pulse', 'me', 'discover'].includes(page)) {
    return [{
      type: 1,
      components: [
        { type: 2, style: ButtonStyle.Success, custom_id: `nodi_action:${page}`, label: 'Atualizar dados', emoji: { name: '🔄' } },
        { type: 2, style: ButtonStyle.Secondary, custom_id: 'nodi_nav:home', label: 'Voltar ao início', emoji: { name: '🏠' } },
      ],
    }]
  }
  return []
}

function configuredModules(settings = {}) {
  return [
    settings.nodi_guide_channel_id,
    settings.ai_reply_channel_id,
    settings.ticket_category_id,
    settings.mod_log_channel_id,
    settings.free_games_channel_id,
    settings.giveaways_channel_id,
    settings.achievements_channel_id,
  ].filter(Boolean).length
}

function livePage(interaction, pageKey) {
  const base = PAGES[pageKey] || PAGES.home
  const guild = interaction.guild
  if (!guild?.id) return base
  const settings = Database.getGuildSettings(guild.id) || {}
  const modules = configuredModules(settings)
  const members = guild.memberCount || guild.members?.cache?.size || 0
  const channels = guild.channels?.cache?.size || 0
  const roles = Math.max(0, (guild.roles?.cache?.size || 1) - 1)
  const ping = Math.max(0, Math.round(interaction.client?.ws?.ping || 0))

  if (pageKey === 'home') {
    return {
      ...base,
      description: `O centro vivo de ${guild.name}. Vê o estado da comunidade, o teu progresso e as próximas ações sem sair desta mensagem.`,
      fields: [
        { name: 'COMUNIDADE', value: `${members.toLocaleString('pt-PT')} membros` },
        { name: 'MÓDULOS ATIVOS', value: `${modules} de 7 essenciais` },
        { name: 'LIGAÇÃO', value: ping ? `${ping} ms` : 'Online' },
      ],
      progress: Math.min(100, 42 + modules * 8),
    }
  }
  if (pageKey === 'pulse') {
    const score = Math.min(100, 36 + modules * 8 + (members >= 25 ? 4 : 0) + (channels >= 8 ? 4 : 0))
    return {
      ...base,
      description: score >= 80 ? 'A base do servidor está forte. O próximo salto está na automação e na experiência dos membros.' : 'Ainda há módulos importantes por ligar. O Noddy identificou onde podes ganhar mais impacto.',
      fields: [
        { name: 'SAÚDE NODDY', value: `${score}%` },
        { name: 'ESTRUTURA', value: `${channels} canais · ${roles} cargos` },
        { name: 'COMUNIDADE', value: `${members.toLocaleString('pt-PT')} membros` },
        { name: 'MÓDULOS', value: `${modules}/7 configurados` },
        { name: 'LATÊNCIA', value: ping ? `${ping} ms` : 'Online' },
      ],
      progress: score,
    }
  }
  if (pageKey === 'me') {
    const xp = Database.getUserXp(guild.id, interaction.user.id)
    const position = Database.getUserRankPosition(guild.id, interaction.user.id)
    const level = getLevelFromTotalXp(xp.xp)
    const hours = Math.floor((xp.voice_seconds || 0) / 3600)
    return {
      ...base,
      title: `${interaction.user.displayName || interaction.user.username}, este é o teu espaço`,
      description: 'O teu cartão atualiza com a atividade real nesta comunidade.',
      fields: [
        { name: 'NÍVEL', value: `${level}` },
        { name: 'XP TOTAL', value: Number(xp.xp || 0).toLocaleString('pt-PT') },
        { name: 'RANKING', value: `#${position.rank} de ${position.total}` },
        { name: 'MENSAGENS', value: Number(xp.messages || 0).toLocaleString('pt-PT') },
        { name: 'TEMPO EM VOZ', value: `${hours}h` },
      ],
      progress: Math.max(8, Math.min(100, Math.round(((xp.xp || 0) % Math.max(100, level * 100)) / Math.max(1, level)))),
    }
  }
  if (pageKey === 'discover') {
    const suggestions = []
    if (!settings.ticket_category_id) suggestions.push('/suporte publicar-painel — organiza pedidos privados')
    if (!settings.giveaways_channel_id) suggestions.push('/comunidade sorteio — cria atividade recorrente')
    if (!settings.ai_reply_channel_id) suggestions.push('/configurar respostas-ia — dá um espaço ao assistente')
    if (!settings.mod_log_channel_id) suggestions.push('/moderar histórico — começa a memória de segurança')
    if (suggestions.length < 3) suggestions.push('/comunidade enquete — pergunta e vê resultados ao vivo', '/perfil ranking — mostra quem está a participar')
    return {
      ...base,
      description: modules >= 5 ? 'A configuração principal está avançada. Estas são as ações com maior potencial para envolver a comunidade agora.' : 'Escolhi os próximos passos pelo que ainda falta configurar neste servidor.',
      fields: suggestions.slice(0, 5).map((value, index) => ({ name: `PRÓXIMO PASSO ${index + 1}`, value })),
      progress: Math.min(100, 45 + modules * 7),
    }
  }
  return base
}

export function isNodiNavigation(interaction) {
  return interaction?.isButton?.() && /^(?:nodi_nav|nodi_action):/.test(interaction.customId || '')
}

export async function buildNodiAppPayload(interaction, requestedPage = 'home', { ephemeral = false } = {}) {
  const pageKey = PAGES[requestedPage] ? requestedPage : 'home'
  const page = livePage(interaction, pageKey)
  const visual = await renderVisualResponse(interaction, null, {
    root: page.root,
    action: 'hub',
    title: page.title,
    description: page.description,
    fields: page.fields,
    progress: page.progress,
    status: 'info',
  })
  const fileName = visual?.name || 'nodi-interface.png'
  const components = [{
    type: 17,
    accent_color: Number.parseInt((pageKey === 'home' ? '#2563eb' : null || '#5865f2').slice(1), 16),
    components: [
      { type: 10, content: `## ${page.label}\n${page.description}\n\n-# ${interaction.guild?.name || 'Discord'} · interface pessoal de ${interaction.user?.displayName || interaction.user?.username || 'membro'}` },
      ...(visual ? [{ type: 12, items: [{ media: { url: `attachment://${fileName}` }, description: visual.altText }] }] : []),
      { type: 14, divider: true, spacing: 1 },
      ...rows(pageKey),
      ...actionRows(pageKey),
      { type: 10, content: '-# Usa os botões para navegar. Esta mensagem é atualizada; não são criadas mensagens novas.' },
    ],
  }]
  return {
    flags: MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0),
    components,
    files: visual ? [new AttachmentBuilder(visual.buffer, { name: fileName, description: visual.altText })] : [],
  }
}

export async function handleNodiNavigation(interaction) {
  const page = interaction.customId.split(':')[1] || 'home'
  // A renderização PNG pode ultrapassar a janela curta de confirmação do Discord.
  // Confirma o clique primeiro e só depois substitui a mensagem existente.
  await interaction.deferUpdate()
  const payload = await buildNodiAppPayload(interaction, page)
  // A mensagem original já é Components V2; flags não podem ser trocadas num edit.
  delete payload.flags
  return interaction.editReply(payload)
}

export const NODI_APP_PAGES = PAGES
