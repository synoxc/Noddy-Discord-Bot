import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import process from 'node:process'

const tmpDb = path.join(os.tmpdir(), `xpk_test_new_systems_${Date.now()}.sqlite`)
process.env.XPK_DB_PATH = tmpDb

const { Database } = await import('../src/core/database.js')
const {
  xpForNextLevel,
  totalXpForLevel,
  getLevelFromTotalXp,
  getXpProgress,
  renderProgressBar,
  buildLevelUpMessage,
  isGifMessage,
  voiceXpPerMinute,
  processVoiceXpTick,
  GIF_XP_BONUS,
} = await import('../src/services/xp-service.js')
const {
  ensureDefaultAchievements,
} = await import('../src/services/achievements-service.js')
const {
  normalizeEpicGames,
  buildFreeGameEmbed,
  buildFreeGamesListEmbed,
} = await import('../src/services/freegames-service.js')
const {
  newGiveawayId,
  buildGiveawayPayload,
  drawWinners,
  findGiveawaysChannel,
  GIVEAWAY_DURATIONS,
} = await import('../src/services/giveaway-service.js')
const {
  buildTicketPanelPayload,
  buildTicketButtonsPanelPayload,
  TICKET_CATEGORIES,
} = await import('../src/services/ticket-service.js')
const {
  SELFPROLE_CATEGORIES,
  SELFPROLE_KEYS,
  buildSelfRolesEmbed,
  buildSelfRolesRows,
} = await import('../src/services/selfroles-service.js')
const {
  extractPatchDetails,
  buildValorantPatchEmbed,
} = await import('../src/services/patchnotes-service.js')
const {
  canUseStructuralCommands,
  accessLevel,
} = await import('../src/core/permissions.js')
const {
  structuralChannelRequestReply,
} = await import('../src/ai-agent.js')
const {
  LFG_CONFIG,
  buildLfgModal,
  buildEventoPayload,
  STAFF_CHANNELS,
} = await import('../src/services/server-systems.js')
const {
  buildCloneBlueprint,
  applyCloneBlueprint,
  buildCloneBlueprintFromSnapshot,
} = await import('../src/services/blueprint-service.js')
const {
  isWelcomeChannel,
  isRulesChannel,
  isTicketChannel,
  isGiveawaysChannel,
  isNotificationsChannel,
  buildWelcomePanelPayload,
  buildRulesPanelPayload,
  buildGiveawaysPanelPayload,
  buildNotificationsPanelPayload,
  buildVoiceStudioPlan,
  autoSetupExistingChannels,
} = await import('../src/services/channel-setup-service.js')

let passed = 0
let failed = 0

function assert(cond, label) {
  if (cond) {
    passed++
    console.log(`  ✓ ${label}`)
  } else {
    failed++
    console.error(`  ✗ ${label}`)
  }
}

function section(name) {
  console.log(`\n== ${name} ==`)
}

// 1. XP Service Tests
section('1. Sistema de XP e Níveis (Fórmula Progressiva)')
assert(totalXpForLevel(1) === 0, 'Nível 1 começa em 0 XP')
const lvl2Req = totalXpForLevel(2)
assert(lvl2Req === 155, `Nível 2 exige 155 XP (obtido: ${lvl2Req})`)
const lvl3Req = totalXpForLevel(3)
assert(lvl3Req === 375, `Nível 3 exige 375 XP (obtido: ${lvl3Req})`)
const lvl5Req = totalXpForLevel(5)
assert(lvl5Req === 1050, `Nível 5 exige 1050 XP (obtido: ${lvl5Req})`)

assert(getLevelFromTotalXp(0) === 1, '0 XP é Nível 1')
assert(getLevelFromTotalXp(154) === 1, '154 XP ainda é Nível 1')
assert(getLevelFromTotalXp(155) === 2, '155 XP é Nível 2')
assert(getLevelFromTotalXp(374) === 2, '374 XP ainda é Nível 2')
assert(getLevelFromTotalXp(375) === 3, '375 XP é Nível 3')
assert(getLevelFromTotalXp(1050) === 5, '1050 XP é Nível 5')

const prog = getXpProgress(265)
assert(prog.level === 2, '265 XP está no Nível 2')
assert(prog.xpInLevel === 110, `265 - 155 = 110 XP no nível atual (obtido: ${prog.xpInLevel})`)
assert(prog.percent === 50, `110 / 220 = 50% de progresso (obtido: ${prog.percent}%)`)

const bar = renderProgressBar(50, 10)
assert(bar.includes('▰▰▰▰▰▱▱▱▱▱'), `Barra renderiza 50% corretamente (${bar})`)
assert(bar.includes('50%'), 'Barra inclui percentual numérico')

// 2. Base de Dados XP & Leaderboard
section('2. Base de Dados SQLite (XP, Rank, Leaderboard & Level Roles)')
const GUILD_ID = '1234567890'
Database.addMessageXp(GUILD_ID, 'user_a', 200)
Database.addMessageXp(GUILD_ID, 'user_b', 800)
Database.addMessageXp(GUILD_ID, 'user_c', 50)

const userB = Database.getUserXp(GUILD_ID, 'user_b')
assert(userB.xp === 800, `user_b tem 800 XP guardado no SQLite (obtido: ${userB.xp})`)
assert(userB.messages === 1, 'user_b tem 1 mensagem contabilizada')

const rankPosB = Database.getUserRankPosition(GUILD_ID, 'user_b')
assert(rankPosB.rank === 1, `user_b é Rank #1 (obtido: #${rankPosB.rank})`)
const rankPosA = Database.getUserRankPosition(GUILD_ID, 'user_a')
assert(rankPosA.rank === 2, `user_a é Rank #2 (obtido: #${rankPosA.rank})`)
const rankPosC = Database.getUserRankPosition(GUILD_ID, 'user_c')
assert(rankPosC.rank === 3, `user_c é Rank #3 (obtido: #${rankPosC.rank})`)

const lb = Database.getLeaderboard(GUILD_ID, 2)
assert(lb.length === 2, 'Leaderboard respeita limit de 2')
assert(lb[0].user_id === 'user_b', 'Leaderboard ordena por XP DESC')

Database.setLevelRole(GUILD_ID, 5, 'role_lvl5')
Database.setLevelRole(GUILD_ID, 10, 'role_lvl10')
const levelRoles = Database.getLevelRoles(GUILD_ID)
assert(levelRoles.length === 2, 'Guardou 2 cargos por nível no SQLite')
assert(levelRoles[0].level === 5 && levelRoles[0].role_id === 'role_lvl5', 'Mapeamento nível 5 correto')
Database.clearLevelRole(GUILD_ID, 5)
assert(Database.getLevelRoles(GUILD_ID).length === 1, 'Remoção de level role funciona')

// 3. Ticket Service Tests
section('3. Sistema de Tickets')
assert(Object.keys(TICKET_CATEGORIES).length === 5, 'Existem 5 categorias de tickets')
assert(Boolean(TICKET_CATEGORIES.suporte), 'Categoria Suporte existe')
assert(Boolean(TICKET_CATEGORIES.report), 'Categoria Report existe')
assert(Boolean(TICKET_CATEGORIES.parcerias), 'Categoria Parcerias existe')
assert(Boolean(TICKET_CATEGORIES.staff), 'Categoria Staff existe')
assert(Boolean(TICKET_CATEGORIES.outros), 'Categoria Outros existe')

const ticketPanel = buildTicketPanelPayload()
assert(ticketPanel.embeds?.length === 1, 'Painel tem 1 embed')
assert(ticketPanel.components?.length === 1, 'Painel tem 1 linha de componentes')
const selectMenu = ticketPanel.components[0].components[0]
assert(selectMenu.data.custom_id === 'ticket_create_select', 'ID do select menu é ticket_create_select')
const optCount = selectMenu.options ? selectMenu.options.length : selectMenu.toJSON().options?.length
assert(optCount === 5, `Select menu tem 5 opções (obtido: ${optCount})`)

Database.createTicket({ channelId: 'ch_ticket_1', guildId: GUILD_ID, openerId: 'user_a', kind: 'Suporte Geral' })
const tRecord = Database.getTicket('ch_ticket_1')
assert(tRecord?.opener_id === 'user_a', 'Ticket guardado no SQLite com opener correto')
Database.claimTicket('ch_ticket_1', 'staff_mod')
const claimedRecord = Database.getTicket('ch_ticket_1')
assert(claimedRecord?.claimed_by === 'staff_mod', 'Ticket assumido por staff_mod')
Database.closeTicket('ch_ticket_1')
const closedRecord = Database.getTicket('ch_ticket_1')
assert(closedRecord?.closed_at > 0, 'Data de fecho registada no SQLite')

// 4. Self-Roles Tests
section('4. Sistema de Self-Roles (Valorant Ranks, Região, Exclusividade)')
assert(SELFPROLE_KEYS.includes('valorant_rank'), 'SELFPROLE_KEYS inclui valorant_rank')
assert(SELFPROLE_KEYS.includes('regiao'), 'SELFPROLE_KEYS inclui regiao')
assert(SELFPROLE_CATEGORIES.valorant_rank.isExclusive === true, 'valorant_rank é exclusivo (troca limpa)')
assert(SELFPROLE_CATEGORIES.regiao.isExclusive === true, 'regiao é exclusivo (troca limpa)')
assert(SELFPROLE_CATEGORIES.valorant_rank.options.length === 9, 'Existem 9 ranks de Valorant (Iron a Radiant)')
assert(SELFPROLE_CATEGORIES.regiao.options.length === 3, 'Existem 3 regiões (PT, BR, EU)')

const mockGuild = {
  id: GUILD_ID,
  name: 'XPK Valorant Portugal',
  iconURL: () => null,
  channels: {
    cache: {
      find: () => null,
      values: () => [].values(),
    },
  },
}
const selfRows = buildSelfRolesRows()
assert(selfRows.length === 7, `Existem 7 linhas de menus suspensos (adicionados jogos favoritos e content creators) (obtido: ${selfRows.length})`)

// 5. Patch Notes Tests
section('5. Sistema de Patch Notes')
const testItem = {
  title: 'Notas da Atualização 10.04 do VALORANT',
  link: 'https://playvalorant.com/pt-pt/news/game-updates/valorant-patch-notes-10-04/',
  pubDate: '2026-03-01T12:00:00Z',
  description: '<p>Ajustes de balanceamento para Tejo e atualizações de armas.</p>',
}
const details = extractPatchDetails(testItem)
assert(details.version.includes('10.04'), `Versão extraída corretamente: ${details.version}`)
assert(details.link.includes('playvalorant.com'), 'Link Riot preservado')
const patchEmbed = buildValorantPatchEmbed(details)
assert(patchEmbed.data.title.includes('Notas Oficiais'), 'Embed de Patch Notes construído')

Database.setPatchFeed(GUILD_ID, 'valorant', 'ch_news_valorant')
const feeds = Database.getPatchFeeds(GUILD_ID)
assert(feeds.some((f) => f.game === 'valorant' && f.channel_id === 'ch_news_valorant'), 'Feed de Valorant guardado no SQLite')
Database.updatePatchLastPost(GUILD_ID, 'valorant', 'guid_10_04')
const updatedFeeds = Database.getPatchFeeds(GUILD_ID)
assert(updatedFeeds.find((f) => f.game === 'valorant').last_post_id === 'guid_10_04', 'Anti-duplicação registada no SQLite')

// 6. Permissões Estruturais: /server-blueprint, /server-reset, /server-undo-last
section('6. Permissões Estruturais (Administrador / Dono)')
const mockOwner = { id: 'owner_1', guild: { ownerId: 'owner_1' }, permissions: { has: () => false } }
const mockAdmin = { id: 'user_admin', guild: { ownerId: 'owner_1' }, permissions: { has: () => true } }
const mockMember = { id: 'user_member', guild: { ownerId: 'owner_1' }, permissions: { has: () => false } }
assert(canUseStructuralCommands(mockOwner) === true, 'Dono do servidor pode usar comandos estruturais')
assert(canUseStructuralCommands(mockAdmin) === true, 'Administrator nativo pode usar comandos estruturais')
assert(canUseStructuralCommands(mockMember) === false, 'Membro normal NÃO pode usar comandos estruturais')
assert(canUseStructuralCommands(null) === false, 'Sem membro não permite comandos estruturais')
assert(accessLevel(mockOwner) === 'OWNER', 'Dono tem acesso OWNER')
assert(accessLevel(mockAdmin) === 'ADMIN', 'Admin tem acesso ADMIN')
assert(accessLevel(mockMember) === 'MEMBER', 'Membro normal tem acesso MEMBER')

// 7. Bloqueio de criação/remoção de canais por IA -> /server-blueprint
section('7. Rejeição de criação/remoção de canais pela IA')
const createVoice = structuralChannelRequestReply('cria o canal de voz Sala VIP')
assert(Boolean(createVoice) && createVoice.includes('/servidor desenhar'), 'Pedido de canal de voz rejeitado e encaminhado')
const createText = structuralChannelRequestReply('cria o canal #torneios na categoria Gaming')
assert(Boolean(createText) && createText.includes('/servidor desenhar'), 'Pedido de canal de texto rejeitado e encaminhado')
const deleteChannel = structuralChannelRequestReply('apaga o canal #teste')
assert(Boolean(deleteChannel) && deleteChannel.includes('/servidor desenhar'), 'Pedido de apagar canal rejeitado e encaminhado')
const deleteCategory = structuralChannelRequestReply('elimina a categoria música')
assert(Boolean(deleteCategory) && deleteCategory.includes('/servidor desenhar'), 'Pedido de apagar categoria rejeitado e encaminhado')
assert(structuralChannelRequestReply('dá o cargo VIP ao João') === null, 'Pedido de cargo não é bloqueado')
assert(structuralChannelRequestReply('toca o Sótão da playlist do Duarte') === null, 'Pedido normal não é bloqueado')

// 8. Painel de tickets com 4 botões coloridos
section('8. Painel de Tickets com Botões (estilo Reaver)')
const buttonsPanel = buildTicketButtonsPanelPayload()
assert(buttonsPanel.embeds?.length === 1, 'Painel de botões tem 1 embed')
assert(buttonsPanel.components?.length === 1, 'Painel de botões tem 1 linha de componentes')
const buttonsRow = buttonsPanel.components[0]
const buttonIds = buttonsRow.components.map((b) => b.data.custom_id)
const buttonLabels = buttonsRow.components.map((b) => b.data.label)
assert(buttonIds.length === 4, `Painel tem 4 botões (obtido: ${buttonIds.length})`)
assert(buttonIds.includes('ticket_btn_suporte'), 'Botão Suporte presente')
assert(buttonIds.includes('ticket_btn_denuncia'), 'Botão Denúncia presente')
assert(buttonIds.includes('ticket_btn_parceria'), 'Botão Parceria presente')
assert(buttonIds.includes('ticket_btn_sugestao'), 'Botão Sugestão presente')
assert(buttonLabels.includes('Sugestão') && buttonLabels.includes('Denúncia'), 'Rótulos dos botões corretos')
assert(buttonsRow.components.some((b) => b.data.style === 1), 'Botão Primary (Suporte) presente')
assert(buttonsRow.components.some((b) => b.data.style === 4), 'Botão Danger (Denúncia) presente')
assert(buttonsRow.components.some((b) => b.data.style === 3), 'Botão Success (Parceria) presente')
assert(buttonsRow.components.some((b) => b.data.style === 2), 'Botão Secondary (Sugestão) presente')
assert(Object.values(buttonsPanel.embeds[0].data).some((v) => String(v).includes('Central de Suporte')), 'Embed do painel tem título temático')

// 9. Level-up ultra-discreto estilo Lurkr
section('9. Level-up discreto (estilo Lurkr)')
const lurkrMsg = buildLevelUpMessage('<@123456>', 7)
assert(lurkrMsg === '⬆️ <@123456> alcançou o nível **7**!', `Formato Lurkr exato (obtido: "${lurkrMsg}")`)
assert(lurkrMsg.length < 80, 'Mensagem ultra-curta de uma linha')

// 10. Seeds de conhecimento Valorant no blueprint_knowledge
section('10. Conhecimento Valorant no Blueprint')
const valorantKnowledge = Database.getBlueprintKnowledge('valorant')
assert(valorantKnowledge.length >= 50, `Seeds Valorant presentes (obtido: ${valorantKnowledge.length})`)
assert(valorantKnowledge.some((k) => k.keyword === 'jett'), 'Agente Jett tem emoji associado')
assert(valorantKnowledge.some((k) => k.keyword === 'radiante'), 'Rank Radiante tem emoji associado')
assert(valorantKnowledge.some((k) => k.keyword === 'vct'), 'VCT tem emoji associado')
assert(Database.getBlueprintKnowledge().length >= 200, `Total de conhecimento ≥ 200 entradas (obtido: ${Database.getBlueprintKnowledge().length})`)

// 11. Sistema de Eventos & Torneios (Parte 5/5)
section('11. Eventos & Torneios')
Database.createEvent({
  id: 'evt_test1',
  guildId: GUILD_ID,
  game: 'Valorant',
  name: 'Torneio Semanal',
  description: 'Torneio 5v5 em red team',
  dateText: '12/09 às 21h',
  prize: '500€',
  slots: 8,
  actorId: 'user_a',
})
assert(Database.getEvent('evt_test1')?.name === 'Torneio Semanal', 'Evento guardado no SQLite')
Database.registerEventParticipant('evt_test1', 'user_a')
Database.registerEventParticipant('evt_test1', 'user_b')
Database.registerEventParticipant('evt_test1', 'user_a')
const evtParts = Database.getEventParticipants('evt_test1')
assert(evtParts.length === 2, `Registo de participantes sem duplicados (obtido: ${evtParts.length})`)
Database.unregisterEventParticipant('evt_test1', 'user_b')
assert(Database.getEventParticipants('evt_test1').length === 1, 'Remoção de participante funciona')
const eventoPayload = buildEventoPayload(mockGuild, {
  game: 'Valorant',
  name: 'Torneio Semanal',
  description: 'Torneio 5v5',
  dateText: '12/09 às 21h',
  prize: '500€',
  slots: 8,
})
assert(eventoPayload.embeds?.length === 1, 'Anúncio de evento tem 1 embed')
assert(eventoPayload.components?.length === 1, 'Anúncio de evento tem botão de inscrição')
assert(eventoPayload.components[0].components[0].data.custom_id.startsWith('evento_join_'), 'Botão de inscrição com customId correto')
Database.deleteEvent('evt_test1')
assert(Database.getEvent('evt_test1') === null, 'Remoção de evento funciona')

// 12. Parcerias (via ticket, aprovação da staff) & Staff
section('12. Parcerias e Categoria STAFF')
Database.createPartnership({ id: 'par_test1', guildId: GUILD_ID, requesterId: 'user_x', channelId: 'ch_ticket_par', notes: 'Servidor com 500 membros' })
assert(Database.getPartnership('par_test1')?.status === 'pending', 'Pedido de parceria guardado como pendente')
Database.reviewPartnership('par_test1', 'approved', 'staff_a')
assert(Database.getPartnership('par_test1')?.status === 'approved', 'Aprovação da staff registada')
assert(Database.listPartnerships(GUILD_ID, 'pending').length === 0, 'Lista de pendentes fica vazia após aprovação')
assert(Database.listPartnerships(GUILD_ID, 'approved').length === 1, 'Parceria aprovada listada')
assert(STAFF_CHANNELS.length === 6, 'Categoria STAFF terá 6 canais (exemplo do plano)')
assert(LFG_CONFIG.Valorant.fields.length >= 4, 'LFG de Valorant tem formulário curto (≥4 campos)')
assert(LFG_CONFIG['FC 26'].fields.length >= 4, 'LFG de FC 26 tem formulário curto (≥4 campos)')
assert(LFG_CONFIG.Fortnite.fields.length >= 4, 'LFG de Fortnite tem formulário curto (≥4 campos)')
assert(LFG_CONFIG.Roblox.fields.length >= 4, 'LFG de Roblox tem formulário curto (≥4 campos, extensível)')
const lfgModal = buildLfgModal('Valorant', { customId: 'x' })
assert(lfgModal && lfgModal.data.custom_id === 'lfg_modal_valorant', 'Modal LFG de Valorant construído com ID correto')
assert(LFG_CONFIG.Valorant.lobbyCode === true, 'LFG de Valorant tem "código da sala" ativado')
assert(LFG_CONFIG['FC 26'].lobbyCode === undefined, 'FC 26 não tem código da sala')
assert(LFG_CONFIG.Fortnite.lobbyCode === undefined, 'Fortnite não tem código da sala')
assert(LFG_CONFIG.Roblox.lobbyCode === undefined, 'Roblox não tem código da sala')
assert(lfgModal.components.length <= 5, 'Modal LFG respeita o limite de 5 campos do Discord')

// 13. Cópia completa de servidor (clone 1:1) e reset de cargos
section('13. Cópia completa de servidor (blueprint + copiar)')
class MockColl {
  constructor() { this.map = new Map() }
  set(k, v) { this.map.set(k, v); return this }
  get(k) { return this.map.get(k) }
  values() { return this.map.values() }
  find(fn) { for (const v of this.map.values()) if (fn(v)) return v; return undefined }
  filter(fn) { const out = []; for (const v of this.map.values()) if (fn(v)) out.push(v); return out }
  sort(fn) { const arr = [...this.map.values()].sort(fn); const c = new MockColl(); for (const v of arr) c.set(v.id, v); return c }
  fetch() { return Promise.resolve(this) }
}
const { ChannelType } = await import('discord.js')
const CC_GUILD_ID = '999000111222'
const refRoles = new MockColl()
refRoles.set(CC_GUILD_ID, { id: CC_GUILD_ID, name: '@everyone', managed: false, position: 0, color: 0 })
refRoles.set('r_mod', { id: 'r_mod', name: 'Moderador', managed: false, position: 5, color: 0x57f287, hoist: true, mentionable: false, permissions: { bitfield: 0x8n | 0x20n | 0x400n } })
refRoles.set('r_bot', { id: 'r_bot', name: 'XPKBot', managed: true, position: 999, color: 0, permissions: { bitfield: 0n } })
const refGuild = {
  id: CC_GUILD_ID,
  name: 'Servidor Modelo',
  members: { me: { roles: { highest: { position: 50 } } } },
  channels: { cache: new MockColl(), fetch: async () => {} },
  roles: { fetch: async () => {}, cache: refRoles },
}
const refCat = { id: 'ch_cat', type: ChannelType.GuildCategory, name: '📌・INFO', position: 0, parentId: null, topic: null, nsfw: false, permissionOverwrites: { cache: [] } }
const refText = {
  id: 'ch_text',
  type: ChannelType.GuildText,
  name: '💬・geral',
  position: 0,
  parentId: 'ch_cat',
  topic: 'Olá!',
  nsfw: false,
  bitrate: undefined,
  userLimit: undefined,
  permissionOverwrites: { cache: [
    { id: 'r_mod', allow: { bitfield: 0x400n }, deny: { bitfield: 0n }, type: 0 },
    { id: 'user_origin', allow: { bitfield: 0x400n }, deny: { bitfield: 0n }, type: 1 },
  ] },
}
refGuild.channels.cache.set(refCat.id, refCat)
refGuild.channels.cache.set(refText.id, refText)

const clonePlan = await buildCloneBlueprint(refGuild)
assert(clonePlan.sourceId === CC_GUILD_ID, 'Plano de clone identifica o servidor de origem')
assert(clonePlan.roles.some((r) => r.name === 'Moderador'), 'Cargo não gerido incluído no clone')
assert(!clonePlan.roles.some((r) => r.name === 'XPKBot'), 'Cargo gerido excluído do clone')
assert(clonePlan.categories.length === 1, 'Categoria copiada para o plano de clone')
assert(clonePlan.categories[0].channels[0].name === '💬・geral', 'Canal copiado dentro da categoria')
assert(clonePlan.categories[0].channels[0].permissionOverwrites.length === 1, 'Overwrites de utilizadores individuais são filtrados no plano')
assert(typeof clonePlan.roles[0].permissions === 'string', 'Permissões do cargo serializadas (BigInt→string)')

const targetCreatedRoles = []
const targetCreatedChannels = []
const targetGuild = {
  id: '777000111',
  channels: { cache: new MockColl() },
  roles: { cache: new MockColl() },
  members: { me: { roles: { highest: { position: 100 } } } },
}
targetGuild.roles.create = async (opts) => {
  const role = { id: `newrole_${opts.name}`, name: opts.name, color: opts.color, hoist: opts.hoist, mentionable: opts.mentionable, permissions: opts.permissions }
  targetCreatedRoles.push(role)
  targetGuild.roles.cache.set(role.id, role)
  return role
}
targetGuild.channels.create = async (opts) => {
  const channel = { id: `newch_${opts.name}`, ...opts }
  targetCreatedChannels.push(channel)
  targetGuild.channels.cache.set(channel.id, channel)
  return channel
}
const created = await applyCloneBlueprint(targetGuild, clonePlan, 'test@user')
assert(targetCreatedRoles.some((r) => r.name === 'Moderador'), 'Cargo recriado no servidor de destino')
assert((targetCreatedRoles.find((r) => r.name === 'Moderador').permissions & 0x8n) === 0n, 'Permissão Administrator removida do cargo importado')
assert((targetCreatedRoles.find((r) => r.name === 'Moderador').permissions & 0x20n) === 0n, 'Permissões fora da allowlist removidas do cargo importado')
assert(targetGuild.channels.cache.find((c) => c.name === '💬・geral'), 'Canal recriado no servidor de destino')
const mapped = targetGuild.channels.cache.find((c) => c.name === '💬・geral')?.permissionOverwrites
assert(mapped && mapped[0].id === 'newrole_Moderador' && mapped[0].type === 0, 'Overwrite de cargo mapeado para o novo ID')
assert(mapped.length === 1, 'Overwrites de utilizadores da origem não são importados')
assert(created.length >= 2, 'Itens criados registados para /server-undo-last')

// 14. Auto-setup de canais (welcome, regras, ticket)
section('14. Auto-setup de canais (welcome, regras, ticket)')
function makeCh(name) { return { name, isTextBased: () => true } }
assert(isWelcomeChannel(makeCh('welcome')), 'welcome reconhecido como canal de boas-vindas')
assert(isWelcomeChannel(makeCh('boas-vindas')), 'boas-vindas reconhecido')
assert(isWelcomeChannel(makeCh('bem-vindo')), 'bem-vindo reconhecido')
assert(!isWelcomeChannel(makeCh('geral')), 'geral NÃO é welcome')
assert(isRulesChannel(makeCh('regras')), 'regras reconhecido como canal de regras')
assert(isRulesChannel(makeCh('rules')), 'rules reconhecido')
assert(isTicketChannel(makeCh('ticket')), 'ticket reconhecido')
assert(isTicketChannel(makeCh('abrir-ticket')), 'abrir-ticket reconhecido')
assert(!isTicketChannel(makeCh('ticket-logs')), 'ticket-logs não deve ter auto-setup de ticket')
assert(!isTicketChannel(makeCh('ticket-staff')), 'ticket-staff não deve ter auto-setup de ticket')
const welcomePayload = buildWelcomePanelPayload(mockGuild)
assert(welcomePayload.embeds?.length === 1, 'Payload de boas-vindas tem 1 embed')
assert(welcomePayload.embeds[0].data.title.includes('BEM-VINDO'), 'Embed de boas-vindas tem título correto')
const rulesPayload = buildRulesPanelPayload(mockGuild)
assert(rulesPayload.embeds?.length === 1, 'Payload de regras tem 1 embed')
assert(rulesPayload.embeds[0].data.title.includes('REGRAS'), 'Embed de regras tem título correto')

// 15. Snapshots de servidor (copiar servidor sem o bot estar nele)
section('15. Snapshots de servidor (export/import para copiar sem estar no servidor)')
Database.saveServerSnapshot({
  id: 'snap_test1',
  name: 'Cópia do Servidor Modelo',
  sourceId: CC_GUILD_ID,
  sourceName: 'Servidor Modelo',
  capturedBy: 'user_a',
  data: JSON.stringify(clonePlan),
})
assert(Boolean(Database.findServerSnapshot('snap_test1')), 'Snapshot encontrado por ID')
assert(Boolean(Database.findServerSnapshot('servidor modelo')), 'Snapshot encontrado por nome (case-insensitive)')
assert(Database.findServerSnapshot('Servidor Modelo').id === 'snap_test1', 'Lookup por nome retorna o snapshot certo')
const snapRecord = Database.findServerSnapshot('snap_test1')
const fromSnapshot = buildCloneBlueprintFromSnapshot(JSON.parse(snapRecord.data))
assert(fromSnapshot && fromSnapshot.sourceId === CC_GUILD_ID, 'Plano reconstituído a partir do snapshot (sem o bot estar na origem)')
assert(fromSnapshot.categories.length === 1, 'Snapshot preserva categorias')
assert(fromSnapshot.roles.some((r) => r.name === 'Moderador'), 'Snapshot preserva cargos')
const hostileSnapshot = buildCloneBlueprintFromSnapshot({
  sourceId: 'source_guild',
  everyoneId: 'source_guild',
  roles: [{ id: 'source_role', name: 'Admin inesperado', permissions: String(0xffffffffffffffffn) }],
  categories: [{
    name: 'Importado',
    permissionOverwrites: [
      { id: 'source_role', type: 0, allow: String(0xffffffffffffffffn), deny: '0' },
      { id: 'source_member', type: 1, allow: String(0xffffffffffffffffn), deny: '0' },
      { id: 'unmapped_role', type: 0, allow: '8', deny: '0' },
    ],
    channels: [{ id: 'source_channel', name: 'texto', type: 'text', permissionOverwrites: [] }],
  }],
})
assert(hostileSnapshot.roles[0].permissions !== String(0xffffffffffffffffn), 'Snapshot aplica allowlist de permissões a cargos')
assert(hostileSnapshot.categories[0].permissionOverwrites.length === 1, 'Snapshot descarta overrides de membros e cargos não mapeados')
assert((BigInt(hostileSnapshot.categories[0].permissionOverwrites[0].allow) & 0x8n) === 0n, 'Snapshot remove Administrator de overrides')
assert((BigInt(hostileSnapshot.categories[0].permissionOverwrites[0].allow) & 0x20n) === 0n, 'Snapshot remove permissões de gestão de overrides')
assert(!('id' in hostileSnapshot.categories[0].channels[0]), 'ID de canal de origem não é reutilizado')
assert(buildCloneBlueprintFromSnapshot({ sourceId: 's', topChannels: Array(500).fill({ name: 'x' }) }).topChannels.length <= 60, 'Snapshot limita quantidade de canais de topo')
assert(buildCloneBlueprintFromSnapshot({ foo: 1 }) === null, 'Snapshot inválido rejeitado')
assert(Database.listServerSnapshots().some((s) => s.id === 'snap_test1'), 'Snapshot listado')
Database.deleteServerSnapshot('snap_test1')
assert(!Database.findServerSnapshot('snap_test1'), 'Snapshot removido')

// 16. Auto-setup de canais (welcome/regras/ticket) idempotente
section('16. Auto-setup de canais (scan, dedup em BD)')
const createdTicket = { name: 'ticket-suporte-john', isTextBased: () => true, isThread: () => false }
const panelTicket = { id: 'ch_ticket', name: '🎫・abrir-ticket', isTextBased: () => true, isThread: () => false }
const panelWelcome = { id: 'ch_welcome', name: '👋・boas-vindas', isTextBased: () => true, isThread: () => false }
assert(isTicketChannel(panelTicket), 'Canal de painel de tickets identificado')
assert(isTicketChannel(createdTicket) === false, 'Ticket criado (ticket-suporte-john) NÃO é reconfigurado')
assert(isWelcomeChannel(panelWelcome), 'Canal de boas-vindas identificado')
assert(Database.getChannelSetup('ch_ticket') === null, 'Canal ainda não tem setup registado')
let ticketSends = 0
const fakeGuildCache = (channels) => ({
  find: () => null,
  filter: () => ({ values: () => channels[Symbol.iterator]() }),
})
const setupChannels = [
  panelTicket,
  panelWelcome,
  createdTicket,
  {
    ...panelTicket,
    id: 'ch_ticket2',
    name: '🎫・abrir-ticket',
    isTextBased: () => true,
    isThread: () => false,
  },
]
const autoSetupGuild = {
  id: 'g_setup',
  name: 'Guild Setup',
  channels: { cache: fakeGuildCache(setupChannels) },
}
panelTicket.send = async () => { ticketSends++ }
panelWelcome.send = async () => {}
setupChannels[3].send = async () => { ticketSends++ }
const setupResults = await autoSetupExistingChannels(autoSetupGuild)
assert(setupResults.length === 3, `Scan identificou 3 canais para setup (obtido: ${setupResults.length})`)
assert(ticketSends === 2, 'Painel de tickets publicado nos canais de ticket')
assert(Boolean(Database.getChannelSetup('ch_ticket')), 'Setup registado na BD (dedup)')
const ticketSendsBeforeAgain = ticketSends
await autoSetupExistingChannels(autoSetupGuild)
assert(ticketSends === ticketSendsBeforeAgain, 'Segundo scan NÃO volta a publicar (idempotente via BD)')
Database.markChannelSetup('ch_new', 'rules_panel', 'g_setup')
assert(Database.getChannelSetup('ch_new').action === 'rules_panel', 'Mark registado com ação correta')

// 17. Jogos grátis, XP por call, boost GIF e achievements automáticos
section('17. Jogos grátis + XP por call + boost GIF + achievements automáticos')
const epicPayload = {
  data: {
    Catalog: {
      searchStore: {
        elements: [
          {
            id: 'epic_game_a',
            title: 'Free Game A',
            offerType: 'BASE_GAME',
            productSlug: 'free-game-a',
            keyImages: [{ type: 'DieselGameBoxWide', url: 'https://img/fga.jpg' }],
            price: { totalPrice: { discountPrice: 0 } },
            promotions: {
              promotionalOffers: [{ promotionalOffers: [{ startDate: '2026-09-01T00:00:00Z', endDate: '2026-09-15T23:59:59Z' }] }],
              upcomingPromotionalOffers: [],
            },
          },
          {
            id: 'epic_game_b',
            title: 'Paid Game B',
            offerType: 'BASE_GAME',
            productSlug: 'paid-game-b',
            price: { totalPrice: { discountPrice: 1299 } },
            promotions: { promotionalOffers: [], upcomingPromotionalOffers: [] },
          },
          {
            id: 'epic_game_c',
            title: 'Soon Game C',
            offerType: 'BASE_GAME',
            productSlug: 'soon-game-c',
            keyImages: [],
            price: { totalPrice: { discountPrice: 0 } },
            promotions: {
              promotionalOffers: [],
              upcomingPromotionalOffers: [{ promotionalOffers: [{ startDate: '2026-09-16T00:00:00Z', endDate: '2026-09-23T23:59:59Z' }] }],
            },
          },
        ],
      },
    },
  },
}
const epicGames = normalizeEpicGames(epicPayload, new Date('2026-09-10T12:00:00Z').getTime())
assert(epicGames.length === 2, `Normalização filtra pagos e mantém grátis agora/em breve (obtido: ${epicGames.length})`)
assert(epicGames[0].id === 'epic_game_a' && epicGames[0].type === 'now', 'Grátis agora identificado')
assert(epicGames[1].id === 'epic_game_c' && epicGames[1].type === 'soon', 'Em breve identificado')
assert(epicGames[0].url.includes('store.epicgames.com'), 'Link de resgate gerado')
assert(epicGames[0].image.includes('fga.jpg'), 'Imagem do jogo preservada')
assert(normalizeEpicGames({ nope: 1 }).length === 0, 'Payload inválido retorna lista vazia')
const fgEmbed = buildFreeGameEmbed(epicGames[0])
assert(fgEmbed.data.title.includes('Free Game A'), 'Embed de jogo grátis construído')
const fgList = buildFreeGamesListEmbed([epicGames[0], epicGames[1]])
assert(fgList.data.title.includes('Jogos grátis'), 'Embed de lista de grátis construído')

Database.saveFreeGame({ id: 'epic_game_a', title: 'Free Game A', store: 'Epic Games' })
assert(Database.isFreeGameKnown('epic_game_a'), 'Jogo conhecido não é republicado')
Database.markFreeGamePosted('gx', 'epic_game_a')
assert(Database.hasPostedFreeGame('gx', 'epic_game_a'), 'Registo por-servidor funciona')
assert(!Database.hasPostedFreeGame('gx', 'epic_game_c'), 'Sem jogo = sem registo')
assert(Database.listFreeGames().some((g) => g.title === 'Free Game A'), 'Lista de conhecidos funciona')

const voiceGain = voiceXpPerMinute()
assert(voiceGain >= 6 && voiceGain <= 10, `XP por minuto em call entre 6-10 (obtido: ${voiceGain})`)
const vguild = { id: 'g_voice', name: 'Voice Guild', channels: { cache: { get: () => null, find: () => null } } }
const vmember = { id: 'user_voice', user: { bot: false }, voice: { channel: null } }
const vres = await processVoiceXpTick({ guild: vguild, member: vmember })
assert(vres && vres.xpGained >= 6 && vres.xpGained <= 10, 'Tick de voz premiou XP (6-10)')
assert(vres.voiceSeconds === 60, 'Tick de voz conta 60 segundos')
const userVoiceData = Database.getUserXp('g_voice', 'user_voice')
assert(userVoiceData.voice_seconds === 60, 'voice_seconds acumulado na BD')
assert(userVoiceData.xp === vres.totalXp, 'XP acumulado na BD')
assert(await processVoiceXpTick({ guild: vguild, member: { ...vmember, user: { bot: true } } }) === null, 'Bot ignorado no XP de voz')

const gifMsg = { content: 'olha isto', attachments: { some: (f) => f({ name: 'meme.gif' }) }, embeds: [] }
assert(isGifMessage(gifMsg) === true, 'GIF detetado por extensão do anexo')
assert(isGifMessage({ content: 'normal msg', attachments: { some: () => false }, embeds: [] }) === false, 'Mensagem normal não é GIF')
assert(isGifMessage({ content: 'https://tenor.com/view/x', attachments: { some: () => false }, embeds: [] }) === true, 'Link Tenor detetado como GIF')
assert(isGifMessage({ content: 'x', attachments: { some: () => false }, embeds: [{ image: { url: 'https://x/y.gif' } }] }) === true, 'Embed com imagem detetado')
assert(GIF_XP_BONUS === 8, 'Bónus GIF = 8 XP extra')

const seeded = ensureDefaultAchievements('g_ach_defaults')
assert(seeded === 17, `17 conquistas por defeito criadas (obtido: ${seeded})`)
assert(Database.getAllAchievements('g_ach_defaults').filter((a) => a.trigger_type === 'voice_seconds_total').some((a) => a.trigger_value === 3600), 'Conquista de 1h em call presente')
assert(Database.getAllAchievements('g_ach_defaults').some((a) => a.trigger_type === 'gifs_sent'), 'Conquista de GIFs presente')
assert(ensureDefaultAchievements('g_ach_defaults') === 0, 'Segunda chamada não duplica conquistas')

// 18. Giveaways / Sorteios (botão participar + auto-encerramento)
section('18. Giveaways (participação + encerramento + auto-setup)')
assert(newGiveawayId().startsWith('ga_'), 'ID de giveaway gerado com prefixo ga_')
assert(GIVEAWAY_DURATIONS['1h'].ms === 3600000, 'Duração 1h = 3600000 ms')
assert(Object.keys(GIVEAWAY_DURATIONS).length === 7, '7 durações disponíveis (1h a 7d)')
const gway = Database.createGiveaway({
  id: 'ga_test',
  guildId: 'g_gw',
  channelId: 'ch_gw_1',
  messageId: 'msg_gw_1',
  prize: '1000 V-Bucks',
  winners: 2,
  requirement: 'Não pode ser staff',
  endsAt: Date.now() + 60_000,
  createdBy: 'user_host',
})
assert(Database.getGiveaway('ga_test').prize === '1000 V-Bucks', 'Giveaway criado e lido da BD')
assert(Database.addGiveawayParticipant('ga_test', 'u_a'), 'Participante u_a adicionado')
Database.addGiveawayParticipant('ga_test', 'u_b')
Database.addGiveawayParticipant('ga_test', 'u_c')
Database.addGiveawayParticipant('ga_test', 'u_c')
assert(Database.getGiveawayParticipants('ga_test').length === 3, 'Participantes únicos (u_c não duplica)')
assert(Database.hasGiveawayParticipant('ga_test', 'u_c'), 'hasGiveawayParticipant deteta inscrito')
const picked = drawWinners(Database.getGiveawayParticipants('ga_test'), 2)
assert(picked.length === 2, 'drawWinners devolve 2 vencedores')
assert(drawWinners(Database.getGiveawayParticipants('ga_test'), 99).length === 3, 'drawWinners nunca devolve mais do que participantes')
const payload = buildGiveawayPayload({ ...gway, ended: 0 })
assert(payload.embeds?.[0]?.data?.title === '🎉 GIVEAWAY', 'Embed de giveaway ativo com título 🎉')
assert(payload.components?.[0]?.components?.length === 2, 'Botões Participar + Encerrar presentes')
assert(payload.components[0].components[0].data.custom_id === `gway_join_${gway.id}`, 'Botão de participação com customId correto')
Database.markGiveawayEnded('ga_test', 'auto')
assert(Database.getGiveaway('ga_test').ended === 1, 'Giveaway marcado como encerrado')
Database.saveGuildSettings('g_gw', { giveaways_channel_id: 'ch_gw_1' })
const gwGuild = {
  id: 'g_gw',
  channels: {
    cache: {
      get: (id) => (id === 'ch_gw_1' ? { id: 'ch_gw_1', isTextBased: () => true } : null),
      find: () => null,
    },
  },
}
const foundGwCh = findGiveawaysChannel(gwGuild)
assert(Boolean(foundGwCh) && foundGwCh.id === 'ch_gw_1', 'Canal de giveways resolvido pela definição da BD')
assert(findGiveawaysChannel({ id: 'g_other_ch', channels: { cache: { get: () => null, find: () => null } } }) === null, 'Sem definição = null')
Database.deleteAllGiveaways('g_gw')

// 19. Auto-setup: painéis ao criar + salas de voz (SALAS DE VOZ)
section('19. Painéis automáticos (giveways/notificações) + salas de voz')
assert(isGiveawaysChannel({ name: '🎁・giveways' }), 'Canal giveways detetado para painel')
assert(isGiveawaysChannel({ name: '🎉・sorteios' }), 'Canal sorteios detetado para painel')
assert(isGiveawaysChannel({ name: '📢・anúncios' }) === false, 'Anúncios não é canal de giveways')
assert(isNotificationsChannel({ name: '🔔・notificações' }), 'Notificações detetado para painel')
assert(isNotificationsChannel({ name: 'avisos' }), 'Avisos detetado como notificações')
assert(isNotificationsChannel({ name: '🎁・giveways' }) === false, 'Giveaways não é canal de notificações')
const gwPanel = buildGiveawaysPanelPayload({ name: 'XPK' })
assert(gwPanel.embeds?.[0]?.data?.title === '🎁 SORTEIOS & GIVEAWAYS', 'Painel de giveways construído')
const notifPanel = buildNotificationsPanelPayload({ name: 'XPK' })
assert(notifPanel.embeds?.[0]?.data?.title === '🔔 NOTIFICAÇÕES DO BOT', 'Painel de notificações construído')
const voicePlan = buildVoiceStudioPlan()
assert(voicePlan.length === 5, 'Plano de salas de voz tem 5 canais')
assert(voicePlan[0].name.includes('Duo') && voicePlan[0].userLimit === 2, 'Sala Duo com userLimit 2')
assert(voicePlan[2].name.includes('Squad') && voicePlan[2].userLimit === 5, 'Sala Squad/5v5 com userLimit 5')
assert(voicePlan.every((r) => r.userLimit >= 0), 'Todas as salas com userLimit válido')

console.log('\n========================================')
console.log(`Testes Concluídos: ${passed} passaram, ${failed} falharam.`)
console.log('========================================')

if (fs.existsSync(tmpDb)) {
  try { fs.unlinkSync(tmpDb) } catch {}
}

process.exit(failed > 0 ? 1 : 0)
