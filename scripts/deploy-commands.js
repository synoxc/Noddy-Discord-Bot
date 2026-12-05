import dotenv from 'dotenv'
import { REST, Routes } from 'discord.js'
import { commands, operationalCommandNames } from '../src/commands.js'

dotenv.config()

const token = process.env.DISCORD_TOKEN?.trim()
const clientId = process.env.CLIENT_ID?.trim()
const guildId = process.env.GUILD_ID?.trim()

if (!token || !clientId || !guildId) {
  console.error('Define DISCORD_TOKEN, CLIENT_ID e GUILD_ID antes de publicar os comandos.')
  process.exit(1)
}

const names = commands.map((command) => command.name)
if (new Set(names).size !== names.length) throw new Error('Há nomes de comandos duplicados.')
if (names.length !== operationalCommandNames.size || names.some((name) => !operationalCommandNames.has(name))) {
  throw new Error('O catálogo e o conjunto de comandos publicados não coincidem.')
}

const rest = new REST({ version: '10' }).setToken(token)
await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
  body: commands.map((command) => command.toJSON()),
})
console.log(`Publicado o catálogo de ${commands.length} comandos na guild configurada.`)
