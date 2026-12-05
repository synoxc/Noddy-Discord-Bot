import fs from 'node:fs/promises'
import path from 'node:path'
import { closeVisualRenderer, renderVisualResponse } from '../src/services/visual-renderer.js'

const output = path.resolve('runtime/command-previews')
const avatar = `data:image/png;base64,${(await fs.readFile(path.resolve('site novo/assets/mascots/noddy-happy.png'))).toString('base64')}`
const guildIcon = `data:image/png;base64,${(await fs.readFile(path.resolve('site novo/assets/mascots/noddy-shield.png'))).toString('base64')}`

const previews = [
  {
    root: 'perfil', action: 'ver', user: 'Diogo', channel: 'geral',
    payload: { embeds: [{ title: 'Perfil de Diogo', description: 'Nível 18 · 4 820 XP total', fields: [{ name: 'PROGRESSO', value: '720 de 1000 XP' }, { name: 'RANKING', value: '#7 no servidor' }, { name: 'ATIVIDADE', value: '286 mensagens' }] }] },
  },
  {
    root: 'comunidade', action: 'sorteio', user: 'Marta', channel: 'giveaways',
    payload: { embeds: [{ title: 'Giveaway · Discord Nitro', description: 'O sorteio está pronto para publicação. Confirma os dados antes de continuar.', fields: [{ name: 'DURAÇÃO', value: '24 horas' }, { name: 'VENCEDORES', value: '2 membros' }, { name: 'PARTICIPAÇÕES', value: '146' }] }] },
  },
  {
    root: 'moderar', action: 'historico', user: 'Staff Ana', channel: 'staff-logs',
    payload: { embeds: [{ title: 'Histórico de moderação', description: 'Consulta protegida para a equipa de moderação.', fields: [{ name: 'REGISTOS', value: '3 ocorrências' }, { name: 'RISCO', value: 'Baixo' }, { name: 'ÚLTIMA AÇÃO', value: 'Aviso há 12 dias' }] }] },
  },
  {
    root: 'audio', action: 'tocar', user: 'Rui', channel: 'musica',
    payload: { content: '🎵 Música adicionada à fila. Faixa 3 de 12 · duração 3:42' },
  },
  {
    root: 'servidor', action: 'analisar', user: 'Administrador', channel: 'nodi-admin',
    payload: { embeds: [{ title: 'Análise · Comunidade Nodi', description: 'Estrutura analisada com segurança. Nenhuma alteração foi aplicada.', fields: [{ name: 'CANAIS', value: '42 encontrados' }, { name: 'CARGOS', value: '18 configurados' }, { name: 'SAÚDE', value: '91 de 100' }] }] },
  },
  {
    root: 'suporte', action: 'abrir', user: 'Inês', channel: 'suporte',
    payload: { embeds: [{ title: 'Pedido de suporte', description: 'O teu pedido privado está pronto. Escolhe a categoria para continuar.', fields: [{ name: 'ESTADO', value: 'A aguardar categoria' }, { name: 'PRIVACIDADE', value: 'Canal privado' }, { name: 'TEMPO MÉDIO', value: '8 minutos' }] }] },
  },
  {
    root: 'utilidade', action: 'servidor', user: 'Alex', channel: 'geral',
    payload: { embeds: [{ title: 'Servidor · Comunidade Noddy', description: 'Informação atualizada diretamente do Discord.', fields: [{ name: 'MEMBROS', value: '1 842' }, { name: 'CANAIS', value: '38 texto · 12 voz' }, { name: 'CARGOS', value: '24' }] }] },
  },
  {
    root: 'comunidade', action: 'enquete', user: 'Marta', channel: 'comunidade',
    payload: { embeds: [{ title: 'Enquete da comunidade', description: 'Qual deve ser o próximo evento?', fields: [{ name: 'TORNEIO', value: '48%' }, { name: 'NOITE DE JOGOS', value: '37%' }, { name: 'QUIZ', value: '15%' }] }] },
  },
]

await fs.mkdir(output, { recursive: true })
try {
  for (const preview of previews) {
    const interaction = {
      commandName: preview.root,
      isChatInputCommand: () => true,
      options: { getSubcommand: () => preview.action, getUser: () => null },
      user: { username: preview.user, displayName: preview.user, displayAvatarURL: () => avatar },
      guild: { name: 'Comunidade Nodi', memberCount: 1842, iconURL: () => guildIcon },
      channel: { name: preview.channel },
    }
    const result = await renderVisualResponse(interaction, preview.payload)
    const filename = path.join(output, `${preview.root}-${preview.action}.png`)
    await fs.writeFile(filename, result.buffer)
    console.log(`${filename} · ${result.buffer.length} bytes · ${result.renderMs} ms`)
  }
} finally {
  await closeVisualRenderer()
}
