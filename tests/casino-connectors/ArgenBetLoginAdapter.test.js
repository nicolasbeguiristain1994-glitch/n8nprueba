'use strict'

// Keep token expiry fixtures deterministic as the calendar advances.
beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-09-22T12:00:00.000Z'))
})

const { ArgenBetLoginAdapter } = require('../../src/casino-connectors/argenbet/ArgenBetLoginAdapter')

// ── Factories ─────────────────────────────────────────────────────────────────

function makeAdapter(baseUrl = 'https://admin.argenbet.net') {
  return new ArgenBetLoginAdapter({ baseUrl })
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function metaBody(overrides = {}) {
  return {
    meta: {
      accessToken:               'access-token-1',
      refreshToken:               'refresh-token-1',
      accessTokenExpirationDate:  '2026-09-22T12:15:00.000Z',
      refreshTokenExpirationDate: '2026-09-29T12:00:00.000Z',
      ...overrides,
    },
  }
}

const CREDENTIALS = { user: 'admroyal', password: 'super-secret' }

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ArgenBetLoginAdapter', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('throws without a baseUrl', () => {
    expect(() => new ArgenBetLoginAdapter({})).toThrow('baseUrl')
  })

  // ── Initial signin ───────────────────────────────────────────────────────

  it('signs in on the first login(), posting exactly {username, password} to /auth/signin', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(metaBody()))
    const adapter = makeAdapter()

    const result = await adapter.login({ credentials: CREDENTIALS })

    expect(result).toEqual({ token: 'access-token-1' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, opts] = fetchMock.mock.calls[0]
    expect(url).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/signin')
    expect(opts.method).toBe('POST')
    expect(opts.headers['Content-Type']).toBe('application/json')
    expect(opts.redirect).toBe('error')
    expect(JSON.parse(opts.body)).toEqual({ username: 'admroyal', password: 'super-secret' })
  })

  it('ignores a loginUrl argument and always targets its own baseUrl', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(metaBody()))
    const adapter = makeAdapter()

    await adapter.login({ loginUrl: 'https://evil.example/steal', credentials: CREDENTIALS })

    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/signin')
  })

  it('strips a trailing slash from baseUrl before building paths', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(metaBody()))
    const adapter = makeAdapter('https://admin.argenbet.net/')

    await adapter.login({ credentials: CREDENTIALS })

    expect(fetchMock.mock.calls[0][0]).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/signin')
  })

  it('rejects when credentials are missing', async () => {
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: null })).rejects.toThrow('requires both user and password')
  })

  it('rejects when password is empty', async () => {
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: { user: 'x', password: '' } })).rejects.toThrow('requires both user and password')
  })

  // ── Refresh on a subsequent authenticate() ──────────────────────────────

  it('uses the refresh endpoint on a second login() after a successful signin', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse(metaBody()))
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'access-token-2', refreshToken: undefined })))
    const adapter = makeAdapter()

    const first  = await adapter.login({ credentials: CREDENTIALS })
    const second = await adapter.login({ credentials: CREDENTIALS })

    expect(first).toEqual({ token: 'access-token-1' })
    expect(second).toEqual({ token: 'access-token-2' })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const [refreshUrl, refreshOpts] = fetchMock.mock.calls[1]
    expect(refreshUrl).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/exchange-token')
    expect(JSON.parse(refreshOpts.body)).toEqual({ refreshToken: 'refresh-token-1' })
  })

  it('keeps the prior refresh token when a refresh response omits a new one', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse(metaBody()))
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'access-token-2', refreshToken: undefined })))
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'access-token-3', refreshToken: undefined })))
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })
    await adapter.login({ credentials: CREDENTIALS })
    const third = await adapter.login({ credentials: CREDENTIALS })

    expect(third).toEqual({ token: 'access-token-3' })
    expect(global.fetch.mock.calls[2][0]).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/exchange-token')
  })

  // ── Refresh rejection/expiration falls back to a bounded signin ────────

  it('falls back to signin when the refresh call is rejected (non-200)', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse(metaBody()))
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'access-token-fresh' })))
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })
    const result = await adapter.login({ credentials: CREDENTIALS })

    expect(result).toEqual({ token: 'access-token-fresh' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/exchange-token')
    expect(fetchMock.mock.calls[2][0]).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/signin')
  })

  it('falls back to signin when the stored refresh token is already expired', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse(metaBody({ refreshTokenExpirationDate: '2020-01-01T00:00:00.000Z' })))
      .mockResolvedValueOnce(jsonResponse(metaBody({ accessToken: 'access-token-fresh' })))
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })
    const result = await adapter.login({ credentials: CREDENTIALS })

    expect(result).toEqual({ token: 'access-token-fresh' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    // No exchange-token attempt at all — the adapter knew it was expired up front.
    expect(fetchMock.mock.calls[1][0]).toBe('https://admin.argenbet.net/api/backoffice/v1/auth/signin')
  })

  it('does not loop forever when the fallback signin also fails', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(jsonResponse(metaBody()))
      .mockResolvedValueOnce(jsonResponse({}, 401))   // refresh rejected
      .mockResolvedValueOnce(jsonResponse({}, 401))   // fallback signin also rejected
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('HTTP 401')
    expect(global.fetch).toHaveBeenCalledTimes(3)
  })

  // ── Malformed body ───────────────────────────────────────────────────────

  it('rejects when the response has no "meta"', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ ok: true }))
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('missing "meta"')
  })

  it('rejects when meta has no accessToken', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ meta: { refreshToken: 'r' } }))
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('missing accessToken')
  })

  it('rejects when the body is not JSON', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true, status: 200, json: async () => { throw new Error('Unexpected token') },
    })
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('non-JSON response')
  })

  // ── Timeout / network / non-200, sanitized ──────────────────────────────

  it('sanitizes a network error — never leaks the underlying error message', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.1:443 user=admroyal'))
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('network error or timeout')
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.not.toThrow(/ECONNREFUSED|admroyal/)
  })

  it('sanitizes an AbortError (timeout) the same way as a network error', async () => {
    const abortErr = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' })
    jest.spyOn(global, 'fetch').mockRejectedValue(abortErr)
    const adapter = makeAdapter()
    await expect(adapter.login({ credentials: CREDENTIALS })).rejects.toThrow('network error or timeout')
  })

  it('uses a bounded AbortSignal timeout on every request', async () => {
    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout')
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(metaBody()))
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })

    expect(timeoutSpy).toHaveBeenCalledWith(expect.any(Number))
    expect(timeoutSpy.mock.calls[0][0]).toBeGreaterThan(0)
  })

  it('sanitizes a non-200 response — never leaks the response body', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ error: 'invalid credentials for admroyal / super-secret' }, 401))
    const adapter = makeAdapter()
    const rejection = adapter.login({ credentials: CREDENTIALS })
    await expect(rejection).rejects.toThrow('HTTP 401')
    await expect(rejection).rejects.not.toThrow(/super-secret|invalid credentials/)
  })

  it('never includes credentials in a thrown error message', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('boom'))
    const adapter = makeAdapter()
    try {
      await adapter.login({ credentials: CREDENTIALS })
      throw new Error('expected login() to reject')
    } catch (err) {
      expect(err.message).not.toMatch(/super-secret/)
      expect(err.message).not.toMatch(/admroyal/)
    }
  })

  // ── Single-flight concurrency ────────────────────────────────────────────

  it('collapses concurrent login() calls into a single in-flight request', async () => {
    let resolveFetch
    const fetchMock = jest.spyOn(global, 'fetch').mockReturnValue(
      new Promise(resolve => { resolveFetch = resolve })
    )
    const adapter = makeAdapter()

    const p1 = adapter.login({ credentials: CREDENTIALS })
    const p2 = adapter.login({ credentials: CREDENTIALS })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    resolveFetch(jsonResponse(metaBody()))

    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1).toEqual(r2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('allows a new request after the in-flight one settles', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse(metaBody()))
    const adapter = makeAdapter()

    await adapter.login({ credentials: CREDENTIALS })
    await adapter.login({ credentials: CREDENTIALS })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
