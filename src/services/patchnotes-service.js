import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js'
import { Database } from '../core/database.js'
import { downloadSafeHttpsBuffer } from '../core/safe-fetch.js'

export const THEME_COLOR = '#8B5CF6'
export const VALORANT_COLOR = '#FA4454'

// Feeds para consulta oficial de novidades de Valorant
const VALORANT_FEEDS = [
  'https://news.google.com/rss/search?q=VALORANT+patch+notes+site:playvalorant.com',
  'https://news.google.com/rss/search?q=VALORANT+notas+da+atualização+site:playvalorant.com',
]

// Intervalo de verificação automática: 2 horas
const FEED_CHECK_INTERVAL_MS = 2 * 60 * 60 * 1000

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/https:\/\/[^ ]+\//g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .slice(0, 120)
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/**
 * Parser RSS/Atom sem dependências externas
 */
export function parseFeed(xml) {
  const items = []
  const itemRegex = /<(?:entry|item)[^>]*>([\s\S]*?)<\/(?:entry|item)>/gi
  let match
  while ((match = itemRegex.exec(xml)) !== null) {
    const body = match[1]
    const grab = (tag) => {
      const m = body.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'))
      return m ? decodeEntities(m[1].trim()).replace(/^<!\[CDATA\[|\]\]>$/g, '') : null
    }
    const title = grab('title')
    if (!title) continue

    const linkMatch = body.match(/<link\s[^>]*href="([^"]+)"/i) || body.match(/<link[^>]*>([^<]+)<\/link>/i)
    const link = decodeEntities((linkMatch && linkMatch[1]) || '')
    const guid = grab('guid') || link || slugify(title)
    const pubDate = grab('pubDate') || grab('updated') || null
    const description = grab('description') || grab('summary')
    const imgMatch = body.match(/<enclosure[^>]+url="([^"]+)"/i)

    items.push({
      guid: slugify(guid),
      link,
      title,
      description,
      pubDate,
      image: imgMatch ? imgMatch[1] : null,
    })
  }
  return items
}

/**
 * Procura os artigos mais recentes nos feeds
 */
async function fetchValorantPatchNotes() {
  for (const feedUrl of VALORANT_FEEDS) {
    try {
      const { body } = await downloadSafeHttpsBuffer(feedUrl, {
        maxBytes: 2 * 1024 * 1024,
        timeoutMs: 12_000,
        allowedHosts: ['news.google.com'],
        headers: { 'user-agent': 'XPK-Valorant-Bot/2.0 (+discord community feed)' },
      })
      const xml = body.toString('utf8')
      const items = parseFeed(xml)

      // Filtrar por itens que sejam genuinamente notas de patch / atualização
      const patchItems = items.filter((item) => {
        const t = item.title.toLowerCase()
        return (
          (t.includes('patch') || t.includes('atualiza') || t.includes('update')) &&
          (t.includes('notes') || t.includes('notas') || /\d+\.\d+/.test(t))
        )
      })

      if (patchItems.length > 0) {
        return patchItems[0]
      }
    } catch {
      continue
    }
  }
  return null
}

/**
 * Extrai o número da versão e resume as mudanças principais
 */
export function extractPatchDetails(item) {
  const decodeHtml = (value) => String(value || '')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (entity, number) => {
      const point = Number(number)
      return point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity
    })
    .replace(/&#x([\da-f]+);/gi, (entity, number) => {
      const point = parseInt(number, 16)
      return point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : entity
    })
  const title = decodeHtml(item.title || 'Notas de Atualização do Valorant').trim()
  const versionMatch = title.match(/(?:patch|atualiza[çc][aã]o|update)\s*(?:notes)?\s*([0-9]+\.[0-9]+[a-z]?)/i)
    || title.match(/([0-9]+\.[0-9]+)/)

  const version = versionMatch ? `Patch ${versionMatch[1]}` : 'Nova Atualização'

  let dateStr = 'Recente'
  if (item.pubDate) {
    const d = new Date(item.pubDate)
    if (!isNaN(d.getTime())) {
      dateStr = d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' })
    }
  }

  // Limpeza e estruturação do resumo
  let rawDesc = (item.description || '')
    .replace(/<[^>]+>/g, ' ')
  rawDesc = decodeHtml(rawDesc)
    .replace(/\s+/g, ' ')
    .trim()

  let summary = ''
  if (rawDesc.length > 30) {
    summary = rawDesc.slice(0, 450) + (rawDesc.length > 450 ? '…' : '')
  } else {
    summary = 'Abre a publicação oficial para consultar os detalhes desta atualização.'
  }

  return {
    version,
    dateStr,
    title,
    summary,
    link: item.link || 'https://playvalorant.com/pt-pt/news/game-updates/',
    image: item.image || null,
  }
}

/**
 * Constrói o Embed escuro de novidades do Patch do Valorant
 */
export function buildValorantPatchEmbed(details) {
  return new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'VALORANT  /  PATCH NOTES OFICIAIS' })
    .setTitle(`VALORANT — Notas Oficiais (${details.version})`)
    .setURL(details.link)
    .setDescription(details.summary.slice(0, 3500))
    .addFields({
      name: 'VERSÃO',
      value: details.version,
      inline: true,
    }, {
      name: 'PUBLICADO',
      value: details.dateStr,
      inline: true,
    })
    .setImage(details.image || 'https://images.contentstack.io/v3/assets/bltb6530b271fddd0b1/blt804cc25413f42b32/63bc723812745778b0f77ea6/VALORANT_Patch_Notes_Header.jpg')
    .setFooter({ text: 'XPK  •  Fonte oficial da Riot Games' })
    .setTimestamp()
}

function buildPatchNotesComponents(details) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setURL(details.link)
      .setLabel('Ler notas oficiais')
      .setEmoji('↗️')
  )]
}

/**
 * Encontra o canal de patch notes adequado na guild (configurado ou #news-valorant)
 */
function findValorantNewsChannel(guild) {
  const feeds = Database.getPatchFeeds(guild.id)
  const configured = feeds.find((f) => f.game === 'valorant')
  if (configured) {
    const ch = guild.channels.cache.get(configured.channel_id)
    if (ch?.isTextBased()) return { channel: ch, feedRecord: configured }
  }

  const autoChannel = guild.channels.cache.find(
    (c) =>
      c.isTextBased() &&
      (c.name.includes('news-valorant') ||
        c.name.includes('valorant-news') ||
        c.name.includes('patch-notes') ||
        c.name.includes('atualizacoes') ||
        c.name.includes('anuncios'))
  )

  return autoChannel ? { channel: autoChannel, feedRecord: null } : null
}

/**
 * Procura o cargo de notificação de novidades do Valorant para mencionar
 */
function findValorantNewsRole(guild) {
  // 1. Procurar em selfrole_mappings
  const mapping = Database.getRoleMapping(guild.id, 'notificacoes', 'valorant_news')
  if (mapping) {
    const role = guild.roles.cache.get(mapping.role_id)
    if (role) return role
  }

  // 2. Procurar por nome de cargo
  return guild.roles.cache.find(
    (r) =>
      r.name.toLowerCase().includes('valorant news') ||
      r.name.toLowerCase().includes('notificações') ||
      r.name.toLowerCase().includes('notificacoes') ||
      r.name.toLowerCase().includes('news')
  )
}

/**
 * Executa a verificação e publicação automática de Patch Notes
 */
export async function checkValorantPatchNotes(client) {
  try {
    const latestItem = await fetchValorantPatchNotes()
    if (!latestItem) return

    const details = extractPatchDetails(latestItem)

    for (const guild of client.guilds.cache.values()) {
      const channelInfo = findValorantNewsChannel(guild)
      if (!channelInfo) continue

      const { channel, feedRecord } = channelInfo
      const lastPostId = feedRecord ? feedRecord.last_post_id : null

      // Evitar publicação duplicada
      if (lastPostId && lastPostId === latestItem.guid) {
        continue
      }

      const role = findValorantNewsRole(guild)
      const mentionText = role ? `<@&${role.id}> 🔔 **Novas notas de atualização do Valorant lançadas!**` : null
      const embed = buildValorantPatchEmbed(details)

      await channel.send({
        content: mentionText || undefined,
        embeds: [embed],
        components: buildPatchNotesComponents(details),
        allowedMentions: { parse: [], roles: role ? [role.id] : [] },
      }).catch((err) => console.error(`[PatchNotes] Erro ao enviar em ${guild.name}:`, err.message))

      // Atualiza registo anti-duplicação na BD
      Database.setPatchFeed(guild.id, 'valorant', channel.id)
      Database.updatePatchLastPost(guild.id, 'valorant', latestItem.guid)
    }
  } catch (err) {
    console.error('[PatchNotes] Erro no ciclo de verificação:', err.message)
  }
}

/**
 * Inicia o temporizador contínuo de verificação de Patch Notes
 */
export function startPatchNotesChecker(client) {
  console.log(`[PatchNotes] Verificador automático de Patch Notes do Valorant ativo (a cada ${FEED_CHECK_INTERVAL_MS / 3600000}h).`)
  // Executar a primeira verificação após 30 segundos
  setTimeout(() => {
    checkValorantPatchNotes(client).catch(() => {})
  }, 30_000)

  return setInterval(() => {
    checkValorantPatchNotes(client).catch((err) => console.error('[PatchNotes] Erro periódico:', err.message))
  }, FEED_CHECK_INTERVAL_MS).unref()
}

/**
 * Comando /patchnotes-setup para definir explicitamente o canal
 */
export async function handlePatchNotesSetup(interaction) {
  const channel = interaction.options.getChannel('canal')
  if (!channel || !channel.isTextBased()) {
    return interaction.reply({ content: '❌ Por favor, seleciona um canal de texto válido.', ephemeral: true })
  }

  Database.setPatchFeed(interaction.guild.id, 'valorant', channel.id)

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setTitle('📡 Canal de Patch Notes Configurado')
    .setDescription(
      `O canal ${channel} foi configurado com sucesso para receber automaticamente todas as **Notas de Atualização do Valorant**.`
    )

  return interaction.reply({ embeds: [embed], ephemeral: true })
}
