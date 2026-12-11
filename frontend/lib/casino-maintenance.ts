/** Keep the same fail-closed rules as the casino sync runtime. */
export const CASINO_SYNC_PAUSED_CODE = 'CASINO_SYNC_PAUSED'
export const CASINO_SYNC_PAUSED_MESSAGE =
  'La sincronización de casino está pausada por mantenimiento (CASINO_SYNC_PAUSED); no se inició ninguna corrida.'

export function isCasinoSyncPaused(env: Record<string, string | undefined> = process.env): boolean {
  const value = env.CASINO_SYNC_PAUSED
  if (value == null) return false
  return !['', '0', 'false'].includes(value.trim().toLowerCase())
}
