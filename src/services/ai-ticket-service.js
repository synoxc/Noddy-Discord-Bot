import { Database } from '../core/database.js'
import { processAiMessage } from '../ai-agent.js'

const cooldowns = new Map()
const ACTION_REQUEST = /\b(?:apaga|elimina|remove|ban|expulsa|kick|muta|silencia|cria|altera|muda|dá|atribui|executa|configura)\b.{0,80}\b(?:servidor|canal|cargo|membro|mensagem|permiss)/i

export async function maybeHandleAiTicketMessage(message) {
  if (!message?.guild || message.author?.bot || !message.content?.trim()) return false
  const ticket = Database.getTicket(message.channel.id)
  if (!ticket || ticket.closed_at) return false

  const settings = Database.getGuildSettings(message.guild.id) || {}
  if (!settings.ai_ticket_enabled) return false
  if (settings.ai_ticket_handoff !== 0 && ticket.claimed_by) return false

  const key = `${message.guild.id}:${message.channel.id}:${message.author.id}`
  const now = Date.now()
  if (now - (cooldowns.get(key) || 0) < 4_000) return false
  cooldowns.set(key, now)

  if (ACTION_REQUEST.test(message.content)) {
    await message.reply({
      content: '🔒 Neste ticket eu só posso **responder e orientar**. Não posso apagar, criar, banir, alterar permissões nem executar ações no servidor. Para isso, chama a equipa.',
      allowedMentions: { repliedUser: false },
    }).catch(() => null)
    return true
  }

  await message.channel.sendTyping().catch(() => null)
  const safePrompt = [
    'MODO DE SUPORTE EM TICKET: responde apenas com informação e orientação.',
    'Nunca executes ferramentas, ações administrativas ou alterações no Discord.',
    'Se faltarem dados ou for necessária ação humana, diz claramente para chamar a equipa.',
    `Pergunta do membro: ${message.content.slice(0, 1200)}`,
  ].join('\n')

  try {
    const reply = await processAiMessage({
      prompt: safePrompt,
      guild: message.guild,
      channel: message.channel,
      author: message.author,
      isAdmin: false,
    })
    await message.reply({
      content: `✨ **Noddy · resposta automática**\n${String(reply || 'Não consegui responder agora. Chama a equipa neste ticket.').slice(0, 1800)}\n\n-# Posso orientar, mas nunca altero o servidor a partir de um ticket.`,
      allowedMentions: { repliedUser: false },
    })
    return true
  } catch (error) {
    console.error('[AI Ticket] Falha ao responder:', error.message)
    await message.reply({ content: 'Não consegui responder automaticamente. A equipa pode continuar o atendimento por aqui.', allowedMentions: { repliedUser: false } }).catch(() => null)
    return true
  }
}

export const __aiTicketTestUtils = { ACTION_REQUEST }
