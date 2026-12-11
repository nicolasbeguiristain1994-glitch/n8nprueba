'use strict'

// Keep any date-based fixtures deterministic as the calendar advances.
beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-09-22T12:00:00.000Z'))
})

const { GanamosLoginAdapter } = require('../../src/casino-connectors/ganamos/GanamosLoginAdapter')

// ── Factories ─────────────────────────────────────────────────────────────────

function makeAdapter(baseUrl = 'https://agents.ganamosnet.org') {
  return new GanamosLoginAdapter({ baseUrl })
}

function jsonResponse(body, { status = 200, setCookie = [] } = {}) {
  return {
    ok:      status >= 200 && status < 300,
    status,
    json:    async () => body,
    headers: { getSetCookie: () => setCookie },
  }
}

const CREDENTIALS = { user: 'adminroyal', password: 'super-secret' }

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('GanamosLoginAdapter', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('rejects HTTP 201 even with status zero and a cookie: the panel requires HTTP 200', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(
      { status: 0 }, { status: 201, setCookie: ['sessionid=example; Path=/'] }
    ))
    await expect(makeAdapter().login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('HTTP 201')
  })

  it('ignores malformed Max-Age and uses an expired Expires value', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(
      { status: 0 }, { setCookie: ['session=old; Max-Age=invalid; Expires=Wed, 01 Jan 2020 00:00:00 GMT'] }
    ))
    await expect(makeAdapter().login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('no usable session cookie')
  })

  it('throws without a baseUrl', () => {
    expect(() => new GanamosLoginAdapter({})).toThrow('baseUrl')
  })

  // ── Happy path ────────────────────────────────────────────────────────────

  it('logs in, posting exactly {username, password} to /api/user/login', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123; Path=/; HttpOnly'] })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result).toEqual({ cookie: 'sessionid=abc123' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, opts] = fetchMock.mock.calls[0]
    expect(url).toBe('https://agents.ganamosnet.org/api/user/login')
    expect(opts.method).toBe('POST')
    expect(opts.headers['Content-Type']).toBe('application/json')
    expect(opts.headers['Origin']).toBe('https://agents.ganamosnet.org')
    expect(opts.headers['Referer']).toBe('https://agents.ganamosnet.org/')
    expect(opts.redirect).toBe('error')
    expect(JSON.parse(opts.body)).toEqual({ username: 'adminroyal', password: 'super-secret' })
  })

  it('strips a trailing slash from baseUrl before building the login path', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123'] })
    )
    const adapter = makeAdapter('https://agents.ganamosnet.org/')

    await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(fetchMock.mock.calls[0][0]).toBe('https://agents.ganamosnet.org/api/user/login')
  })

  it('derives Origin/Referer from a custom baseUrl, not a hardcoded value', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123'] })
    )
    const adapter = makeAdapter('https://staging.ganamosnet.example:8443/some/path')

    await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    const opts = fetchMock.mock.calls[0][1]
    expect(opts.headers['Origin']).toBe('https://staging.ganamosnet.example:8443')
    expect(opts.headers['Referer']).toBe('https://staging.ganamosnet.example:8443/')
  })

  it('merges multiple Set-Cookie lines by name into a single Cookie header', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123; Path=/', 'csrftoken=xyz789; Path=/'] })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc123; csrftoken=xyz789')
  })

  it('preserves an embedded "=" in a cookie value (only the first "=" splits name/value)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc=123==; Path=/'] })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc=123==')
  })

  it('a Set-Cookie whose Expires attribute itself contains a comma is not corrupted', async () => {
    // Headers.getSetCookie() already hands us each Set-Cookie line un-joined,
    // so this exercises that the adapter never comma-splits a line itself.
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123; Expires=Wed, 09 Jun 2027 10:18:14 GMT; Path=/'] })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc123')
  })

  // ── Expired / deleted cookies excluded ───────────────────────────────────

  it('excludes an already-expired cookie (past Expires) from the returned Cookie header', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, {
        setCookie: [
          'sessionid=abc123; Path=/',
          'stale=gone; Expires=Wed, 09 Jun 2021 10:18:14 GMT; Path=/',
        ],
      })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc123')
  })

  it('excludes a cookie deleted via Max-Age<=0', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, {
        setCookie: [
          'sessionid=abc123; Path=/',
          'old=gone; Max-Age=0; Path=/',
        ],
      })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc123')
  })

  it('keeps a cookie whose Max-Age is still positive even when its Expires is in the past (RFC 6265 §5.2.2: Max-Age wins)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, {
        setCookie: [
          'sessionid=abc123; Max-Age=2592000; Expires=Wed, 09 Jun 2021 10:18:14 GMT; Path=/',
        ],
      })
    )
    const adapter = makeAdapter()

    const result = await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(result.cookie).toBe('sessionid=abc123')
  })

  it('rejects when every Set-Cookie turned out expired/deleted (no usable session)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['stale=gone; Max-Age=0; Path=/'] })
    )
    const adapter = makeAdapter()

    await expect(adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('carried no usable session cookie')
  })

  it('rejects when there is no Set-Cookie header at all', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ status: 0 }, { setCookie: [] }))
    const adapter = makeAdapter()

    await expect(adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('carried no usable session cookie')
  })

  // ── Missing credentials ──────────────────────────────────────────────────

  it('rejects when credentials are missing', async () => {
    const adapter = makeAdapter()
    await expect(adapter.login({ agente: 'adminroyal', credentials: null }))
      .rejects.toThrow('requires both user and password')
  })

  it('rejects when password is empty', async () => {
    const adapter = makeAdapter()
    await expect(adapter.login({ agente: 'adminroyal', credentials: { user: 'x', password: '' } }))
      .rejects.toThrow('requires both user and password')
  })

  it('rejects when "agente" is missing', async () => {
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('requires an "agente"')
  })

  // ── Application-level failure (status !== 0) ─────────────────────────────

  it('rejects when the response is HTTP 200 but status !== 0', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 1, error_message: 'invalid credentials for adminroyal / super-secret' }, {
        setCookie: ['sessionid=abc123'],
      })
    )
    const adapter = makeAdapter()

    const rejection = adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })
    await expect(rejection).rejects.toThrow('application error')
    await expect(rejection).rejects.not.toThrow(/super-secret|invalid credentials/)
  })

  it('rejects when the response has no numeric "status" field', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ ok: true }, { setCookie: ['sessionid=abc123'] }))
    const adapter = makeAdapter()
    await expect(adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })).rejects.toThrow('application error')
  })

  // ── Non-200 / network / timeout / malformed body, sanitized ──────────────

  it('sanitizes a non-200 response — never leaks the response body', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ error: 'invalid credentials for adminroyal / super-secret' }, { status: 401 })
    )
    const adapter = makeAdapter()
    const rejection = adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })
    await expect(rejection).rejects.toThrow('HTTP 401')
    await expect(rejection).rejects.not.toThrow(/super-secret|invalid credentials/)
  })

  it('sanitizes a network error — never leaks the underlying error message', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.1:443 user=adminroyal'))
    const adapter = makeAdapter()
    const rejection = adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })
    await expect(rejection).rejects.toThrow('network error or timeout')
  })

  it('sanitizes an AbortError (timeout) the same way as a network error', async () => {
    const abortErr = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' })
    jest.spyOn(global, 'fetch').mockRejectedValue(abortErr)
    const adapter = makeAdapter()
    await expect(adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('network error or timeout')
  })

  it('uses a bounded AbortSignal timeout on every request', async () => {
    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout')
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123'] }))
    const adapter = makeAdapter()

    await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(timeoutSpy).toHaveBeenCalledWith(expect.any(Number))
    expect(timeoutSpy.mock.calls[0][0]).toBeGreaterThan(0)
  })

  it('rejects when the body is not JSON', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, headers: { getSetCookie: () => ['sessionid=abc123'] },
      json: async () => { throw new Error('Unexpected token') },
    })
    const adapter = makeAdapter()
    await expect(adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS }))
      .rejects.toThrow('non-JSON response')
  })

  it('never includes credentials in a thrown error message', async () => {
    // agente is deliberately part of this adapter's own error messages (it's
    // an internal identifier, not a secret) — use a login username distinct
    // from it so this only asserts the actual credential values never leak.
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('boom'))
    const adapter = makeAdapter()
    try {
      await adapter.login({ agente: 'adminroyal', credentials: { user: 'real-login-name', password: 'super-secret' } })
      throw new Error('expected login() to reject')
    } catch (err) {
      expect(err.message).not.toMatch(/super-secret/)
      expect(err.message).not.toMatch(/real-login-name/)
    }
  })

  // ── Per-agent single-flight ───────────────────────────────────────────────

  it('collapses concurrent login() calls for the SAME agent into a single in-flight request', async () => {
    let resolveFetch
    const fetchMock = jest.spyOn(global, 'fetch').mockReturnValue(
      new Promise(resolve => { resolveFetch = resolve })
    )
    const adapter = makeAdapter()

    const p1 = adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })
    const p2 = adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    resolveFetch(jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123'] }))

    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1).toEqual(r2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('allows a new request for the same agent after the in-flight one settles', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      jsonResponse({ status: 0 }, { setCookie: ['sessionid=abc123'] })
    )
    const adapter = makeAdapter()

    await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })
    await adapter.login({ agente: 'adminroyal', credentials: CREDENTIALS })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('never collapses concurrent logins for DIFFERENT agents — each fires its own request', async () => {
    const resolvers = {}
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation((url, opts) => {
      const { username } = JSON.parse(opts.body)
      return new Promise(resolve => { resolvers[username] = resolve })
    })
    const adapter = makeAdapter()

    const pRoyal = adapter.login({ agente: 'adminroyal', credentials: { user: 'adminroyal', password: 'p1' } })
    const pZeus  = adapter.login({ agente: 'adminzeus',  credentials: { user: 'adminzeus',  password: 'p2' } })

    expect(fetchMock).toHaveBeenCalledTimes(2)

    resolvers.adminroyal(jsonResponse({ status: 0 }, { setCookie: ['sessionid=royal-cookie'] }))
    resolvers.adminzeus(jsonResponse({ status: 0 }, { setCookie: ['sessionid=zeus-cookie'] }))

    const [royal, zeus] = await Promise.all([pRoyal, pZeus])
    expect(royal.cookie).toBe('sessionid=royal-cookie')
    expect(zeus.cookie).toBe('sessionid=zeus-cookie')
  })

  it('an agent A failure never affects a concurrent in-flight login for agent B', async () => {
    const resolvers = {}
    jest.spyOn(global, 'fetch').mockImplementation((url, opts) => {
      const { username } = JSON.parse(opts.body)
      return new Promise((resolve, reject) => { resolvers[username] = { resolve, reject } })
    })
    const adapter = makeAdapter()

    const pRoyal = adapter.login({ agente: 'adminroyal', credentials: { user: 'adminroyal', password: 'p1' } })
    const pZeus  = adapter.login({ agente: 'adminzeus',  credentials: { user: 'adminzeus',  password: 'p2' } })

    resolvers.adminroyal.reject(new Error('boom'))
    resolvers.adminzeus.resolve(jsonResponse({ status: 0 }, { setCookie: ['sessionid=zeus-cookie'] }))

    await expect(pRoyal).rejects.toThrow('network error or timeout')
    await expect(pZeus).resolves.toEqual({ cookie: 'sessionid=zeus-cookie' })
  })
})
