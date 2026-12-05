import { PermissionsBitField } from 'discord.js'

// Mínimo visível no Discord. Cada handler mantém a verificação de runtime como segunda barreira.
export const COMMAND_PERMISSION_MATRIX = Object.freeze({
  'limpar': 'Administrator',
  'server-blueprint': 'Administrator',
  'server-control': 'Administrator',
  'server-audit': 'Administrator',
  'server-bans': 'Administrator',
  'server-invites': 'Administrator',
  'server-lockdown': 'Administrator',
  'server-undo-last': 'Administrator',
  'server-reset': 'Administrator',
  'server-reset-roles': 'Administrator',
  'server-export': 'Administrator',
  'server-import': 'Administrator',
  'giveaway': 'Administrator',
  'giveaway-end': 'Administrator',
  'ia-canal': 'Administrator',
  'afk-settings': 'Administrator',
  'roles-setup': 'Administrator',
  'roles-config': 'Administrator',
  'tickets-setup': 'Administrator',
  'paineis-atualizar': 'Administrator',
  'levelroles-config': 'Administrator',
  'achievements-create': 'Administrator',
  'patchnotes-setup': 'Administrator',
  'mevent': 'Administrator',
  'mhistory': 'Administrator',
  'mforget': 'Administrator',
  'staff-setup': 'Administrator',
  'evento-create': 'Administrator',
  'cc-anuncio': 'Administrator',
  'parcerias-setup': 'Administrator',
  'parcerias-rever': 'Administrator',
  'voice-retention': 'Administrator',
})

export function applyCommandPermissionDefaults(commands) {
  for (const command of commands) {
    const flagName = COMMAND_PERMISSION_MATRIX[command.name]
    if (flagName) command.setDefaultMemberPermissions(PermissionsBitField.Flags[flagName])
  }
  return commands
}
