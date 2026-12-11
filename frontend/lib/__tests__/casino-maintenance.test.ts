// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isCasinoSyncPaused } from '@/lib/casino-maintenance'

describe('casino maintenance configuration', () => {
  it.each([undefined, '', '  ', '0', 'false', ' FALSE '])('allows an explicitly unpaused value (%s)', (value) => {
    expect(isCasinoSyncPaused({ CASINO_SYNC_PAUSED: value })).toBe(false)
  })

  it.each(['1', 'true', ' TRUE ', 'off', 'no', 'unknown'])('pauses on a nonempty value other than 0/false (%s)', (value) => {
    expect(isCasinoSyncPaused({ CASINO_SYNC_PAUSED: value })).toBe(true)
  })
})
