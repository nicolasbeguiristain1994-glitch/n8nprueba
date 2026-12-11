'use strict'

// Match the deployed runtime: every nonempty value except 0/false pauses.
// Maintenance blocks new work; it does not cancel a run already in progress.
const CASINO_SYNC_PAUSED_CODE = 'CASINO_SYNC_PAUSED'
const CASINO_SYNC_PAUSED_MESSAGE =
  'La sincronización de casino está pausada por mantenimiento (CASINO_SYNC_PAUSED); no se inició ninguna corrida.'

function isCasinoSyncPaused(env = process.env) {
  const value = env?.[CASINO_SYNC_PAUSED_CODE]
  return value != null && !['', '0', 'false'].includes(String(value).trim().toLowerCase())
}

function pausedSyncResult(platform) {
  return { platform, locked: false, ok: false, paused: true, status: 'paused',
    errorCode: CASINO_SYNC_PAUSED_CODE, error: CASINO_SYNC_PAUSED_MESSAGE, results: [] }
}

module.exports = { isCasinoSyncPaused, CASINO_SYNC_PAUSED_CODE, CASINO_SYNC_PAUSED_MESSAGE, pausedSyncResult }
