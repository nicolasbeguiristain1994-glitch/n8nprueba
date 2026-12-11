'use strict'

const SIGNIN_PATH       = '/api/backoffice/v1/auth/signin'
const EXCHANGE_PATH     = '/api/backoffice/v1/auth/exchange-token'
const FETCH_TIMEOUT_MS  = 30_000
const { setTimeout: delay } = require('node:timers/promises')

/**
 * Real login adapter for ArgenBet (admin.argenbet.net).
 *
 * Built strictly from public static-bundle evidence captured 2026-09-22
 * (`/private/tmp/argenbet-public.js`, from `assets/index-DlJ9an2W.js` served
 * by `https://admin.argenbet.net/`) plus an owner-confirmed HTTP 200 on
 * POST /api/backoffice/v1/auth/signin with a JSON `{ username, password }`
 * body. The bundle's client unwraps axios `.data`; the login call reads
 * `r = (await signin(...)).meta` and stores it — `meta.accessToken`,
 * `meta.refreshToken`, `meta.accessTokenExpirationDate` and
 * `meta.refreshTokenExpirationDate` (all ISO datetime strings). Refresh is
 * POST /api/backoffice/v1/auth/exchange-token with `{ refreshToken }`,
 * response `.meta` merged into the tokens already held.
 *
 * Local login and full ledger replay validated 2026-10-01. Railway login
 * succeeded after the bounded retry change; remote history availability
 * still requires separate validation. Do not extend this contract (extra
 * fields, different paths) without a fresh sanitized capture.
 *
 * Contract expected by ArgenBetConnector.authenticate():
 * `login({ loginUrl, credentials: { user, password } })` resolving
 * `{ token }`. Both signin and refresh always target THIS adapter's own
 * `baseUrl` (the same one the connector itself trusts, resolved once at
 * construction) — the `loginUrl` argument passed by the connector's
 * authenticate() is intentionally ignored, so a stray or misconfigured
 * `platforms.config.json.loginUrl` can never redirect a signin request (and
 * therefore the admin credentials) to an unexpected origin.
 *
 * Refresh policy: the FIRST login() of the adapter's lifetime always signs
 * in (there is no refresh token yet). A later login() (fase: re-auth on a
 * 401/403 from `_fetchWithRetry`) tries a refresh first if a still-unexpired
 * refresh token is held; a rejected/expired refresh clears the stored
 * refresh token and falls back to a bounded signin instead of throwing —
 * never an infinite loop, exactly one refresh attempt then exactly one
 * signin attempt per login() call. Concurrent login() calls on the same
 * adapter instance collapse into a single in-flight request (single-flight)
 * so a burst of concurrent 401s never fires more than one signin/refresh at
 * once.
 */
class ArgenBetLoginAdapter {
  constructor({ baseUrl, fetchImpl = fetch }) {
    this.fetchImpl = fetchImpl
    if (!baseUrl || typeof baseUrl !== 'string') {
      throw new Error('ArgenBetLoginAdapter requires a baseUrl')
    }
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this._refreshToken     = null
    this._refreshExpiresAt = null
    this._pending           = null
  }

  async login({ credentials } = {}) {
    if (this._pending) return this._pending

    const attempt = this._login(credentials)
    this._pending = attempt
    try {
      return await attempt
    } finally {
      if (this._pending === attempt) this._pending = null
    }
  }

  async _login(credentials) {
    if (this._refreshToken && !this._isExpired(this._refreshExpiresAt)) {
      try {
        return await this._refresh()
      } catch {
        // Refresh token rejected (or expired server-side, despite our own
        // expiration bookkeeping) — never surface that error's own
        // message/body (it can echo the very refresh token that was just
        // rejected). Clear it and fall through to a full signin exactly
        // once; this method never retries beyond that single fallback.
        this._refreshToken     = null
        this._refreshExpiresAt = null
      }
    }
    return this._signin(credentials)
  }

  async _signin(credentials) {
    const user     = credentials && credentials.user
    const password = credentials && credentials.password
    if (typeof user !== 'string' || !user || typeof password !== 'string' || !password) {
      throw new Error('ArgenBet: login adapter requires both user and password')
    }

    // Per the evidence, exactly `{ username, password }` — nothing else.
    // Password is passed through exactly as read from env (never trimmed):
    // ArgenBetConnector.authenticate() is the one responsible for not
    // trimming it either.
    const meta = await this._post(SIGNIN_PATH, { username: user, password }, 'signin')
    return this._applyMeta(meta)
  }

  async _refresh() {
    const meta = await this._post(EXCHANGE_PATH, { refreshToken: this._refreshToken }, 'refresh')
    return this._applyMeta(meta)
  }

  async _post(path, body, label, attempt = 0) {
    let res
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method:   'POST',
        headers:  { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body:     JSON.stringify(body),
        // Never follow a redirect for a request carrying credentials/tokens —
        // a redirect could point at a different origin than the one we
        // trusted when this adapter was constructed.
        redirect: 'error',
        signal:   AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
    } catch (error) {
      // Covers network errors, DNS failures, and the AbortSignal timeout
      // firing — never the raw fetch error, which can include the request
      // URL/body in some runtimes.
      const networkCode = error?.cause?.code || error?.name
      const code = typeof networkCode === 'string' && /^[A-Z_0-9]{1,50}$/i.test(networkCode) ? networkCode.toUpperCase() : 'UNKNOWN'
      if (attempt === 0) {
        await delay(500)
        return this._post(path, body, label, 1)
      }
      throw Object.assign(new Error(`ArgenBet: login adapter ${label} request failed (network error or timeout)`), { code: 'AUTH_NETWORK_' + code })
    }

    if (!res.ok) {
      // Status only — never the response body, which for a failed signin
      // can legitimately echo back the submitted username.
      const status = res.status
      await res.body?.cancel()
      if (status >= 500 && attempt === 0) {
        await delay(500)
        return this._post(path, body, label, 1)
      }
      throw new Error(`ArgenBet: login adapter ${label} failed with HTTP ${status}`)
    }

    let parsed
    try {
      parsed = await res.json()
    } catch {
      throw new Error(`ArgenBet: login adapter ${label} returned a non-JSON response`)
    }

    const meta = parsed && typeof parsed === 'object' ? parsed.meta : null
    if (!meta || typeof meta !== 'object') {
      throw new Error(`ArgenBet: login adapter ${label} response is missing "meta"`)
    }
    return meta
  }

  _applyMeta(meta) {
    const accessToken = typeof meta.accessToken === 'string' ? meta.accessToken : null
    if (!accessToken) {
      throw new Error('ArgenBet: login adapter response is missing accessToken')
    }

    // refreshToken/expiration fields are optional on THIS response (a
    // refresh reply may only rotate the access token) — merge into whatever
    // this adapter already holds rather than clobbering a still-valid
    // refresh token with `undefined`.
    if (typeof meta.refreshToken === 'string' && meta.refreshToken) {
      this._refreshToken = meta.refreshToken
    }
    if (typeof meta.refreshTokenExpirationDate === 'string') {
      const parsed = Date.parse(meta.refreshTokenExpirationDate)
      this._refreshExpiresAt = Number.isNaN(parsed) ? null : parsed
    }

    return { token: accessToken }
  }

  _isExpired(expiresAt) {
    // Unknown expiration is treated as "still usable" — a rejected refresh
    // is still caught and falls back to signin, so this never risks an
    // infinite loop, only one avoidable extra round trip in the worst case.
    if (expiresAt == null) return false
    return Date.now() >= expiresAt
  }
}

module.exports = { ArgenBetLoginAdapter }
