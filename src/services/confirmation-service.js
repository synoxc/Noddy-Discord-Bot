import crypto from 'node:crypto'
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js'
import { Database } from '../core/database.js'

export function createConfirmation({ guildId, actorId, kind, payload, title, description }) {
  const id = crypto.randomUUID()
  Database.createPendingAction({ id, guildId, actorId, kind, payload, expiresAt: Date.now() + 120000 })
  const destructive = kind === 'resetBlueprint' || kind === 'resetRoles' || payload?.destructive === true
  return {
    embeds: [new EmbedBuilder()
      .setColor(destructive ? '#EF4444' : '#8B5CF6')
      .setAuthor({ name: destructive ? 'NODY  /  AÇÃO DESTRUTIVA' : 'NODY  /  PRÉ-VISUALIZAÇÃO' })
      .setTitle(title)
      .setDescription(description)
      .setFooter({ text: 'A confirmação expira em 2 minutos' })
      .setTimestamp()],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`confirm:${id}`).setLabel(destructive ? 'Confirmar reset' : 'Aplicar alterações').setStyle(destructive ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`cancel:${id}`).setLabel('Manter como está').setStyle(ButtonStyle.Secondary),
    )],
  }
}

export function takeConfirmation(id, actorId) {
  return Database.takePendingAction(id, actorId)
}
