import path from 'path'
import { createAudioResource, StreamType } from '@discordjs/voice'
import { EmbedBuilder } from 'discord.js'
import youtubeDl from 'youtube-dl-exec'
import ffmpegStatic from 'ffmpeg-static'
import { openSafeHttpsStream } from '../core/safe-fetch.js'

const queues = new Map()
const state = new Map()
const registered = new Map()
const ffmpeg = process.env.FFMPEG_PATH || ffmpegStatic || undefined
const ytDlp = process.env.YOUTUBE_DL_PATH && typeof youtubeDl.create === 'function'
  ? youtubeDl.create(process.env.YOUTUBE_DL_PATH)
  : youtubeDl
const MAX_QUEUE_PER_GUILD = 25
const MAX_CONCURRENT_RESOLVERS = 3
let activeResolvers = 0

function getState(guildId) {
  if (!state.has(guildId)) state.set(guildId, { paused: false, current: null })
  return state.get(guildId)
}

function getQueue(guildId) {
  if (!queues.has(guildId)) queues.set(guildId, [])
  return queues.get(guildId)
}

const MUSIC_HOSTS = ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'soundcloud.com']

export function normalizeMusicSource(query) {
  const value = String(query || '').trim()
  if (!value || value.length > 500) throw new Error('A pesquisa tem de ter entre 1 e 500 caracteres.')
  if (/^spotify:/i.test(value)) throw new Error('Links Spotify não são suportados; pesquisa pelo nome da faixa.')
  const looksLikeUrl = /^(?:https?:\/\/|www\.|(?:www\.)?(?:youtube\.com|youtu\.be|soundcloud\.com)\/)/i.test(value)
  if (!looksLikeUrl) return `ytsearch1:${value}`
  const candidate = value.startsWith('www.') ? `https://${value}` : value
  let url
  try { url = new URL(candidate) } catch { throw new Error('URL de música inválido.') }
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  const approved = MUSIC_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  if (!approved || url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
    throw new Error('Usa um URL HTTPS de YouTube ou SoundCloud, sem credenciais nem porta personalizada.')
  }
  return url.toString()
}

// Resolve o áudio (URL direta ou nome via pesquisa). Devolve a URL de streaming e o título.
async function resolveAudio(query) {
  const source = normalizeMusicSource(query)
  const info = await ytDlp(source, {
    format: 'ba',
    getUrl: true,
    noWarnings: true,
    noPlaylist: true,
    quiet: true,
    ffmpegLocation: ffmpeg ? path.dirname(ffmpeg) : undefined,
  }, { timeout: 20_000, killSignal: 'SIGKILL' })
  if (typeof info === 'string' && info.trim()) {
    return { url: info.trim(), title: query.trim() }
  }
  const detail = await ytDlp(source, {
    format: 'ba',
    dumpSingleJson: true,
    noWarnings: true,
    quiet: true,
    skipDownload: true,
    ffmpegLocation: ffmpeg ? path.dirname(ffmpeg) : undefined,
  }, { timeout: 20_000, killSignal: 'SIGKILL' })
  return { url: null, title: detail?.title || detail?.fulltitle || query.trim() }
}

async function streamUrl(url) {
  const { body } = await openSafeHttpsStream(url, {
    maxBytes: 256 * 1024 * 1024,
    timeoutMs: 15_000,
    maxDurationMs: 30 * 60_000,
    headers: { 'user-agent': 'XPKBot/1.0' },
  })
  return body
}

async function startPlaying(guildId, textChannel) {
  const queue = getQueue(guildId)
  const st = getState(guildId)
  const player = registered.get(guildId)
  if (queue.length === 0 || !player) return
  const track = queue[0]
  st.current = track
  track.gen = (st.gen = (st.gen || 0) + 1)

  try {
    if (!track.url) throw new Error('URL de áudio indisponível')
    const stream = await streamUrl(track.url)
    const resource = createAudioResource(stream, { inputType: StreamType.Arbitrary })
    player.play(resource)
    if (textChannel || track.textChannel) {
      const ch = textChannel || track.textChannel
      // Embed neon roxo "Now Playing" estilo Spotify (Screenshot 5)
      const nowPlayingEmbed = new EmbedBuilder()
        .setColor('#8B5CF6')
        .setAuthor({ name: 'Now Playing 🎵', iconURL: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/Spotify_logo_without_text.svg/168px-Spotify_logo_without_text.svg.png' })
        .setTitle(track.title.slice(0, 256))
        .addFields(
          { name: '⏱️ Faixa', value: `\`#1 na fila\``, inline: true },
          { name: '📻 Pedido por', value: track.requestedBy ? `${track.requestedBy}` : '`—`', inline: true },
        )
        .setFooter({ text: `${(ch.guild?.name || 'Servidor')}  •  🎧 Usa /skip para saltar` })
        .setTimestamp()
      await ch.send({ embeds: [nowPlayingEmbed] }).catch(() => {})
    }
  } catch (err) {
    console.error('[Music] Erro ao começar a tocar:', err?.code || err?.name || 'stream_error')
    queue.shift()
    st.current = null
    if (track.textChannel) await track.textChannel.send(`Tive problemas a tocar **${track.title}**.`).catch(() => {})
    startPlaying(guildId, textChannel)
  }
}

export const MusicManager = {
  async play({ guild, member, textChannel, query }) {
    const guildId = guild.id
    const queue = getQueue(guildId)
    const st = getState(guildId)
    const player = registered.get(guildId)

    if (!player) {
      return 'Ainda não estou ligado a um canal de voz. Entra numa call e volta a pedir.'
    }
    if (queue.length >= MAX_QUEUE_PER_GUILD) return `A fila desta comunidade atingiu o limite de ${MAX_QUEUE_PER_GUILD} faixas.`
    if (typeof query !== 'string' || !query.trim() || query.length > 500) return 'A pesquisa tem de ter entre 1 e 500 caracteres.'
    if (activeResolvers >= MAX_CONCURRENT_RESOLVERS) return 'O serviço de música está ocupado. Tenta novamente dentro de instantes.'

    activeResolvers += 1
    try {
      const info = await resolveAudio(query)
      const track = { title: info.title, url: info.url, textChannel, requestedBy: member?.toString() || null }
      queue.push(track)

      if (!st.current && queue.length === 1) {
        await startPlaying(guildId, textChannel)
        return null
      }
      await (textChannel || track.textChannel).send(`🎵 **${info.title}** adicionado à fila (posição #${queue.length}).`).catch(() => {})
      return null
    } catch (err) {
      console.error('[Music] Erro ao adicionar música:', err?.code || err?.name || 'resolver_error')
      return 'Não consegui tocar/pesquisar essa música. Verifica o link ou tenta outra pesquisa.'
    } finally {
      activeResolvers = Math.max(0, activeResolvers - 1)
    }
  },

  // Regista o player partilhado para esta guild e liga o auto-avanço da fila.
  registerPlayer(guildId, player) {
    if (!player) return
    if (registered.has(guildId)) return
    registered.set(guildId, player)
    player.on('stateChange', (oldState, newState) => {
      if (newState.status === 'idle') {
        const q = getQueue(guildId)
        const st = getState(guildId)
        // Só avança se esta faixa ainda é a corrente (nao foi interrompida por TTS/stop)
        const current = q[0]
        if (!current || current.gen !== st.gen) return
        q.shift()
        st.current = null
        if (q.length > 0) startPlaying(guildId)
      }
    })
  },

  pause(guildId) {
    const st = getState(guildId)
    const player = registered.get(guildId)
    if (!player) return 'Não estou a tocar nada.'
    st.paused = true
    player.pause()
    return '⏸️ Música em pausa.'
  },

  resume(guildId) {
    const st = getState(guildId)
    const player = registered.get(guildId)
    if (!player) return 'Não estou a tocar nada.'
    st.paused = false
    const queue = getQueue(guildId)
    if (!st.current && queue.length > 0) {
      startPlaying(guildId)
    } else {
      player.unpause()
    }
    return '▶️ Música retomada.'
  },

  skip(guildId) {
    const player = registered.get(guildId)
    if (!player) return 'Não estou a tocar nada.'
    player.stop(true)
    return null
  },

  // Invalida a faixa atual para que um idle do player (ex: interrupção por TTS)
  // não avance a fila automaticamente.
  invalidateCurrent(guildId) {
    const st = getState(guildId)
    st.gen = (st.gen || 0) + 1
  },

  stop(guildId) {
    const queue = getQueue(guildId)
    const st = getState(guildId)
    const player = registered.get(guildId)
    if (!player) return 'Não estou a tocar nada.'
    queue.length = 0
    st.current = null
    st.paused = false
    player.stop(true)
    return '⏹️ Música parada e fila limpa.'
  },

  async queue(guildId, textChannel) {
    const queue = getQueue(guildId)
    if (queue.length === 0) {
      if (textChannel) await textChannel.send('A fila está vazia.').catch(() => {})
      return null
    }
    const lines = queue.slice(0, 10).map((track, i) => `${i === 0 ? '▶️' : `${i + 1}.`} **${track.title}**`)
    const msg = `Fila de reprodução (${queue.length}):\n${lines.join('\n')}`
    if (textChannel) await textChannel.send(msg).catch(() => {})
    return null
  },

  getQueue(guildId) {
    return getQueue(guildId)
  },

  // Limpa o estado quando o bot sai da call
  reset(guildId) {
    const player = registered.get(guildId)
    if (player) {
      player.removeAllListeners('stateChange')
    }
    registered.delete(guildId)
    queues.delete(guildId)
    state.delete(guildId)
  },
}
