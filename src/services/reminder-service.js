import crypto from 'node:crypto'
import { EmbedBuilder } from 'discord.js'
import { Database } from '../core/database.js'

let timer = null

function reminderId() {
  return `rem_${crypto.randomBytes(5).toString('hex')}`
}

export function createReminderPayload(interaction) {
  const minutes = interaction.options.getInteger('minutos', true)
  const message = interaction.options.getString('mensagem', true).trim().slice(0, 500)
  const dueAt = Date.now() + minutes * 60_000
  const reminder = Database.createReminder({
    id: reminderId(), guildId: interaction.guild.id, channelId: interaction.channel.id,
    userId: interaction.user.id, message, dueAt,
  })
  return {
    embeds: [new EmbedBuilder().setColor('#38BDF8').setTitle('Lembrete preparado')
      .setDescription(`Vou avisar-te <t:${Math.floor(dueAt / 1000)}:R> neste canal.`)
      .addFields({ name: 'LEMBRETE', value: message }, { name: 'ID', value: `\`${reminder.id}\`` })],
    ephemeral: true,
  }
}

export function listRemindersPayload(interaction) {
  const reminders = Database.listUserReminders(interaction.guild.id, interaction.user.id)
  const description = reminders.length
    ? reminders.map((item, index) => `**${index + 1}.** <t:${Math.floor(item.due_at / 1000)}:R> · ${item.message}`).join('\n')
    : 'Não tens lembretes pendentes neste servidor.'
  return { embeds: [new EmbedBuilder().setColor('#2563EB').setTitle('Os teus lembretes').setDescription(description)], ephemeral: true }
}

async function deliverDueReminders(client) {
  for (const reminder of Database.listDueReminders()) {
    let delivered = false
    try {
      const guild = client.guilds.cache.get(reminder.guild_id)
      const channel = guild?.channels.cache.get(reminder.channel_id)
      if (channel?.isTextBased() && typeof channel.send === 'function') {
        await channel.send({
          content: `<@${reminder.user_id}>`,
          allowedMentions: { users: [reminder.user_id] },
          embeds: [new EmbedBuilder().setColor('#FFD43B').setTitle('⏰ O Noddy lembrou-se')
            .setDescription(reminder.message).setFooter({ text: 'Criado por ti através de /utilidade lembrar' })],
        })
        delivered = true
      } else {
        // O destino deixou de existir; fecha o lembrete para não criar um ciclo
        // infinito de tentativas num canal eliminado.
        delivered = true
      }
    } catch (error) {
      console.warn(`[Reminders] Falha ao entregar ${reminder.id}: ${error.message}`)
    } finally {
      if (delivered) Database.markReminderSent(reminder.id)
    }
  }
}

export function startReminderScheduler(client) {
  if (timer) return timer
  deliverDueReminders(client).catch(() => {})
  timer = setInterval(() => deliverDueReminders(client).catch(() => {}), 15_000)
  timer.unref?.()
  return timer
}

export function stopReminderScheduler() {
  if (timer) clearInterval(timer)
  timer = null
}
