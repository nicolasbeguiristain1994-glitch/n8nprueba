'use strict'

const LOGIN_PATH       = '/api/user/login'
const FETCH_TIMEOUT_MS = 15_000

/**
 * Real login adapter for Ganamos (agents.ganamosnet.org).
 *
 * Built strictly from public static-bundle evidence captured 2026-09-22
 * (`/private/tmp/ganamos-public.js`, from
 * `https://agents.ganamosnet.org/static/js/main.f965ccda.chunk.js`, referenced
 * by the panel HTML) — see docs/runbooks/casino-login-contract-evidence.md.
 * The bundle's user-class `wy` sets `baseUrl` to `<origin>/api/user` and its
 * `signIn` posts to `<baseUrl>/login` (i.e. `/api/user/login`) with
 * `{ username, password }` via Axios (JSON by default). `sendQuery` treats a
 * call as successful only when the HTTP status is 200 AND the JSON body's
 * `status` field is the number `0` (same application-level convention
 * GanamosConnector already applies to every other Ganamos endpoint) — the
 * profile/result payload itself is unwrapped as
 * `body.result || body.data.result || body.data`, but this adapter has no use
 * for that payload: what it needs is the session, which per
 * GanamosConnector's own docstring arrives as one or more `Set-Cookie`
 * response headers.
 *
 * Login and session checks were live-validated for four agents on
 * 2026-09-22. Two other accounts returned invalid credentials. The service
 * requires Origin/Referer and supplies a session cookie plus obsolete
 * cookies to delete. See docs/runbooks/casino-login-contract-evidence.md
 * for the exact scope; live expiry/re-auth remains unverified.
 *
 * Contract expected by GanamosConnector._loginAgent():
 * `login({ agente, loginUrl, credentials: { user, password } })` resolving
 * `{ cookie }` (a `Cookie` header VALUE, i.e. `name=value; name2=value2`).
 * Every request always targets THIS adapter's own `baseUrl` (the same one
 * resolved once at construction, mirroring ArgenBetLoginAdapter) — the
 * `loginUrl`/`agente` arguments are read only to build the per-agent
 * single-flight key and error messages, never to redirect the request to a
 * different origin.
 *
 * Per-agent single-flight: GanamosConnector shares ONE adapter instance
 * across all 6 agents (unlike ArgenBetLoginAdapter, which is one instance per
 * connector with a single shared token). A burst of concurrent logins for the
 * SAME agent (e.g. two concurrent 401s mid-pagination) collapses into one
 * in-flight request; a login for a DIFFERENT agent never waits on it — the
 * in-flight promise is keyed by `agente`, never a single connector-wide
 * field, so agent A's request can never accidentally satisfy agent B's
 * login() call with A's own cookie.
 */
class GanamosLoginAdapter {
  constructor({ baseUrl, fetchImpl = fetch }) {
    this.fetchImpl = fetchImpl
    if (!baseUrl || typeof baseUrl !== 'string') {
      throw new Error('GanamosLoginAdapter requires a baseUrl')
    }
    this.baseUrl  = baseUrl.replace(/\/+$/, '')
    // The panel's login endpoint rejects (HTTP 400) a request carrying no
    // Origin/Referer at all — see docs/runbooks/casino-login-contract-evidence.md
    // for the two observed responses. Both are derived once here from the
    // adapter's own trusted baseUrl, never from caller input.
    this._origin  = new URL(this.baseUrl).origin
    this._pending = new Map() // agente -> in-flight login() promise
  }

  async login({ agente, credentials } = {}) {
    if (typeof agente !== 'string' || !agente) {
      throw new Error('GanamosLoginAdapter requires an "agente"')
    }

    const existing = this._pending.get(agente)
    if (existing) return existing

    const attempt = this._login(agente, credentials)
    this._pending.set(agente, attempt)
    try {
      return await attempt
    } finally {
      if (this._pending.get(agente) === attempt) this._pending.delete(agente)
    }
  }

  async _login(agente, credentials) {
    const user     = credentials && credentials.user
    const password = credentials && credentials.password
    if (typeof user !== 'string' || !user || typeof password !== 'string' || !password) {
      throw new Error(`Ganamos: login adapter requires both user and password for agent "${agente}"`)
    }

    // Per the evidence, exactly `{ username, password }` — nothing else.
    // Password is passed through exactly as read from env (never trimmed):
    // GanamosConnector._resolveAgentCredentialSource is the one responsible
    // for preserving password whitespace while trimming only the username.
    let res
    try {
      res = await this.fetchImpl(`${this.baseUrl}${LOGIN_PATH}`, {
        method:   'POST',
        headers:  {
          'Content-Type': 'application/json',
          'Accept':       'application/json',
          'Origin':       this._origin,
          'Referer':      `${this._origin}/`,
        },
        body:     JSON.stringify({ username: user, password }),
        // Never follow a redirect for a request carrying credentials — a
        // redirect could point at a different origin than the one we trusted
        // when this adapter was constructed.
        redirect: 'error',
        signal:   AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
    } catch {
      // Covers network errors, DNS failures, and the AbortSignal timeout
      // firing — never the raw fetch error, which can include the request
      // URL/body in some runtimes.
      throw new Error(`Ganamos: login adapter request failed for agent "${agente}" (network error or timeout)`)
    }

    if (res.status !== 200) {
      // Status only — never the response body, which for a failed login can
      // legitimately echo back the submitted username.
      throw new Error(`Ganamos: login adapter failed for agent "${agente}" with HTTP ${res.status}`)
    }

    let parsed
    try {
      parsed = await res.json()
    } catch {
      throw new Error(`Ganamos: login adapter returned a non-JSON response for agent "${agente}"`)
    }

    // Same application-level success signal GanamosConnector already applies
    // to every data endpoint: HTTP 200 alone is not enough, `status` must be
    // the number `0`. Never log/throw the body itself — an application error
    // here could echo back the submitted credentials.
    if (!parsed || typeof parsed !== 'object' || typeof parsed.status !== 'number' || parsed.status !== 0) {
      throw new Error(`Ganamos: login adapter application error for agent "${agente}" (status !== 0)`)
    }

    const cookie = this._extractCookie(res)
    if (!cookie) {
      throw new Error(`Ganamos: login adapter response for agent "${agente}" carried no usable session cookie`)
    }
    return { cookie }
  }

  /**
   * Builds a `Cookie` header value from the response's `Set-Cookie` headers,
   * same merge/expiry rules as GanamosConnector._applySetCookies: additive by
   * cookie name, a name is dropped when its own `Set-Cookie` carries
   * `Max-Age<=0` or a past `Expires`. Uses `Headers.getSetCookie()` to read
   * each `Set-Cookie` line un-joined — never `headers.get('set-cookie')`,
   * which comma-joins them and would corrupt a `Expires` attribute (itself
   * containing a comma, e.g. "Expires=Wed, 09 Jun 2021 ..."). Returns `null`
   * when there is no `Set-Cookie` at all, or every one of them turned out
   * already-expired — an adapter resolving `{ cookie: '' }` would otherwise
   * look like a successful login with an empty, unusable session.
   */
  _extractCookie(res) {
    const lines = typeof res.headers?.getSetCookie === 'function' ? res.headers.getSetCookie() : []
    if (!lines.length) return null

    const jar = new Map()
    for (const line of lines) {
      const parsed = parseSetCookie(line)
      if (!parsed) continue
      if (parsed.expired) jar.delete(parsed.name)
      else jar.set(parsed.name, parsed.value)
    }
    if (!jar.size) return null
    return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
  }
}

/**
 * Parses a single `Set-Cookie` response header LINE — a direct copy of
 * GanamosConnector's own `parseSetCookie` (kept local rather than shared:
 * both call sites are a handful of lines and a shared module would be one
 * more indirection for a helper this small). Returns `null` for a line with
 * no parseable `name=value` pair. The value keeps any embedded `=` intact
 * (only the FIRST `=` splits name from value). `expired` is true when
 * `Max-Age` is `<= 0` or, only in `Max-Age`'s absence, `Expires` parses to a
 * point in the past — per RFC 6265 §5.2.2, `Max-Age` takes precedence over
 * `Expires` when a Set-Cookie carries both (a real, if uncommon, case: some
 * backends emit a stale/inconsistent `Expires` alongside an authoritative
 * `Max-Age` for older-client compatibility). Scanning both attributes
 * independently and flagging `expired` on either match — the original
 * approach here — would wrongly drop a still-valid session whenever such a
 * `Max-Age` and a past `Expires` land on the same cookie.
 */
function parseSetCookie(line) {
  const parts = String(line).split(';')
  const first = parts[0]
  const eq = first.indexOf('=')
  if (eq <= 0) return null
  const name  = first.slice(0, eq).trim()
  const value = first.slice(eq + 1).trim()
  if (!name) return null

  const attrs = parts.slice(1).map(attr => {
    const eqIdx = attr.indexOf('=')
    return {
      name:  (eqIdx === -1 ? attr : attr.slice(0, eqIdx)).trim().toLowerCase(),
      value: (eqIdx === -1 ? ''   : attr.slice(eqIdx + 1)).trim(),
    }
  })

  const maxAge = attrs.find(a => a.name === 'max-age' && /^-?\d+$/.test(a.value))
  let expired
  if (maxAge) {
    expired = Number(maxAge.value) <= 0
  } else {
    const expires = attrs.find(a => a.name === 'expires')
    const t = expires ? Date.parse(expires.value) : NaN
    expired = !isNaN(t) && t <= Date.now()
  }
  return { name, value, expired }
}

module.exports = { GanamosLoginAdapter }
