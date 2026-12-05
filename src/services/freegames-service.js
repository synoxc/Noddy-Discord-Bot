import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from 'discord.js'
import { Database } from '../core/database.js'
import { downloadSafeHttpsBuffer } from '../core/safe-fetch.js'

export const THEME_COLOR = '#8B5CF6'

const EPIC_API_URL =
  'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR&categories=games'

export const FREE_GAMES_CHECK_MS = 6 * 60 * 60 * 1000

// ————— Parsing / normalização —————

function pickImage(keyImages, desired = 'DieselGameBoxWide') {
  if (!Array.isArray(keyImages)) return keyImages
  return (keyImages.find((k) => k?.type === desired) || keyImages.find((k) => k?.url) || keyImages[0])?.url || null
}

function firstPromotion(offers) {
  if (!Array.isArray(offers) || !offers.length) return null
  for (const group of offers) {
    for (const offer of group?.promotionalOffers || []) {
      if (offer?.startDate && offer?.endDate) {
        return { start: new Date(offer.startDate), end: new Date(offer.endDate) }
      }
    }
  }
  return null
}

/**
 * Normaliza o payload da Epic Games Store para a nossa estrutura interna.
 * Ex.: { data: { Catalog: { searchStore: { elements: [...] } } } }
 */
export function normalizeEpicGames(payload, now = Date.now()) {
  const elements = payload?.data?.Catalog?.searchStore?.elements
  if (!Array.isArray(elements)) return []
  const games = []
  for (const el of elements) {
    if (!el?.title) continue
    if (!el.promotions && el.offerType !== 'BASE_GAME') continue
    const priceIsZero = el.price?.totalPrice?.discountPrice === 0 || el.price?.totalPrice?.fmtPrice?.discountPrice === '0'
    if (!priceIsZero) continue
    const free = firstPromotion(el.promotions?.promotionalOffers)
    const soon = firstPromotion(el.promotions?.upcomingPromotionalOffers)
    const promo = free || soon
    if (!promo) continue
    const slug = el.productSlug || el.catalogNs?.mappings?.[0]?.pageSlug || el.id
    const gamesUrl = slug ? `https://store.epicgames.com/pt-BR/p/${slug}` : null
    games.push({
      id: el.id,
      title: el.title,
      url: gamesUrl,
      image: pickImage(el.keyImages),
      store: 'Epic Games',
      type: free ? 'now' : 'soon',
      endsAt: promo.end?.getTime() ?? null,
      startsAt: promo.start?.getTime() ?? null,
    })
  }
  return games
    .filter((g) => g.endsAt == null || g.endsAt > now - 24 * 60 * 60 * 1000)
    .sort((a, b) => {
      if (a.type === 'now' && b.type !== 'now') return -1
      if (a.type !== 'now' && b.type === 'now') return 1
      return (a.endsAt || 0) - (b.endsAt || 0)
    })
}

export async function fetchEpicFreeGames() {
  const { body } = await downloadSafeHttpsBuffer(EPIC_API_URL, {
    maxBytes: 4 * 1024 * 1024,
    timeoutMs: 12_000,
    allowedHosts: ['epicgames.com'],
    headers: { 'user-agent': 'XPKBot/1.0 (free games notifier)' },
  })
  const payload = JSON.parse(body.toString('utf8'))
  const games = normalizeEpicGames(payload)
  if (!Array.isArray(games)) throw new Error('Resposta da Epic sem jogos')
  return games
}

// ————— Embeds —————

export function buildFreeGameEmbed(game) {
  const isSoon = game.type === 'soon'
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: isSoon ? 'XPK DROP • A SEGUIR' : 'XPK DROP • DISPONÍVEL AGORA' })
    .setTitle(game.title)
    .setURL(game.url || undefined)
    .setDescription(
      isSoon
        ? 'Prepara a tua biblioteca — este jogo vai ficar gratuito em breve.'
        : 'Mais um jogo para a coleção. Resgata-o enquanto a oferta está ativa.'
    )
    .addFields(
      { name: 'PLATAFORMA', value: game.store || 'Epic Games Store', inline: true },
      { name: 'ESTADO', value: isSoon ? '⏳ Em breve' : '🟢 Grátis agora', inline: true },
      ...(game.endsAt ? [{ name: isSoon ? 'DISPONÍVEL' : 'TERMINA', value: `<t:${Math.floor(game.endsAt / 1000)}:R>`, inline: true }] : [])
    )
    .setImage(game.image || null)
    .setFooter({ text: 'XPK • Radar de ofertas' })
    .setTimestamp()
  return embed
}

function buildFreeGameComponents(game) {
  if (!game.url) return []
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setURL(game.url)
      .setLabel(game.type === 'soon' ? 'Ver oferta na Epic' : 'Resgatar jogo')
      .setEmoji(game.type === 'soon' ? '🔎' : '🎁')
  )]
}

export function buildFreeGamesListEmbed(games) {
  const fields = games.slice(0, 10).map((g) => ({
    name: `${g.type === 'now' ? '🟢 DISPONÍVEL' : '🟣 A SEGUIR'}  ·  ${g.title}`.slice(0, 256),
    value: [g.url ? `[Ver oferta oficial](${g.url})` : null, g.endsAt ? `Termina <t:${Math.floor(g.endsAt / 1000)}:R>` : null].filter(Boolean).join('  ·  ') || 'Sem link disponível.',
    inline: true,
  }))
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK DROP  /  RADAR DE OFERTAS' })
    .setTitle('Jogos grátis para adicionar à biblioteca.')
    .setDescription('Ofertas encontradas na Epic Games Store. Abre cada página oficial para consultar as condições e resgatar.')
    .addFields(fields.length ? fields : [{ name: 'SEM OFERTAS ATIVAS', value: 'Ainda não há jogos grátis para mostrar. Volta a consultar mais tarde.', inline: false }])
    .setFooter({ text: 'XPK  •  Ofertas verificadas automaticamente' })
    .setTimestamp()
  return embed
}

// ————— Publicação —————

function findCategoryParent(guild) {
  return guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && (/COMUNIDADE|GAMING|JOGOS|BOT/.test(c.name.toUpperCase()))
  )
}

export function findFreeGamesChannel(guild) {
  const settings = Database.getGuildSettings(guild.id)
  if (settings?.free_games_channel_id) {
    const ch = guild.channels.cache.get(settings.free_games_channel_id)
    if (ch?.isTextBased()) return ch
  }
  return guild.channels.cache.find(
    (c) => c.isTextBased() && (c.name.includes('jogos-gratis') || c.name.includes('jogos gratis') ||
      c.name.includes('jogos grátis') || c.name.includes('free-games') || c.name.includes('free games'))
  ) || null
}

export async function ensureFreeGamesChannel(guild) {
  const existing = findFreeGamesChannel(guild)
  if (existing) return existing
  const created = await guild.channels.create({
    name: '🎮・jogos-gratis',
    type: ChannelType.GuildText,
    parent: findCategoryParent(guild)?.id,
    topic: '🎁 O bot avisa aqui sempre que um jogo ficar grátis nalguma plataforma.',
  }).catch(() => null)
  if (created) {
    Database.saveGuildSettings(guild.id, { free_games_channel_id: created.id })
    console.log(`[FreeGames] Canal ${created.name} criado em ${guild.name}`)
  }
  return created
}

/**
 * Verifica as plataformas de jogos grátis e publica os novos jogos no canal
 * "jogos grátis / free games" de cada servidor.
 */
export async function checkFreeGames(client) {
  const games = await fetchEpicFreeGames()
  const newNow = games.filter((g) => g.type === 'now')
  const newSoon = games.filter((g) => g.type === 'soon')

  for (const game of [...newNow, ...newSoon]) {
    if (!Database.isFreeGameKnown(game.id)) {
      Database.saveFreeGame(game)
    }
  }

  for (const guild of client.guilds.cache.values()) {
    try {
      const channel = findFreeGamesChannel(guild)
      if (!channel?.isTextBased()) continue
      for (const game of [...newNow, ...newSoon]) {
        if (Database.hasPostedFreeGame(guild.id, game.id)) continue
        await channel.send({ embeds: [buildFreeGameEmbed(game)], components: buildFreeGameComponents(game) }).catch(() => {})
        Database.markFreeGamePosted(guild.id, game.id)
      }
    } catch (err) {
      console.error(`[FreeGames] ${guild.name}:`, err.message)
    }
  }
  return { now: newNow.length, soon: newSoon.length }
}

export function startFreeGamesChecker(client) {
  console.log('[FreeGames] Verificador automático de jogos grátis ativo (a cada 6h).')
  setTimeout(() => {
    checkFreeGames(client).then((r) => {
      console.log(`[FreeGames] 1ª verificação: ${r.now} grátis agora, ${r.soon} em breve.`)
    }).catch((err) => console.error('[FreeGames] 1ª verificação:', err.message))
  }, 20_000)
  return setInterval(() => {
    checkFreeGames(client).catch((err) => console.error('[FreeGames] Erro periódico:', err.message))
  }, FREE_GAMES_CHECK_MS).unref()
}
