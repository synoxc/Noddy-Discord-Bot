import { PermissionsBitField, SlashCommandBuilder, SlashCommandSubcommandBuilder } from 'discord.js'

// Discord only supports default permissions at the root command level. Keep the
// declarations below as product metadata; runtime permissions remain enforced by
// the route matrix in index.js.
if (!SlashCommandSubcommandBuilder.prototype.setDefaultMemberPermissions) {
  Object.defineProperty(SlashCommandSubcommandBuilder.prototype, 'setDefaultMemberPermissions', {
    value() { return this },
  })
}

const admin = PermissionsBitField.Flags.Administrator
const manageGuild = PermissionsBitField.Flags.ManageGuild
const manageMessages = PermissionsBitField.Flags.ManageMessages
const manageChannels = PermissionsBitField.Flags.ManageChannels
const manageRoles = PermissionsBitField.Flags.ManageRoles
const moderate = PermissionsBitField.Flags.ModerateMembers

const gameChoices = [
  { name: '🎯 Valorant', value: 'Valorant' }, { name: '⚽ EA SPORTS FC', value: 'FC 26' },
  { name: '🔥 Fortnite', value: 'Fortnite' }, { name: '🧱 Roblox', value: 'Roblox' },
]
const durationChoices = ['1h', '6h', '12h', '1d', '2d', '3d', '7d'].map((value) => ({ name: ({ '1h': '1 hora', '6h': '6 horas', '12h': '12 horas', '1d': '1 dia', '2d': '2 dias', '3d': '3 dias', '7d': '7 dias' })[value], value }))

/** The only slash commands published to Discord. Every action lives below a clear intent. */
export const commands = [
  new SlashCommandBuilder().setName('noddy').setDescription('Abre a aplicação interativa do Noddy neste servidor'),

  new SlashCommandBuilder().setName('perfil').setDescription('O teu progresso e identidade na comunidade')
    .addSubcommand((s) => s.setName('ver').setDescription('Vê o nível, XP e atividade').addUserOption((o) => o.setName('membro').setDescription('Membro a consultar')))
    .addSubcommand((s) => s.setName('ranking').setDescription('Vê quem está no topo da comunidade'))
    .addSubcommand((s) => s.setName('conquistas').setDescription('Vê as conquistas de um membro').addUserOption((o) => o.setName('membro').setDescription('Membro a consultar')))
    .addSubcommand((s) => s.setName('catalogo').setDescription('Explora as conquistas disponíveis')),

  new SlashCommandBuilder().setName('comunidade').setDescription('Eventos, equipas, jogos e sorteios')
    .addSubcommand((s) => s.setName('equipa').setDescription('Encontra uma equipa para jogar').addStringOption((o) => o.setName('jogo').setDescription('Jogo').setRequired(true).addChoices(...gameChoices)))
    .addSubcommand((s) => s.setName('enquete').setDescription('Cria uma votação interativa').addStringOption((o) => o.setName('pergunta').setDescription('Pergunta da votação').setRequired(true)).addStringOption((o) => o.setName('opcao-1').setDescription('Primeira opção').setRequired(true)).addStringOption((o) => o.setName('opcao-2').setDescription('Segunda opção').setRequired(true)).addStringOption((o) => o.setName('opcao-3').setDescription('Terceira opção')).addStringOption((o) => o.setName('opcao-4').setDescription('Quarta opção')))
    .addSubcommand((s) => s.setName('sugerir').setDescription('Publica uma sugestão para a comunidade votar').addStringOption((o) => o.setName('sugestao').setDescription('A tua sugestão').setRequired(true)))
    .addSubcommand((s) => s.setName('sorteio').setDescription('Abre o centro de controlo de giveaways').setDefaultMemberPermissions(manageGuild))
    .addSubcommand((s) => s.setName('sorteios').setDescription('Consulta os sorteios deste servidor'))
    .addSubcommand((s) => s.setName('encerrar-sorteio').setDescription('Encerra um sorteio após confirmação').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('id').setDescription('ID do sorteio').setRequired(true)).addBooleanOption((o) => o.setName('confirmar').setDescription('Confirmar encerramento').setRequired(true)))
    .addSubcommand((s) => s.setName('jogos-gratis').setDescription('Descobre ofertas gratuitas atuais'))
    .addSubcommand((s) => s.setName('criar-evento').setDescription('Cria um evento com preview').setDefaultMemberPermissions(manageGuild).addStringOption((o) => o.setName('jogo').setDescription('Jogo').setRequired(true).addChoices(...gameChoices)).addStringOption((o) => o.setName('nome').setDescription('Nome do evento').setRequired(true)).addStringOption((o) => o.setName('data').setDescription('Data e hora')).addStringOption((o) => o.setName('premios').setDescription('Prémios')).addIntegerOption((o) => o.setName('vagas').setDescription('Máximo de participantes').setMinValue(1).setMaxValue(256)).addStringOption((o) => o.setName('descricao').setDescription('Regras ou descrição')).addChannelOption((o) => o.setName('canal').setDescription('Canal onde publicar')))
    .addSubcommand((s) => s.setName('divulgar-criador').setDescription('Publica conteúdo aprovado de um criador').setDefaultMemberPermissions(manageGuild).addStringOption((o) => o.setName('plataforma').setDescription('Plataforma').setRequired(true).addChoices({ name: 'YouTube', value: 'YouTube' }, { name: 'Twitch', value: 'Twitch' }, { name: 'TikTok', value: 'TikTok' }, { name: 'Kick', value: 'Kick' })).addStringOption((o) => o.setName('titulo').setDescription('Título').setRequired(true)).addStringOption((o) => o.setName('descricao').setDescription('Descrição').setRequired(true))),

  new SlashCommandBuilder().setName('suporte').setDescription('Ajuda, tickets e parcerias')
    .addSubcommand((s) => s.setName('abrir').setDescription('Abre um pedido privado à equipa'))
    .addSubcommand((s) => s.setName('publicar-painel').setDescription('Publica o painel de tickets neste canal').setDefaultMemberPermissions(manageChannels))
    .addSubcommand((s) => s.setName('parcerias').setDescription('Publica o painel de propostas de parceria').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('rever-parcerias').setDescription('Mostra propostas pendentes à staff').setDefaultMemberPermissions(manageGuild)),

  new SlashCommandBuilder().setName('moderar').setDescription('Ferramentas de segurança e histórico')
    .addSubcommand((s) => s.setName('limpar').setDescription('Remove mensagens após confirmação').setDefaultMemberPermissions(manageMessages).addIntegerOption((o) => o.setName('quantidade').setDescription('Mensagens (1–100)').setRequired(true).setMinValue(1).setMaxValue(100)).addBooleanOption((o) => o.setName('confirmar').setDescription('Confirmar remoção').setRequired(true)))
    .addSubcommand((s) => s.setName('advertir').setDescription('Adverte um membro e regista a ocorrência').setDefaultMemberPermissions(moderate).addUserOption((o) => o.setName('membro').setDescription('Membro a advertir').setRequired(true)).addStringOption((o) => o.setName('motivo').setDescription('Motivo da advertência').setRequired(true).setMaxLength(500)))
    .addSubcommand((s) => s.setName('timeout').setDescription('Impede temporariamente um membro de interagir').setDefaultMemberPermissions(moderate).addUserOption((o) => o.setName('membro').setDescription('Membro a colocar em timeout').setRequired(true)).addIntegerOption((o) => o.setName('minutos').setDescription('Duração entre 1 minuto e 28 dias').setRequired(true).setMinValue(1).setMaxValue(40320)).addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(500)))
    .addSubcommand((s) => s.setName('expulsar').setDescription('Expulsa um membro do servidor').setDefaultMemberPermissions(PermissionsBitField.Flags.KickMembers).addUserOption((o) => o.setName('membro').setDescription('Membro a expulsar').setRequired(true)).addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(500)))
    .addSubcommand((s) => s.setName('banir').setDescription('Bane um membro com verificação de hierarquia').setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers).addUserOption((o) => o.setName('membro').setDescription('Membro a banir').setRequired(true)).addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(500)).addIntegerOption((o) => o.setName('apagar-dias').setDescription('Dias de mensagens a apagar (0–7)').setMinValue(0).setMaxValue(7)))
    .addSubcommand((s) => s.setName('desbanir').setDescription('Remove o banimento de um utilizador').setDefaultMemberPermissions(PermissionsBitField.Flags.BanMembers).addStringOption((o) => o.setName('id').setDescription('ID do utilizador').setRequired(true).setMinLength(17).setMaxLength(20)).addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(500)))
    .addSubcommand((s) => s.setName('registar').setDescription('Regista uma ocorrência de moderação').setDefaultMemberPermissions(moderate).addUserOption((o) => o.setName('user').setDescription('Membro').setRequired(true)).addStringOption((o) => o.setName('tipo').setDescription('Tipo').setRequired(true).addChoices({ name: 'Spam', value: 'spam' }, { name: 'Toxicidade', value: 'toxicity' }, { name: 'Assédio', value: 'harassment' }, { name: 'Batota', value: 'cheating' }, { name: 'Outro', value: 'other' })).addStringOption((o) => o.setName('resumo').setDescription('Resumo').setRequired(true)).addStringOption((o) => o.setName('acao').setDescription('Ação tomada')).addNumberOption((o) => o.setName('confianca').setDescription('Confiança (0–1)').setMinValue(0).setMaxValue(1)))
    .addSubcommand((s) => s.setName('historico').setDescription('Consulta o histórico de um membro').setDefaultMemberPermissions(moderate).addUserOption((o) => o.setName('user').setDescription('Membro').setRequired(true)))
    .addSubcommand((s) => s.setName('apagar-historico').setDescription('Apaga histórico após confirmação').setDefaultMemberPermissions(admin).addUserOption((o) => o.setName('user').setDescription('Membro').setRequired(true)).addBooleanOption((o) => o.setName('confirmar').setDescription('Confirmar eliminação').setRequired(true)).addStringOption((o) => o.setName('motivo').setDescription('Motivo'))),

  new SlashCommandBuilder().setName('configurar').setDescription('Configura os módulos do servidor')
    .addSubcommand((s) => s.setName('cargos').setDescription('Publica menus de auto-cargos').setDefaultMemberPermissions(manageRoles))
    .addSubcommand((s) => s.setName('mapear-cargo').setDescription('Liga uma opção a um cargo').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('categoria').setDescription('Menu').setRequired(true).addChoices({ name: 'Rank Valorant', value: 'valorant_rank' }, { name: 'Região', value: 'regiao' }, { name: 'Função Valorant', value: 'main_role' }, { name: 'Plataforma', value: 'plataforma' }, { name: 'Notificações', value: 'notificacoes' }, { name: 'Jogos', value: 'favorite_games' }, { name: 'Criadores', value: 'content_creator' })).addStringOption((o) => o.setName('opcao').setDescription('Opção').setRequired(true)).addRoleOption((o) => o.setName('cargo').setDescription('Cargo')).addBooleanOption((o) => o.setName('limpar').setDescription('Remover mapeamento')))
    .addSubcommand((s) => s.setName('recompensa-xp').setDescription('Define cargo por nível').setDefaultMemberPermissions(manageRoles).addIntegerOption((o) => o.setName('nivel').setDescription('Nível').setRequired(true).setMinValue(1).setMaxValue(500)).addRoleOption((o) => o.setName('cargo').setDescription('Cargo')).addBooleanOption((o) => o.setName('limpar').setDescription('Remover recompensa')))
    .addSubcommand((s) => s.setName('conquista').setDescription('Cria uma conquista').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('nome').setDescription('Nome').setRequired(true)).addStringOption((o) => o.setName('gatilho').setDescription('Atividade').setRequired(true).addChoices({ name: 'Nível', value: 'xp_level' }, { name: 'Mensagens', value: 'messages_total' }, { name: 'Voz', value: 'voice_seconds_total' }, { name: 'GIFs', value: 'gifs_sent' }, { name: 'LFG', value: 'lfg_created' }, { name: 'Tickets', value: 'tickets_opened' })).addIntegerOption((o) => o.setName('valor').setDescription('Objetivo').setRequired(true).setMinValue(1)).addStringOption((o) => o.setName('descricao').setDescription('Descrição')).addStringOption((o) => o.setName('raridade').setDescription('Raridade').addChoices({ name: 'Comum', value: 'comum' }, { name: 'Raro', value: 'raro' }, { name: 'Épico', value: 'epico' }, { name: 'Lendário', value: 'lendario' })))
    .addSubcommand((s) => s.setName('afk').setDescription('Define canal e tempo AFK').setDefaultMemberPermissions(manageChannels).addChannelOption((o) => o.setName('canal').setDescription('Canal AFK').setRequired(true)).addIntegerOption((o) => o.setName('minutos').setDescription('Minutos').setRequired(true).setMinValue(1).setMaxValue(60)))
    .addSubcommand((s) => s.setName('atualizar-paineis').setDescription('Atualiza o painel deste canal').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('atualizacoes').setDescription('Define canal de patch notes').setDefaultMemberPermissions(manageGuild).addChannelOption((o) => o.setName('canal').setDescription('Canal de texto').setRequired(true)))
    .addSubcommand((s) => s.setName('respostas-ia').setDescription('Define canal de respostas de IA').setDefaultMemberPermissions(admin).addChannelOption((o) => o.setName('canal').setDescription('Canal de texto').setRequired(true)))
    .addSubcommand((s) => s.setName('retencao-voz').setDescription('Define retenção de transcrições').setDefaultMemberPermissions(admin).addIntegerOption((o) => o.setName('dias').setDescription('Dias; 0 desativa').setRequired(true).setMinValue(0).setMaxValue(365))),

  new SlashCommandBuilder().setName('audio').setDescription('Música, voz e privacidade')
    .addSubcommand((s) => s.setName('tocar').setDescription('Toca áudio na tua chamada').addStringOption((o) => o.setName('url').setDescription('Link direto de áudio').setRequired(true)))
    .addSubcommand((s) => s.setName('saltar').setDescription('Salta a faixa atual'))
    .addSubcommand((s) => s.setName('pausar').setDescription('Coloca a música atual em pausa'))
    .addSubcommand((s) => s.setName('continuar').setDescription('Retoma a música em pausa'))
    .addSubcommand((s) => s.setName('fila').setDescription('Mostra a fila de reprodução'))
    .addSubcommand((s) => s.setName('parar').setDescription('Para a música e limpa a fila'))
    .addSubcommand((s) => s.setName('entrar').setDescription('Entra na tua chamada'))
    .addSubcommand((s) => s.setName('sair').setDescription('Sai da chamada'))
    .addSubcommand((s) => s.setName('consentimento-voz').setDescription('Gere consentimento de transcrição de voz').addBooleanOption((o) => o.setName('autorizar').setDescription('Autorizar').setRequired(true)))
    .addSubcommand((s) => s.setName('consentimento-audio').setDescription('Gere consentimento de anexos de áudio').addBooleanOption((o) => o.setName('autorizar').setDescription('Autorizar').setRequired(true)))
    .addSubcommand((s) => s.setName('apagar-os-meus-dados').setDescription('Apaga as tuas transcrições').addBooleanOption((o) => o.setName('confirmar').setDescription('Confirmar eliminação').setRequired(true))),

  new SlashCommandBuilder().setName('utilidade').setDescription('Informação e ferramentas rápidas do servidor')
    .addSubcommand((s) => s.setName('servidor').setDescription('Mostra informação detalhada do servidor'))
    .addSubcommand((s) => s.setName('membro').setDescription('Mostra informação sobre um membro').addUserOption((o) => o.setName('membro').setDescription('Membro a consultar')))
    .addSubcommand((s) => s.setName('avatar').setDescription('Mostra o avatar de um membro').addUserOption((o) => o.setName('membro').setDescription('Membro a consultar')))
    .addSubcommand((s) => s.setName('canal').setDescription('Mostra informação sobre um canal').addChannelOption((o) => o.setName('canal').setDescription('Canal a consultar')))
    .addSubcommand((s) => s.setName('cargo').setDescription('Mostra informação sobre um cargo').addRoleOption((o) => o.setName('cargo').setDescription('Cargo a consultar').setRequired(true)))
    .addSubcommand((s) => s.setName('permissoes').setDescription('Consulta as permissões de um membro').addUserOption((o) => o.setName('membro').setDescription('Membro a consultar')))
    .addSubcommand((s) => s.setName('escolher').setDescription('Escolhe uma opção por ti').addStringOption((o) => o.setName('opcoes').setDescription('Opções separadas por | ou vírgulas').setRequired(true)))
    .addSubcommand((s) => s.setName('dado').setDescription('Lança um ou vários dados').addIntegerOption((o) => o.setName('lados').setDescription('Número de lados').setMinValue(2).setMaxValue(100)).addIntegerOption((o) => o.setName('quantidade').setDescription('Quantidade de dados').setMinValue(1).setMaxValue(20)))
    .addSubcommand((s) => s.setName('timestamp').setDescription('Converte uma data para o formato do Discord').addStringOption((o) => o.setName('data').setDescription('Ex.: 2026-12-24 20:30').setRequired(true)))
    .addSubcommand((s) => s.setName('lembrar').setDescription('Recebe um lembrete neste canal').addIntegerOption((o) => o.setName('minutos').setDescription('Daqui a quantos minutos').setRequired(true).setMinValue(1).setMaxValue(43200)).addStringOption((o) => o.setName('mensagem').setDescription('Do que te queres lembrar').setRequired(true).setMaxLength(500)))
    .addSubcommand((s) => s.setName('lembretes').setDescription('Consulta os teus lembretes pendentes'))
    .addSubcommand((s) => s.setName('ping').setDescription('Verifica a velocidade e o estado do Noddy')),

  new SlashCommandBuilder().setName('assistente').setDescription('Fala com o assistente do servidor').addStringOption((o) => o.setName('mensagem').setDescription('O que precisas?').setRequired(true)),

  new SlashCommandBuilder().setName('servidor').setDescription('Estrutura, análise e administração avançada')
    .addSubcommand((s) => s.setName('analisar').setDescription('Analisa a estrutura atual'))
    .addSubcommand((s) => s.setName('centro').setDescription('Mostra o estado administrativo completo').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('auditoria').setDescription('Consulta as ações recentes do servidor').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('banimentos').setDescription('Consulta os banimentos recentes').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('convites').setDescription('Consulta os convites ativos').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('lockdown').setDescription('Dono: bloqueia ou restaura os canais de texto').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('acao').setDescription('Ação de emergência').setRequired(true).addChoices({ name:'Ativar', value:'activate' }, { name:'Terminar e restaurar', value:'deactivate' })))
    .addSubcommand((s) => s.setName('construir').setDescription('Dono: cria e configura o servidor a partir de um pedido').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('prompt').setDescription('Descreve o servidor completo que queres').setRequired(true).setMaxLength(2000)))
    .addSubcommand((s) => s.setName('desenhar').setDescription('Cria um plano de estrutura com preview').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('prompt').setDescription('Descreve o servidor')).addChannelOption((o) => o.setName('canal').setDescription('Canal com notas')).addStringOption((o) => o.setName('referencia').setDescription('Servidor ou snapshot')).addBooleanOption((o) => o.setName('copiar').setDescription('Copiar estrutura')))
    .addSubcommand((s) => s.setName('desfazer').setDescription('Desfaz a última alteração estrutural').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('limpar-canais').setDescription('Remove canais após preview').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('manter').setDescription('Canais/categorias a manter')))
    .addSubcommand((s) => s.setName('limpar-cargos').setDescription('Remove cargos após preview').setDefaultMemberPermissions(admin).addStringOption((o) => o.setName('manter').setDescription('Cargos a manter')))
    .addSubcommand((s) => s.setName('exportar').setDescription('Exporta uma cópia da estrutura').setDefaultMemberPermissions(admin))
    .addSubcommand((s) => s.setName('importar').setDescription('Importa uma estrutura para preview').setDefaultMemberPermissions(admin).addAttachmentOption((o) => o.setName('arquivo').setDescription('Ficheiro JSON').setRequired(true)))
    .addSubcommand((s) => s.setName('equipa-staff').setDescription('Prepara categoria privada da staff').setDefaultMemberPermissions(admin)),
]

export const operationalCommandNames = new Set(commands.map((command) => command.name))

const routes = Object.freeze({
  'noddy': 'nodi-home',
  'perfil:ver': 'rank', 'perfil:ranking': 'leaderboard', 'perfil:conquistas': 'achievements', 'perfil:catalogo': 'achievements-list',
  'comunidade:equipa': 'lfg', 'comunidade:enquete': 'poll-create', 'comunidade:sugerir': 'suggestion-create', 'comunidade:sorteio': 'giveaway', 'comunidade:sorteios': 'giveaway-list', 'comunidade:encerrar-sorteio': 'giveaway-end', 'comunidade:jogos-gratis': 'jogos-gratis', 'comunidade:criar-evento': 'evento-create', 'comunidade:divulgar-criador': 'cc-anuncio',
  'suporte:abrir': 'ticket', 'suporte:publicar-painel': 'tickets-setup', 'suporte:parcerias': 'parcerias-setup', 'suporte:rever-parcerias': 'parcerias-rever',
  'moderar:limpar': 'limpar', 'moderar:advertir': 'mod-warn', 'moderar:timeout': 'mod-timeout', 'moderar:expulsar': 'mod-kick', 'moderar:banir': 'mod-ban', 'moderar:desbanir': 'mod-unban', 'moderar:registar': 'mevent', 'moderar:historico': 'mhistory', 'moderar:apagar-historico': 'mforget',
  'configurar:cargos': 'roles-setup', 'configurar:mapear-cargo': 'roles-config', 'configurar:recompensa-xp': 'levelroles-config', 'configurar:conquista': 'achievements-create', 'configurar:afk': 'afk-settings', 'configurar:atualizar-paineis': 'paineis-atualizar', 'configurar:atualizacoes': 'patchnotes-setup', 'configurar:respostas-ia': 'ia-canal', 'configurar:retencao-voz': 'voice-retention',
  'audio:tocar': 'play', 'audio:saltar': 'skip', 'audio:pausar': 'music-pause', 'audio:continuar': 'music-resume', 'audio:fila': 'music-queue', 'audio:parar': 'music-stop', 'audio:entrar': 'entrar', 'audio:sair': 'sair', 'audio:consentimento-voz': 'voice-consent', 'audio:consentimento-audio': 'audio-consent', 'audio:apagar-os-meus-dados': 'voice-data-delete',
  'utilidade:servidor': 'utility-server', 'utilidade:membro': 'utility-member', 'utilidade:avatar': 'utility-avatar', 'utilidade:canal': 'utility-channel', 'utilidade:cargo': 'utility-role', 'utilidade:permissoes': 'utility-permissions', 'utilidade:escolher': 'utility-choose', 'utilidade:dado': 'utility-dice', 'utilidade:timestamp': 'utility-timestamp', 'utilidade:lembrar': 'utility-remind', 'utilidade:lembretes': 'utility-reminders', 'utilidade:ping': 'utility-ping',
  'assistente': 'ia',
  'servidor:analisar': 'server-analyze', 'servidor:centro': 'server-control', 'servidor:auditoria': 'server-audit', 'servidor:banimentos': 'server-bans', 'servidor:convites': 'server-invites', 'servidor:lockdown': 'server-lockdown', 'servidor:construir': 'server-owner-build', 'servidor:desenhar': 'server-blueprint', 'servidor:desfazer': 'server-undo-last', 'servidor:limpar-canais': 'server-reset', 'servidor:limpar-cargos': 'server-reset-roles', 'servidor:exportar': 'server-export', 'servidor:importar': 'server-import', 'servidor:equipa-staff': 'staff-setup',
})

export function resolveCommandRoute(commandName, subcommand = null) {
  return routes[subcommand ? `${commandName}:${subcommand}` : commandName] || null
}
