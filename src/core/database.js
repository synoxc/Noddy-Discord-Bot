import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const configuredDataDir = process.env.XPK_DATA_DIR?.trim()
const databasePath = process.env.XPK_DB_PATH?.trim()
  || (configuredDataDir ? path.join(configuredDataDir, 'xpk-manager.sqlite') : path.join(__dirname, '..', '..', 'xpk-manager.sqlite'))
fs.mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true })
const db = new DatabaseSync(databasePath)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    afk_channel_id TEXT,
    afk_delay_ms INTEGER NOT NULL DEFAULT 300000,
    mod_log_channel_id TEXT,
    ticket_category_id TEXT,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS xp (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    messages INTEGER NOT NULL DEFAULT 0,
    voice_seconds INTEGER NOT NULL DEFAULT 0,
    last_chat_xp_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS moderation_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target_id TEXT,
    reason TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pending_actions (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tickets (
    channel_id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    opener_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    claimed_by TEXT,
    created_at INTEGER NOT NULL,
    closed_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS undo_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS voice_consent (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    consented_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS audio_consent (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    consented_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS voice_transcripts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    transcript TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS privacy_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    affected_rows INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_moderation_log_guild_created ON moderation_log(guild_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS selfrole_mappings (
    guild_id TEXT NOT NULL,
    category TEXT NOT NULL,
    option_key TEXT NOT NULL,
    role_id TEXT NOT NULL,
    PRIMARY KEY (guild_id, category, option_key)
  );
  CREATE TABLE IF NOT EXISTS user_selfroles (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL,
    selected_keys TEXT NOT NULL DEFAULT '[]',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id, category)
  );
  CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT,
    rarity TEXT NOT NULL DEFAULT 'comum',
    trigger_type TEXT NOT NULL,
    trigger_value INTEGER NOT NULL,
    reward_role_id TEXT
  );
  CREATE TABLE IF NOT EXISTS user_achievements (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    achievement_id TEXT NOT NULL,
    unlocked_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id, achievement_id)
  );
  CREATE INDEX IF NOT EXISTS idx_user_achievements_guild_user ON user_achievements(guild_id, user_id);
  CREATE TABLE IF NOT EXISTS achievement_context (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    current_value INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id, trigger_type)
  );
  CREATE TABLE IF NOT EXISTS patchnotes_feeds (
    guild_id TEXT NOT NULL,
    game TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    last_post_id TEXT,
    PRIMARY KEY (guild_id, game)
  );
  CREATE TABLE IF NOT EXISTS creator_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    account TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_content_id TEXT,
    last_checked_at INTEGER,
    created_at INTEGER NOT NULL,
    UNIQUE(guild_id, platform, account)
  );
  CREATE INDEX IF NOT EXISTS idx_creator_alerts_guild ON creator_alerts(guild_id, enabled);
  CREATE TABLE IF NOT EXISTS server_lockdowns (
    guild_id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- Eventos & Torneios (Parte 5/5)
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    game TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    date_text TEXT,
    prize TEXT,
    slots INTEGER NOT NULL DEFAULT 0,
    channel_id TEXT,
    actor_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS event_participants (
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (event_id, user_id)
  );

  -- Parcerias (aprovação da staff, via ticket)
  CREATE TABLE IF NOT EXISTS partnerships (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    requester_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT,
    reviewed_by TEXT,
    created_at INTEGER NOT NULL,
    reviewed_at INTEGER
  );

  -- Snapshots de servidores (para copiar servidores onde o bot não está)
  CREATE TABLE IF NOT EXISTS server_snapshots (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    source_id TEXT NOT NULL,
    source_name TEXT NOT NULL,
    captured_by TEXT,
    captured_at INTEGER NOT NULL,
    data TEXT NOT NULL
  );

  -- Auto-setup de canais (welcome, regras, ticket) — deduplicação
  CREATE TABLE IF NOT EXISTS channel_setup (
    channel_id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    guild_id TEXT NOT NULL,
    set_at INTEGER NOT NULL
  );

  -- Jogos grátis detetados (Epic e futuras plataformas) para evitar repetidos
  CREATE TABLE IF NOT EXISTS free_games (
    game_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    url TEXT,
    image TEXT,
    store TEXT NOT NULL DEFAULT 'Epic Games',
    ends_at INTEGER,
    found_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS free_games_posted (
    guild_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    posted_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, game_id)
  );

  -- Giveaways / Sorteios
  CREATE TABLE IF NOT EXISTS giveaways (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    prize TEXT NOT NULL,
    winners INTEGER NOT NULL DEFAULT 1,
    requirement TEXT,
    ends_at INTEGER NOT NULL,
    created_by TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    ended INTEGER NOT NULL DEFAULT 0,
    ended_at INTEGER,
    ended_by TEXT
  );
  CREATE TABLE IF NOT EXISTS giveaway_participants (
    giveaway_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    entered_at INTEGER NOT NULL,
    PRIMARY KEY (giveaway_id, user_id)
  );

  -- Enquetes e sugestões interativas da comunidade.
  CREATE TABLE IF NOT EXISTS community_polls (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    creator_id TEXT NOT NULL,
    question TEXT NOT NULL,
    options_json TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'poll',
    created_at INTEGER NOT NULL,
    closed_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS community_poll_votes (
    poll_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    choice INTEGER NOT NULL,
    voted_at INTEGER NOT NULL,
    PRIMARY KEY (poll_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_community_polls_guild ON community_polls(guild_id, created_at DESC);

  -- Base de subscrições. Nenhuma funcionalidade atual é bloqueada: esta tabela
  -- permite ativar planos futuros sem espalhar verificações pelo código todo.
  CREATE TABLE IF NOT EXISTS guild_entitlements (
    guild_id TEXT PRIMARY KEY,
    plan TEXT NOT NULL DEFAULT 'free',
    status TEXT NOT NULL DEFAULT 'active',
    source TEXT NOT NULL DEFAULT 'system',
    expires_at INTEGER,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    message TEXT NOT NULL,
    due_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    sent_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(sent_at, due_at);

  -- Memória persistente de moderação por utilizador.
  -- Guarda apenas resumos estruturados de eventos relevantes (não conversas integrais).
  CREATE TABLE IF NOT EXISTS mod_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    evidence TEXT,
    action TEXT,
    confidence REAL DEFAULT 0.5,
    moderator_id TEXT,
    source TEXT,
    facts TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_mod_memory_user_guild ON mod_memory(guild_id, user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_mod_memory_user ON mod_memory(user_id, created_at DESC);

  -- Auditoria das alterações à memória (quem, quando, o quê, motivo).
  CREATE TABLE IF NOT EXISTS mod_memory_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    subject_user_id TEXT,
    memory_id INTEGER,
    reason TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_mod_memory_audit_actor ON mod_memory_audit(actor_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS level_roles (
    guild_id TEXT NOT NULL,
    level INTEGER NOT NULL,
    role_id TEXT NOT NULL,
    PRIMARY KEY (guild_id, level)
  );

  -- Conhecimento do blueprint: jogos e categorias com emojis recomendados.
  CREATE TABLE IF NOT EXISTS blueprint_knowledge (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    keyword TEXT NOT NULL,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_blueprint_knowledge_key ON blueprint_knowledge(category, keyword);
`)

// Migração segura: adiciona colunas novas a tabelas existentes sem as recriar.
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

ensureColumn('guild_settings', 'achievements_channel_id', 'TEXT')
ensureColumn('guild_settings', 'ai_reply_channel_id', 'TEXT')
ensureColumn('guild_settings', 'ticket_logs_channel_id', 'TEXT')
ensureColumn('guild_settings', 'free_games_channel_id', 'TEXT')
ensureColumn('guild_settings', 'giveaways_channel_id', 'TEXT')
ensureColumn('guild_settings', 'nodi_guide_channel_id', 'TEXT')
ensureColumn('guild_settings', 'nodi_guide_initialized_at', 'INTEGER')
ensureColumn('guild_settings', 'visual_ui_enabled', 'INTEGER NOT NULL DEFAULT 1')
ensureColumn('guild_settings', 'visual_ui_primary_color', "TEXT NOT NULL DEFAULT '#1685FF'")
ensureColumn('guild_settings', 'visual_ui_accent_color', "TEXT NOT NULL DEFAULT '#FFD43B'")
ensureColumn('guild_settings', 'visual_ui_style', "TEXT NOT NULL DEFAULT 'playful'")
ensureColumn('guild_settings', 'visual_ui_mascot', "TEXT NOT NULL DEFAULT 'auto'")
ensureColumn('guild_settings', 'visual_ui_density', "TEXT NOT NULL DEFAULT 'balanced'")
ensureColumn('guild_settings', 'anti_raid', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'xp_multiplier', 'REAL NOT NULL DEFAULT 1.0')
ensureColumn('guild_settings', 'lfg_channel_id', 'TEXT')
ensureColumn('guild_settings', 'default_volume', 'INTEGER NOT NULL DEFAULT 100')
ensureColumn('guild_settings', 'voice_retention_days', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'dj_role_id', 'TEXT')
ensureColumn('guild_settings', 'ai_model', "TEXT NOT NULL DEFAULT 'auto'")
ensureColumn('guild_settings', 'ai_persona', "TEXT NOT NULL DEFAULT 'gamer'")
ensureColumn('guild_settings', 'automod_enabled', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'automod_bad_words', 'INTEGER NOT NULL DEFAULT 1')
ensureColumn('guild_settings', 'automod_spam', 'INTEGER NOT NULL DEFAULT 1')
ensureColumn('guild_settings', 'automod_invites', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'automod_caps', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'automod_links', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'automod_bad_words_json', "TEXT NOT NULL DEFAULT '[]'")
ensureColumn('guild_settings', 'automod_timeout_seconds', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'ai_ticket_enabled', 'INTEGER NOT NULL DEFAULT 0')
ensureColumn('guild_settings', 'ai_ticket_handoff', 'INTEGER NOT NULL DEFAULT 1')

seedBlueprintKnowledge()

function seedBlueprintKnowledge() {
  const seed = [
    ['jogo', 'minecraft', '⛏️'],
    ['jogo', 'fortnite', '🛡️'],
    ['jogo', 'rust', '🦀'],
    ['jogo', 'cs2', '🎯'],
    ['jogo', 'csgo', '🎯'],
    ['jogo', 'valorant', '🔫'],
    ['jogo', 'lol', '🗡️'],
    ['jogo', 'league of legends', '🗡️'],
    ['jogo', 'dota', '⚔️'],
    ['jogo', 'rocket league', '🚀'],
    ['jogo', 'gta', '🚗'],
    ['jogo', 'valorant', '🔫'],
    ['jogo', 'apex', '🪂'],
    ['jogo', 'warzone', '🎖️'],
    ['jogo', 'cod', '🪖'],
    ['jogo', 'call of duty', '🪖'],
    ['jogo', 'fifa', '⚽'],
    ['jogo', 'genshin', '⛩️'],
    ['jogo', 'elden ring', '👑'],
    ['jogo', 'roblox', '🧱'],
    ['jogo', 'among us', '🛸'],
    ['jogo', 'amongus', '🛸'],
    ['jogo', 'fall guys', '🫐'],
    ['jogo', 'poker', '🃏'],
    ['jogo', 'chess', '♟️'],
    ['jogo', 'xadrez', '♟️'],
    ['jogo', 'mafia', '🕵️'],
    ['jogo', 'minecraft', '⛏️'],
    ['jogo', 'terraria', '🌱'],
    ['jogo', 'stardew valley', '🚜'],
    ['jogo', 'animal crossing', '🐻'],
    ['jogo', 'overwatch', '🦉'],
    ['jogo', 'overwatch 2', '🦉'],
    ['jogo', 'hearthstone', '🎴'],
    ['jogo', 'path of exile', '💀'],
    ['jogo', 'diablo', '😈'],
    ['jogo', 'world of warcraft', '🐉'],
    ['jogo', 'wow', '🐉'],
    ['jogo', 'mario', '🍄'],
    ['jogo', 'zelda', '🗡️'],
    ['jogo', 'pokemon', '⚡'],
    ['jogo', 'cs', '🎯'],
    ['jogo', 'pubg', '🪂'],
    ['jogo', 'marvel rivals', '🛡️'],
    ['jogo', 'dead by daylight', '🔪'],
    ['jogo', 'rainbow six', '🏠'],
    ['jogo', 'seige', '🏠'],
    ['jogo', 'destiny', '🌌'],
    ['jogo', 'ark', '🦖'],
    ['jogo', 'the forest', '🌲'],
    ['jogo', 'phasmophobia', '👻'],
    ['jogo', 'lethal company', '🏭'],
    ['jogo', 'left 4 dead', '🧟'],
    ['jogo', 'counter strike', '🎯'],
    ['jogo', 'sonic', '💨'],
    ['jogo', 'doom', '☠️'],
    ['jogo', 'hollow knight', '🐛'],
    ['jogo', 'cuphead', '⚡'],
    ['jogo', 'stumble guys', '🤸'],
    ['jogo', 'brawl stars', '⭐'],
    ['jogo', 'clash royale', '👑'],
    ['jogo', 'clash of clans', '🏰'],
    ['jogo', 'minecraft pocket', '⛏️'],
    ['jogo', 'geometry dash', '📐'],
    ['jogo', 'osu', '🎵'],

    ['canal', 'geral', '💬'],
    ['canal', 'chat livre', '💬'],
    ['canal', 'conversa', '🗣️'],
    ['canal', 'introducoes', '👋'],
    ['canal', 'pt', '🇵🇹'],
    ['canal', 'regras', '📜'],
    ['canal', 'anuncios', '📢'],
    ['canal', 'novidades', '📰'],
    ['canal', 'atualizacoes', '🆕'],
    ['canal', 'eventos', '📅'],
    ['canal', 'sorteios', '🎉'],
    ['canal', 'promocoes', '🏷️'],
    ['canal', 'leilao', '🔨'],
    ['canal', 'staff', '🛡️'],
    ['canal', 'denuncias', '🚨'],
    ['canal', 'suporte', '🎫'],
    ['canal', 'ticket', '🎫'],
    ['canal', 'tickets', '🎫'],
    ['canal', 'ajuda', '❓'],
    ['canal', 'duvidas', '❓'],
    ['canal', 'faq', '📋'],
    ['canal', 'sugestoes', '💡'],
    ['canal', 'feedback', '📝'],
    ['canal', 'ideias', '💭'],
    ['canal', 'memes', '😂'],
    ['canal', 'humor', '😄'],
    ['canal', 'off topic', '🌪️'],
    ['canal', 'fora de contexto', '🤪'],
    ['canal', 'musica', '🎵'],
    ['canal', 'playlist', '🎶'],
    ['canal', 'streams', '📺'],
    ['canal', 'youtube', '📺'],
    ['canal', 'twitch', '📺'],
    ['canal', 'clipes', '🎬'],
    ['canal', 'clips', '🎬'],
    ['canal', 'media', '🖼️'],
    ['canal', 'imagens', '🖼️'],
    ['canal', 'arte', '🎨'],
    ['canal', 'videos', '🎥'],
    ['canal', 'gifs', '💫'],
    ['canal', 'games', '🎮'],
    ['canal', 'jogos', '🎮'],
    ['canal', 'jogar', '🕹️'],
    ['canal', 'lfg', '🎮'],
    ['canal', 'team', '🎮'],
    ['canal', 'ranked', '🏆'],
    ['canal', 'rank', '🏆'],
    ['canal', 'cab', '🏆'],
    ['canal', 'guia', '📖'],
    ['canal', 'tutoriais', '📖'],
    ['canal', 'comandos', '🤖'],
    ['canal', 'bots', '🤖'],
    ['canal', 'bot', '🤖'],
    ['canal', 'log', '📄'],
    ['canal', 'logs', '📄'],
    ['canal', 'moderacao', '🔒'],
    ['canal', 'report', '🚩'],
    ['canal', 'afk', '🌙'],
    ['canal', 'bar', '🥳'],
    ['canal', 'quiz', '❔'],
    ['canal', 'trivia', '🧠'],
    ['canal', 'musica pedido', '🎵'],
    ['canal', 'request', '📨'],
    ['canal', 'pedidos', '📨'],
    ['canal', 'regras codigo', '📜'],
    ['canal', 'codigos', '🔢'],
    ['canal', 'crivancas', '🎮'],
    ['canal', 'voz geral', '🔊'],
    ['canal', 'voz', '🎧'],
    ['canal', 'conferencia', '🎙️'],
    ['canal', 'watch', '🍿'],
    ['canal', 'cinema', '🍿'],
    ['canal', 'study', '📚'],
    ['canal', 'estudo', '📚'],
    ['canal', 'respostas-ia', '🤖'],
    ['canal', 'chat-ia', '💬'],
    ['canal', 'lfg-valorant', '🎯'],
    ['canal', 'scrims', '⚔️'],
    ['canal', 'torneios', '🏆'],
    ['canal', 'clips', '🎬'],
    ['canal', 'lineups', '🎯'],
    ['canal', 'news-valorant', '📰'],
    ['canal', 'news-esports', '🏆'],
    ['canal', 'duo', '🔊'],
    ['canal', 'trio', '🔊'],
    ['canal', 'squad', '🔊'],
    ['canal', 'competitive', '🎯'],
    ['canal', 'unrated', '🎮'],
    ['canal', 'abrir-ticket', '🎫'],
    ['canal', 'cargos', '🎭'],
    ['canal', 'boas-vindas', '👋'],

    ['emoji', 'verde', '🟢'],
    ['emoji', 'vermelho', '🔴'],
    ['emoji', 'azul', '🔵'],
    ['emoji', 'amarelo', '🟡'],
    ['emoji', 'roxo', '🟣'],
    ['emoji', 'laranja', '🟠'],
    ['emoji', 'rosa', '🌸'],
    ['emoji', 'preto', '⬛'],
    ['emoji', 'branco', '⬜'],
    ['emoji', 'tick', '✅'],
    ['emoji', 'cruz', '❌'],
    ['emoji', 'coração', '❤️'],
    ['emoji', 'estrela', '⭐'],
    ['emoji', 'fogo', '🔥'],
    ['emoji', 'foguete', '🚀'],
    ['emoji', 'cerebro', '🧠'],
    ['emoji', 'alvo', '🎯'],
    ['emoji', 'deposito', '💰'],
    ['emoji', 'dinheiro', '💰'],
    ['emoji', 'moeda', '🪙'],
    ['emoji', 'presente', '🎁'],
    ['emoji', 'trophy', '🏆'],
    ['emoji', 'trofeu', '🏆'],

    // Vocabulário Valorant — agentes, elos, modos, mapas, VCT e LFG
    ['valorant', 'jett', '💨'],
    ['valorant', 'reyna', '👁️'],
    ['valorant', 'omen', '🌫️'],
    ['valorant', 'sova', '🏹'],
    ['valorant', 'cypher', '🕵️'],
    ['valorant', 'killjoy', '🤖'],
    ['valorant', 'clove', '🧄'],
    ['valorant', 'iso', '🏹'],
    ['valorant', 'fade', '🕷️'],
    ['valorant', 'phoenix', '🔥'],
    ['valorant', 'raze', '💣'],
    ['valorant', 'sage', '💠'],
    ['valorant', 'brimstone', '🛰️'],
    ['valorant', 'viper', '🐍'],
    ['valorant', 'astra', '🪐'],
    ['valorant', 'yoru', '🌀'],
    ['valorant', 'kayo', '🔋'],
    ['valorant', 'kay/o', '🔋'],
    ['valorant', 'chamber', '🍸'],
    ['valorant', 'neon', '⚡'],
    ['valorant', 'harbor', '🌊'],
    ['valorant', 'gekko', '🦎'],
    ['valorant', 'deadlock', '🕸️'],
    ['valorant', 'vyse', '🌹'],
    ['valorant', 'tejo', '🛰️'],
    ['valorant', 'waylay', '⚡'],
    ['valorant', 'duelista', '🗡️'],
    ['valorant', 'iniciador', '🔭'],
    ['valorant', 'controlador', '🎯'],
    ['valorant', 'sentinela', '🔒'],
    ['valorant', 'radiante', '👑'],
    ['valorant', 'imortal', '💎'],
    ['valorant', 'ascendente', '🚀'],
    ['valorant', 'diamante', '💠'],
    ['valorant', 'platina', '🥈'],
    ['valorant', 'ouro', '🥇'],
    ['valorant', 'prata', '🥉'],
    ['valorant', 'bronze', '🟤'],
    ['valorant', 'ferro', '⚙️'],
    ['valorant', 'ranked', '🏆'],
    ['valorant', 'competitivo', '🏆'],
    ['valorant', 'unrated', '🎮'],
    ['valorant', 'swiftplay', '⚡'],
    ['valorant', 'spike rush', '💥'],
    ['valorant', 'deathmatch', '🎯'],
    ['valorant', 'escalation', '📈'],
    ['valorant', 'premier', '🏅'],
    ['valorant', 'vct', '🏟️'],
    ['valorant', 'vcb', '🏟️'],
    ['valorant', 'masters', '🌍'],
    ['valorant', 'champions', '👑'],
    ['valorant', 'challengers', '🚩'],
    ['valorant', 'ascent', '🏰'],
    ['valorant', 'bind', '🏝️'],
    ['valorant', 'haven', '⛪'],
    ['valorant', 'split', '🏙️'],
    ['valorant', 'icebox', '🧊'],
    ['valorant', 'breeze', '🌴'],
    ['valorant', 'fracture', '🧩'],
    ['valorant', 'pearl', '🦪'],
    ['valorant', 'lotus', '🏛️'],
    ['valorant', 'sunset', '🌇'],
    ['valorant', 'abyss', '🕳️'],
    ['valorant', 'lineup', '🎯'],
    ['valorant', 'scrim', '⚔️'],
    ['valorant', 'lfg', '🎮'],
    ['valorant', 'elo', '🏆'],
    ['valorant', 'esports', '🏆'],
    ['valorant', 'das', '🕹️'],
    ['valorant', 'carregamentos', '📛'],
    ['valorant', 'bundle', '💎'],
    ['valorant', 'featured', '📌'],
    ['valorant', 'normal', '🛒'],
    ['valorant', 'vp', '💠'],
    ['valorant', 'radianite', '🔮'],
    ['valorant', 'agente', '🎯'],
    ['valorant', 'valorant portugal', '🇵🇹'],
  ]
  const stmt = db.prepare('INSERT OR IGNORE INTO blueprint_knowledge (category, keyword, value, created_at) VALUES (?, ?, ?, ?)')
  const now = Date.now()
  for (const [category, keyword, value] of seed) {
    stmt.run(category, keyword, value, now)
  }
}

export const Database = {
  close() {
    try {
      db.close()
    } catch {}
  },
  getGuildSettings(guildId) {
    if (!guildId) return null
    return db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId)
  },
  getGuildEntitlement(guildId) {
    const row = db.prepare('SELECT * FROM guild_entitlements WHERE guild_id = ?').get(guildId)
    if (!row) return { guild_id: guildId, plan: 'free', status: 'active', source: 'system', expires_at: null, metadata: {} }
    let metadata = {}
    try { metadata = JSON.parse(row.metadata_json || '{}') } catch {}
    const expired = row.expires_at && row.expires_at <= Date.now()
    return { ...row, plan: expired ? 'free' : row.plan, status: expired ? 'expired' : row.status, metadata }
  },
  createReminder({ id, guildId, channelId, userId, message, dueAt }) {
    db.prepare('INSERT INTO reminders (id, guild_id, channel_id, user_id, message, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, guildId, channelId, userId, message, dueAt, Date.now())
    return db.prepare('SELECT * FROM reminders WHERE id = ?').get(id)
  },
  listDueReminders(now = Date.now(), limit = 50) {
    return db.prepare('SELECT * FROM reminders WHERE sent_at IS NULL AND due_at <= ? ORDER BY due_at ASC LIMIT ?')
      .all(now, Math.max(1, Math.min(200, Number(limit) || 50)))
  },
  listUserReminders(guildId, userId, limit = 10) {
    return db.prepare('SELECT * FROM reminders WHERE guild_id = ? AND user_id = ? AND sent_at IS NULL ORDER BY due_at ASC LIMIT ?')
      .all(guildId, userId, Math.max(1, Math.min(25, Number(limit) || 10)))
  },
  markReminderSent(id) {
    db.prepare('UPDATE reminders SET sent_at = ? WHERE id = ? AND sent_at IS NULL').run(Date.now(), id)
  },
  saveGuildEntitlement(guildId, { plan = 'free', status = 'active', source = 'manual', expiresAt = null, metadata = {} } = {}) {
    if (!['free', 'pro', 'business'].includes(plan)) throw new Error('Plano inválido.')
    db.prepare(`INSERT INTO guild_entitlements (guild_id, plan, status, source, expires_at, metadata_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET plan=excluded.plan, status=excluded.status, source=excluded.source,
      expires_at=excluded.expires_at, metadata_json=excluded.metadata_json, updated_at=excluded.updated_at`)
      .run(guildId, plan, status, source, expiresAt, JSON.stringify(metadata || {}), Date.now())
    return this.getGuildEntitlement(guildId)
  },
  saveGuildSettings(guildId, settings) {
    const current = this.getGuildSettings(guildId) || {}
    const merged = { ...current, ...settings }
    db.prepare(`INSERT INTO guild_settings (guild_id, afk_channel_id, afk_delay_ms, mod_log_channel_id, ticket_category_id, achievements_channel_id, ai_reply_channel_id, ticket_logs_channel_id, free_games_channel_id, giveaways_channel_id, nodi_guide_channel_id, nodi_guide_initialized_at, visual_ui_enabled, visual_ui_primary_color, visual_ui_accent_color, visual_ui_style, visual_ui_mascot, visual_ui_density, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET afk_channel_id=excluded.afk_channel_id, afk_delay_ms=excluded.afk_delay_ms,
      mod_log_channel_id=excluded.mod_log_channel_id, ticket_category_id=excluded.ticket_category_id,
      achievements_channel_id=excluded.achievements_channel_id, ai_reply_channel_id=excluded.ai_reply_channel_id,
      ticket_logs_channel_id=excluded.ticket_logs_channel_id, free_games_channel_id=excluded.free_games_channel_id,
      giveaways_channel_id=excluded.giveaways_channel_id, nodi_guide_channel_id=excluded.nodi_guide_channel_id, nodi_guide_initialized_at=excluded.nodi_guide_initialized_at,
      visual_ui_enabled=excluded.visual_ui_enabled, visual_ui_primary_color=excluded.visual_ui_primary_color,
      visual_ui_accent_color=excluded.visual_ui_accent_color, visual_ui_style=excluded.visual_ui_style,
      visual_ui_mascot=excluded.visual_ui_mascot, visual_ui_density=excluded.visual_ui_density, updated_at=excluded.updated_at`)
      .run(guildId, merged.afk_channel_id ?? null, merged.afk_delay_ms ?? 300000, merged.mod_log_channel_id ?? null, merged.ticket_category_id ?? null, merged.achievements_channel_id ?? null, merged.ai_reply_channel_id ?? null, merged.ticket_logs_channel_id ?? null, merged.free_games_channel_id ?? null, merged.giveaways_channel_id ?? null, merged.nodi_guide_channel_id ?? null, merged.nodi_guide_initialized_at ?? null, merged.visual_ui_enabled ?? 1, merged.visual_ui_primary_color ?? '#1685FF', merged.visual_ui_accent_color ?? '#FFD43B', merged.visual_ui_style ?? 'playful', merged.visual_ui_mascot ?? 'auto', merged.visual_ui_density ?? 'balanced', Date.now())
    db.prepare(`UPDATE guild_settings SET anti_raid=?, xp_multiplier=?, lfg_channel_id=?, default_volume=?,
      voice_retention_days=?, dj_role_id=?, ai_model=?, ai_persona=? WHERE guild_id=?`)
      .run(merged.anti_raid ? 1 : 0, Number(merged.xp_multiplier) || 1, merged.lfg_channel_id ?? null,
        Math.max(1, Math.min(200, Number(merged.default_volume) || 100)), Math.max(0, Math.min(365, Number(merged.voice_retention_days) || 0)),
        merged.dj_role_id ?? null, ['auto', 'groq', 'gemini', 'nvidia', 'openai'].includes(merged.ai_model) ? merged.ai_model : 'auto',
        ['gamer', 'formal', 'creative'].includes(merged.ai_persona) ? merged.ai_persona : 'gamer', guildId)
    db.prepare(`UPDATE guild_settings SET automod_enabled=?, automod_bad_words=?, automod_spam=?, automod_invites=?,
      automod_caps=?, automod_links=?, automod_bad_words_json=?, automod_timeout_seconds=?,
      ai_ticket_enabled=?, ai_ticket_handoff=? WHERE guild_id=?`)
      .run(merged.automod_enabled ? 1 : 0, merged.automod_bad_words !== 0 ? 1 : 0,
        merged.automod_spam !== 0 ? 1 : 0, merged.automod_invites ? 1 : 0,
        merged.automod_caps ? 1 : 0, merged.automod_links ? 1 : 0,
        typeof merged.automod_bad_words_json === 'string' ? merged.automod_bad_words_json : JSON.stringify(merged.automod_bad_words_json || []),
        Math.max(0, Math.min(2419200, Number(merged.automod_timeout_seconds) || 0)),
        merged.ai_ticket_enabled ? 1 : 0, merged.ai_ticket_handoff !== 0 ? 1 : 0, guildId)
  },
  logModeration({ guildId, actorId, action, targetId = null, reason = null }) {
    db.prepare('INSERT INTO moderation_log (guild_id, actor_id, action, target_id, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(guildId, actorId, action, targetId, reason, Date.now())
  },
  createPendingAction({ id, guildId, actorId, kind, payload, expiresAt }) {
    db.prepare('INSERT INTO pending_actions (id, guild_id, actor_id, kind, payload, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, guildId, actorId, kind, JSON.stringify(payload), expiresAt)
  },
  takePendingAction(id, actorId) {
    const record = db.prepare('SELECT * FROM pending_actions WHERE id = ? AND actor_id = ?').get(id, actorId)
    db.prepare('DELETE FROM pending_actions WHERE id = ?').run(id)
    return record && record.expires_at >= Date.now() ? { ...record, payload: JSON.parse(record.payload) } : null
  },
  createTicket({ channelId, guildId, openerId, kind }) {
    db.prepare('INSERT INTO tickets (channel_id, guild_id, opener_id, kind, created_at) VALUES (?, ?, ?, ?, ?)').run(channelId, guildId, openerId, kind, Date.now())
  },
  claimTicket(channelId, staffId) {
    db.prepare('UPDATE tickets SET claimed_by = ? WHERE channel_id = ? AND closed_at IS NULL').run(staffId, channelId)
  },
  closeTicket(channelId) {
    db.prepare('UPDATE tickets SET closed_at = ? WHERE channel_id = ?').run(Date.now(), channelId)
  },
  getTicket(channelId) {
    return db.prepare('SELECT * FROM tickets WHERE channel_id = ?').get(channelId) || null
  },
  getTicketsByGuild(guildId, limit = 100) {
    return db.prepare('SELECT * FROM tickets WHERE guild_id = ? ORDER BY created_at DESC LIMIT ?')
      .all(guildId, Math.max(1, Math.min(500, Number(limit) || 100)))
  },
  saveUndo({ guildId, actorId, action, payload }) {
    db.prepare('INSERT INTO undo_history (guild_id, actor_id, action, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(guildId, actorId, action, JSON.stringify(payload), Date.now())
  },
  getLatestUndo(guildId, actorId) {
    const record = db.prepare('SELECT * FROM undo_history WHERE guild_id = ? AND actor_id = ? ORDER BY id DESC LIMIT 1').get(guildId, actorId)
    if (!record) return null
    try {
      return { ...record, payload: JSON.parse(record.payload) }
    } catch {
      return null
    }
  },
  removeUndo(id) {
    db.prepare('DELETE FROM undo_history WHERE id = ?').run(id)
  },
  giveVoiceConsent(guildId, userId) {
    db.prepare('INSERT INTO voice_consent (guild_id, user_id, consented_at) VALUES (?, ?, ?) ON CONFLICT(guild_id, user_id) DO UPDATE SET consented_at=excluded.consented_at').run(guildId, userId, Date.now())
  },
  revokeVoiceConsent(guildId, userId) {
    db.prepare('DELETE FROM voice_consent WHERE guild_id = ? AND user_id = ?').run(guildId, userId)
  },
  hasVoiceConsent(guildId, userId) {
    return Boolean(db.prepare('SELECT 1 FROM voice_consent WHERE guild_id = ? AND user_id = ?').get(guildId, userId))
  },
  giveAudioConsent(guildId, userId) {
    db.prepare('INSERT INTO audio_consent (guild_id, user_id, consented_at) VALUES (?, ?, ?) ON CONFLICT(guild_id, user_id) DO UPDATE SET consented_at=excluded.consented_at').run(guildId, userId, Date.now())
  },
  revokeAudioConsent(guildId, userId) {
    db.prepare('DELETE FROM audio_consent WHERE guild_id = ? AND user_id = ?').run(guildId, userId)
  },
  hasAudioConsent(guildId, userId) {
    return Boolean(db.prepare('SELECT 1 FROM audio_consent WHERE guild_id = ? AND user_id = ?').get(guildId, userId))
  },
  deleteOwnVoiceTranscripts(guildId, userId) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const count = db.prepare('SELECT COUNT(*) AS count FROM voice_transcripts WHERE guild_id = ? AND user_id = ?').get(guildId, userId).count
      db.prepare('DELETE FROM voice_transcripts WHERE guild_id = ? AND user_id = ?').run(guildId, userId)
      db.prepare('INSERT INTO privacy_audit (guild_id, user_id, action, affected_rows, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(guildId, userId, 'voice_transcripts_deleted_by_owner', count, Date.now())
      db.exec('COMMIT')
      return count
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  },
  countVoiceTranscripts(guildId, userId) {
    return db.prepare('SELECT COUNT(*) AS count FROM voice_transcripts WHERE guild_id = ? AND user_id = ?').get(guildId, userId).count
  },
  getVoicePrivacyAudit(guildId, userId, limit = 20) {
    return db.prepare('SELECT action, affected_rows, created_at FROM privacy_audit WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?')
      .all(guildId, userId, Math.max(1, Math.min(100, Number(limit) || 20)))
  },
  setVoiceRetentionDays(guildId, days, actorId) {
    const retentionDays = Number(days)
    if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) throw new Error('Retenção deve ser entre 1 e 365 dias.')
    db.exec('BEGIN IMMEDIATE')
    try {
      db.prepare(`INSERT INTO voice_retention (guild_id, retention_days, updated_by, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT(guild_id) DO UPDATE SET retention_days=excluded.retention_days, updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
        .run(guildId, retentionDays, actorId, Date.now())
      db.prepare('INSERT INTO privacy_audit (guild_id, user_id, action, affected_rows, created_at) VALUES (?, ?, ?, 0, ?)')
        .run(guildId, actorId, `voice_retention_set_${retentionDays}_days`, Date.now())
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  },
  disableVoiceRetention(guildId, actorId) {
    db.prepare('DELETE FROM voice_retention WHERE guild_id = ?').run(guildId)
    db.prepare('INSERT INTO privacy_audit (guild_id, user_id, action, affected_rows, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(guildId, actorId, 'voice_retention_disabled', Date.now())
  },
  listVoiceRetentionPolicies() {
    return db.prepare('SELECT guild_id, retention_days FROM voice_retention').all()
  },
  pruneVoiceTranscripts(guildId, beforeTimestamp) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const count = db.prepare('SELECT COUNT(*) AS count FROM voice_transcripts WHERE guild_id = ? AND created_at < ?').get(guildId, beforeTimestamp).count
      db.prepare('DELETE FROM voice_transcripts WHERE guild_id = ? AND created_at < ?').run(guildId, beforeTimestamp)
      if (count > 0) {
        db.prepare('INSERT INTO privacy_audit (guild_id, user_id, action, affected_rows, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(guildId, 'system', 'voice_retention_pruned', count, Date.now())
      }
      db.exec('COMMIT')
      return count
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  },
  saveTranscript({ guildId, channelId, userId, transcript }) {
    db.prepare('INSERT INTO voice_transcripts (guild_id, channel_id, user_id, transcript, created_at) VALUES (?, ?, ?, ?, ?)').run(guildId, channelId, userId, transcript, Date.now())
  },

  // --- Self-Roles ---
  getRoleMapping(guildId, category, optionKey) {
    return db.prepare('SELECT * FROM selfrole_mappings WHERE guild_id = ? AND category = ? AND option_key = ?').get(guildId, category, optionKey)
  },
  getAllRoleMappings(guildId) {
    return db.prepare('SELECT * FROM selfrole_mappings WHERE guild_id = ?').all(guildId)
  },
  setRoleMapping(guildId, category, optionKey, roleId) {
    db.prepare(`INSERT INTO selfrole_mappings (guild_id, category, option_key, role_id)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(guild_id, category, option_key) DO UPDATE SET role_id = excluded.role_id`)
      .run(guildId, category, optionKey, roleId)
  },
  clearRoleMapping(guildId, category, optionKey) {
    db.prepare('DELETE FROM selfrole_mappings WHERE guild_id = ? AND category = ? AND option_key = ?').run(guildId, category, optionKey)
  },
  getUserSelfRoles(guildId, userId) {
    const rows = db.prepare('SELECT * FROM user_selfroles WHERE guild_id = ? AND user_id = ?').all(guildId, userId)
    return Object.fromEntries(rows.map((row) => [row.category, JSON.parse(row.selected_keys || '[]')]))
  },
  setUserSelfRoles(guildId, userId, category, selectedKeys) {
    db.prepare(`INSERT INTO user_selfroles (guild_id, user_id, category, selected_keys, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(guild_id, user_id, category) DO UPDATE SET selected_keys = excluded.selected_keys, updated_at = excluded.updated_at`)
      .run(guildId, userId, category, JSON.stringify(selectedKeys), Date.now())
  },

  // --- Achievements ---
  createAchievement({ id, guildId, name, description = null, icon = null, rarity = 'comum', triggerType, triggerValue, rewardRoleId = null }) {
    db.prepare(`INSERT INTO achievements (id, guild_id, name, description, icon, rarity, trigger_type, trigger_value, reward_role_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, guildId, name, description, icon, rarity, triggerType, triggerValue, rewardRoleId)
  },
  getAchievement(guildId, id) {
    return db.prepare('SELECT * FROM achievements WHERE guild_id = ? AND id = ?').get(guildId, id)
  },
  getAllAchievements(guildId) {
    return db.prepare('SELECT * FROM achievements WHERE guild_id = ? ORDER BY rarity, name').all(guildId)
  },
  getUserAchievements(guildId, userId) {
    return db.prepare('SELECT ua.achievement_id, ua.unlocked_at, a.name, a.description, a.icon, a.rarity FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id WHERE ua.guild_id = ? AND ua.user_id = ? ORDER BY ua.unlocked_at DESC').all(guildId, userId)
  },
  hasAchievement(guildId, userId, achievementId) {
    return Boolean(db.prepare('SELECT 1 FROM user_achievements WHERE guild_id = ? AND user_id = ? AND achievement_id = ?').get(guildId, userId, achievementId))
  },
  unlockAchievement(guildId, userId, achievementId) {
    db.prepare('INSERT OR IGNORE INTO user_achievements (guild_id, user_id, achievement_id, unlocked_at) VALUES (?, ?, ?, ?)').run(guildId, userId, achievementId, Date.now())
  },
  getAchievementContext(guildId, userId, triggerType) {
    const row = db.prepare('SELECT * FROM achievement_context WHERE guild_id = ? AND user_id = ? AND trigger_type = ?').get(guildId, userId, triggerType)
    return row ? row.current_value : 0
  },
  setAchievementContext(guildId, userId, triggerType, value) {
    db.prepare(`INSERT INTO achievement_context (guild_id, user_id, trigger_type, current_value, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(guild_id, user_id, trigger_type) DO UPDATE SET current_value = excluded.current_value, updated_at = excluded.updated_at`)
      .run(guildId, userId, triggerType, value, Date.now())
  },

  // --- Memória persistente de moderação ---
  createModMemory({ guildId, userId, eventType, summary, evidence = null, action = null, confidence = 0.5, moderatorId = null, source = null, facts = null }) {
    const result = db.prepare(
      `INSERT INTO mod_memory (guild_id, user_id, event_type, summary, evidence, action, confidence, moderator_id, source, facts, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      guildId,
      userId,
      eventType,
      summary,
      evidence ? JSON.stringify(evidence) : null,
      action,
      confidence,
      moderatorId,
      source,
      facts ? JSON.stringify(facts) : null,
      Date.now()
    )
    return result.lastInsertRowid
  },
  getModMemory(guildId, userId, limit = 20) {
    return db.prepare(
      `SELECT id, guild_id, user_id, event_type, summary, evidence, action, confidence, moderator_id, source, facts, created_at
       FROM mod_memory
       WHERE guild_id = ? AND user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    ).all(guildId, userId, limit).map((row) => ({
      ...row,
      evidence: row.evidence ? JSON.parse(row.evidence) : null,
      facts: row.facts ? JSON.parse(row.facts) : null,
    }))
  },
  getModMemoryByUser(userId, limit = 20) {
    return db.prepare(
      `SELECT id, guild_id, user_id, event_type, summary, evidence, action, confidence, moderator_id, source, facts, created_at
       FROM mod_memory
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    ).all(userId, limit).map((row) => ({
      ...row,
      evidence: row.evidence ? JSON.parse(row.evidence) : null,
      facts: row.facts ? JSON.parse(row.facts) : null,
    }))
  },
  countModMemory(guildId, userId) {
    return db.prepare('SELECT COUNT(*) AS n FROM mod_memory WHERE guild_id = ? AND user_id = ?').get(guildId, userId).n
  },
  forgetModMemory(guildId, userId) {
    return db.prepare('DELETE FROM mod_memory WHERE guild_id = ? AND user_id = ?').run(guildId, userId)
  },
  auditMemory({ actorId, action, subjectUserId = null, memoryId = null, reason = null }) {
    db.prepare(
      `INSERT INTO mod_memory_audit (actor_id, action, subject_user_id, memory_id, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(actorId, action, subjectUserId, memoryId, reason, Date.now())
  },
  getMemoryAudit(actorId, limit = 20) {
    return db.prepare(
      `SELECT id, actor_id, action, subject_user_id, memory_id, reason, created_at
       FROM mod_memory_audit
       WHERE actor_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    ).all(actorId, limit)
  },

  // --- Patch Notes Feeds ---
  getPatchFeeds(guildId) {
    return db.prepare('SELECT * FROM patchnotes_feeds WHERE guild_id = ?').all(guildId)
  },
  getAllPatchFeeds() {
    return db.prepare('SELECT * FROM patchnotes_feeds').all()
  },
  setPatchFeed(guildId, game, channelId) {
    db.prepare(`INSERT INTO patchnotes_feeds (guild_id, game, channel_id, last_post_id)
      VALUES (?, ?, ?, NULL)
      ON CONFLICT(guild_id, game) DO UPDATE SET channel_id = excluded.channel_id`)
      .run(guildId, game, channelId)
  },
  updatePatchLastPost(guildId, game, lastPostId) {
    db.prepare('UPDATE patchnotes_feeds SET last_post_id = ? WHERE guild_id = ? AND game = ?').run(lastPostId, guildId, game)
  },

  // --- Conhecimento do blueprint (jogos + emojis) ---
  getBlueprintKnowledge(category = null) {
    if (category) {
      return db.prepare('SELECT category, keyword, value FROM blueprint_knowledge WHERE category = ? ORDER BY keyword').all(category)
    }
    return db.prepare('SELECT category, keyword, value FROM blueprint_knowledge ORDER BY category, keyword').all()
  },
  upsertBlueprintKnowledge({ category, keyword, value }) {
    db.prepare(`INSERT INTO blueprint_knowledge (category, keyword, value, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(category, keyword) DO UPDATE SET value = excluded.value`)
      .run(category, String(keyword).trim().toLowerCase(), value, Date.now())
  },
  removeBlueprintKnowledge(category, keyword) {
    db.prepare('DELETE FROM blueprint_knowledge WHERE category = ? AND keyword = ?').run(category, String(keyword).trim().toLowerCase())
  },

  // --- Eventos & Torneios ---
  createEvent({ id, guildId, game, name, description = null, dateText = null, prize = null, slots = 0, channelId = null, actorId }) {
    db.prepare(`INSERT INTO events (id, guild_id, game, name, description, date_text, prize, slots, channel_id, actor_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, guildId, game, name, description, dateText, prize, slots, channelId, actorId, Date.now())
  },
  getEvent(eventId) {
    return db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) || null
  },
  listEventsByGuild(guildId, active = true) {
    if (active) return db.prepare('SELECT * FROM events WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50').all(guildId)
    return db.prepare('SELECT * FROM events WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50').all(guildId)
  },
  deleteEvent(eventId) {
    db.prepare('DELETE FROM event_participants WHERE event_id = ?').run(eventId)
    db.prepare('DELETE FROM events WHERE id = ?').run(eventId)
  },
  registerEventParticipant(eventId, userId) {
    db.prepare('INSERT OR IGNORE INTO event_participants (event_id, user_id, created_at) VALUES (?, ?, ?)').run(eventId, userId, Date.now())
  },
  unregisterEventParticipant(eventId, userId) {
    db.prepare('DELETE FROM event_participants WHERE event_id = ? AND user_id = ?').run(eventId, userId)
  },
  getEventParticipants(eventId) {
    return db.prepare('SELECT user_id, created_at FROM event_participants WHERE event_id = ? ORDER BY created_at').all(eventId)
  },

  // --- Parcerias ---
  createPartnership({ id, guildId, requesterId, channelId, notes = null }) {
    db.prepare(`INSERT INTO partnerships (id, guild_id, requester_id, channel_id, status, notes, created_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?)`)
      .run(id, guildId, requesterId, channelId, notes, Date.now())
  },
  getPartnership(id) {
    return db.prepare('SELECT * FROM partnerships WHERE id = ?').get(id) || null
  },
  listPartnerships(guildId, status = 'pending') {
    return db.prepare('SELECT * FROM partnerships WHERE guild_id = ? AND status = ? ORDER BY created_at DESC').all(guildId, status)
  },
  reviewPartnership(id, status, reviewedBy) {
    db.prepare('UPDATE partnerships SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?')
      .run(status, reviewedBy, Date.now(), id)
  },

  // --- Snapshots de servidores ---
  listCreatorAlerts(guildId) {
    return db.prepare('SELECT * FROM creator_alerts WHERE guild_id = ? ORDER BY created_at DESC').all(guildId)
  },
  upsertCreatorAlert({ guildId, platform, account, channelId, enabled = true }) {
    db.prepare(`INSERT INTO creator_alerts (guild_id, platform, account, channel_id, enabled, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(guild_id, platform, account) DO UPDATE SET channel_id=excluded.channel_id, enabled=excluded.enabled`)
      .run(guildId, platform, account, channelId, enabled ? 1 : 0, Date.now())
    return db.prepare('SELECT * FROM creator_alerts WHERE guild_id = ? AND platform = ? AND account = ?').get(guildId, platform, account)
  },
  deleteCreatorAlert(guildId, id) {
    db.prepare('DELETE FROM creator_alerts WHERE guild_id = ? AND id = ?').run(guildId, Number(id))
  },
  markCreatorAlertChecked(id, contentId = null) {
    db.prepare('UPDATE creator_alerts SET last_content_id = COALESCE(?, last_content_id), last_checked_at = ? WHERE id = ?')
      .run(contentId, Date.now(), Number(id))
  },
  saveServerSnapshot({ id, name, sourceId, sourceName, capturedBy = null, data }) {
    db.prepare(`INSERT INTO server_snapshots (id, name, source_id, source_name, captured_by, captured_at, data)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, name, sourceId, sourceName, capturedBy, Date.now(), data)
  },
  findServerSnapshot(query) {
    const q = String(query || '').trim()
    if (!q) return null
    const byId = db.prepare('SELECT * FROM server_snapshots WHERE id = ?').get(q)
    if (byId) return byId
    const byName = db.prepare('SELECT * FROM server_snapshots WHERE LOWER(source_name) = ? OR LOWER(name) = ? ORDER BY captured_at DESC LIMIT 1')
      .get(q.toLowerCase(), q.toLowerCase())
    return byName || null
  },
  listServerSnapshots() {
    return db.prepare('SELECT id, name, source_name, source_id, captured_by, captured_at FROM server_snapshots ORDER BY captured_at DESC LIMIT 50').all()
  },
  deleteServerSnapshot(id) {
    db.prepare('DELETE FROM server_snapshots WHERE id = ?').run(id)
  },

  // --- Lockdown restaurável do servidor ---
  getServerLockdown(guildId) {
    const row = db.prepare('SELECT * FROM server_lockdowns WHERE guild_id = ?').get(guildId)
    if (!row) return null
    try { return { ...row, snapshot: JSON.parse(row.snapshot_json) } } catch { return null }
  },
  saveServerLockdown(guildId, actorId, snapshot) {
    db.prepare(`INSERT INTO server_lockdowns (guild_id, actor_id, snapshot_json, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET actor_id=excluded.actor_id, snapshot_json=excluded.snapshot_json, created_at=excluded.created_at`)
      .run(guildId, actorId, JSON.stringify(snapshot), Date.now())
  },
  clearServerLockdown(guildId) {
    db.prepare('DELETE FROM server_lockdowns WHERE guild_id = ?').run(guildId)
  },

  // --- Auto-setup de canais (welcome, regras, ticket) ---
  getChannelSetup(channelId) {
    return db.prepare('SELECT * FROM channel_setup WHERE channel_id = ?').get(channelId) || null
  },
  markChannelSetup(channelId, action, guildId) {
    db.prepare('INSERT INTO channel_setup (channel_id, action, guild_id, set_at) VALUES (?, ?, ?, ?)')
      .run(channelId, action, guildId, Date.now())
  },

  // --- XP e Níveis ---
  getUserXp(guildId, userId) {
    const row = db.prepare('SELECT * FROM xp WHERE guild_id = ? AND user_id = ?').get(guildId, userId)
    if (!row) {
      return { guild_id: guildId, user_id: userId, xp: 0, messages: 0, voice_seconds: 0, last_chat_xp_at: 0 }
    }
    return row
  },
  addMessageXp(guildId, userId, amount) {
    const now = Date.now()
    db.prepare(`INSERT INTO xp (guild_id, user_id, xp, messages, voice_seconds, last_chat_xp_at)
      VALUES (?, ?, ?, 1, 0, ?)
      ON CONFLICT(guild_id, user_id) DO UPDATE SET
        xp = xp + excluded.xp,
        messages = messages + 1,
        last_chat_xp_at = excluded.last_chat_xp_at`)
      .run(guildId, userId, amount, now)
    return this.getUserXp(guildId, userId)
  },
  addVoiceSeconds(guildId, userId, seconds) {
    db.prepare(`INSERT INTO xp (guild_id, user_id, xp, messages, voice_seconds, last_chat_xp_at)
      VALUES (?, ?, 0, 0, ?, 0)
      ON CONFLICT(guild_id, user_id) DO UPDATE SET
        voice_seconds = voice_seconds + excluded.voice_seconds`)
      .run(guildId, userId, seconds)
  },
  addVoiceActivity(guildId, userId, seconds, xpGain) {
    db.prepare(`INSERT INTO xp (guild_id, user_id, xp, messages, voice_seconds, last_chat_xp_at)
      VALUES (?, ?, ?, 0, ?, 0)
      ON CONFLICT(guild_id, user_id) DO UPDATE SET
        xp = xp + excluded.xp,
        voice_seconds = voice_seconds + excluded.voice_seconds`)
      .run(guildId, userId, xpGain, seconds)
    return this.getUserXp(guildId, userId)
  },
  // --- Jogos grátis ---
  isFreeGameKnown(gameId) {
    return Boolean(db.prepare('SELECT 1 FROM free_games WHERE game_id = ?').get(gameId))
  },
  saveFreeGame({ id, title, url = null, image = null, store = 'Epic Games', endsAt = null }) {
    db.prepare('INSERT OR IGNORE INTO free_games (game_id, title, url, image, store, ends_at, found_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, title, url, image, store, endsAt, Date.now())
  },
  listFreeGames() {
    return db.prepare('SELECT * FROM free_games ORDER BY ends_at IS NOT NULL DESC, found_at DESC LIMIT 60').all()
  },
  getFreeGame(gameId) {
    return db.prepare('SELECT * FROM free_games WHERE game_id = ?').get(gameId)
  },
  hasPostedFreeGame(guildId, gameId) {
    return Boolean(db.prepare('SELECT 1 FROM free_games_posted WHERE guild_id = ? AND game_id = ?').get(guildId, gameId))
  },
  markFreeGamePosted(guildId, gameId) {
    db.prepare('INSERT OR IGNORE INTO free_games_posted (guild_id, game_id, posted_at) VALUES (?, ?, ?)')
      .run(guildId, gameId, Date.now())
  },
  // --- Giveaways ---
  createGiveaway({ id, guildId, channelId, messageId, prize, winners = 1, requirement = null, endsAt, createdBy }) {
    db.prepare(`INSERT INTO giveaways (id, guild_id, channel_id, message_id, prize, winners, requirement, ends_at, created_by, created_at, ended)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`)
      .run(id, guildId, channelId, messageId, prize, winners, requirement, endsAt, createdBy, Date.now())
    return this.getGiveaway(id)
  },
  getGiveaway(id) {
    return db.prepare('SELECT * FROM giveaways WHERE id = ?').get(id) || null
  },
  getGiveawayByMessage(messageId) {
    return db.prepare('SELECT * FROM giveaways WHERE message_id = ?').get(messageId) || null
  },
  listActiveGiveaways(guildId = null) {
    if (guildId) return db.prepare('SELECT * FROM giveaways WHERE guild_id = ? AND ended = 0 AND ends_at > ? ORDER BY ends_at ASC').all(guildId, Date.now())
    return db.prepare('SELECT * FROM giveaways WHERE ended = 0 AND ends_at > ? ORDER BY ends_at ASC').all(Date.now())
  },
  listDueGiveaways(now = Date.now()) {
    return db.prepare('SELECT * FROM giveaways WHERE ended = 0 AND ends_at <= ? ORDER BY ends_at ASC').all(now)
  },
  listAllGiveaways(guildId) {
    return db.prepare('SELECT * FROM giveaways WHERE guild_id = ? ORDER BY created_at DESC LIMIT 20').all(guildId)
  },
  markGiveawayEnded(id, endedBy = 'auto') {
    db.prepare('UPDATE giveaways SET ended = 1, ended_at = ?, ended_by = ? WHERE id = ?').run(Date.now(), endedBy, id)
  },
  addGiveawayParticipant(giveawayId, userId) {
    return db.prepare('INSERT OR IGNORE INTO giveaway_participants (giveaway_id, user_id, entered_at) VALUES (?, ?, ?)')
      .run(giveawayId, userId, Date.now())
  },
  hasGiveawayParticipant(giveawayId, userId) {
    return Boolean(db.prepare('SELECT 1 FROM giveaway_participants WHERE giveaway_id = ? AND user_id = ?').get(giveawayId, userId))
  },
  getGiveawayParticipants(giveawayId) {
    return db.prepare('SELECT user_id FROM giveaway_participants WHERE giveaway_id = ? ORDER BY entered_at ASC').all(giveawayId)
  },
  deleteAllGiveaways(guildId) {
    const rows = db.prepare('SELECT id FROM giveaways WHERE guild_id = ?').all(guildId)
    for (const row of rows) db.prepare('DELETE FROM giveaway_participants WHERE giveaway_id = ?').run(row.id)
    db.prepare('DELETE FROM giveaways WHERE guild_id = ?').run(guildId)
  },
  // --- Enquetes e sugestões ---
  createCommunityPoll({ id, guildId, creatorId, question, options, kind = 'poll' }) {
    db.prepare('INSERT INTO community_polls (id, guild_id, creator_id, question, options_json, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, guildId, creatorId, question, JSON.stringify(options), kind, Date.now())
    return this.getCommunityPoll(id)
  },
  getCommunityPoll(id) {
    const row = db.prepare('SELECT * FROM community_polls WHERE id = ?').get(id)
    if (!row) return null
    return { ...row, options: JSON.parse(row.options_json) }
  },
  voteCommunityPoll(pollId, userId, choice) {
    db.prepare(`INSERT INTO community_poll_votes (poll_id, user_id, choice, voted_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(poll_id, user_id) DO UPDATE SET choice=excluded.choice, voted_at=excluded.voted_at`)
      .run(pollId, userId, choice, Date.now())
  },
  getCommunityPollResults(pollId, optionCount) {
    const counts = Array.from({ length: optionCount }, () => 0)
    for (const row of db.prepare('SELECT choice, COUNT(*) AS total FROM community_poll_votes WHERE poll_id = ? GROUP BY choice').all(pollId)) {
      if (row.choice >= 0 && row.choice < counts.length) counts[row.choice] = row.total
    }
    return { counts, total: counts.reduce((sum, count) => sum + count, 0) }
  },
  getLeaderboard(guildId, limit = 10) {
    return db.prepare('SELECT guild_id, user_id, xp, messages, voice_seconds FROM xp WHERE guild_id = ? ORDER BY xp DESC LIMIT ?')
      .all(guildId, limit)
  },
  listAllXpUsers() {
    return db.prepare('SELECT guild_id, user_id, xp, messages, voice_seconds FROM xp').all()
  },
  getUserRankPosition(guildId, userId) {
    const user = this.getUserXp(guildId, userId)
    if (!user || user.xp === 0) {
      const totalRow = db.prepare('SELECT COUNT(*) AS total FROM xp WHERE guild_id = ?').get(guildId)
      return { rank: totalRow?.total || 1, total: totalRow?.total || 1 }
    }
    const rankRow = db.prepare('SELECT COUNT(*) AS pos FROM xp WHERE guild_id = ? AND xp > ?').get(guildId, user.xp)
    const totalRow = db.prepare('SELECT COUNT(*) AS total FROM xp WHERE guild_id = ?').get(guildId)
    return {
      rank: (rankRow?.pos || 0) + 1,
      total: totalRow?.total || 1,
    }
  },

  // --- Cargos por Nível (Level Roles) ---
  getLevelRoles(guildId) {
    return db.prepare('SELECT * FROM level_roles WHERE guild_id = ? ORDER BY level ASC').all(guildId)
  },
  setLevelRole(guildId, level, roleId) {
    db.prepare(`INSERT INTO level_roles (guild_id, level, role_id)
      VALUES (?, ?, ?)
      ON CONFLICT(guild_id, level) DO UPDATE SET role_id = excluded.role_id`)
      .run(guildId, level, roleId)
  },
  clearLevelRole(guildId, level) {
    db.prepare('DELETE FROM level_roles WHERE guild_id = ? AND level = ?').run(guildId, level)
  },
}
