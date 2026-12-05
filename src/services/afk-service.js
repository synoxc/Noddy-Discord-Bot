import { ChannelType } from 'discord.js'
import { Database } from '../core/database.js'

const lastActive = new Map()

export function markVoiceActivity(guildId, userId) {
  lastActive.set(`${guildId}:${userId}`, Date.now())
}

export async function moveInactiveMembers(guild) {
  const settings = Database.getGuildSettings(guild.id)
  if (!settings?.afk_channel_id) return
  const afk = guild.channels.cache.get(settings.afk_channel_id)
  if (!afk || afk.type !== ChannelType.GuildVoice) return
  const delay = settings.afk_delay_ms || 300000
  for (const member of guild.members.cache.values()) {
    const channel = member.voice.channel
    if (!channel || member.user.bot || channel.id === afk.id || member.permissions.has('Administrator')) continue
    const key = `${guild.id}:${member.id}`
    if (!lastActive.has(key)) lastActive.set(key, Date.now())
    if (Date.now() - lastActive.get(key) >= delay && !member.voice.selfMute && !member.voice.serverMute) {
      await member.voice.setChannel(afk, 'AFK automático').catch(() => {})
      lastActive.set(key, Date.now())
    }
  }
}
