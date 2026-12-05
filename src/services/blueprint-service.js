import Groq from 'groq-sdk'
import { ChannelType, PermissionsBitField } from 'discord.js'
import { analyzeServer } from './server-analysis.js'
import { detectChannelStyle, formatChannelName } from '../discord-actions.js'
import { Database } from '../core/database.js'

const MAX_CATEGORIES = 20
const MAX_CHANNELS = 150

const COLOR_MAP = {
  vermelho: '#ED4245',
  azul: '#3498DB',
  verde: '#57F287',
  amarelo: '#FEE75C',
  roxo: '#9B59B6',
  preto: '#23272A',
  branco: '#FFFFFF',
  laranja: '#E67E22',
  dourado: '#F1C40F',
  rosa: '#E91E63',
  ciano: '#1ABC9C',
}

// Converte nome de cor ou hex (#RRGGBB) num inteiro Discord; default 0 se não aplicar.
function resolveColorInt(color) {
  if (!color) return 0
  const c = String(color).trim()
  const named = COLOR_MAP[c.toLowerCase()]
  const hex = named || c
  if (/^#?[0-9a-fA-F]{6}$/.test(hex)) {
    return parseInt(hex.replace('#', ''), 16)
  }
  return 0
}

function cleanName(value) {
  return String(value || '').replace(/[\r\n]/g, ' ').trim().slice(0, 90)
}

function normalizeRole(raw) {
  const role = {
    name: cleanName(typeof raw === 'string' ? raw : raw?.name).slice(0, 100),
    color: cleanName(typeof raw === 'string' ? '' : raw?.color),
  }
  return role.name ? role : null
}

function validatePlan(raw) {
  const categories = Array.isArray(raw?.categories) ? raw.categories.slice(0, MAX_CATEGORIES) : []
  let channelCount = 0
  const roles = []
  for (const rawRole of Array.isArray(raw?.roles) ? raw.roles : []) {
    const role = normalizeRole(rawRole)
    if (!role) continue
    if (roles.some((r) => r.name.toLowerCase() === role.name.toLowerCase() && r.color === role.color)) continue
    roles.push(role)
  }
  return {
    summary: cleanName(raw?.summary) || 'Plano de organização do servidor.',
    roles: roles.slice(0, 80),
    categories: categories.map((category) => ({
      name: cleanName(category.name),
      channels: (Array.isArray(category.channels) ? category.channels : []).slice(0, MAX_CHANNELS - channelCount).map((channel) => {
        channelCount += 1
        return { name: cleanName(channel.name), type: channel.type === 'voice' ? 'voice' : 'text', topic: cleanName(channel.topic) }
      }).filter((channel) => channel.name),
    })).filter((category) => category.name),
  }
}

export async function buildBlueprint(guild, prompt, referenceGuild = null) {
  const style = analyzeServer(guild).style
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) throw new Error('GROQ_API_KEY é necessária para gerar um plano por prompt.')
  const client = new Groq({ apiKey })

  const knowledge = buildKnowledgeContext(prompt)
  const reference = referenceGuild ? buildReferenceContext(referenceGuild) : null

  const systemPrompt = `És um Arquiteto Especialista em Servidores Discord de Gaming e Esports (especializado em Valorant e comunidades competitivas portuguesas).
Transforma pedidos de organização de um servidor Discord num plano JSON rigoroso e de estética topo de gama. Não executes ações. Responde APENAS JSON com {summary,roles:[{name,color}],categories:[{name,channels:[{name,type:"text"|"voice",topic}]}]}.
Para roles, inclui "color" (hex #RRGGBB ou nome de cor) com cores oficiais para Ranks de Valorant (Radiante: #F1C40F, Imortal: #E11D48, Ascendente: #10B981, Diamante: #A855F7, Platina: #06B6D4, Ouro: #EAB308, Prata: #CBD5E1, Bronze: #D97706, Ferro: #64748B).
Máximo ${MAX_CATEGORIES} categorias, ${MAX_CHANNELS} canais.

ESTÉTICA E FORMATAÇÃO OBRIGATÓRIA DE EMOJIS:
1. Canais: Devem usar SEMPRE um emoji representativo seguido do separador "・" em minúsculas (ex: "📌・regras", "📢・anúncios", "🤖・respostas-ia", "🎫・abrir-ticket", "💬・geral", "🎯・lfg-valorant", "🏆・scrims-e-torneios", "🔊・call-duo-1", "💤・afk").
2. Categorias: Devem ter um emoji temático no início e nome em MAIÚSCULAS (ex: "📌・INFORMAÇÃO & REGRAS", "💬・COMUNIDADE", "🎯・VALORANT & ESPORTS", "🚀・PROCURA DE EQUIPA (LFG)", "🔊・SALAS DE VOZ").
3. Mantém sempre os emojis pedidos pelo utilizador no prompt.

CONHECIMENTO DISPONÍVEL (jogos -> emoji e canais -> emoji):
${knowledge}
${reference ? `\nESTRUTURA DE REFERÊNCIA DE OUTRO SERVIDOR:\n${reference}` : ''}`

  const response = await client.chat.completions.create({
    model: 'openai/gpt-oss-120b',
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt.slice(0, 8000) },
      { role: 'user', content: prompt.slice(0, 200000) },
    ],
  })
  return validatePlan(JSON.parse(response.choices[0]?.message?.content || '{}'))
}

// Monta o contexto de conhecimento (jogo/emoji) a partir da base de dados,
// dando prioridade às entradas que coincidem com o prompt do utilizador.
function buildKnowledgeContext(prompt) {
  const all = Database.getBlueprintKnowledge()
  if (all.length === 0) return '(sem conhecimento registado)'
  const lowerPrompt = prompt.toLowerCase()
  const scored = all
    .map((row) => ({ ...row, match: lowerPrompt.includes(row.keyword) ? 1 : 0 }))
    .sort((a, b) => b.match - a.match)
  const relevant = scored.filter((row) => row.match)
  const picked = (relevant.length > 0 ? relevant : scored).slice(0, 150)
  return picked.map((row) => `- ${row.category}: "${row.keyword}" -> ${row.value}`).join('\n')
}

// Converte o servidor de referência em texto estruturado de inspiração.
function buildReferenceContext(referenceGuild) {
  const analysis = analyzeServer(referenceGuild)
  const lines = [`Servidor: ${analysis.guild.name}`]
  for (const rows of analysis.categories.slice(0, 30)) {
    lines.push(`- ${rows.name}: ${rows.channels.map((c) => c.name).join(', ') || 'nenhum canal'}`)
  }
  return lines.join('\n').slice(0, 6000)
}

/**
 * COPIA COMPLETA DE SERVIDOR
 * Constrúi um plano de clone 1:1 a partir de um servidor de referência (onde o
 * bot está) — categorias, canais (texto/voz), cargos não geridos e permissões
 * por canal/categoria — para ser aplicado como blueprint (com confirmação).
 */
export async function buildCloneBlueprint(referenceGuild) {
  return buildCloneBlueprintFromSnapshot(await captureServerStructure(referenceGuild))
}

// Reconstitui um plano de clone a partir de um snapshot guardado (JSON), sem
// precisar de estar no servidor de origem.
export function buildCloneBlueprintFromSnapshot(snapshotData) {
  if (!snapshotData || typeof snapshotData !== 'object') return null
  if (!Array.isArray(snapshotData.categories) && !Array.isArray(snapshotData.topChannels)) return null
  const roles = []
  const roleIds = new Set()
  for (const role of (Array.isArray(snapshotData.roles) ? snapshotData.roles : []).slice(0, 80)) {
    const id = cleanName(role?.id).slice(0, 100)
    const name = cleanName(role?.name).slice(0, 100)
    if (!id || !name || roleIds.has(id)) continue
    roleIds.add(id)
    roles.push({
      id,
      name,
      color: /^#?[0-9a-fA-F]{6}$/.test(String(role.color || '')) ? String(role.color) : '',
      hoist: Boolean(role.hoist),
      mentionable: Boolean(role.mentionable),
      permissions: String(safeRolePermissions(role.permissions)),
    })
  }
  const cleanOverwrites = (overwrites) => (Array.isArray(overwrites) ? overwrites : []).slice(0, 100).flatMap((overwrite) => {
    if (!overwrite || overwrite.type !== 0 || typeof overwrite.id !== 'string') return []
    if (overwrite.id !== snapshotData.sourceId && overwrite.id !== snapshotData.everyoneId && !roleIds.has(overwrite.id)) return []
    try {
      return [{ id: overwrite.id, type: 0, allow: String(safeRolePermissions(overwrite.allow)), deny: String(safeRolePermissions(overwrite.deny)) }]
    } catch { return [] }
  })
  let remainingChannels = 150
  const cleanChannel = (channel) => {
    if (!channel || typeof channel !== 'object' || remainingChannels <= 0) return null
    const name = cleanName(channel.name).slice(0, 100)
    if (!name) return null
    remainingChannels -= 1
    return {
      name,
      type: channel.type === 'voice' ? 'voice' : 'text',
      topic: cleanName(channel.topic).slice(0, 1024),
      nsfw: Boolean(channel.nsfw),
      bitrate: Number.isInteger(channel.bitrate) ? Math.max(8000, Math.min(384000, channel.bitrate)) : undefined,
      userLimit: Number.isInteger(channel.userLimit) ? Math.max(0, Math.min(99, channel.userLimit)) : undefined,
      permissionOverwrites: cleanOverwrites(channel.permissionOverwrites),
    }
  }
  const categories = (Array.isArray(snapshotData.categories) ? snapshotData.categories : []).slice(0, 20).flatMap((category) => {
    const name = cleanName(category?.name).slice(0, 100)
    if (!name) return []
    return [{
      name,
      permissionOverwrites: cleanOverwrites(category.permissionOverwrites),
      channels: (Array.isArray(category.channels) ? category.channels : []).slice(0, remainingChannels).map(cleanChannel).filter(Boolean),
    }]
  })
  const topChannels = (Array.isArray(snapshotData.topChannels) ? snapshotData.topChannels : []).slice(0, 60).map(cleanChannel).filter(Boolean)
  return {
    summary: cleanName(snapshotData.summary) || `Cópia de ${cleanName(snapshotData.sourceName) || 'servidor exportado'} (snapshot).`,
    sourceId: cleanName(snapshotData.sourceId) || 'snapshot',
    sourceName: cleanName(snapshotData.sourceName) || 'Snapshot',
    everyoneId: cleanName(snapshotData.everyoneId) || '',
    roles,
    roleIds: [...roleIds],
    categories,
    topChannels,
  }
}

// Captura a estrutura completa de um servidor para clone/export.
export async function captureServerStructure(referenceGuild) {
  await Promise.all([
    referenceGuild.channels.fetch?.().catch(() => {}),
    referenceGuild.roles.fetch?.().catch(() => {}),
  ])

  const everyoneId = referenceGuild.id
  const botMember = referenceGuild.members.me

  // Cargos: excluir @everyone, cargos geridos (bots/boost/tag) e os acima do
  // cargo mais alto do próprio bot (não podem ser recriados/trocados).
  const roles = []
  const roleIds = new Set()
  const maxManageable = botMember?.roles.highest?.position ?? 1
  for (const role of [...referenceGuild.roles.cache.values()].sort((a, b) => b.position - a.position)) {
    if (role.managed || role.id === everyoneId || role.name === '@everyone') continue
    if (role.position >= maxManageable) continue
    roles.push({
      id: role.id,
      name: cleanName(role.name).slice(0, 100),
      color: role.color === 0 ? '' : `#${role.color.toString(16).padStart(6, '0')}`,
      hoist: Boolean(role.hoist),
      mentionable: Boolean(role.mentionable),
      permissions: String(role.permissions.bitfield),
    })
    roleIds.add(role.id)
  }

  function snapshotOverwrites(overwrites) {
    return (
      overwrites?.cache?.map((o) => ({ id: o.id, allow: String(o.allow.bitfield || 0n), deny: String(o.deny.bitfield || 0n), type: o.type })) || []
    )
  }

  function snapshotChannel(channel) {
    return {
      name: cleanName(channel.name).slice(0, 100),
      type: channel.type === ChannelType.GuildVoice ? 'voice' : channel.type === ChannelType.GuildStageVoice ? 'voice' : 'text',
      topic: channel.topic ? cleanName(channel.topic) : null,
      nsfw: Boolean(channel.nsfw),
      bitrate: channel.bitrate || undefined,
      userLimit: channel.userLimit && channel.userLimit > 0 ? channel.userLimit : undefined,
      permissionOverwrites: snapshotOverwrites(channel.permissionOverwrites),
    }
  }

  const categories = []
  const topChannels = []
  for (const channel of referenceGuild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).sort((a, b) => a.position - b.position).values()) {
    const channels = referenceGuild.channels.cache
      .filter((c) => c.parentId === channel.id)
      .sort((a, b) => a.position - b.position)
      .map(snapshotChannel)
    categories.push({ name: cleanName(channel.name).slice(0, 100), position: channel.position, permissionOverwrites: snapshotOverwrites(channel.permissionOverwrites), channels })
  }
  for (const channel of referenceGuild.channels.cache.filter((c) => !c.parentId && c.type !== ChannelType.GuildCategory).sort((a, b) => a.position - b.position).values()) {
    topChannels.push(snapshotChannel(channel))
  }

  return {
    summary: `Cópia completa do servidor **${referenceGuild.name}** (${categories.length} categorias, ${topChannels.length + categories.reduce((t, c) => t + c.channels.length, 0)} canais, ${roles.length} cargos). As permissões por cargo/canal são recriadas automaticamente.`,
    sourceId: referenceGuild.id,
    sourceName: referenceGuild.name,
    everyoneId,
    roles: roles.slice(0, 120),
    roleIds: [...roleIds],
    categories: categories.slice(0, MAX_CATEGORIES),
    topChannels: topChannels.slice(0, 60),
  }
}

// Mapeia uma permission overwrite do servidor de origem para o de destino,
// trocando @everyone e os cargos recriados pelos novos IDs.
function mapOverwrite(overwrite, blueprint, guild, roleIdMap) {
  // Overwrites de membros individuais da origem nunca são transportados para outro servidor.
  if (overwrite.type === 1) return null
  const allow = safeRolePermissions(overwrite.allow)
  const deny = safeRolePermissions(overwrite.deny)
  if (overwrite.type === 0 && (overwrite.id === blueprint.everyoneId || overwrite.id === blueprint.sourceId)) {
    return { id: guild.id, allow, deny, type: 0 }
  }
  if (overwrite.type === 0 && roleIdMap.has(overwrite.id)) {
    return { id: roleIdMap.get(overwrite.id), allow, deny, type: 0 }
  }
  return null
}

function safeRolePermissions(rawPermissions) {
  let permissions
  try {
    permissions = BigInt(rawPermissions || 0)
  } catch {
    return 0n
  }
  if (permissions < 0n || permissions > (1n << 64n) - 1n) return 0n
  const allowed = [
    'ViewChannel', 'SendMessages', 'ReadMessageHistory', 'Connect', 'Speak', 'Stream', 'UseVAD',
    'AddReactions', 'EmbedLinks', 'AttachFiles', 'UseExternalEmojis', 'UseExternalStickers',
    'UseApplicationCommands', 'CreatePublicThreads', 'CreatePrivateThreads', 'SendMessagesInThreads',
    'UseEmbeddedActivities', 'RequestToSpeak',
  ].reduce((mask, name) => mask | BigInt(PermissionsBitField.Flags[name] || 0n), 0n)
  return permissions & allowed
}

/**
 * Aplica o clone completo de um servidor (cargos → categorias → canais, com
 * permissões mapeadas). Retorna a lista de itens criados para /server-undo-last.
 */
export async function applyCloneBlueprint(guild, blueprint, actorTag) {
  const created = []
  const roleIdMap = new Map()

  for (const rolePlan of blueprint.roles) {
    const exists = guild.roles.cache.find((r) => r.name.toLowerCase() === rolePlan.name.toLowerCase())
    if (exists) {
      roleIdMap.set(rolePlan.id, exists.id)
      continue
    }
    try {
      const role = await guild.roles.create({
        name: rolePlan.name,
        color: rolePlan.color ? resolveColorInt(rolePlan.color) : undefined,
        hoist: Boolean(rolePlan.hoist),
        mentionable: Boolean(rolePlan.mentionable),
        permissions: safeRolePermissions(rolePlan.permissions),
        reason: `Cópia de ${blueprint.sourceName} por ${actorTag}`,
      })
      roleIdMap.set(rolePlan.id, role.id)
      created.push({ id: role.id, kind: 'role', label: `cargo ${role.name}` })
    } catch (err) {
      console.error(`[Clone] Cargo ${rolePlan.name} não pôde ser criado:`, err.message)
    }
  }

  async function createCategory(categoryPlan) {
    let category = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === categoryPlan.name.toLowerCase())
    if (!category) {
      const overwrites = (categoryPlan.permissionOverwrites || [])
        .map((o) => mapOverwrite(o, blueprint, guild, roleIdMap))
        .filter(Boolean)
      category = await guild.channels.create({ name: categoryPlan.name, type: ChannelType.GuildCategory, permissionOverwrites: overwrites, reason: `Cópia de ${blueprint.sourceName} por ${actorTag}` })
      created.push({ id: category.id, kind: 'channel', label: `categoria ${category.name}` })
    }
    return category
  }

  async function createChannel(channelPlan, category) {
    const exists = guild.channels.cache.find((c) => c.parentId === category.id && c.name.toLowerCase() === channelPlan.name.toLowerCase())
    if (exists) return
    const overwrites = (channelPlan.permissionOverwrites || [])
      .map((o) => mapOverwrite(o, blueprint, guild, roleIdMap))
      .filter(Boolean)
    const channel = await guild.channels.create({
      name: channelPlan.name,
      type: channelPlan.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText,
      parent: category.id,
      topic: channelPlan.topic || undefined,
      nsfw: channelPlan.nsfw || false,
      bitrate: channelPlan.bitrate || undefined,
      userLimit: channelPlan.userLimit || undefined,
      permissionOverwrites: overwrites,
      reason: `Cópia de ${blueprint.sourceName} por ${actorTag}`,
    })
    created.push({ id: channel.id, kind: 'channel', label: `canal ${channel.name}` })
  }

  for (const categoryPlan of blueprint.categories) {
    const category = await createCategory(categoryPlan)
    for (const channelPlan of categoryPlan.channels) {
      await createChannel(channelPlan, category)
    }
  }

  if (blueprint.topChannels && blueprint.topChannels.length) {
    const bottomCategory = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory)
    for (const channelPlan of blueprint.topChannels) {
      const exists = guild.channels.cache.find((c) => c.name.toLowerCase() === channelPlan.name.toLowerCase())
      if (exists) continue
      const overwrites = (channelPlan.permissionOverwrites || [])
        .map((o) => mapOverwrite(o, blueprint, guild, roleIdMap))
        .filter(Boolean)
      const channel = await guild.channels.create({
        name: channelPlan.name,
        type: channelPlan.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText,
        parent: bottomCategory?.id || undefined,
        topic: channelPlan.topic || undefined,
        nsfw: channelPlan.nsfw || false,
        bitrate: channelPlan.bitrate || undefined,
        userLimit: channelPlan.userLimit || undefined,
        permissionOverwrites: overwrites,
        reason: `Cópia de ${blueprint.sourceName} por ${actorTag}`,
      })
      created.push({ id: channel.id, kind: 'channel', label: `canal ${channel.name}` })
    }
  }

  return created
}

export async function applyBlueprint(guild, blueprint, actorTag) {
  const created = []
  for (const role of blueprint.roles) {
    const exists = guild.roles.cache.find((r) => r.name.toLowerCase() === role.name.toLowerCase())
    if (!exists) {
      const color = resolveColorInt(role.color)
      const createdRole = await guild.roles.create({
        name: role.name,
        color: color || undefined,
        reason: `Blueprint confirmado por ${actorTag}`,
      })
      created.push({ id: createdRole.id, kind: 'role', label: `cargo ${createdRole.name}${color ? ` (cor #${color.toString(16).padStart(6, '0')})` : ''}` })
    }
  }
  let ticketCategoryId = null
  for (const categoryPlan of blueprint.categories) {
    let category = guild.channels.cache.find((channel) => channel.type === ChannelType.GuildCategory && channel.name.toLowerCase() === categoryPlan.name.toLowerCase())
    if (!category) {
      category = await guild.channels.create({ name: categoryPlan.name, type: ChannelType.GuildCategory, reason: `Blueprint confirmado por ${actorTag}` })
      created.push({ id: category.id, kind: 'channel', label: `categoria ${category.name}` })
    }
    for (const channelPlan of categoryPlan.channels) {
      const exists = guild.channels.cache.find((channel) => channel.parentId === category.id && channel.name.toLowerCase() === channelPlan.name.toLowerCase())
      if (!exists) {
        const style = detectChannelStyle(guild, category.name)
        const styledName = formatPlannedName(channelPlan.name, style)
        const channel = await guild.channels.create({ name: styledName, type: channelPlan.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText, parent: category.id, topic: channelPlan.topic || undefined, reason: `Blueprint confirmado por ${actorTag}` })
        created.push({ id: channel.id, kind: 'channel', label: `canal ${channel.name}` })
      }
    }
    // Configuração automática de tickets: se a categoria for de suporte/ticket,
    // guarda como a categoria oficial de tickets do bot.
    if (/ticket|suporte|support|ajuda/i.test(categoryPlan.name)) {
      ticketCategoryId = category.id
    }
  }
  if (ticketCategoryId) {
    Database.saveGuildSettings(guild.id, { ticket_category_id: ticketCategoryId })
    created.push({ id: ticketCategoryId, kind: 'config', label: 'categoria de tickets configurada automaticamente' })
  }
  return created
}

// Preserva o emoji já incluído no plano (ex: "🎮-jogos") e aplica apenas o
// estilo de separador/caixa quando o plano não trouxer emoji.
function formatPlannedName(rawName, style) {
  const trimmed = String(rawName || '').trim()
  const emoji = trimmed.match(/^\p{Extended_Pictographic}/u)?.[0]
  if (emoji) {
    const core = trimmed.replace(/^\p{Extended_Pictographic}/u, '').replace(/^[·─-]/, '').trim().replace(/\s+/g, '-')
    return `${emoji}${style.separator || '・'}${core}`
  }
  return formatChannelName(rawName, style)
}

/**
 * SNAPSHOT + RESET SEGURO
 * Guarda um snapshot completo de todos os canais/categorias (nome, tipo, pai,
 * posição, tópico, permissões) para permitir recriar a estrutura, e depois
 * apaga os canais/categorias (exceto os listados em keepNames).
 *
 * AVISO: apagar canais é irreversível no Discord (as mensagens/permissões
 * específicas perdem-se). Este snapshot apenas permite RECRIAR a estrutura de
 * canais — NÃO recupera histórico. Use com extrema cautela num servidor real.
 */
export async function snapshotAndReset(guild, keepNames = '') {
  const keep = new Set(
    String(keepNames || '')
      .split(',')
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean)
  )

  const allChannels = [...guild.channels.cache.values()]

  // 1. Snapshot
  const snapshot = []
  for (const channel of allChannels) {
    snapshot.push({
      name: channel.name,
      type: channel.type,
      parentId: channel.parentId,
      position: channel.position,
      topic: channel.topic || null,
      permissionOverwrites:
        channel.permissionOverwrites?.cache?.map((o) => ({
          id: o.id,
          allow: o.allow?.bitfield ?? 0,
          deny: o.deny?.bitfield ?? 0,
          type: o.type,
        })) || [],
    })
  }

  // 2. Apagar (categorias primeiro; os canais órfãos são apagados a seguir)
  const deleted = []
  const kept = []
  const failed = []
  for (const channel of allChannels) {
    const nameLower = channel.name.toLowerCase()
    if (keep.has(nameLower)) {
      kept.push(channel.name)
      continue
    }
    try {
      await channel.delete('server-reset confirmado')
      deleted.push(channel.name)
    } catch (err) {
      failed.push(`${channel.name} (${err.message})`)
    }
  }

  return { snapshot, deleted, kept, failed }
}
