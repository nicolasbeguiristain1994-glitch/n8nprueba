'use strict'

/**
 * Fase 4 — Postgres SESSION advisory lock per platform, to stop two
 * simultaneous sync runs (manual button + cron + another manual click) from
 * racing on the same platform's transactions/players tables.
 *
 * Deliberately a SESSION lock (`pg_try_advisory_lock` / `pg_advisory_unlock`
 * on one held client), not the xact-scoped `pg_advisory_xact_lock` that
 * `BaseCasinoConnector.insertTransactions()` already uses against the Excel
 * importer: that one only needs to cover a single DB transaction; this one
 * needs to cover the WHOLE run — connector construction, authenticate(), the
 * full fetch/normalize/insert/recompute loop across every agent — which
 * spans many separate DB transactions and, for the API connectors, several
 * outbound HTTP calls in between. A single held client keeps the lock alive
 * across all of that without ever holding a SQL transaction open during an
 * HTTP call (the lock and per-agent DB writes are independent connections
 * from the pool — see casino-sync-orchestrator.js).
 * Requires a direct PostgreSQL connection or session-mode pooler; transaction
 * pooling does not preserve these session advisory locks between queries.
 *
 * The pool passed in MUST allow at least 2 simultaneous connections: one
 * held here for the lock's whole lifetime, plus at least one more for the
 * connector's own inserts/recomputes (`BaseCasinoConnector.insertTransactions`
 * calls `pool.connect()` itself). A `max: 1` pool would deadlock — this
 * module does not create its own pool, so it's the caller's job to size it
 * correctly (`scripts/lib/casino-sync-orchestrator.js` never sets `max: 1`).
 */

function lockKey(platform) {
  return `casino-sync:${platform}`
}

// The deployed runner uses a different advisory-lock key space. Hold both on
// the same session so neither that runner nor an older local runner can overlap.
const PRODUCTION_LOCK_NAMESPACE = 7125
function productionLockKey(platform) {
  return `casino_sync:${platform}`
}

/**
 * Tries to acquire the lock for `platform`. Never blocks — if another run
 * already holds it, resolves with `{ acquired: false }` immediately (the
 * caller "sale limpio, exit 0" per the plan) and the borrowed client is
 * returned to the pool right away, not held for nothing.
 *
 * @param {import('pg').Pool} pool
 * @param {string} platform
 * @returns {Promise<
 *   { acquired: true,  release: () => Promise<void> } |
 *   { acquired: false }
 * >}
 */
async function acquirePlatformLock(pool, platform) {
  const client = await pool.connect()
  const locks = [
    { expression: 'hashtext($1)', params: [lockKey(platform)] },
    { expression: '$1, hashtext($2)', params: [PRODUCTION_LOCK_NAMESPACE, productionLockKey(platform)] },
  ]
  const held = []

  let released = false
  const release = async () => {
    if (released) return
    released = true
    try {
      for (const lock of [...held].reverse()) {
        const { rows } = await client.query(`SELECT pg_advisory_unlock(${lock.expression}) AS unlocked`, lock.params)
        if (rows[0]?.unlocked !== true) throw new Error('Platform advisory unlock was not confirmed')
      }
      client.release()
    } catch (err) {
      // Unlock failing means this connection's session-lock state is now
      // unknown — returning it to the pool could hand the next borrower a
      // connection that still silently holds our lock (or errors confusingly
      // on next use). Destroy it instead of a clean release; the advisory
      // lock is released automatically anyway when Postgres closes the
      // session, and the pool opens a fresh connection to replace it.
      client.release(err)
    }
  }

  try {
    for (const lock of locks) {
      const { rows } = await client.query(`SELECT pg_try_advisory_lock(${lock.expression}) AS locked`, lock.params)
      if (rows[0]?.locked !== true) {
        await release() // also releases the local lock if production is busy
        return { acquired: false }
      }
      held.push(lock)
    }
  } catch (err) {
    // An acquisition error can leave its outcome unknown. Closing the session
    // releases every held key, including a successful first acquisition.
    if (!released) { released = true; client.release(err) }
    throw err
  }

  return { acquired: true, release }
}

module.exports = { acquirePlatformLock, lockKey, productionLockKey, PRODUCTION_LOCK_NAMESPACE }
