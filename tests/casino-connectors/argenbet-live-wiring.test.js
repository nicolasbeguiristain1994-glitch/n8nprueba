'use strict'

// Keep token expiry fixtures deterministic as the calendar advances.
beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-09-22T12:00:00.000Z'))
})

const { createConnector } = require('../../src/casino-connectors/index')
const { ArgenBetConnector } = require('../../src/casino-connectors/argenbet/ArgenBetConnector')
const { ArgenBetLoginAdapter } = require('../../src/casino-connectors/argenbet/ArgenBetLoginAdapter')

// ── Factories ─────────────────────────────────────────────────────────────────

function makePool() {
  const client = { query: jest.fn().mockResolvedValue({ rowCount: 0, rows: [] }), release: jest.fn() }
  return { connect: jest.fn().mockResolvedValue(client), query: jest.fn().mockResolvedValue({ rowCount: 0 }) }
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function metaBody(overrides = {}) {
  return {
    meta: {
      accessToken:               'fresh-bearer-token',
      refreshToken:               'refresh-token-1',
      accessTokenExpirationDate:  '2026-09-22T12:15:00.000Z',
      refreshTokenExpirationDate: '2026-09-29T12:00:00.000Z',
      ...overrides,
    },
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ArgenBet — default factory wiring', () => {
  afterEach(() => {
    delete process.env.ARGENBET_PLAYER_TOKEN
    delete process.env.ARGENBET_ADMIN_USER
    delete process.env.ARGENBET_ADMIN_PASSWORD
    delete process.env.ARGENBET_API_BASE
    jest.restoreAllMocks()
  })

  it('stays static-token-only (no loginAdapter) when admin credentials are not configured — preexisting compatibility', () => {
    process.env.ARGENBET_PLAYER_TOKEN = 'static-token'
    const connector = createConnector('argenbet', makePool())
    expect(connector).toBeInstanceOf(ArgenBetConnector)
    expect(connector.loginAdapter).toBeNull()
    expect(connector.playerToken).toBe('static-token')
  })

  it('wires a real ArgenBetLoginAdapter by default when both admin credentials are configured', () => {
    process.env.ARGENBET_ADMIN_USER     = 'admroyal'
    process.env.ARGENBET_ADMIN_PASSWORD = 'super-secret'
    const connector = createConnector('argenbet', makePool())
    expect(connector.loginAdapter).toBeInstanceOf(ArgenBetLoginAdapter)
  })

  it('does not wire an adapter when only one of the two admin credentials is set', () => {
    process.env.ARGENBET_ADMIN_USER = 'admroyal'
    process.env.ARGENBET_PLAYER_TOKEN = 'static-token'
    const connector = createConnector('argenbet', makePool())
    expect(connector.loginAdapter).toBeNull()
  })

  it('an explicitly-injected fake adapter still works, bypassing the factory entirely', () => {
    const fakeAdapter = { login: jest.fn().mockResolvedValue({ token: 'fake-token' }) }
    const config = {
      name: 'argenbet', type: 'argenbet',
      baseUrl: 'https://admin.argenbet.net', baseUrlEnvVar: 'ARGENBET_API_BASE',
      playerTokenEnvVar: 'ARGENBET_PLAYER_TOKEN',
      adminUserEnvVar: 'ARGENBET_ADMIN_USER', adminPasswordEnvVar: 'ARGENBET_ADMIN_PASSWORD',
      endpoint: '/api/backoffice/v1/account-transfers/player', timezone: '-03', maxPages: 500,
    }
    const connector = new ArgenBetConnector(config, makePool(), fakeAdapter)
    expect(connector.loginAdapter).toBe(fakeAdapter)
  })
})

describe('ArgenBet — end-to-end 401 retry with the real adapter', () => {
  afterEach(() => {
    delete process.env.ARGENBET_ADMIN_USER
    delete process.env.ARGENBET_ADMIN_PASSWORD
    jest.restoreAllMocks()
  })

  it('re-authenticates on a 401 and retries the request with the fresh bearer token', async () => {
    process.env.ARGENBET_ADMIN_USER     = 'admroyal'
    process.env.ARGENBET_ADMIN_PASSWORD = 'super-secret'
    jest.spyOn(global, 'setTimeout').mockImplementation((fn) => { fn(); return 0 })

    const connector = createConnector('argenbet', makePool())
    expect(connector.loginAdapter).toBeInstanceOf(ArgenBetLoginAdapter)

    const fetchMock = jest.spyOn(global, 'fetch')
      // 1. initial authenticate() at "startup"
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'stale-bearer-token' })))
      // 2. first data request — 401 with the (already) issued token
      .mockResolvedValueOnce(jsonResponse({}, 401))
      // 3. re-auth: adapter refreshes (it holds a refresh token from step 1)
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'fresh-bearer-token' })))
      // 4. retried data request — succeeds with an empty page (ends pagination)
      .mockResolvedValueOnce(jsonResponse([]))

    await connector.authenticate()
    expect(connector.playerToken).toBe('stale-bearer-token')

    const items = await connector.fetchTransactions('adminroyal', '2026-08-01', '2026-08-01')
    expect(items).toEqual([])
    expect(connector.playerToken).toBe('fresh-bearer-token')

    // Call #4 (the retry) must carry the freshly-refreshed bearer token, not the stale one.
    const retryCall = fetchMock.mock.calls[3]
    expect(retryCall[1].headers.Authorization).toBe('Bearer fresh-bearer-token')
  })
})
