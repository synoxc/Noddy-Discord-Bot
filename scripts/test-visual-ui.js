import assert from 'node:assert/strict'
import sharp from 'sharp'
import { MessageFlags } from 'discord.js'
import { buildNodiAppPayload } from '../src/services/nodi-app-service.js'
import { __interactionUiTestUtils } from '../src/services/interaction-ui.js'
import { __visualTestUtils, closeVisualRenderer, getVisualContext, renderVisualResponse, visualRendererStats } from '../src/services/visual-renderer.js'

const interaction = {
  commandName: 'perfil',
  customId: null,
  isChatInputCommand: () => true,
  isButton: () => false,
  options: { getSubcommand: () => 'ver' },
  user: { username: 'Tester', displayName: 'Tester', displayAvatarURL: () => '' },
  guild: { name: 'Nodi Test Lab', memberCount: 321, iconURL: () => '' },
  channel: { name: 'geral' },
}

try {
  assert.equal(__visualTestUtils.escapeHtml('<script>'), '&lt;script&gt;')
  assert.equal(__visualTestUtils.plainText('**Olá** <#123>'), 'Olá canal')
  assert.equal(__visualTestUtils.progressFromText('720 de 1000 XP'), 72)
  assert.equal(__visualTestUtils.progressFromText('24 horas e 2 vencedores'), null)
  assert.equal(getVisualContext(interaction, { content: '❌ Sem permissão.' }).mascot, 'angry')

  const payload = { content: '✅ Nível 12 · 840 de 1000 XP' }
  const first = await renderVisualResponse(interaction, payload)
  const second = await renderVisualResponse(interaction, payload)
  const metadata = await sharp(first.buffer).metadata()
  assert.equal(metadata.width, 1200)
  assert.equal(metadata.height, 675)
  assert.ok(first.buffer.length > 20_000)
  assert.equal(second.cacheHit, true)

  const app = await buildNodiAppPayload(interaction, 'comunidade', { ephemeral: true })
  assert.ok(app.flags & MessageFlags.IsComponentsV2)
  assert.ok(app.flags & MessageFlags.Ephemeral)
  assert.equal(app.components[0].type, 17)
  assert.ok(app.components[0].components.some((component) => component.type === 12))
  assert.ok(app.files.length === 1)
  const appButtons = app.components[0].components
    .filter((component) => component.type === 1)
    .flatMap((row) => row.components || [])
  assert.ok(appButtons.length >= 10)
  assert.ok(appButtons.every((button) => !button.emoji?.name || /\p{Extended_Pictographic}/u.test(button.emoji.name)), 'Todos os botões usam emoji Unicode aceite pelo Discord')
  const unified = __interactionUiTestUtils.unifiedComponentsPayload({
    embeds: [{ title: 'Giveaway', description: 'Centro de controlo' }],
    components: [{ type: 1, components: [{ type: 2, style: 1, custom_id: 'create', label: 'Criar' }] }],
    ephemeral: true,
  }, first, interaction)
  assert.ok(unified.flags & MessageFlags.IsComponentsV2)
  assert.ok(unified.flags & MessageFlags.Ephemeral)
  assert.equal(unified.components.length, 1)
  assert.equal(unified.components[0].type, 17)
  assert.ok(unified.components[0].components.some((component) => component.type === 12))
  assert.ok(unified.components[0].components.some((component) => component.type === 1))
  assert.equal(unified.embeds, undefined)
  assert.equal(unified.content, undefined)
  assert.ok(visualRendererStats().cacheEntries >= 2)
  console.log('✅ Visual UI: PNG, cache, acessibilidade e Components V2 validados.')
} finally {
  await closeVisualRenderer()
}
