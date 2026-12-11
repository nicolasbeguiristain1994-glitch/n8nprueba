'use strict'

const { GanamosConnector, ALLOWED_AGENT_IDS } = require('../../src/casino-connectors/ganamos/GanamosConnector')

const CONFIG = {
  name: 'ganamos', type: 'ganamos', baseUrl: 'https://agents.ganamosnet.org',
  baseUrlEnvVar: 'GANAMOS_API_BASE', endpoint: '/api/agent_admin/user',
  timezone: '-03', loginUrl: null, maxPages: 200,
}
const DAY = '2026-08-15'
const AGENTS = ['adminroyal', 'adminzeus']
const ENV_KEYS = ['GANAMOS_API_BASE', ...AGENTS.flatMap(agent => [
  `GANAMOS_${agent.toUpperCase()}_SESSION_COOKIE`,
  `GANAMOS_${agent.toUpperCase()}_USER`,
  `GANAMOS_${agent.toUpperCase()}_PASSWORD`,
])]

function makeConnector(loginAdapter = null) {
  return new GanamosConnector(CONFIG, { query: jest.fn(), connect: jest.fn() }, loginAdapter)
}

function jsonResponse(body, status = 200, setCookies = []) {
  return {
    ok: status >= 200 && status < 300, status, json: async () => body,
    headers: { getSetCookie: () => setCookies },
  }
}

function identity(agent = 'adminroyal', setCookies = []) {
  return jsonResponse({ status: 0, result: { id: ALLOWED_AGENT_IDS[agent], username: agent } }, 200, setCookies)
}

function history(transfers = []) {
  return jsonResponse({ status: 0, result: { transfers } })
}

function isCheck(url) {
  return new URL(url).pathname === '/api/user/check'
}

function historyCalls(fetchMock) {
  return fetchMock.mock.calls.filter(([url]) => !isCheck(url))
}

function fetchDay(connector, agent = 'adminroyal') {
  return connector.fetchTransactions(agent, DAY, DAY)
}

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

function rawItem(operation = 0, id = 'test-transfer') {
  return {
    id, operation, amount: 500.5, created_at: `${DAY}T14:00:00`,
    from_user: 'test-player', to_user: 'adminroyal', initiator_user: 'adminroyal',
    note: '', __agentUsername: 'adminroyal',
  }
}

describe('Ganamos session identity and bounded application retries', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) delete process.env[key]
    process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE = 'session=royal-candidate'
    jest.spyOn(global, 'setTimeout').mockImplementation(fn => { fn(); return 0 })
  })

  afterEach(() => {
    for (const key of ENV_KEYS) delete process.env[key]
    jest.restoreAllMocks()
  })

  it.each([
    ['correct username with the wrong ID', { status: 0, result: { id: ALLOWED_AGENT_IDS.adminzeus, username: 'adminroyal' } }],
    ['correct ID with the wrong username', { status: 0, result: { id: ALLOWED_AGENT_IDS.adminroyal, username: 'adminzeus' } }],
    ['a boolean ID', { status: 0, result: { id: true, username: 'adminroyal' } }],
    ['a missing profile', { status: 0, result: {} }],
    ['a profile array', { status: 0, result: [{ id: ALLOWED_AGENT_IDS.adminroyal, username: 'adminroyal' }] }],
    ['a string success status', { status: '0', result: { id: ALLOWED_AGENT_IDS.adminroyal, username: 'adminroyal' } }],
    ['an application error', { status: -3, error_message: 'probe-error-marker' }],
    ['conflicting profile envelopes', {
      status: 0,
      result: { id: ALLOWED_AGENT_IDS.adminroyal, username: 'adminroyal' },
      data: { result: { id: ALLOWED_AGENT_IDS.adminzeus, username: 'adminzeus' } },
    }],
  ])('rejects %s before any history request', async (_label, body) => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(body))
    const connector = makeConnector()
    const failure = await fetchDay(connector).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(failure.message).not.toMatch(/probe-error-marker|royal-candidate/)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(isCheck(fetchMock.mock.calls[0][0])).toBe(true)
    expect(connector._hasSession('adminroyal')).toBe(false)
  })

  it.each([401, 403, 500])('rejects identity-check HTTP %i without retaining a cookie', async status => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ error: 'probe-error-marker' }, status))
    const connector = makeConnector()
    const failure = await fetchDay(connector).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(failure.message).not.toMatch(/probe-error-marker|royal-candidate/)
    expect(historyCalls(fetchMock)).toHaveLength(0)
    expect(connector._hasSession('adminroyal')).toBe(false)
  })

  it.each(['network', 'timeout', 'JSON'])('sanitizes an identity-check %s failure and makes it terminal', async failureType => {
    const upstreamError = Object.assign(new Error('probe-error-marker session=royal-candidate'), {
      name: failureType === 'timeout' ? 'TimeoutError' : 'Error',
    })
    const fetchMock = jest.spyOn(global, 'fetch')
    if (failureType === 'JSON') {
      fetchMock.mockResolvedValue({ ...identity(), json: async () => { throw upstreamError } })
    } else {
      fetchMock.mockRejectedValue(upstreamError)
    }
    const connector = makeConnector()
    const failure = await fetchDay(connector).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(failure.message).not.toMatch(/probe-error-marker|royal-candidate/)
    expect(historyCalls(fetchMock)).toHaveLength(0)
    expect(connector._hasSession('adminroyal')).toBe(false)
  })

  it.each(['result', 'data.result', 'data'])('accepts matching identity in the %s envelope', async envelope => {
    const profile = { id: Number(ALLOWED_AGENT_IDS.adminroyal), username: 'adminroyal' }
    const body = envelope === 'result' ? { status: 0, result: profile }
      : envelope === 'data.result' ? { status: 0, data: { result: profile } }
        : { status: 0, data: profile }
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => isCheck(url) ? jsonResponse(body) : history())

    await expect(fetchDay(makeConnector())).resolves.toEqual([])
    expect(historyCalls(fetchMock)).toHaveLength(1)
  })

  it('verifies a static cookie and merges check rotations before requesting history', async () => {
    process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE = 'session=royal-candidate; preference=keep'
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => isCheck(url)
      ? identity('adminroyal', ['session=royal-verified; Path=/', 'csrf=check-value; Path=/'])
      : history())
    const connector = makeConnector()

    await fetchDay(connector)

    const checkOptions = fetchMock.mock.calls.find(([url]) => isCheck(url))[1]
    expect(checkOptions.headers.Cookie).toBe('session=royal-candidate; preference=keep')
    expect(checkOptions.redirect).toBe('error')
    expect(checkOptions.signal).toBeDefined()
    const dataCookie = historyCalls(fetchMock)[0][1].headers.Cookie
    expect(dataCookie).toContain('session=royal-verified')
    expect(dataCookie).toContain('preference=keep')
    expect(dataCookie).toContain('csrf=check-value')
    expect(dataCookie).not.toContain('royal-candidate')
  })

  it('shares same-agent login and verification while keeping the candidate session unavailable', async () => {
    delete process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE
    process.env.GANAMOS_ADMINROYAL_USER = 'adminroyal'
    process.env.GANAMOS_ADMINROYAL_PASSWORD = 'test-password'
    const adapter = { login: jest.fn().mockResolvedValue({ cookie: 'session=royal-candidate' }) }
    const started = deferred()
    const check = deferred()
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(url => {
      if (!isCheck(url)) return Promise.resolve(history())
      started.resolve()
      return check.promise
    })
    const connector = makeConnector(adapter)
    const first = fetchDay(connector)
    await started.promise
    const sessionVisibleBeforeCheck = connector._hasSession('adminroyal')
    const second = fetchDay(connector)
    const prematureHistoryCount = historyCalls(fetchMock).length
    check.resolve(identity('adminroyal', ['session=royal-verified; Path=/']))
    await Promise.all([first, second])

    expect(sessionVisibleBeforeCheck).toBe(false)
    expect(prematureHistoryCount).toBe(0)
    expect(adapter.login).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls.filter(([url]) => isCheck(url))).toHaveLength(1)
    expect(historyCalls(fetchMock)).toHaveLength(2)
    for (const [, options] of historyCalls(fetchMock)) {
      expect(options.headers.Cookie).toBe('session=royal-verified')
    }
  })

  it('lets another agent finish while a pending identity check fails without touching its session', async () => {
    process.env.GANAMOS_ADMINZEUS_SESSION_COOKIE = 'session=zeus-candidate'
    const started = deferred()
    const royalCheck = deferred()
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation((url, options) => {
      if (!isCheck(url)) return Promise.resolve(history())
      if (options.headers.Cookie === 'session=royal-candidate') {
        started.resolve()
        return royalCheck.promise
      }
      return Promise.resolve(identity('adminzeus', ['session=zeus-verified; Path=/']))
    })
    const connector = makeConnector()
    const royal = fetchDay(connector).catch(error => error)
    await started.promise
    await fetchDay(connector, 'adminzeus')
    royalCheck.resolve(identity('adminzeus'))
    const failure = await royal

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(connector._hasSession('adminroyal')).toBe(false)
    expect(connector._cookieHeader('adminzeus')).toBe('session=zeus-verified')
    expect(historyCalls(fetchMock)).toHaveLength(1)
    expect(historyCalls(fetchMock)[0][0]).toContain(`/user/${ALLOWED_AGENT_IDS.adminzeus}/`)
    expect(historyCalls(fetchMock)[0][1].headers.Cookie).toBe('session=zeus-verified')
  })

  it('does not retry history if a 401 reauthentication establishes the wrong identity', async () => {
    delete process.env.GANAMOS_ADMINROYAL_SESSION_COOKIE
    process.env.GANAMOS_ADMINROYAL_USER = 'adminroyal'
    process.env.GANAMOS_ADMINROYAL_PASSWORD = 'test-password'
    const adapter = { login: jest.fn()
      .mockResolvedValueOnce({ cookie: 'session=royal-first' })
      .mockResolvedValueOnce({ cookie: 'session=wrong-account' }) }
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
      if (!isCheck(url)) return jsonResponse({}, 401)
      return identity(options.headers.Cookie === 'session=royal-first' ? 'adminroyal' : 'adminzeus')
    })
    const connector = makeConnector(adapter)
    const failure = await fetchDay(connector).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(adapter.login).toHaveBeenCalledTimes(2)
    expect(historyCalls(fetchMock)).toHaveLength(1)
    expect(connector._hasSession('adminroyal')).toBe(false)
  })

  it('bounds persistent status -3 to two extra requests with identity checks and 2s/4s delays', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => isCheck(url)
      ? identity() : jsonResponse({ status: -3, error_message: 'probe-error-marker' }))
    const failure = await fetchDay(makeConnector()).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.message).not.toContain('probe-error-marker')
    expect(historyCalls(fetchMock)).toHaveLength(3)
    expect(fetchMock.mock.calls.filter(([url]) => isCheck(url))).toHaveLength(3)
    expect(fetchMock.mock.calls.map(([url]) => isCheck(url) ? 'check' : 'history'))
      .toEqual(['check', 'history', 'check', 'history', 'check', 'history'])
    expect(global.setTimeout.mock.calls.map(([, milliseconds]) => milliseconds)).toEqual([2000, 4000])
    expect(new Set(historyCalls(fetchMock).map(([url]) => url)).size).toBe(1)
  })

  it('stops status -3 recovery if the identity changed and makes no further history request', async () => {
    let checks = 0
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => {
      if (isCheck(url)) return identity(++checks === 1 ? 'adminroyal' : 'adminzeus')
      return jsonResponse({ status: -3 })
    })
    const connector = makeConnector()
    const failure = await fetchDay(connector).catch(error => error)

    expect(failure).toBeInstanceOf(Error)
    expect(failure.nonRetriable).toBe(true)
    expect(historyCalls(fetchMock)).toHaveLength(1)
    expect(connector._hasSession('adminroyal')).toBe(false)
  })

  it('retries the failed page, resets its retry budget on the next page, and does not duplicate rows', async () => {
    const pageAttempts = new Map()
    const fullPage = Array.from({ length: 500 }, (_, index) => rawItem(0, `page-zero-${index}`))
    const lastPage = [rawItem(1, 'page-one-last')]
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => {
      if (isCheck(url)) return identity()
      const page = Number(new URL(url).searchParams.get('page'))
      const attempt = (pageAttempts.get(page) || 0) + 1
      pageAttempts.set(page, attempt)
      if (attempt <= 2) return jsonResponse({ status: -3 })
      return history(page === 0 ? fullPage : lastPage)
    })

    const items = await fetchDay(makeConnector())

    expect(historyCalls(fetchMock).map(([url]) => Number(new URL(url).searchParams.get('page'))))
      .toEqual([0, 0, 0, 1, 1, 1])
    expect(items).toHaveLength(501)
    expect(new Set(items.map(item => item.id)).size).toBe(501)
    expect(items[500].id).toBe('page-one-last')
    expect(global.setTimeout.mock.calls.map(([, milliseconds]) => milliseconds)).toEqual([2000, 4000, 2000, 4000])
  })

  it('uses a rotated cookie from the pre-retry identity check', async () => {
    let checks = 0
    let pages = 0
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => {
      if (isCheck(url)) return identity('adminroyal', ++checks === 1 ? [] : ['session=retry-verified; Path=/'])
      return ++pages === 1 ? jsonResponse({ status: -3 }) : history()
    })

    await fetchDay(makeConnector())

    expect(historyCalls(fetchMock)[1][1].headers.Cookie).toBe('session=retry-verified')
  })

  it.each([7, -1, '-3'])('does not retry application status %p', async status => {
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async url => isCheck(url)
      ? identity() : jsonResponse({ status }))

    await expect(fetchDay(makeConnector())).rejects.toThrow()

    expect(historyCalls(fetchMock)).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => isCheck(url))).toHaveLength(1)
    expect(global.setTimeout).not.toHaveBeenCalled()
  })

  it.each([[0, 'carga'], [1, 'retiro'], ['0', 'carga'], ['1', 'retiro']])('normalizes supported operation %p to %s', async (operation, tipo) => {
    const transactions = await makeConnector().normalizeTransactions([rawItem(operation)])
    expect(transactions).toHaveLength(1)
    expect(transactions[0].tipo).toBe(tipo)
  })

  it.each([2, -1, true, false, [], [0], ' ', '1e0'])('rejects unsupported operation %p', async operation => {
    await expect(makeConnector().normalizeTransactions([rawItem(operation)])).rejects.toThrow(/operation/i)
  })
})
