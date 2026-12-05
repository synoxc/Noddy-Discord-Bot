import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'
import sharp from 'sharp'
import { Database } from '../core/database.js'

const WIDTH = Math.min(1600, Math.max(900, Number(process.env.VISUAL_UI_WIDTH) || 1200))
const HEIGHT = Math.min(1000, Math.max(520, Number(process.env.VISUAL_UI_HEIGHT) || 675))
const CACHE_TTL = Math.max(10_000, Number(process.env.VISUAL_UI_CACHE_TTL_MS) || 300_000)
const CACHE_MAX = Math.min(160, Math.max(8, Number(process.env.VISUAL_UI_CACHE_MAX) || 64))
const MAX_CONCURRENCY = Math.min(4, Math.max(1, Number(process.env.VISUAL_UI_MAX_CONCURRENCY) || 2))
const RENDER_TIMEOUT = Math.min(12_000, Math.max(1_500, Number(process.env.VISUAL_UI_RENDER_TIMEOUT_MS) || 5_000))
const ENABLED = !/^(?:0|false|off)$/i.test(process.env.VISUAL_UI_ENABLED || 'true')
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const EXPERIENCES = Object.freeze({
  perfil: { label: 'O TEU PERFIL', icon: '✦', mascot: 'happy', phrase: 'Olha para esse progresso!' },
  comunidade: { label: 'COMUNIDADE', icon: '🎉', mascot: 'cheer', phrase: 'Bora juntar toda a gente!' },
  suporte: { label: 'SUPORTE', icon: '💬', mascot: 'tablet', phrase: 'Estou aqui para ajudar.' },
  moderar: { label: 'SEGURANÇA', icon: '🛡', mascot: 'shield', phrase: 'Servidor protegido.' },
  configurar: { label: 'CONFIGURAÇÃO', icon: '⚙', mascot: 'laptop', phrase: 'Vamos deixar isto impecável.' },
  audio: { label: 'MÚSICA', icon: '♫', mascot: 'cool', phrase: 'Esta vai ficar no repeat.' },
  assistente: { label: 'ASSISTENTE', icon: '✦', mascot: 'laptop', phrase: 'Já tratei dessa parte.' },
  servidor: { label: 'SERVIDOR', icon: '♛', mascot: 'king', phrase: 'A tua comunidade merece isto.' },
  utilidade: { label: 'UTILIDADES', icon: '◫', mascot: 'tablet', phrase: 'Tenho essa informação aqui.' },
  nodi: { label: 'NODDY', icon: '●', mascot: 'wave', phrase: 'Tudo num só bot.' },
  system: { label: 'NODDY', icon: '●', mascot: 'happy', phrase: 'Feito! Qual é a próxima?' },
})

const EXPERIENCE_PALETTES = Object.freeze({
  profile: { primary:'#1976ED', secondary:'#5838C8', accent:'#FFD43B' },
  giveaway: { primary:'#6D43DE', secondary:'#D73F91', accent:'#FFE14A' },
  lfg: { primary:'#087F8C', secondary:'#19A974', accent:'#B9FF66' },
  poll: { primary:'#4355D9', secondary:'#7B3FC6', accent:'#8FF0FF' },
  event: { primary:'#E85D3F', secondary:'#C33774', accent:'#FFE06B' },
  audio: { primary:'#1F1748', secondary:'#A52B82', accent:'#7EF1D1' },
  moderation: { primary:'#172052', secondary:'#B92F55', accent:'#7EF1D1' },
  support: { primary:'#176B87', secondary:'#5843C8', accent:'#A4F4D4' },
  server: { primary:'#0C87DA', secondary:'#1643A2', accent:'#FFD43B' },
  settings: { primary:'#4C45B8', secondary:'#2357B9', accent:'#99F2D2' },
  assistant: { primary:'#5838C8', secondary:'#1B74D1', accent:'#FFD86B' },
  utility: { primary:'#244C79', secondary:'#127A91', accent:'#8FF0FF' },
  home: { primary:'#1685FF', secondary:'#0649B8', accent:'#FFD43B' },
})

const ALLOWED_MASCOTS = new Set(['happy', 'cool', 'king', 'shield', 'laptop', 'wave', 'zen', 'cheer', 'tablet', 'angry', 'cry'])
const renderCache = new Map()
const imageCache = new Map()
const localAssetCache = new Map()
let browserPromise = null
let activeRenders = 0
const renderWaiters = []

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function plainText(value = '') {
  return String(value)
    .replace(/<@!?([0-9]+)>/g, 'membro')
    .replace(/<#([0-9]+)>/g, 'canal')
    .replace(/<@&([0-9]+)>/g, 'cargo')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/[*_~`>|#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function statusFromText(text) {
  if (/(?:❌|⛔|erro|falha|não consegui|sem permissão|apenas admin)/iu.test(text)) return 'error'
  if (/(?:⚠|atenção|expirad|ainda não|não há|nada foi)/iu.test(text)) return 'warning'
  if (/(?:✅|concluíd|sucesso|publicado|configurado|adicionad|registado)/iu.test(text)) return 'success'
  return 'info'
}

function numberTokens(text) {
  return [...String(text).matchAll(/\b(\d{1,6})(?:[.,](\d+))?\b/g)]
    .map((match) => Number(`${match[1]}${match[2] ? `.${match[2]}` : ''}`))
    .filter(Number.isFinite)
    .slice(0, 5)
}

function progressFromText(text) {
  const matches = [...String(text).matchAll(/\b(\d{1,6})\s*(?:de|\/|em)\s*(\d{1,6})\b/giu)]
  const match = matches.find((item) => Number(item[2]) > 0 && Number(item[1]) <= Number(item[2]))
  return match ? Math.round((Number(match[1]) / Number(match[2])) * 100) : null
}

function payloadData(payload) {
  const normalized = typeof payload === 'string' ? { content: payload } : (payload || {})
  const embeds = (normalized.embeds || []).map((item) => typeof item?.toJSON === 'function' ? item.toJSON() : item).filter(Boolean)
  const first = embeds[0] || {}
  const fields = embeds.flatMap((embed) => embed.fields || []).slice(0, 6).map((field) => ({
    name: plainText(field.name).slice(0, 46),
    value: plainText(field.value).slice(0, 96),
  }))
  const content = plainText(normalized.content || first.description || '')
  const title = plainText(first.title || '').slice(0, 72)
  const fullText = [title, content, ...fields.flatMap((field) => [field.name, field.value])].join(' ')
  return { title, content: content.slice(0, 360), fields, status: statusFromText(fullText), numbers: numberTokens(fullText), progress: progressFromText(fullText) }
}

function validColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || '') ? value.toUpperCase() : fallback
}

function guildVisualSettings(guildId) {
  const settings = guildId ? Database.getGuildSettings(guildId) || {} : {}
  return {
    primary: validColor(settings.visual_ui_primary_color, '#1685FF'),
    accent: validColor(settings.visual_ui_accent_color, '#FFD43B'),
    customPrimary: /^#[0-9a-f]{6}$/i.test(settings.visual_ui_primary_color || '') && settings.visual_ui_primary_color.toUpperCase() !== '#1685FF',
    customAccent: /^#[0-9a-f]{6}$/i.test(settings.visual_ui_accent_color || '') && settings.visual_ui_accent_color.toUpperCase() !== '#FFD43B',
    style: ['playful', 'night', 'clean'].includes(settings.visual_ui_style) ? settings.visual_ui_style : 'playful',
    mascot: ALLOWED_MASCOTS.has(settings.visual_ui_mascot) ? settings.visual_ui_mascot : 'auto',
    density: ['compact', 'balanced', 'showcase'].includes(settings.visual_ui_density) ? settings.visual_ui_density : 'balanced',
  }
}

function localMascotData(name) {
  const safeName = ALLOWED_MASCOTS.has(name) ? name : 'happy'
  if (localAssetCache.has(safeName)) return localAssetCache.get(safeName)
  try {
    const data = fs.readFileSync(path.join(PROJECT_ROOT, 'public', 'img', 'emotes', `${safeName}.png`))
    const value = `data:image/png;base64,${data.toString('base64')}`
    localAssetCache.set(safeName, value)
    return value
  } catch {
    return ''
  }
}

function visualKind(root, action) {
  if (root === 'perfil') return 'profile'
  if (root === 'comunidade' && /sorteio/.test(action)) return 'giveaway'
  if (root === 'comunidade' && /equipa/.test(action)) return 'lfg'
  if (root === 'comunidade' && /enquete|sugerir/.test(action)) return 'poll'
  if (root === 'comunidade') return 'event'
  if (root === 'audio') return 'audio'
  if (root === 'moderar') return 'moderation'
  if (root === 'suporte') return 'support'
  if (root === 'servidor') return 'server'
  if (root === 'configurar') return 'settings'
  if (root === 'assistente') return 'assistant'
  if (root === 'utilidade') return 'utility'
  return 'home'
}

export function getVisualContext(interaction, payload, override = {}) {
  let root = 'system'
  let action = 'resposta'
  if (interaction?.isChatInputCommand?.()) {
    root = interaction.commandName || root
    action = interaction.options?.getSubcommand?.(false) || 'painel'
  } else if (interaction?.customId) {
    const id = interaction.customId.replace(/^nodi_nav:/, 'nodi:')
    const [first, second] = id.split(/[:_]/)
    root = first || root
    action = second || interaction.componentType || 'interação'
  }
  if (override.root) root = override.root
  if (override.action) action = override.action
  const experience = EXPERIENCES[root] || EXPERIENCES.system
  const data = payloadData(payload)
  let user = interaction?.user
  if (interaction?.isChatInputCommand?.()) {
    try { user = interaction.options?.getUser?.('membro') || interaction.options?.getUser?.('user') || user } catch {}
  }
  const guild = interaction?.guild
  const appearance = guildVisualSettings(guild?.id)
  const status = override.status || data.status
  const reactiveMascot = status === 'error' ? 'angry' : status === 'warning' ? 'cry' : experience.mascot
  const mascot = appearance.mascot === 'auto' ? reactiveMascot : appearance.mascot
  const phrase = status === 'error'
    ? 'Não deu desta vez. Vê o que está a faltar.'
    : status === 'warning'
      ? 'Espera — falta confirmar uma coisa.'
      : status === 'success'
        ? 'Pronto! Já ficou tratado.'
        : experience.phrase
  return {
    root,
    action,
    kind: visualKind(root, action),
    experience,
    appearance,
    mascot,
    mascotData: localMascotData(mascot),
    phrase,
    status,
    title: override.title || data.title || `${root.charAt(0).toUpperCase()}${root.slice(1)} · ${action.replaceAll('-', ' ')}`,
    description: override.description || data.content || 'A tua interface está pronta com os dados desta comunidade.',
    fields: override.fields || data.fields,
    numbers: override.numbers || data.numbers,
    progress: Math.max(4, Math.min(100, Number(override.progress ?? data.progress ?? 68))),
    hasRealProgress: override.progress != null || data.progress != null,
    userName: user?.globalName || user?.displayName || user?.username || 'Membro',
    userAvatar: user?.displayAvatarURL?.({ extension: 'png', size: 256 }) || '',
    guildName: guild?.name || 'Noddy',
    guildIcon: guild?.iconURL?.({ extension: 'png', size: 256 }) || '',
    memberCount: guild?.memberCount || null,
    channelName: interaction?.channel?.name || 'Discord',
    timestamp: new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
  }
}

function moduleVisual(model, fields) {
  const value = (index, fallback) => escapeHtml(fields[index]?.value || fallback)
  const name = (index, fallback) => escapeHtml(fields[index]?.name || fallback)
  const progress = model.hasRealProgress ? model.progress : 68
  if (model.kind === 'profile') return `<div class="module-visual profile-visual"><div class="progress-ring" style="--p:${progress * 3.6}deg"><div><strong>${progress}%</strong><span>XP</span></div></div><div class="visual-copy"><span>PRÓXIMO OBJETIVO</span><strong>${value(0, 'Continua a participar')}</strong><small>${value(1, 'Ranking da comunidade')}</small></div><div class="rank-medal">${escapeHtml(model.experience.icon)}</div></div>`
  if (model.kind === 'giveaway') return `<div class="module-visual ticket-visual"><div class="ticket-stub"><span>GIVEAWAY</span><b>${value(0, 'Em preparação')}</b></div><div class="ticket-data"><span><i>01</i><b>${name(0, 'Duração')}</b></span><span><i>02</i><b>${name(1, 'Vencedores')}</b></span><span><i>03</i><b>${name(2, 'Participantes')}</b></span></div><div class="ticket-cut"></div></div>`
  if (model.kind === 'lfg') return `<div class="module-visual lfg-visual"><div class="player-slot active">1</div><div class="player-slot">2</div><div class="player-slot">3</div><div class="player-slot">4</div><div class="lfg-copy"><span>EQUIPA A FORMAR</span><b>${value(0, 'À procura de jogadores')}</b></div></div>`
  if (model.kind === 'event') return `<div class="module-visual event-visual"><div class="calendar"><b>${new Date().getDate()}</b><span>EVENTO</span></div><div class="visual-copy"><span>PRÓXIMA ATIVIDADE</span><strong>${value(0, model.title)}</strong><small>${value(1, 'Inscrições abertas')}</small></div></div>`
  if (model.kind === 'poll') return `<div class="module-visual poll-visual"><div class="poll-icon">✓</div><div class="poll-bars">${fields.slice(0, 4).map((field, index) => `<span><i style="width:${Math.max(12, Number.parseInt(field.value, 10) || (72 - index * 14))}%"></i><b>${escapeHtml(field.name)}</b></span>`).join('')}</div><div class="visual-copy"><span>VOTAÇÃO AO VIVO</span><strong>Os resultados atualizam aqui</strong></div></div>`
  if (model.kind === 'audio') return `<div class="module-visual audio-visual"><div class="play-disc"><i>▶</i></div><div class="equalizer">${[42,78,54,92,65,36,81,58,96,48,72,40].map((height) => `<i style="height:${height}%"></i>`).join('')}</div><div class="visual-copy"><span>AGORA A TOCAR</span><strong>${value(0, 'Fila do servidor')}</strong><small>${model.hasRealProgress ? `${progress}% da fila` : 'Controlos interativos abaixo'}</small></div></div>`
  if (model.kind === 'moderation') return `<div class="module-visual moderation-visual"><div class="security-mark">✓</div><div class="visual-copy"><span>ESTADO DE SEGURANÇA</span><strong>${value(1, model.status === 'error' ? 'Ação bloqueada' : 'Protegido')}</strong><small>${value(0, 'Registo de auditoria ativo')}</small></div><div class="risk-meter"><i class="on"></i><i class="${/médio|alto/i.test(fields[1]?.value || '') ? 'on' : ''}"></i><i class="${/alto/i.test(fields[1]?.value || '') ? 'on danger' : ''}"></i></div></div>`
  if (model.kind === 'support') return `<div class="module-visual support-visual"><div class="chat-bubble first">Pedido recebido</div><div class="chat-bubble second">${value(0, 'A equipa vai responder aqui')}</div><div class="privacy-lock">● PRIVADO</div></div>`
  if (model.kind === 'server') return `<div class="module-visual server-visual"><div class="health-gauge" style="--p:${progress * 3.6}deg"><div><strong>${progress}</strong><span>SAÚDE</span></div></div><div class="server-nodes"><span><i>◫</i><b>${value(0, 'Canais')}</b></span><span><i>♟</i><b>${value(1, 'Cargos')}</b></span></div></div>`
  if (model.kind === 'settings') return `<div class="module-visual settings-visual"><span><i class="toggle on"></i><b>Automação</b></span><span><i class="toggle on"></i><b>Permissões</b></span><span><i class="toggle"></i><b>Opcional</b></span></div>`
  if (model.kind === 'assistant') return `<div class="module-visual assistant-visual"><div class="assistant-dot">✦</div><div class="typing"><i></i><i></i><i></i></div><div class="visual-copy"><span>RESPOSTA CONTEXTUAL</span><strong>O Noddy está contigo</strong></div></div>`
  if (model.kind === 'utility') return `<div class="module-visual utility-visual"><div class="utility-icon">${escapeHtml(model.experience.icon)}</div><div class="visual-copy"><span>CONSULTA RÁPIDA</span><strong>${escapeHtml(model.action.replaceAll('-', ' '))}</strong><small>Dados atuais do Discord</small></div><div class="utility-check">✓ VERIFICADO</div></div>`
  return `<div class="signal"><i></i><i></i><i></i><i></i><i></i></div>`
}

function browserPath() {
  const candidates = [
    process.env.VISUAL_UI_BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean)
  return candidates.find((candidate) => fs.existsSync(candidate)) || undefined
}

async function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({
      headless: true,
      executablePath: browserPath(),
      timeout: RENDER_TIMEOUT,
      args: ['--disable-gpu', '--disable-dev-shm-usage', '--no-sandbox', '--no-first-run', '--no-default-browser-check'],
    }).catch((error) => { browserPromise = null; throw error })
  }
  const browser = await browserPromise
  if (!browser.connected) { browserPromise = null; return getBrowser() }
  return browser
}

async function acquireSlot() {
  if (activeRenders < MAX_CONCURRENCY) { activeRenders += 1; return }
  await new Promise((resolve) => renderWaiters.push(resolve))
  activeRenders += 1
}

function releaseSlot() {
  activeRenders = Math.max(0, activeRenders - 1)
  renderWaiters.shift()?.()
}

function cacheGet(key) {
  const item = renderCache.get(key)
  if (!item || Date.now() - item.createdAt > CACHE_TTL) { renderCache.delete(key); return null }
  renderCache.delete(key)
  renderCache.set(key, item)
  return item.buffer
}

function cacheSet(key, buffer) {
  renderCache.set(key, { buffer, createdAt: Date.now() })
  while (renderCache.size > CACHE_MAX) renderCache.delete(renderCache.keys().next().value)
}

async function imageDataUrl(url) {
  if (!url) return ''
  const cached = imageCache.get(url)
  if (cached && Date.now() - cached.createdAt < 900_000) return cached.value
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2_000) })
    if (!response.ok) return ''
    const source = Buffer.from(await response.arrayBuffer())
    if (source.length > 5_000_000) return ''
    const png = await sharp(source).resize(192, 192, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer()
    const value = `data:image/png;base64,${png.toString('base64')}`
    imageCache.set(url, { value, createdAt: Date.now() })
    if (imageCache.size > 128) imageCache.delete(imageCache.keys().next().value)
    return value
  } catch { return '' }
}

function buildHtml(model) {
  const statusLabels = { success: 'PRONTO', warning: 'ATENÇÃO', error: 'PRECISA DE AJUDA', info: 'AO VIVO' }
  const statusIcons = { success: '✓', warning: '!', error: '×', info: '●' }
  const fields = (model.fields.length ? model.fields : [
    { name: 'SERVIDOR', value: model.guildName },
    { name: 'CANAL', value: `#${model.channelName}` },
    { name: 'ESTADO', value: statusLabels[model.status] },
  ]).slice(0, model.appearance.density === 'showcase' ? 2 : 4)
  const visual = moduleVisual(model, model.fields)
  const palette = EXPERIENCE_PALETTES[model.kind] || EXPERIENCE_PALETTES.home
  const primary = model.appearance.customPrimary ? model.appearance.primary : palette.primary
  const secondary = model.appearance.customPrimary ? '#102D68' : palette.secondary
  const accent = model.appearance.customAccent ? model.appearance.accent : palette.accent
  const clean = model.appearance.style === 'clean'
  const night = model.appearance.style === 'night'
  const surface = clean ? '#ffffffee' : '#07152dcc'
  const ink = clean ? '#102044' : '#ffffff'
  const muted = clean ? '#53647f' : '#dceaff'
  const background = clean
    ? `linear-gradient(145deg,#f8fbff 0%,${primary}35 100%)`
    : night
      ? `radial-gradient(circle at 86% 16%,${primary}88,transparent 34%),linear-gradient(145deg,#050b1a,#0b1e43)`
      : `radial-gradient(circle at 83% 12%,#ffffff42,transparent 30%),linear-gradient(145deg,${primary},${secondary})`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}html,body{margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:transparent;font-family:"Segoe UI",Inter,Arial,sans-serif}.canvas{position:relative;width:100%;height:100%;overflow:hidden;border-radius:44px;background:${background};color:${ink};isolation:isolate}.canvas:before{content:"";position:absolute;inset:0;opacity:.17;background-image:radial-gradient(circle,#fff 2px,transparent 2.5px);background-size:44px 44px;transform:rotate(-8deg) scale(1.2)}
    .orb{position:absolute;border-radius:999px;border:2px solid #ffffff24}.o1{width:330px;height:330px;right:-90px;top:-130px}.o2{width:210px;height:210px;right:250px;bottom:-140px}.star{position:absolute;color:${accent};font-size:34px;font-weight:900;filter:drop-shadow(0 8px 12px #0003)}.s1{right:385px;top:65px;transform:rotate(18deg)}.s2{right:62px;bottom:58px;font-size:24px}.s3{left:48px;bottom:42px;font-size:20px}
    .top{position:absolute;left:54px;right:54px;top:42px;height:58px;display:flex;align-items:center;justify-content:space-between;z-index:4}.brand{display:flex;align-items:center;gap:14px}.brand-mark{width:52px;height:52px;border-radius:18px;background:${accent};color:#132347;display:grid;place-items:center;font-size:24px;font-weight:1000;box-shadow:0 12px 28px #001d5a55, inset 0 2px #fff8}.brand-copy b{display:block;font-size:16px;letter-spacing:.22em}.brand-copy span{display:block;font-size:11px;color:${muted};opacity:.8;margin-top:4px;letter-spacing:.12em}.status{display:flex;align-items:center;gap:9px;padding:11px 15px;border-radius:16px;background:${surface};border:1px solid #ffffff2b;box-shadow:0 12px 32px #00143c2c;font-size:11px;font-weight:900;letter-spacing:.12em}.status i{width:21px;height:21px;border-radius:8px;display:grid;place-items:center;background:${accent};color:#102044;font-style:normal}
    .content{position:absolute;z-index:3;left:54px;top:126px;width:730px}.eyebrow{display:inline-flex;align-items:center;gap:9px;padding:9px 14px;border-radius:999px;background:${surface};border:1px solid #ffffff26;font-size:11px;font-weight:950;letter-spacing:.13em;box-shadow:0 14px 28px #00143c24}.eyebrow b{color:${accent};font-size:15px}.command{margin-top:21px;color:${accent};font:800 14px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.02em}h1{font-size:${model.appearance.density === 'compact' ? 42 : 50}px;line-height:1.01;letter-spacing:-.052em;margin:10px 0 13px;max-width:720px;text-wrap:balance}.description{font-size:17px;line-height:1.48;color:${muted};max-width:700px;min-height:50px;font-weight:520}
    .signal{margin-top:19px;display:flex;gap:8px}.signal i{width:44px;height:8px;border-radius:99px;background:#ffffff38}.signal i:nth-child(-n+3){background:${accent}}.module-visual{margin-top:17px;width:650px;height:82px;border-radius:23px;background:${surface};border:1px solid #ffffff29;box-shadow:0 16px 34px #00143c26;display:flex;align-items:center;position:relative;overflow:hidden}.visual-copy{min-width:0;display:flex;flex-direction:column}.visual-copy span{font-size:9px;font-weight:950;letter-spacing:.14em;color:${muted};opacity:.7}.visual-copy strong{font-size:15px;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:340px}.visual-copy small{font-size:10px;color:${muted};opacity:.75;margin-top:3px}
    .profile-visual{padding:9px 18px;gap:16px}.progress-ring,.health-gauge{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(${accent} var(--p),#ffffff22 0);position:relative;flex:0 0 auto}.progress-ring:after,.health-gauge:after{content:"";position:absolute;inset:7px;border-radius:50%;background:${surface}}.progress-ring div,.health-gauge div{position:relative;z-index:2;text-align:center}.progress-ring strong,.health-gauge strong{display:block;font-size:15px}.progress-ring span,.health-gauge span{display:block;font-size:7px;letter-spacing:.12em;color:${muted}}.rank-medal{margin-left:auto;width:50px;height:50px;border-radius:17px;background:${accent};display:grid;place-items:center;color:#102044;font-size:23px}
    .ticket-visual{border-style:dashed}.ticket-stub{height:100%;width:168px;padding:18px;border-right:1px dashed #ffffff45;display:flex;flex-direction:column;justify-content:center}.ticket-stub span{font-size:9px;letter-spacing:.16em;color:${accent};font-weight:950}.ticket-stub b{font-size:13px;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ticket-data{display:flex;gap:28px;padding:0 24px}.ticket-data span{display:flex;flex-direction:column}.ticket-data i{font-style:normal;color:${accent};font-size:10px;font-weight:950}.ticket-data b{font-size:10px;margin-top:5px;color:${muted}}.ticket-cut{position:absolute;right:-13px;width:26px;height:26px;border-radius:50%;background:${primary}}
    .lfg-visual{padding:15px;gap:9px}.player-slot{width:46px;height:46px;border-radius:16px;border:1px dashed #ffffff45;display:grid;place-items:center;font-weight:900;color:${muted}}.player-slot.active{background:${accent};color:#102044;border-style:solid}.lfg-copy{margin-left:12px}.lfg-copy span{display:block;font-size:9px;letter-spacing:.14em;color:${muted}}.lfg-copy b{display:block;margin-top:6px;font-size:13px}.event-visual{padding:11px 18px;gap:16px}.calendar{width:58px;height:58px;border-radius:17px;background:${accent};color:#102044;display:grid;place-items:center}.calendar b{font-size:24px;line-height:18px}.calendar span{font-size:7px;font-weight:950;letter-spacing:.1em}
    .poll-visual{padding:11px 18px;gap:16px}.poll-icon{width:56px;height:56px;border-radius:18px;background:${accent};color:#102044;display:grid;place-items:center;font-size:24px;font-weight:1000}.poll-bars{width:210px;display:flex;flex-direction:column;gap:6px}.poll-bars span{height:8px;border-radius:99px;background:#ffffff15;position:relative}.poll-bars i{display:block;height:100%;border-radius:99px;background:${accent}}.poll-bars b{position:absolute;left:calc(100% + 8px);top:-2px;font-size:7px;white-space:nowrap;color:${muted};display:none}.poll-visual .visual-copy{margin-left:8px}
    .audio-visual{padding:10px 18px;gap:17px}.play-disc{width:56px;height:56px;border-radius:50%;background:${accent};display:grid;place-items:center;color:#102044;box-shadow:0 0 0 6px #ffffff12}.play-disc i{font-style:normal;margin-left:3px}.equalizer{width:150px;height:48px;display:flex;align-items:center;gap:5px}.equalizer i{width:6px;border-radius:99px;background:linear-gradient(${accent},#fff);opacity:.9}.audio-visual .visual-copy strong{max-width:230px}
    .moderation-visual{padding:12px 18px;gap:16px}.security-mark{width:56px;height:56px;border-radius:19px;background:${accent};display:grid;place-items:center;color:#102044;font-size:25px;font-weight:1000}.risk-meter{margin-left:auto;display:flex;gap:5px}.risk-meter i{width:27px;height:8px;border-radius:99px;background:#ffffff20}.risk-meter i.on{background:${accent}}.risk-meter i.danger{background:#ff5d6c}.support-visual{padding:11px 18px;gap:10px}.chat-bubble{padding:10px 14px;border-radius:15px;font-size:11px;font-weight:750;background:#ffffff13}.chat-bubble.first{border-bottom-left-radius:4px}.chat-bubble.second{background:${accent};color:#102044;border-bottom-right-radius:4px}.privacy-lock{margin-left:auto;font-size:8px;letter-spacing:.13em;color:${muted};font-weight:900}
    .server-visual{padding:9px 18px;gap:24px}.server-nodes{display:flex;gap:12px}.server-nodes span{min-width:180px;border-radius:15px;background:#ffffff0d;padding:10px 13px;display:flex;gap:10px;align-items:center}.server-nodes i{font-style:normal;color:${accent};font-size:18px}.server-nodes b{font-size:11px}.settings-visual{padding:13px 18px;gap:10px}.settings-visual>span{flex:1;padding:10px 12px;border-radius:15px;background:#ffffff0d;display:flex;align-items:center;gap:9px}.settings-visual b{font-size:10px}.toggle{width:27px;height:15px;border-radius:99px;background:#ffffff2c;position:relative}.toggle:after{content:"";position:absolute;width:11px;height:11px;left:2px;top:2px;border-radius:50%;background:white}.toggle.on{background:${accent}}.toggle.on:after{left:14px}.assistant-visual{padding:12px 18px;gap:16px}.assistant-dot{width:54px;height:54px;border-radius:18px;background:${accent};color:#102044;display:grid;place-items:center;font-size:23px}.typing{display:flex;gap:5px;padding:13px 16px;border-radius:16px;background:#ffffff10}.typing i{width:7px;height:7px;border-radius:50%;background:${muted}}
    .utility-visual{padding:12px 18px;gap:16px}.utility-icon{width:56px;height:56px;border-radius:19px;background:${accent};color:#102044;display:grid;place-items:center;font-size:24px}.utility-check{margin-left:auto;padding:9px 12px;border-radius:12px;background:#ffffff10;color:${muted};font-size:8px;font-weight:950;letter-spacing:.12em}
    .fields{position:absolute;left:54px;bottom:42px;width:755px;display:grid;grid-template-columns:repeat(${Math.min(fields.length,4)},1fr);gap:11px;z-index:5}.field{min-width:0;padding:15px 16px;border-radius:20px;background:${surface};border:1px solid #ffffff29;box-shadow:0 16px 34px #00143c28}.field span{display:block;font-size:9px;font-weight:950;letter-spacing:.14em;color:${muted};opacity:.75}.field strong{display:block;font-size:14px;margin-top:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.field:first-child{border-bottom:3px solid ${accent}}
    .mascot-zone{position:absolute;right:25px;top:112px;width:360px;height:500px;z-index:4}.speech{position:absolute;right:70px;top:0;max-width:245px;padding:14px 17px;border-radius:22px 22px 5px 22px;background:#fff;color:#16213e;font-size:13px;font-weight:850;line-height:1.25;box-shadow:0 18px 35px #00143c42;z-index:3}.mascot{position:absolute;right:2px;bottom:30px;width:${model.appearance.density === 'showcase' ? 350 : 318}px;height:auto;image-rendering:auto;filter:drop-shadow(0 28px 24px #00123855);transform:rotate(1deg)}.identity{position:absolute;right:44px;bottom:2px;display:flex;align-items:center;gap:10px;padding:9px 13px;border-radius:18px;background:${surface};border:1px solid #ffffff2b;box-shadow:0 12px 30px #00143c35;z-index:5}.identity img,.avatar-fallback{width:38px;height:38px;border-radius:13px;object-fit:cover;background:${primary};border:2px solid ${accent}}.identity b{display:block;font-size:12px;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.identity span{display:block;font-size:9px;color:${muted};margin-top:3px}.footer{position:absolute;right:54px;bottom:20px;font-size:9px;color:${muted};opacity:.62;z-index:7;letter-spacing:.1em}
    .layout-moderar .canvas{}.layout-moderar .eyebrow,.layout-servidor .eyebrow{transform:rotate(-1deg)}.layout-audio .o2{box-shadow:0 0 0 18px #ffffff0a,0 0 0 36px #ffffff08}.layout-comunidade .mascot{transform:rotate(-3deg) scale(1.04)}.density-compact .mascot-zone{transform:scale(.9);transform-origin:bottom right}.density-showcase .content{width:670px}.density-showcase .fields{width:680px}
  </style></head><body class="layout-${escapeHtml(model.root)} density-${escapeHtml(model.appearance.density)}"><div class="canvas"><i class="orb o1"></i><i class="orb o2"></i><b class="star s1">✦</b><b class="star s2">✦</b><b class="star s3">●</b><header class="top"><div class="brand"><div class="brand-mark">N</div><div class="brand-copy"><b>NODDY</b><span>UM BOT. TODO O SERVIDOR.</span></div></div><div class="status"><i>${statusIcons[model.status]}</i>${statusLabels[model.status]}</div></header><main class="content"><div class="eyebrow"><b>${escapeHtml(model.experience.icon)}</b>${escapeHtml(model.experience.label)} · ${escapeHtml(model.guildName)}</div><div class="command">/${escapeHtml(model.root)} ${escapeHtml(model.action)}</div><h1>${escapeHtml(model.title)}</h1><div class="description">${escapeHtml(model.description)}</div>${visual}</main><section class="fields">${fields.map((field) => `<div class="field"><span>${escapeHtml(field.name)}</span><strong>${escapeHtml(field.value)}</strong></div>`).join('')}</section><aside class="mascot-zone"><div class="speech">${escapeHtml(model.phrase)}</div>${model.mascotData ? `<img class="mascot" src="${model.mascotData}" alt="Noddy">` : ''}<div class="identity">${model.userAvatar ? `<img src="${model.userAvatar}" alt="">` : '<div class="avatar-fallback"></div>'}<div><b>${escapeHtml(model.userName)}</b><span>#${escapeHtml(model.channelName)} · ${escapeHtml(model.timestamp)}</span></div></div></aside><div class="footer">INTERFACE GERADA COM DADOS DO SERVIDOR</div></div></body></html>`
}

export async function renderVisualResponse(interaction, payload, override = {}) {
  if (!ENABLED) return null
  const model = getVisualContext(interaction, payload, override)
  const [userAvatar, guildIcon] = await Promise.all([imageDataUrl(model.userAvatar), imageDataUrl(model.guildIcon)])
  model.userAvatar = userAvatar
  model.guildIcon = guildIcon
  const key = crypto.createHash('sha256').update(JSON.stringify({ model, width: WIDTH, height: HEIGHT, design: 3 })).digest('hex')
  const cached = cacheGet(key)
  if (cached) return visualResult(cached, model, true, 0)

  await acquireSlot()
  const startedAt = performance.now()
  let page
  try {
    const browser = await getBrowser()
    page = await browser.newPage()
    page.setDefaultTimeout(RENDER_TIMEOUT)
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 })
    await page.setContent(buildHtml(model), { waitUntil: 'domcontentloaded', timeout: RENDER_TIMEOUT })
    const raw = await page.screenshot({ type: 'png', omitBackground: true, captureBeyondViewport: false })
    const buffer = await sharp(raw).png({ compressionLevel: 9, palette: true, effort: 8 }).toBuffer()
    cacheSet(key, buffer)
    return visualResult(buffer, model, false, Math.round(performance.now() - startedAt))
  } finally {
    await page?.close().catch(() => {})
    releaseSlot()
  }
}

function visualResult(buffer, model, cacheHit, renderMs) {
  const slug = `${model.root}-${model.action}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 48)
  return { buffer, name: `nodi-${slug || 'interface'}.png`, altText: `${model.title}. ${model.description}`.slice(0, 900), cacheHit, renderMs }
}

export async function warmVisualRenderer() {
  if (!ENABLED) return false
  try { await getBrowser(); return true } catch (error) {
    console.warn('[Visual UI] Renderização visual indisponível; respostas textuais continuam ativas:', error.message)
    return false
  }
}

export function visualRendererStats() {
  return { enabled: ENABLED, cacheEntries: renderCache.size, imageCacheEntries: imageCache.size, activeRenders, maxConcurrency: MAX_CONCURRENCY }
}

export async function closeVisualRenderer() {
  const browser = await browserPromise?.catch(() => null)
  browserPromise = null
  await browser?.close().catch(() => {})
}

export const __visualTestUtils = { escapeHtml, plainText, payloadData, progressFromText, buildHtml }
