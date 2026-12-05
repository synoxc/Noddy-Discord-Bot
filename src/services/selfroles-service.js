import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, PermissionsBitField } from 'discord.js'
import { Database } from '../core/database.js'
import { accessLevel, botHasPermission, canBotManageMember, canBotManageRole } from '../core/permissions.js'

export const THEME_COLOR = '#8B5CF6'

export const SELFPROLE_CATEGORIES = {
  valorant_rank: {
    key: 'valorant_rank',
    label: '🏆 Rank de Valorant',
    placeholder: 'Escolhe o teu rank atual',
    maxValues: 1,
    isExclusive: true,
    options: [
      { key: 'iron', label: 'Ferro / Iron', emoji: '🟤' },
      { key: 'bronze', label: 'Bronze', emoji: '🥉' },
      { key: 'silver', label: 'Prata / Silver', emoji: '⚪' },
      { key: 'gold', label: 'Ouro / Gold', emoji: '🟡' },
      { key: 'platinum', label: 'Platina / Platinum', emoji: '🩵' },
      { key: 'diamond', label: 'Diamante / Diamond', emoji: '💎' },
      { key: 'ascendant', label: 'Ascendente / Ascendant', emoji: '🟢' },
      { key: 'immortal', label: 'Imortal / Immortal', emoji: '🔴' },
      { key: 'radiant', label: 'Radiante / Radiant', emoji: '⭐' },
    ],
  },
  regiao: {
    key: 'regiao',
    label: '🌍 Região',
    placeholder: 'Escolhe a tua região de jogo',
    maxValues: 1,
    isExclusive: true,
    options: [
      { key: 'regiao_pt', label: 'Portugal', emoji: '🇵🇹' },
      { key: 'regiao_br', label: 'Brasil', emoji: '🇧🇷' },
      { key: 'regiao_eu', label: 'Europa', emoji: '🇪🇺' },
    ],
  },
  main_role: {
    key: 'main_role',
    label: '🎯 Main Role (Valorant)',
    placeholder: 'Escolhe a tua função primária',
    maxValues: 1,
    isExclusive: true,
    options: [
      { key: 'duelista', label: 'Duelista (Jett, Reyna, Raze...)', emoji: '💥' },
      { key: 'iniciador', label: 'Iniciador (Sova, Fade, Skye...)', emoji: '🏹' },
      { key: 'controlador', label: 'Controlador (Omen, Viper, Brim...)', emoji: '🌫️' },
      { key: 'sentinela', label: 'Sentinela (Killjoy, Cypher, Sage...)', emoji: '🛡️' },
      { key: 'flex', label: 'Flex / Jogo com Todos', emoji: '🔄' },
    ],
  },
  plataforma: {
    key: 'plataforma',
    label: '💻 Plataforma',
    placeholder: 'Escolhe a tua plataforma principal',
    maxValues: 1,
    isExclusive: true,
    options: [
      { key: 'pc', label: 'PC', emoji: '💻' },
      { key: 'playstation', label: 'PlayStation', emoji: '🎮' },
      { key: 'xbox', label: 'Xbox', emoji: '🟢' },
    ],
  },
  notificacoes: {
    key: 'notificacoes',
    label: '🔔 Notificações',
    placeholder: 'Escolhe as notificações que queres receber',
    maxValues: 5,
    isExclusive: false,
    options: [
      { key: 'anuncios', label: 'Anúncios Oficiais', emoji: '📢' },
      { key: 'eventos', label: 'Eventos & Torneios', emoji: '🗓️' },
      { key: 'valorant_news', label: 'Valorant News', emoji: '📰' },
      { key: 'sorteios', label: 'Sorteios & Giveaways', emoji: '🎁' },
      { key: 'lfgping', label: 'LFG Ping (Procura de Equipa)', emoji: '🔍' },
    ],
  },
  favorite_games: {
    key: 'favorite_games',
    label: '🎮 Jogos Favoritos',
    placeholder: 'Escolhe os jogos que jogas',
    maxValues: 4,
    isExclusive: false,
    options: [
      { key: 'game_valorant', label: 'Valorant', emoji: '🎯' },
      { key: 'game_fc26', label: 'EA SPORTS FC 26', emoji: '⚽' },
      { key: 'game_fortnite', label: 'Fortnite', emoji: '🛡️' },
      { key: 'game_roblox', label: 'Roblox', emoji: '🧱' },
    ],
  },
  content_creator: {
    key: 'content_creator',
    label: '🎬 Content Creator',
    placeholder: 'Escolhe a(s) plataforma(s) onde crias conteúdo',
    maxValues: 4,
    isExclusive: false,
    options: [
      { key: 'cc_youtube', label: 'YouTube', emoji: '🎥' },
      { key: 'cc_twitch', label: 'Twitch', emoji: '📺' },
      { key: 'cc_tiktok', label: 'TikTok', emoji: '🎵' },
      { key: 'cc_kick', label: 'Kick', emoji: '👊' },
    ],
  },
}

export const SELFPROLE_KEYS = Object.freeze([
  'valorant_rank',
  'regiao',
  'main_role',
  'plataforma',
  'notificacoes',
  'favorite_games',
  'content_creator',
])

/**
 * Constrói o Embed de apresentação para o canal #cargos
 */
export function buildSelfRolesEmbed(guild) {
  const mappings = new Map(
    Database.getAllRoleMappings(guild.id).map((row) => [`${row.category}:${row.option_key}`, row.role_id])
  )

  const fields = SELFPROLE_KEYS.map((key) => {
    const category = SELFPROLE_CATEGORIES[key]
    const resolved = category.options
      .map((option) => {
        const roleId = mappings.get(`${key}:${option.key}`)
        return roleId ? `${option.emoji} ${option.label} → <@&${roleId}>` : null
      })
      .filter(Boolean)

    return {
      name: category.label,
      value: resolved.length
        ? resolved.slice(0, 5).join('\n') + (resolved.length > 5 ? `\n*(+${resolved.length - 5} outros)*` : '')
        : '*Aguardando configuração de cargos via `/roles-config`.*',
      inline: false,
    }
  })

  return new EmbedBuilder()
    .setAuthor({ name: `${guild.name.toUpperCase()}  /  PERSONALIZAÇÃO`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('Escolhe como queres jogar.')
    .setDescription(
      'Define a tua identidade, encontra jogadores com os mesmos interesses e controla as notificações que recebes. Usa os menus abaixo.'
    )
    .setColor(THEME_COLOR)
    .addFields(fields)
    .setFooter({ text: 'XPK  •  Rank e região substituem automaticamente a seleção anterior' })
    .setTimestamp()
}

/**
 * Constrói as linhas de componentes (Menus de Seleção)
 */
export function buildSelfRolesRows() {
  return SELFPROLE_KEYS.map((key) => {
    const category = SELFPROLE_CATEGORIES[key]
    const select = new StringSelectMenuBuilder()
      .setCustomId(`selfrole_${key}`)
      .setPlaceholder(category.placeholder)
      .setMinValues(1)
      .addOptions(
        category.options.map((option) => ({
          label: `${option.emoji} ${option.label}`.slice(0, 100),
          value: option.key,
          emoji: option.emoji ? { name: option.emoji } : undefined,
        }))
      )

    if (category.maxValues && category.maxValues > 1) {
      select.setMaxValues(category.maxValues)
    }

    return new ActionRowBuilder().addComponents(select)
  })
}

/**
 * Payload completo para o comando /roles-setup
 */
export function buildSelfRolesPayload(guild) {
  return { embeds: [buildSelfRolesEmbed(guild)], components: buildSelfRolesRows() }
}

/**
 * Aplica a seleção de um dropdown, com substituição automática de cargos antigos em categorias exclusivas
 */
export async function handleSelfRoleSelect(interaction) {
  const categoryKey = interaction.customId.replace('selfrole_', '')
  const category = SELFPROLE_CATEGORIES[categoryKey]
  if (!category) return

  const guild = interaction.guild
  const member = interaction.member
  const selectedValues = interaction.values
  if (!botHasPermission(guild, PermissionsBitField.Flags.ManageRoles)) {
    return interaction.reply({ content: 'O bot não tem permissão para gerir cargos nesta comunidade.', ephemeral: true })
  }
  if (!canBotManageMember(guild, member, PermissionsBitField.Flags.ManageRoles)) {
    return interaction.reply({ content: 'O cargo do bot está abaixo do teu cargo; a seleção de cargos não pode ser aplicada.', ephemeral: true })
  }

  const addedLabels = []
  const removedLabels = []
  const missingConfigs = []

  // 1. Lógica para categorias exclusivas (Rank, Região, Main Role, Plataforma)
  if (category.isExclusive) {
    const allCategoryMappings = Database.getAllRoleMappings(guild.id).filter(
      (m) => m.category === categoryKey
    )

    // Para cada cargo configurado nesta categoria que o utilizador já tem,
    // se não for o recém-selecionado, remove-o!
    for (const mapping of allCategoryMappings) {
      if (!selectedValues.includes(mapping.option_key)) {
        if (member.roles.cache.has(mapping.role_id)) {
          const removedRole = guild.roles.cache.get(mapping.role_id)
          if (!removedRole || !canBotManageRole(guild, removedRole)) {
            missingConfigs.push(category.options.find((o) => o.key === mapping.option_key)?.label || mapping.option_key)
            continue
          }
          await member.roles.remove(mapping.role_id, `Troca de self-role ${categoryKey}`).catch(() => {})
          const optLabel = category.options.find((o) => o.key === mapping.option_key)?.label || mapping.option_key
          removedLabels.push(removedRole ? removedRole.name : optLabel)
        }
      }
    }

    // Adiciona o novo cargo selecionado
    for (const value of selectedValues) {
      const mapping = Database.getRoleMapping(guild.id, categoryKey, value)
      if (!mapping) {
        const optLabel = category.options.find((o) => o.key === value)?.label || value
        missingConfigs.push(optLabel)
        continue
      }

      if (!member.roles.cache.has(mapping.role_id)) {
        const roleToAdd = guild.roles.cache.get(mapping.role_id)
        if (roleToAdd && canBotManageRole(guild, roleToAdd)) {
          await member.roles.add(roleToAdd.id, `Self-role atribuído: ${categoryKey}:${value}`).catch(() => {})
          addedLabels.push(roleToAdd.name)
        } else missingConfigs.push(category.options.find((o) => o.key === value)?.label || value)
      } else {
        const existingRole = guild.roles.cache.get(mapping.role_id)
        addedLabels.push(existingRole ? existingRole.name : value)
      }
    }
  } else {
    // 2. Lógica para categorias não exclusivas (Notificações)
    const previous = Database.getUserSelfRoles(guild.id, member.id)[categoryKey] || []
    const toAdd = selectedValues.filter((v) => !previous.includes(v))
    const toRemove = previous.filter((v) => !selectedValues.includes(v))

    for (const value of toAdd) {
      const mapping = Database.getRoleMapping(guild.id, categoryKey, value)
      if (!mapping) {
        missingConfigs.push(value)
        continue
      }
      if (!member.roles.cache.has(mapping.role_id)) {
        const roleToAdd = guild.roles.cache.get(mapping.role_id)
        if (roleToAdd && canBotManageRole(guild, roleToAdd)) {
          await member.roles.add(roleToAdd, `Self-role ${categoryKey}:${value}`).catch(() => {})
        } else {
          missingConfigs.push(category.options.find((o) => o.key === value)?.label || value)
          continue
        }
      }
      const optLabel = category.options.find((o) => o.key === value)?.label || value
      addedLabels.push(optLabel)
    }

    for (const value of toRemove) {
      const mapping = Database.getRoleMapping(guild.id, categoryKey, value)
      if (mapping && member.roles.cache.has(mapping.role_id)) {
        const roleToRemove = guild.roles.cache.get(mapping.role_id)
        if (!roleToRemove || !canBotManageRole(guild, roleToRemove)) {
          missingConfigs.push(category.options.find((o) => o.key === value)?.label || value)
          continue
        }
        await member.roles.remove(mapping.role_id, `Self-role removido ${categoryKey}:${value}`).catch(() => {})
      }
      const optLabel = category.options.find((o) => o.key === value)?.label || value
      removedLabels.push(optLabel)
    }
  }

  // Guarda estado na BD
  Database.setUserSelfRoles(guild.id, member.id, categoryKey, selectedValues)

  // Resposta efémera compacta e elegante
  const feedbackEmbed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setTitle(`🎭 ${category.label}`)

  const descParts = []
  if (addedLabels.length) {
    descParts.push(`✅ **Atribuído:** ${addedLabels.map((l) => `\`${l}\``).join(', ')}`)
  }
  if (removedLabels.length) {
    descParts.push(`🔄 **Substituído / Removido:** ${removedLabels.map((l) => `\`${l}\``).join(', ')}`)
  }
  if (missingConfigs.length) {
    descParts.push(`⚠️ *Aviso: Os seguintes cargos ainda não estão mapeados no bot: ${missingConfigs.join(', ')}.*`)
  }
  if (!descParts.length) {
    descParts.push('ℹ️ Mantiveste a tua seleção anterior.')
  }

  feedbackEmbed.setDescription(descParts.join('\n'))

  return interaction.reply({
    embeds: [feedbackEmbed],
    ephemeral: true,
  })
}

/**
 * /roles-config para Administradores configurarem o mapeamento de opções para cargos
 */
export function handleRolesConfig(interaction) {
  const level = accessLevel(interaction.member)
  if (level !== 'ADMIN' && level !== 'OWNER') {
    return interaction.reply({ content: '❌ Apenas administradores podem configurar self-roles.', ephemeral: true })
  }

  const categoryKey = interaction.options.getString('categoria')
  const optionKey = interaction.options.getString('opcao').toLowerCase()
  const role = interaction.options.getRole('cargo')
  const limpar = interaction.options.getBoolean('limpar')

  const category = SELFPROLE_CATEGORIES[categoryKey]
  if (!category) return interaction.reply({ content: '❌ Categoria inválida.', ephemeral: true })

  const validOption = category.options.find((o) => o.key === optionKey)
  if (!validOption) {
    return interaction.reply({
      content: `❌ Opção inválida para **${category.label}**.\nOpções disponíveis: ${category.options.map((o) => `\`${o.key}\``).join(', ')}`,
      ephemeral: true,
    })
  }

  if (limpar) {
    Database.clearRoleMapping(interaction.guild.id, categoryKey, optionKey)
    return interaction.reply({
      content: `🗑️ Mapeamento de **${validOption.label}** (${optionKey}) removido.`,
      ephemeral: true,
    })
  }

  if (!role) {
    return interaction.reply({ content: '❌ Indica um cargo para mapear (ou ativa a opção `limpar`).', ephemeral: true })
  }
  if (!botHasPermission(interaction.guild, PermissionsBitField.Flags.ManageRoles) || !canBotManageRole(interaction.guild, role)) {
    return interaction.reply({ content: 'O bot precisa de permissão para gerir cargos e o seu cargo tem de ficar acima do cargo a mapear.', ephemeral: true })
  }

  Database.setRoleMapping(interaction.guild.id, categoryKey, optionKey, role.id)

  const embed = new EmbedBuilder()
    .setColor('#10B981')
    .setTitle('✅ Mapeamento de Cargo Configurado')
    .setDescription(
      `**Categoria:** ${category.label}\n` +
      `**Opção:** ${validOption.emoji} ${validOption.label} (\`${optionKey}\`)\n` +
      `**Cargo Atribuído:** <@&${role.id}>`
    )

  return interaction.reply({ embeds: [embed], ephemeral: true })
}
