'use strict'

const { acquirePlatformLock, lockKey } = require('../../src/casino-connectors/shared/platformLock')

const LOCAL_LOCK = 'SELECT pg_try_advisory_lock(hashtext($1)) AS locked'
const LOCAL_UNLOCK = 'SELECT pg_advisory_unlock(hashtext($1)) AS unlocked'
const PRODUCTION_LOCK = 'SELECT pg_try_advisory_lock($1, hashtext($2)) AS locked'
const PRODUCTION_UNLOCK = 'SELECT pg_advisory_unlock($1, hashtext($2)) AS unlocked'

// Session locks survive a clean pool release. Only unlocking or destroying the
// owning session removes them. Keep ownership separate from each client's mock
// response, including Postgres's reentrant acquisition count.
function makeAdvisoryServer() {
  const locks = new Map()
  const sessions = []

  function decode(sql, params) {
    const match = sql.trim().match(/^SELECT\s+(pg_try_advisory_lock|pg_advisory_unlock)\((.+)\)(?:\s+AS\s+(\w+))?\s*;?$/i)
    if (!match) throw new Error(`Unexpected or blocking lock query: ${sql}`)
    const [, fn, rawArgs, alias] = match
    const args = rawArgs.replace(/\s+/g, '').replace(/::(?:int4|integer|int|bigint)/g, '')
    let space
    let key
    if (args === 'hashtext($1)' && params.length === 1) {
      space = 'local'
      key = `one:${params[0]}`
    } else if (args === '$1,hashtext($2)' && params.length === 2 && params[0] === 7125) {
      space = 'production'
      key = `two:7125:${params[1]}`
    } else if (args === '7125,hashtext($1)' && params.length === 1) {
      space = 'production'
      key = `two:7125:${params[0]}`
    } else {
      throw new Error(`Unexpected advisory lock signature: ${sql} ${JSON.stringify(params)}`)
    }
    return { action: fn.toLowerCase() === 'pg_try_advisory_lock' ? 'lock' : 'unlock', space, key, column: alias || fn }
  }

  function session() {
    const client = { events: [], faults: [], returned: false, destroyed: false }
    client.query = jest.fn(async (sql, params) => {
      if (client.returned) throw new Error('Query on a returned session')
      const op = decode(sql, params)
      client.events.push({ action: op.action, space: op.space, key: op.key })
      const faultIndex = client.faults.findIndex(f => f.action === op.action && f.space === op.space)
      const fault = faultIndex < 0 ? undefined : client.faults.splice(faultIndex, 1)[0]
      if (fault?.error && !fault.after) throw fault.error
      let result = false
      if (!fault?.falseResult) {
        const held = locks.get(op.key)
        if (op.action === 'lock' && (!held || held.owner === client)) {
          locks.set(op.key, { owner: client, count: (held?.count || 0) + 1 })
          result = true
        } else if (op.action === 'unlock' && held?.owner === client) {
          if (held.count === 1) locks.delete(op.key)
          else held.count -= 1
          result = true
        }
      }
      // Simulate a connection error after PostgreSQL has acquired the lock:
      // the caller cannot infer whether the failed query changed session state.
      if (fault?.error) throw fault.error
      return { rows: [{ [op.column]: result }] }
    })
    client.release = jest.fn((destroy) => {
      if (client.returned) throw new Error('Session returned twice')
      client.returned = true
      if (destroy) {
        client.destroyed = true
        for (const [key, held] of locks) {
          if (held.owner === client) locks.delete(key)
        }
      }
    })
    sessions.push(client)
    return client
  }

  const pool = {
    connect: jest.fn(async () => session()),
    query: jest.fn(async () => { throw new Error('Locks must use one checked-out session') }),
  }
  return { locks, sessions, session, pool }
}

function expectCleanRelease(client) {
  expect(client.release).toHaveBeenCalledTimes(1)
  expect(client.release).toHaveBeenCalledWith()
  expect(client.destroyed).toBe(false)
}

function expectDiscarded(client) {
  expect(client.release).toHaveBeenCalledTimes(1)
  expect(client.release.mock.calls[0][0]).toBeTruthy()
  expect(client.destroyed).toBe(true)
}

describe('platform lock compatibility with local and production runners', () => {
  it('preserves the existing public local key', () => {
    expect(lockKey('ganamos')).toBe('casino-sync:ganamos')
  })

  it('acquires local then production on one session and releases them in reverse order', async () => {
    const db = makeAdvisoryServer()
    const lock = await acquirePlatformLock(db.pool, 'ganamos')
    const client = db.sessions[0]

    expect(lock.acquired).toBe(true)
    expect(db.pool.connect).toHaveBeenCalledTimes(1)
    expect(db.pool.query).not.toHaveBeenCalled()
    expect(client.events).toEqual([
      { action: 'lock', space: 'local', key: 'one:casino-sync:ganamos' },
      { action: 'lock', space: 'production', key: 'two:7125:casino_sync:ganamos' },
    ])
    expect(db.locks.size).toBe(2)
    expect(client.release).not.toHaveBeenCalled()

    await lock.release()
    expect(client.events.slice(2)).toEqual([
      { action: 'unlock', space: 'production', key: 'two:7125:casino_sync:ganamos' },
      { action: 'unlock', space: 'local', key: 'one:casino-sync:ganamos' },
    ])
    expect(db.locks.size).toBe(0)
    expectCleanRelease(client)
  })

  it('contends with an old local runner before attempting the production lock', async () => {
    const db = makeAdvisoryServer()
    const oldLocal = db.session()
    await oldLocal.query(LOCAL_LOCK, ['casino-sync:ganamos'])

    expect(await acquirePlatformLock(db.pool, 'ganamos')).toEqual({ acquired: false })
    const contender = db.sessions[1]
    expect(contender.events).toEqual([
      { action: 'lock', space: 'local', key: 'one:casino-sync:ganamos' },
    ])
    expectCleanRelease(contender)
    expect(db.locks.get('one:casino-sync:ganamos').owner).toBe(oldLocal)
  })

  it('contends with production and frees the partially acquired local lock', async () => {
    const db = makeAdvisoryServer()
    const production = db.session()
    await production.query(PRODUCTION_LOCK, [7125, 'casino_sync:ganamos'])

    expect(await acquirePlatformLock(db.pool, 'ganamos')).toEqual({ acquired: false })
    const contender = db.sessions[1]
    expect(contender.events.map(e => `${e.action}:${e.space}`)).toEqual([
      'lock:local', 'lock:production', 'unlock:local',
    ])
    expectCleanRelease(contender)
    expect(db.locks.size).toBe(1)
    expect(db.locks.get('two:7125:casino_sync:ganamos').owner).toBe(production)

    const oldLocal = db.session()
    expect((await oldLocal.query(LOCAL_LOCK, ['casino-sync:ganamos'])).rows[0].locked).toBe(true)
    await oldLocal.query(LOCAL_UNLOCK, ['casino-sync:ganamos'])
    await production.query(PRODUCTION_UNLOCK, [7125, 'casino_sync:ganamos'])
    const next = await acquirePlatformLock(db.pool, 'ganamos')
    expect(next.acquired).toBe(true)
    await next.release()
    expect(db.locks.size).toBe(0)
  })

  it('blocks independent old-local, production and dual-lock sessions while held', async () => {
    const db = makeAdvisoryServer()
    const lock = await acquirePlatformLock(db.pool, 'ganamos')
    const oldLocal = db.session()
    const production = db.session()

    expect((await oldLocal.query(LOCAL_LOCK, ['casino-sync:ganamos'])).rows[0].locked).toBe(false)
    expect((await production.query(PRODUCTION_LOCK, [7125, 'casino_sync:ganamos'])).rows[0].locked).toBe(false)
    expect(await acquirePlatformLock(db.pool, 'ganamos')).toEqual({ acquired: false })
    expect(db.locks.size).toBe(2)
    await lock.release()
  })

  it('allows simultaneous independent sessions for different platforms', async () => {
    const db = makeAdvisoryServer()
    const locks = await Promise.all([
      acquirePlatformLock(db.pool, 'ganamos'),
      acquirePlatformLock(db.pool, 'argenbet'),
    ])

    expect(locks.map(lock => lock.acquired)).toEqual([true, true])
    expect(db.locks.size).toBe(4)
    expect(db.sessions).toHaveLength(2)
    await Promise.all(locks.map(lock => lock.release()))
    expect(db.locks.size).toBe(0)
    db.sessions.forEach(expectCleanRelease)
  })

  it('lets a subsequent independent session acquire both locks after normal release', async () => {
    const db = makeAdvisoryServer()
    const first = await acquirePlatformLock(db.pool, 'ganamos')
    await first.release()
    const second = await acquirePlatformLock(db.pool, 'ganamos')

    expect(second.acquired).toBe(true)
    for (const held of db.locks.values()) {
      expect(held.owner).toBe(db.sessions[1])
      expect(held.count).toBe(1)
    }
    await second.release()
    expect(db.locks.size).toBe(0)
  })

  it('makes concurrent and repeated release calls idempotent', async () => {
    const db = makeAdvisoryServer()
    const lock = await acquirePlatformLock(db.pool, 'ganamos')

    await Promise.all([lock.release(), lock.release()])
    await lock.release()

    expect(db.sessions[0].events.filter(e => e.action === 'unlock').map(e => e.space)).toEqual(['production', 'local'])
    expectCleanRelease(db.sessions[0])
    expect(db.locks.size).toBe(0)
  })

  it.each(['local', 'production'])('discards the session when %s acquisition errors after taking a lock', async (space) => {
    const db = makeAdvisoryServer()
    const client = db.session()
    const error = new Error(`${space} acquisition connection error`)
    client.faults.push({ action: 'lock', space, error, after: true })
    db.pool.connect.mockResolvedValueOnce(client)

    await expect(acquirePlatformLock(db.pool, 'ganamos')).rejects.toBe(error)

    expectDiscarded(client)
    expect(db.locks.size).toBe(0)
    const next = await acquirePlatformLock(db.pool, 'ganamos')
    expect(next.acquired).toBe(true)
    await next.release()
  })

  it.each([
    ['production', 'false'], ['production', 'error'],
    ['local', 'false'], ['local', 'error'],
  ])('discards the session when %s unlock returns %s during normal release', async (space, outcome) => {
    const db = makeAdvisoryServer()
    const lock = await acquirePlatformLock(db.pool, 'ganamos')
    const client = db.sessions[0]
    client.faults.push({
      action: 'unlock', space,
      ...(outcome === 'false' ? { falseResult: true } : { error: new Error('unlock connection error') }),
    })

    await lock.release()
    await lock.release()

    expectDiscarded(client)
    expect(db.locks.size).toBe(0)
    const next = await acquirePlatformLock(db.pool, 'ganamos')
    expect(next.acquired).toBe(true)
    await next.release()
  })

  it.each(['false', 'error'])('discards the partial session when contention cleanup returns %s', async (outcome) => {
    const db = makeAdvisoryServer()
    const production = db.session()
    await production.query(PRODUCTION_LOCK, [7125, 'casino_sync:ganamos'])
    const contender = db.session()
    contender.faults.push({
      action: 'unlock', space: 'local',
      ...(outcome === 'false' ? { falseResult: true } : { error: new Error('cleanup connection error') }),
    })
    db.pool.connect.mockResolvedValueOnce(contender)

    expect(await acquirePlatformLock(db.pool, 'ganamos')).toEqual({ acquired: false })

    expectDiscarded(contender)
    expect(db.locks.size).toBe(1)
    expect(db.locks.get('two:7125:casino_sync:ganamos').owner).toBe(production)
    expect(db.locks.has('one:casino-sync:ganamos')).toBe(false)
  })
})
