import {
  joinVoiceChannel,
  getVoiceConnection,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  EndBehaviorType,
} from '@discordjs/voice'
import prism from 'prism-media'
import { EdgeTTS } from 'node-edge-tts'
import Groq from 'groq-sdk'
import fs from 'fs'
import path from 'path'
import os from 'os'
import ffmpegStatic from 'ffmpeg-static'
import { StreamType } from '@discordjs/voice'
import { PermissionsBitField } from 'discord.js'
import { downloadSafeHttpsBuffer, openSafeHttpsStream } from './core/safe-fetch.js'
import { MusicManager } from './services/music-manager.js'

// Configuração automática do binário FFmpeg
const ffmpegPath = process.env.FFMPEG_PATH || ffmpegStatic
if (ffmpegPath) {
  process.env.FFMPEG_PATH = ffmpegPath
  const ffmpegDir = path.dirname(ffmpegPath)
  const pathEntries = (process.env.PATH || '').split(path.delimiter)
  if (!pathEntries.includes(ffmpegDir)) {
    process.env.PATH = [ffmpegDir, ...pathEntries].filter(Boolean).join(path.delimiter)
  }
}

/**
 * Gestor de Voz em Tempo Real para o Bot XPK Gaming
 * - Voz Masculina de Portugal (pt-PT-DuarteNeural)
 * - Escuta e executa EXCLUSIVAMENTE ordens do Sinox / Dono
 * - Suporta interrupção imediata ("cala-te" / "para de falar")
 */

const players = new Map()
const isBotSpeakingMap = new Map()
const activeUserStreams = new Set()
let activeTranscriptions = 0
const MAX_ACTIVE_TRANSCRIPTIONS = 2
const speechGenerations = new Map()
// Duarte e a voz neural masculina de portugues europeu do Microsoft Edge.
const edgeTTS = new EdgeTTS({ voice: 'pt-PT-DuarteNeural' })

// Converte PCM bruto para formato WAV padrão (48kHz, 2 canais, 16-bit)
function pcmToWav(pcmBuffer, sampleRate = 48000, numChannels = 2, bitDepth = 16) {
  const byteRate = (sampleRate * numChannels * bitDepth) / 8
  const blockAlign = (numChannels * bitDepth) / 8
  const wavBuffer = Buffer.alloc(44 + pcmBuffer.length)

  wavBuffer.write('RIFF', 0)
  wavBuffer.writeUInt32LE(36 + pcmBuffer.length, 4)
  wavBuffer.write('WAVE', 8)
  wavBuffer.write('fmt ', 12)
  wavBuffer.writeUInt32LE(16, 16)
  wavBuffer.writeUInt16LE(1, 20)
  wavBuffer.writeUInt16LE(numChannels, 22)
  wavBuffer.writeUInt32LE(sampleRate, 24)
  wavBuffer.writeUInt32LE(byteRate, 28)
  wavBuffer.writeUInt16LE(blockAlign, 32)
  wavBuffer.writeUInt16LE(bitDepth, 34)
  wavBuffer.write('data', 36)
  wavBuffer.writeUInt32LE(pcmBuffer.length, 40)
  pcmBuffer.copy(wavBuffer, 44)

  return wavBuffer
}

// Obtém o player de áudio de uma guild (para o sistema de música)
export function getAudioPlayer(guildId) {
  return players.get(guildId) || null
}

export function isAuthorizedController(member, guild) {
  if (!member || !guild || member.guild?.id !== guild.id) return false
  if (member.id === guild.ownerId) return true
  // Comandos de voz podem aceder às ferramentas da IA; apenas o dono ou admins da guild.
  return Boolean(member.permissions?.has(PermissionsBitField.Flags.Administrator))
}

function normaliseSpeech(text) {
  return text
    .toLocaleLowerCase('pt-PT')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Aceita a ordem curta e frases naturais, sem confundir palavras maiores.
export function isSilenceCommand(text) {
  const command = normaliseSpeech(text)
  return /^(calar|cala|cala te|calate|silencio|shh|stop|chega|para|para de falar|deixa de falar)$/.test(command)
}

export function hasWakeWord(text) {
  return /\b(?:bot|xpk|assistente)\b/i.test(normaliseSpeech(text))
}

export const VoiceManager = {
  // 1. Entrar no canal de voz do utilizador
  async joinUserChannel(member, textChannel = null, onSpeechDetected = null, canTranscribe = () => false) {
    if (!member || !member.voice.channel) {
      return {
        success: false,
        message: '❌ Precisas de estar conectado a um canal de voz primeiro!',
      }
    }

    const voiceChannel = member.voice.channel
    try {
      const connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: voiceChannel.guild.id,
        adapterCreator: voiceChannel.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: false,
      })

      let player = players.get(voiceChannel.guild.id)
      if (!player) {
        player = createAudioPlayer()
        player.on(AudioPlayerStatus.Playing, () => {
          isBotSpeakingMap.set(voiceChannel.guild.id, true)
        })
        player.on(AudioPlayerStatus.Idle, () => {
          isBotSpeakingMap.set(voiceChannel.guild.id, false)
        })
        players.set(voiceChannel.guild.id, player)
      }
      connection.subscribe(player)

      await entersState(connection, VoiceConnectionStatus.Ready, 10_000)

      // Ativar escuta seletiva do microfone (apenas Sinox)
      this.attachMicrophoneListener(connection, voiceChannel.guild, textChannel, onSpeechDetected, canTranscribe)

      // Mensagem breve e identificável ao entrar na call.
      try {
        const entryChannel =
          textChannel ||
          voiceChannel.guild.channels.cache.find(
            (c) => c.name?.includes('comandos-bots') || c.isTextBased()
          )
        if (entryChannel?.isTextBased()) {
          await entryChannel.send({
            embeds: [new EmbedBuilder()
              .setColor('#8B5CF6')
              .setDescription(`🎙️ **XPK entrou na chamada** <#${voiceChannel.id}>.\nEstou pronto para ajudar.`)
              .setTimestamp()],
          })
        }
      } catch (err) {
        console.warn('[Voice] Nao consegui avisar a entrada na call:', err.message)
      }

      // Saudação por voz ao entrar na call
      await this.speak(voiceChannel.guild.id, 'Olá, malta! Já estou na chamada. Como posso ajudar?')

      return {
        success: true,
        message: `🔊 Conectado a **${voiceChannel.name}**. Toca de conviver!`,
      }
    } catch (err) {
      console.error('[Voice] Erro ao entrar no canal de voz:', err)
      return {
        success: false,
        message: `❌ Erro ao conectar ao canal de voz: ${err.message}`,
      }
    }
  },

  // 2. Escuta seletiva do microfone (Ignora totalmente qualquer outra pessoa)
  attachMicrophoneListener(connection, guild, textChannel, onSpeechDetected, canTranscribe = () => false) {
    if (!connection.receiver) return

    connection.receiver.speaking.on('start', async (userId) => {
      // Obter membro para falar com toda a gente da call (não filtrar)
      let allowed = false
      try {
        allowed = await canTranscribe({ guildId: guild.id, userId })
      } catch {
        return
      }
      if (!allowed) return
      const member = await guild.members.fetch(userId).catch(() => null)
      if (!member || member.user.bot) return

      if (activeUserStreams.has(userId)) return
      activeUserStreams.add(userId)

      try {
        const opusStream = connection.receiver.subscribe(userId, {
          end: {
            behavior: EndBehaviorType.AfterSilence,
            // Evita cortar o fim de frases e nomes de canais antes da transcricao.
            duration: 1_000,
          },
        })

        const opusDecoder = new prism.opus.Decoder({
          frameSize: 960,
          channels: 2,
          rate: 48000,
        })

        const pcmChunks = []
        opusStream.pipe(opusDecoder)

        opusDecoder.on('data', (chunk) => {
          pcmChunks.push(chunk)
        })

        opusDecoder.on('end', async () => {
          activeUserStreams.delete(userId)
          const totalLength = pcmChunks.reduce((acc, c) => acc + c.length, 0)

          // Ignorar ruídos rápidos (< 0.5s)
          // Uma ordem como "calar" pode ser curta; nao a descartes como ruido.
          if (totalLength < 38_400) return

          const pcmBuffer = Buffer.concat(pcmChunks)
          const wavBuffer = pcmToWav(pcmBuffer)

          const tempFile = path.join(os.tmpdir(), `voice_mic_${userId}_${Date.now()}.wav`)
          try {
            fs.writeFileSync(tempFile, wavBuffer)
            const groqKey = process.env.GROQ_API_KEY
            if (!groqKey) return

            const groq = new Groq({ apiKey: groqKey })
            const transcription = await groq.audio.transcriptions.create({
              file: fs.createReadStream(tempFile),
              model: 'whisper-large-v3',
              language: 'pt',
              temperature: 0,
              prompt:
                'Portugues europeu. Transcreve literalmente ordens de administracao de Discord. ' +
                'Vocabulario: calar, cala, silencio, entrar na call, sair da call, criar canal, criar cargo, apagar mensagens.',
            })

            const text = transcription.text?.trim()
            if (text && text.length > 1) {

              // Interrupção imediata de voz (apenas controladores autorizados)
              if (isSilenceCommand(text) && member && isAuthorizedController(member, guild)) {
                this.stopSpeaking(guild.id)
                console.log('\x1b[33m[Voice] Fala interrompida.\x1b[0m')
                return
              }

              if (onSpeechDetected) {
                const command = text.replace(/^\s*(?:bot|xpk|assistente)\s*[,!:-]?\s*/i, '')
                await onSpeechDetected({ userId, text: command || text, guild, textChannel, member })
              }
            }
          } catch (err) {
            console.error('[Voice Listener] Erro:', err.message)
          } finally {
            if (fs.existsSync(tempFile)) {
              try {
                fs.unlinkSync(tempFile)
              } catch {}
            }
          }
        })

        opusStream.on('error', () => {
          activeUserStreams.delete(userId)
        })
      } catch (err) {
        activeUserStreams.delete(userId)
      }
    })
  },

  // 3. Sair do canal de voz
  leaveChannel(guildId) {
    const connection = getVoiceConnection(guildId)
    if (connection) {
      connection.destroy()
      players.delete(guildId)
      isBotSpeakingMap.delete(guildId)
      return { success: true, message: '👋 Saí da chamada de voz!' }
    }
    return { success: false, message: 'Não estou em nenhum canal de voz neste servidor.' }
  },

  // 4. Parar de falar imediatamente
  stopSpeaking(guildId) {
    // Invalida TTS ainda em geracao, para que nao volte a tocar apos "calar".
    speechGenerations.set(guildId, (speechGenerations.get(guildId) || 0) + 1)
    // Impede o auto-avanço da fila de música quando o player fica idle.
    MusicManager.invalidateCurrent(guildId)
    const player = players.get(guildId)
    if (player) {
      player.stop(true)
      isBotSpeakingMap.set(guildId, false)
    }
  },

  // 5. Falar em voz alta com voz masculina de Portugal (pt-PT-DuarteNeural)
  async speak(guildId, text) {
    const connection = getVoiceConnection(guildId)
    if (!connection) return false

    let player = players.get(guildId)
    if (!player) {
      player = createAudioPlayer()
      players.set(guildId, player)
      connection.subscribe(player)
    }

    // Interromper fala anterior e marcar esta geracao de TTS.
    player.stop()
    // Evita que o idle desta interrupção avance a fila de música.
    MusicManager.invalidateCurrent(guildId)
    const generation = (speechGenerations.get(guildId) || 0) + 1
    speechGenerations.set(guildId, generation)

    try {
      const cleanText = text
        .replace(/<[@#&]!?[0-9]+>/g, '')
        .replace(/[*_~`#]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .trim()
        .substring(0, 180)

      if (!cleanText) return false

      const tempMp3 = path.join(os.tmpdir(), `voice_pt_${Date.now()}.mp3`)
      await edgeTTS.ttsPromise(cleanText, tempMp3)

      if (speechGenerations.get(guildId) !== generation) {
        if (fs.existsSync(tempMp3)) fs.unlinkSync(tempMp3)
        return false
      }

      const resource = createAudioResource(tempMp3)
      player.play(resource)

      player.once(AudioPlayerStatus.Idle, () => {
        try {
          if (fs.existsSync(tempMp3)) fs.unlinkSync(tempMp3)
        } catch {}
      })

      return true
    } catch (err) {
      console.error('[Voice PT-PT TTS] Erro ao reproduzir:', err.message)
      return false
    }
  },

  async playUrl(guildId, url) {
    const connection = getVoiceConnection(guildId)
    if (!connection) throw new Error('Não estou num canal de voz.')
    const { body } = await openSafeHttpsStream(url, { maxBytes: 256 * 1024 * 1024, timeoutMs: 15_000, maxDurationMs: 30 * 60_000 })
    let player = players.get(guildId)
    if (!player) {
      player = createAudioPlayer()
      players.set(guildId, player)
      connection.subscribe(player)
    }
    player.stop(true)
    player.play(createAudioResource(body, { inputType: StreamType.Arbitrary }))
    return true
  },

  skip(guildId) {
    this.stopSpeaking(guildId)
  },

  // 6. Transcrever áudio anexado
  async transcribeAudio(attachmentUrl) {
    if (activeTranscriptions >= MAX_ACTIVE_TRANSCRIPTIONS) throw new Error('O serviço de transcrição está ocupado. Tenta novamente dentro de instantes.')
    const groqKey = process.env.GROQ_API_KEY
    if (!groqKey || groqKey.trim() === '') {
      throw new Error('Chave do Groq não configurada!')
    }

    activeTranscriptions += 1
    const groq = new Groq({ apiKey: groqKey, timeout: 30_000, maxRetries: 0 })
    let tempFile

    try {
      const { body } = await downloadSafeHttpsBuffer(attachmentUrl, {
        maxBytes: 8 * 1024 * 1024,
        timeoutMs: 15_000,
        allowedHosts: ['cdn.discordapp.com', 'media.discordapp.net'],
      })
      const extension = audioExtensionFromSignature(body)
      if (!extension) throw new Error('O conteúdo descarregado não corresponde a um formato de áudio permitido.')
      tempFile = path.join(os.tmpdir(), `discord_voice_${Date.now()}_${Math.random().toString(36).slice(2)}.${extension}`)
      fs.writeFileSync(tempFile, body, { flag: 'wx', mode: 0o600 })

      const transcription = await groq.audio.transcriptions.create({
        file: fs.createReadStream(tempFile),
      model: 'whisper-large-v3',
      language: 'pt',
      temperature: 0,
      prompt: 'Portugues europeu. Transcreve literalmente mensagens e ordens de Discord.',
      })

      return transcription.text
    } finally {
      if (tempFile && fs.existsSync(tempFile)) {
        try {
          fs.unlinkSync(tempFile)
        } catch {}
      }
      activeTranscriptions = Math.max(0, activeTranscriptions - 1)
    }
  },
}

function audioExtensionFromSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') return 'ogg'
  if (buffer.subarray(0, 3).toString('ascii') === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'mp3'
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WAVE') return 'wav'
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') return 'm4a'
  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm'
  return null
}
