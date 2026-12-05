import { MessageFlags } from 'discord.js'
import { Database } from '../core/database.js'

const CHECK_INTERVAL = Math.max(120_000, Number(process.env.CREATOR_ALERT_INTERVAL_MS) || 300_000)
const ALLOWED_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'api.twitch.tv', 'api.kick.com'])
let kickTokenCache = null

async function fetchText(url, options = {}) {
  const parsed = new URL(url)
  if (!ALLOWED_HOSTS.has(parsed.hostname)) throw new Error('Host de integração não permitido.')
  const response = await fetch(parsed, { ...options, signal: AbortSignal.timeout(10_000), redirect: 'error' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

function xmlValue(xml, tag) {
  return xml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, 'i'))?.[1]?.trim() || ''
}

function youtubeChannelId(account) {
  const value = String(account || '').trim()
  if (/^UC[a-zA-Z0-9_-]{20,30}$/.test(value)) return value
  try {
    const url = new URL(value)
    const match = url.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]{20,30})/)
    return match?.[1] || null
  } catch { return null }
}

async function checkYouTube(alert) {
  const channelId = youtubeChannelId(alert.account)
  if (!channelId) throw new Error('Usa o ID do canal do YouTube (começa por UC) ou um link /channel/UC…')
  const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`)
  const entry = xml.match(/<entry>([\s\S]*?)<\/entry>/i)?.[1]
  if (!entry) return null
  const videoId = xmlValue(entry, 'yt:videoId')
  return {
    id: videoId,
    title: xmlValue(entry, 'title'),
    author: xmlValue(entry, 'name'),
    url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : xmlValue(entry, 'link'),
    label: 'Novo vídeo no YouTube',
  }
}

async function twitchToken() {
  if (process.env.TWITCH_ACCESS_TOKEN) return process.env.TWITCH_ACCESS_TOKEN
  if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET) return null
  const response = await fetch(`https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(process.env.TWITCH_CLIENT_ID)}&client_secret=${encodeURIComponent(process.env.TWITCH_CLIENT_SECRET)}&grant_type=client_credentials`, { method: 'POST', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) return null
  return (await response.json()).access_token || null
}

async function checkTwitch(alert) {
  const token = await twitchToken()
  if (!token || !process.env.TWITCH_CLIENT_ID) throw new Error('Twitch precisa de TWITCH_CLIENT_ID e token/secret.')
  const login = String(alert.account).replace(/^@/, '').replace(/^https?:\/\/(?:www\.)?twitch\.tv\//i, '').split('/')[0]
  const text = await fetchText(`https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(login)}`, { headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` } })
  const stream = JSON.parse(text).data?.[0]
  if (!stream) return null
  return { id: stream.id, title: stream.title, author: stream.user_name, url: `https://twitch.tv/${stream.user_login}`, label: 'Entrou em direto na Twitch' }
}

async function kickToken() {
  if (process.env.KICK_ACCESS_TOKEN) return process.env.KICK_ACCESS_TOKEN
  if (kickTokenCache?.expiresAt > Date.now() + 60_000) return kickTokenCache.value
  if (!process.env.KICK_CLIENT_ID || !process.env.KICK_CLIENT_SECRET) return null
  const body = new URLSearchParams({ grant_type:'client_credentials', client_id:process.env.KICK_CLIENT_ID, client_secret:process.env.KICK_CLIENT_SECRET })
  const response = await fetch('https://id.kick.com/oauth/token', { method:'POST', headers:{ 'Content-Type':'application/x-www-form-urlencoded' }, body, signal:AbortSignal.timeout(10_000), redirect:'error' })
  if (!response.ok) return null
  const data = await response.json()
  if (!data.access_token) return null
  kickTokenCache = { value:data.access_token, expiresAt:Date.now() + Math.max(300, Number(data.expires_in) || 3600) * 1000 }
  return kickTokenCache.value
}

function creatorSlug(account, hostname) {
  const value = String(account || '').trim().replace(/^@/, '')
  try {
    const url = new URL(value)
    if (!url.hostname.endsWith(hostname)) return ''
    return url.pathname.split('/').filter(Boolean)[0] || ''
  } catch {
    return value.split('/')[0]
  }
}

async function checkKick(alert) {
  const token = await kickToken()
  if (!token) throw new Error('Kick precisa de KICK_CLIENT_ID e KICK_CLIENT_SECRET.')
  const slug = creatorSlug(alert.account, 'kick.com').toLowerCase()
  if (!/^[a-z0-9_-]{2,40}$/.test(slug)) throw new Error('Conta Kick inválida.')
  const text = await fetchText(`https://api.kick.com/public/v1/channels?slug=${encodeURIComponent(slug)}`, { headers:{ Authorization:`Bearer ${token}`, Accept:'application/json' } })
  const channel = JSON.parse(text).data?.[0]
  if (!channel?.stream?.is_live) return null
  const startedAt = channel.stream.start_time || channel.stream.started_at || 'live'
  return { id:`${channel.broadcaster_user_id || slug}:${startedAt}`, title:channel.stream_title || 'Em direto', author:channel.slug || slug, url:`https://kick.com/${slug}`, label:'Entrou em direto na Kick' }
}

function notificationPayload(item, platform) {
  const color = platform === 'twitch' ? 0x9146ff : platform === 'kick' ? 0x53fc18 : 0xff0033
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [{ type: 17, accent_color: color, components: [
      { type: 10, content: `-# NODDY / CREATOR ALERTS · ${platform.toUpperCase()}` },
      { type: 10, content: `## ${item.label}\n**${item.author || 'Criador'}** — ${item.title || 'Novo conteúdo disponível'}` },
      { type: 1, components: [{ type: 2, style: 5, label: ['twitch','kick'].includes(platform) ? 'Ver direto' : 'Ver conteúdo', url: item.url }] },
    ] }],
  }
}

export async function checkCreatorAlerts(client) {
  const rows = Database.db.prepare('SELECT * FROM creator_alerts WHERE enabled = 1 ORDER BY last_checked_at ASC NULLS FIRST LIMIT 100').all()
  for (const alert of rows) {
    try {
      const item = alert.platform === 'youtube' ? await checkYouTube(alert) : alert.platform === 'twitch' ? await checkTwitch(alert) : alert.platform === 'kick' ? await checkKick(alert) : null
      if (!item?.id) { Database.markCreatorAlertChecked(alert.id); continue }
      if (!alert.last_content_id) { Database.markCreatorAlertChecked(alert.id, item.id); continue }
      if (alert.last_content_id === item.id) { Database.markCreatorAlertChecked(alert.id); continue }
      const guild = client.guilds.cache.get(alert.guild_id)
      const channel = guild?.channels.cache.get(alert.channel_id)
      if (channel?.isTextBased()) await channel.send(notificationPayload(item, alert.platform))
      Database.markCreatorAlertChecked(alert.id, item.id)
    } catch (error) {
      Database.markCreatorAlertChecked(alert.id)
      console.warn(`[Creator Alerts] ${alert.platform}:${alert.account} — ${error.message}`)
    }
  }
}

export function startCreatorAlertsChecker(client) {
  const run = () => checkCreatorAlerts(client).catch((error) => console.error('[Creator Alerts]', error))
  setTimeout(run, 20_000).unref?.()
  setInterval(run, CHECK_INTERVAL).unref?.()
}

export const __creatorAlertTestUtils = { youtubeChannelId, xmlValue, notificationPayload, creatorSlug }
