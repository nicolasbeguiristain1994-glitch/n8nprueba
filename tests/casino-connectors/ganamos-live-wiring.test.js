'use strict'

beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-09-22T12:00:00.000Z'))
})

const { createConnector } = require('../../src/casino-connectors/index')
const { GanamosConnector } = require('../../src/casino-connectors/ganamos/GanamosConnector')
const { GanamosLoginAdapter } = require('../../src/casino-connectors/ganamos/GanamosLoginAdapter')

// ── Factories ─────────────────────────────────────────────────────────────────

function makePool() {
  const client = { query: jest.fn().mockResolvedValue({ rowCount: 0, rows: [] }), release: jest.fn() }
  return { connect: jest.fn().mockResolvedValue(client), query: jest.fn().mockResolvedValue({ rowCount: 0 }) }
}

function jsonResponse(body, { status = 200, setCookie = [] } = {}) {
  return {
    ok:      status >= 200 && status < 300,
    status,
    json:    async () => body,
    headers: { getSetCookie: () => setCookie },
  }
}

// ── Factory wiring ────────────────────────────────────────────────────────────

describe('Ganamos — default factory wiring', () => {
  afterEach(() => {
    delete process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE
    delete process.env.GANAMOS_ADMINROYAL_USER
    delete process.env.GANAMOS_ADMINROYAL_PASSWORD
    delete process.env.GANAMOS_API_BASE
    jest.restoreAllMocks()
  })

  it('wires a real GanamosLoginAdapter by default', () => {
    const connector = createConnector('ganamos', makePool())
    expect(connector).toBeInstanceOf(GanamosConnector)
    expect(connector.loginAdapter).toBeInstanceOf(GanamosLoginAdapter)
  })

  it('an explicitly-injected fake adapter still works, bypassing the factory entirely', () => {
    const fakeAdapter = { login: jest.fn().mockResolvedValue({ cookie: 'session=fake' }) }
    const config = {
      name: 'ganamos', type: 'ganamos',
      baseUrl: 'https://agents.ganamosnet.org', baseUrlEnvVar: 'GANAMOS_API_BASE',
      endpoint: '/api/agent_admin/user', timezone: '-03', maxPages: 200,
    }
    const connector = new GanamosConnector(config, makePool(), fakeAdapter)
    expect(connector.loginAdapter).toBe(fakeAdapter)
  })

  it('a static GANAMOS_<AGENTE>_SESSION_COOKIE still takes precedence over the wired adapter', async () => {
    process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE = 'session=static-cookie'
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ status: 0, result: { id: 24044323, username: 'adminroyal' } }))
      .mockResolvedValueOnce(jsonResponse({ status: 0, result: { transfers: [] } }))
    const connector = createConnector('ganamos', makePool())
    expect(connector.loginAdapter).toBeInstanceOf(GanamosLoginAdapter)

    const loginSpy = jest.spyOn(connector.loginAdapter, 'login')

    await connector.fetchTransactions('adminroyal', '2026-08-01', '2026-08-01')

    expect(loginSpy).not.toHaveBeenCalled()
    const [, opts] = fetchMock.mock.calls[0]
    expect(opts.headers.Cookie).toBe('session=static-cookie')
  })

  it('an agent with no session cookie and no user/password still fails visibly through the wired adapter path', async () => {
    const connector = createConnector('ganamos', makePool())
    await expect(connector.fetchTransactions('adminroyal', '2026-08-01', '2026-08-01'))
      .rejects.toThrow('missing credentials for agent "adminroyal"')
  })
})

// ── End-to-end 401 retry with the real adapter ────────────────────────────────

describe('Ganamos — end-to-end 401 retry with the real adapter', () => {
  afterEach(() => {
    delete process.env.GANAMOS_ADMINROYAL_USER
    delete process.env.GANAMOS_ADMINROYAL_PASSWORD
    jest.restoreAllMocks()
  })

  it('re-authenticates on a 401 and retries the request with a fresh session cookie', async () => {
    process.env.GANAMOS_ADMINROYAL_USER     = 'adminroyal'
    process.env.GANAMOS_ADMINROYAL_PASSWORD = 'super-secret'
    jest.spyOn(global, 'setTimeout').mockImplementation((fn) => { fn(); return 0 })

    const connector = createConnector('ganamos', makePool())
    expect(connector.loginAdapter).toBeInstanceOf(GanamosLoginAdapter)

    const fetchMock = jest.spyOn(global, 'fetch')
      // 1. initial login (lazy, first fetchTransactions call)
      .mockResolvedValueOnce(jsonResponse({ status: 0 }, { setCookie: ['sessionid=stale-cookie'] }))
      .mockResolvedValueOnce(jsonResponse({ status: 0, result: { id: 24044323, username: 'adminroyal' } }))
      // 2. first data request — 401 with the stale session
      .mockResolvedValueOnce(jsonResponse({}, { status: 401 }))
      // 3. re-auth: adapter logs in again, issuing a fresh cookie
      .mockResolvedValueOnce(jsonResponse({ status: 0 }, { setCookie: ['sessionid=fresh-cookie'] }))
      .mockResolvedValueOnce(jsonResponse({ status: 0, result: { id: 24044323, username: 'adminroyal' } }))
      // 4. retried data request — succeeds with an empty page (ends pagination)
      .mockResolvedValueOnce(jsonResponse({ status: 0, result: { transfers: [] } }))

    const items = await connector.fetchTransactions('adminroyal', '2026-08-01', '2026-08-01')

    expect(items).toEqual([])

    // Retried history must use the fresh cookie only after its identity check.
    const checks = fetchMock.mock.calls.filter(([url]) => url.endsWith('/api/user/check'))
    expect(checks).toHaveLength(2)
    const retryCall = fetchMock.mock.calls.filter(([url]) => url.includes('/payment/history/')).at(-1)
    expect(retryCall[1].headers.Cookie).toBe('sessionid=fresh-cookie')
  })
})
