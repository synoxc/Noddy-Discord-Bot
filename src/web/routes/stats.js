import express from 'express'
import { Database } from '../../core/database.js'
import { commands } from '../../commands.js'

export const statsRouter = express.Router()

statsRouter.get('/public', (req, res) => {
  try {
    const xpRows = Database.listAllXpUsers ? Database.listAllXpUsers() : []
    const totalUsers = xpRows.length
    const totalXp = xpRows.reduce((acc, r) => acc + (Number(r.xp) || 0), 0)

    const botUptimeSeconds = Math.floor(process.uptime())

    res.json({
      ok: true,
      stats: {
        activeMembers: totalUsers,
        totalXp,
        uptimeSeconds: botUptimeSeconds,
        modulesOnline: 11,
        commandsAvailable: commands.length,
        actionsAvailable: commands.reduce((total, command) => total + Math.max(1, command.options?.length || 0), 0),
        platform: 'Noddy OS',
        status: 'Operational 100%',
      },
    })
  } catch (err) {
    console.error('[PublicStats] Erro ao recolher estatísticas:', err.message)
    res.status(500).json({ ok: false, error: 'Falha ao recolher estatísticas.' })
  }
})
