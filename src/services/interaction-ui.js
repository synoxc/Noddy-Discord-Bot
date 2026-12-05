import { AttachmentBuilder, EmbedBuilder, MessageFlags } from 'discord.js'
import { renderVisualResponse } from './visual-renderer.js'
import { Database } from '../core/database.js'

const BRAND_COLOR = '#2563EB'
const SUCCESS_COLOR = '#10B981'
const WARNING_COLOR = '#F59E0B'
const ERROR_COLOR = '#EF4444'
const INSTALLED = Symbol.for('nodi.interactionUiInstalled')

function buildResponseCard(content, interaction, options) {
  const clean = String(content).trim()
  const failed = /^(?:❌|🚫|⛔|🔒)/u.test(clean) || /^(?:não consegui|não foi possível|erro:|sem permissão|precisas de|apenas membros)/iu.test(clean)
  const warning = !failed && (/^(?:⚠️|⏳)/u.test(clean) || /^(?:nada foi|ainda não|não há)/iu.test(clean))
  const success = !failed && !warning && /^(?:✅|✨|🎉|🧹|🎵|🏆|🎫)/u.test(clean)
  const color = failed ? ERROR_COLOR : warning ? WARNING_COLOR : success ? SUCCESS_COLOR : BRAND_COLOR
  const title = failed ? 'Não foi possível concluir' : warning ? 'Atenção' : success ? 'Concluído' : 'Resposta do Nodi'
  const guildName = interaction.guild?.name
  const privateReply = options.ephemeral ?? interaction.ephemeral
  const description = clean.length > 4000 ? `${clean.slice(0, 3990)}…` : clean
  return new EmbedBuilder()
    .setColor(color)
    .setAuthor({
      name: guildName ? `NODI  /  ${guildName}` : 'NODI  /  DISCORD OS',
      iconURL: interaction.client?.user?.displayAvatarURL?.() || undefined,
    })
    .setTitle(title)
    .setDescription(description || 'Ação processada.')
    .setFooter({ text: privateReply ? 'Visível apenas para ti · alternativa textual incluída' : `${guildName || 'Discord'}  •  Nodi` })
    .setTimestamp()
}

function flagsValue(flags) {
  if (typeof flags === 'number') return flags
  if (typeof flags?.bitfield === 'number') return flags.bitfield
  return Number(flags || 0)
}

function isComponentsV2(payload) {
  if (!payload || typeof payload !== 'object') return false
  return Boolean(flagsValue(payload.flags) & MessageFlags.IsComponentsV2)
}

function componentJson(component) {
  return typeof component?.toJSON === 'function' ? component.toJSON() : component
}

function embedJson(embed) {
  return typeof embed?.toJSON === 'function' ? embed.toJSON() : embed
}

function compactText(value, limit = 900) {
  const clean = String(value || '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

function accessibleSummary(payload, visual) {
  const first = embedJson(payload.embeds?.[0]) || {}
  const title = compactText(first.title || '', 120)
  const body = compactText(payload.content || first.description || visual?.altText || 'Interface do Nodi atualizada.', 700)
  const fields = (first.fields || []).slice(0, 4)
    .map((field) => `**${compactText(field.name, 80)}:** ${compactText(field.value, 180)}`)
    .join('\n')
  const sections = [title ? `**${title}**` : '', body, fields].filter(Boolean)
  return compactText(sections.join('\n'), 1_300)
}

/**
 * Components V2 lets Discord draw one native card around the generated image,
 * accessible text and every action row. The PNG remains non-clickable (Discord
 * limitation), but the buttons and menus now visually belong to the same card.
 */
function unifiedComponentsPayload(payload, visual, interaction) {
  const fileName = visual.name
  const actionRows = (payload.components || [])
    .map(componentJson)
    .filter((component) => component?.type === 1)
  const summary = accessibleSummary(payload, visual)
  const originalFlags = flagsValue(payload.flags)
  const isPrivate = payload.ephemeral === true || Boolean(originalFlags & MessageFlags.Ephemeral) || interaction.ephemeral === true
  const flags = originalFlags | MessageFlags.IsComponentsV2 | (isPrivate ? MessageFlags.Ephemeral : 0)
  const containerChildren = [
    {
      type: 12,
      items: [{ media: { url: `attachment://${fileName}` }, description: visual.altText }],
    },
    ...(actionRows.length ? [{ type: 14, divider: true, spacing: 1 }, ...actionRows] : []),
    { type: 10, content: `-# ${summary.replace(/\n/g, '\n-# ')}` },
  ]

  // Files produced by commands (exports/transcripts) stay downloadable inside
  // the same container instead of appearing as unrelated loose attachments.
  for (const file of payload.files || []) {
    const name = file?.name || file?.attachment?.name
    if (name && !String(name).startsWith('nodi-')) {
      containerChildren.push({ type: 13, file: { url: `attachment://${name}` } })
    }
  }

  const out = {
    ...payload,
    flags,
    files: [...(payload.files || []), new AttachmentBuilder(visual.buffer, {
      name: fileName,
      description: visual.altText,
    })],
    components: [{
      type: 17,
      accent_color: Number.parseInt(BRAND_COLOR.slice(1), 16),
      components: containerChildren,
    }],
  }
  delete out.content
  delete out.embeds
  delete out.ephemeral
  return out
}

function styleTextResponse(payload, interaction) {
  if (typeof payload === 'string') return { embeds: [buildResponseCard(payload, interaction, {})] }
  if (!payload || typeof payload !== 'object' || isComponentsV2(payload)) return payload
  if (Array.isArray(payload.embeds) && payload.embeds.length) {
    const guildName = interaction.guild?.name
    const embeds = payload.embeds.map((raw) => {
      const data = embedJson(raw)
      const embed = new EmbedBuilder(data)
      if (!data.author) {
        embed.setAuthor({
          name: guildName ? `NODI  /  ${guildName}` : 'NODI  /  DISCORD OS',
          iconURL: interaction.client?.user?.displayAvatarURL?.() || undefined,
        })
      }
      if (!data.footer) embed.setFooter({ text: `${guildName || 'Discord'}  •  Nodi · alternativa textual` })
      if (data.color == null) embed.setColor(BRAND_COLOR)
      return embed
    })
    const out = { ...payload, embeds }
    if (Array.isArray(out.components) && out.components.length === 0) delete out.components
    return out
  }
  if (typeof payload.content !== 'string') return payload
  if (payload.content.length > 4000) return payload

  const styled = { ...payload, embeds: [buildResponseCard(payload.content, interaction, payload)] }
  delete styled.content
  if (Array.isArray(styled.components) && styled.components.length === 0) delete styled.components
  return styled
}

async function enhanceResponse(payload, interaction, method = 'reply') {
  const styled = styleTextResponse(payload, interaction)
  if (!styled || isComponentsV2(styled)) return styled
  if ((styled.files || []).some((file) => String(file?.name || file?.attachment?.name || '').startsWith('nodi-'))) return styled
  const guildSettings = interaction.guild?.id ? Database.getGuildSettings(interaction.guild.id) : null
  if (guildSettings?.visual_ui_enabled === 0) return styled
  try {
    const budget = ['reply', 'update'].includes(method)
      ? Math.max(900, Number(process.env.VISUAL_UI_RESPONSE_BUDGET_MS) || 2200)
      : Math.max(1500, Number(process.env.VISUAL_UI_RENDER_TIMEOUT_MS) || 5000)
    const visual = await Promise.race([
      renderVisualResponse(interaction, styled),
      new Promise((resolve) => setTimeout(() => resolve(null), budget)),
    ])
    if (!visual) return styled
    return unifiedComponentsPayload(styled, visual, interaction)
  } catch (error) {
    console.warn(`[Visual UI] ${interaction.commandName || interaction.customId || 'interação'} manteve o fallback textual: ${error.message}`)
    return styled
  }
}

/**
 * Applies Nodi's global visual design to every slash-command, button and modal
 * response while keeping the original text as an accessible fallback.
 */
export function installNodiInteractionUI(interaction) {
  if (interaction[INSTALLED]) return
  Object.defineProperty(interaction, INSTALLED, { value: true })
  for (const method of ['reply', 'editReply', 'followUp', 'update']) {
    if (typeof interaction[method] !== 'function') continue
    const original = interaction[method].bind(interaction)
    interaction[method] = async (payload) => original(await enhanceResponse(payload, interaction, method))
  }
}

export const __interactionUiTestUtils = {
  buildResponseCard,
  isComponentsV2,
  styleTextResponse,
  enhanceResponse,
  unifiedComponentsPayload,
}
