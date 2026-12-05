import { ChannelType } from 'discord.js'

function mostFrequent(values, fallback = '') {
  const counts = new Map()
  for (const value of values.filter(Boolean)) counts.set(value, (counts.get(value) || 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || fallback
}

export function analyzeServer(guild) {
  const channels = [...guild.channels.cache.values()]
  const categories = channels.filter((channel) => channel.type === ChannelType.GuildCategory)
  const text = channels.filter((channel) => channel.type === ChannelType.GuildText)
  const voice = channels.filter((channel) => channel.isVoiceBased())
  const separator = mostFrequent(channels.map((channel) => channel.name.includes('・') ? '・' : channel.name.includes('-') ? '-' : ''))
  const emojiPrefix = channels.filter((channel) => /^[^\w\s]/u.test(channel.name)).length / Math.max(channels.length, 1) > 0.4
  return {
    guild: { id: guild.id, name: guild.name, description: guild.description, memberCount: guild.memberCount },
    counts: { categories: categories.length, text: text.length, voice: voice.length, roles: guild.roles.cache.size },
    style: { separator, emojiPrefix, categoryUppercase: categories.filter((channel) => channel.name === channel.name.toUpperCase()).length > categories.length / 2 },
    categories: categories.map((category) => ({ id: category.id, name: category.name, channels: channels.filter((channel) => channel.parentId === category.id).map((channel) => ({ id: channel.id, name: channel.name, type: ChannelType[channel.type] })) })),
  }
}
