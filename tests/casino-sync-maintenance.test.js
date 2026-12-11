'use strict'

jest.mock('pg', () => ({ Pool: jest.fn(() => { throw new Error('Pool construction forbidden in paused tests') }) }))
jest.mock('child_process', () => ({ spawn: jest.fn(() => { throw new Error('Spawn forbidden in paused tests') }) }))
jest.mock('../src/casino-connectors/index', () => ({
  createConnector: jest.fn(), getConfigAgents: jest.fn(), getDefaultPlatform: jest.fn(),
}))

const { Pool } = require('pg')
const config = require('../src/casino-connectors/index')
const maintenance = require('../src/casino-connectors/shared/maintenance')
const orchestrator = require('../scripts/lib/casino-sync-orchestrator')
const pipeline = require('../scripts/pipeline-diario')
const cli = require('../scripts/sync-casino-players-live')
const wrapper = require('../scripts/casino-sync-then-segment')
const { spawn } = require('child_process')

describe('casino maintenance stops new work before side effects', () => {
  let originalPause, originalExitCode
  const log = { warn: jest.fn(), error: jest.fn(), info: jest.fn() }
  const pool = { connect: jest.fn(), query: jest.fn(), end: jest.fn() }

  beforeEach(() => {
    originalPause = process.env.CASINO_SYNC_PAUSED
    originalExitCode = process.exitCode
    delete process.env.CASINO_SYNC_PAUSED
    jest.clearAllMocks()
    config.getConfigAgents.mockImplementation(() => { throw new Error('Configuration lookup must not run while paused') })
    jest.spyOn(process.stdout, 'write').mockReturnValue(true)
  })

  afterEach(() => {
    if (originalPause === undefined) delete process.env.CASINO_SYNC_PAUSED
    else process.env.CASINO_SYNC_PAUSED = originalPause
    process.exitCode = originalExitCode
    jest.restoreAllMocks()
  })

  function noSideEffects() {
    expect(Pool).not.toHaveBeenCalled()
    expect(pool.connect).not.toHaveBeenCalled()
    expect(pool.query).not.toHaveBeenCalled()
    expect(config.createConnector).not.toHaveBeenCalled()
    expect(config.getConfigAgents).not.toHaveBeenCalled()
    expect(spawn).not.toHaveBeenCalled()
  }

  it.each([undefined, null, '', ' ', '0', 'false', ' FALSE '])('preserves the deployed unpaused value %p', value => {
    expect(maintenance.isCasinoSyncPaused({ CASINO_SYNC_PAUSED: value })).toBe(false)
  })

  it.each(['1', 'true', ' TRUE ', 'no', 'off', 'unexpected'])('fails closed for %p', async value => {
    const result = await orchestrator.runOrchestrator({ platform: 'ganamos', pool, agentes: ['adminfara'], auto: true, log,
      env: { CASINO_SYNC_PAUSED: value } })
    expect(result).toMatchObject({ ok: false, paused: true, locked: false, errorCode: 'CASINO_SYNC_PAUSED', results: [] })
    noSideEffects()
  })

  it('pauses before validating other orchestrator inputs or writing a skipped attempt', async () => {
    const result = await orchestrator.runOrchestrator({ pool, log, recordSkip: true, env: { CASINO_SYNC_PAUSED: 'true' } })
    expect(result.ok).toBe(false)
    expect(result.paused).toBe(true)
    noSideEffects()
  })

  it('does not persist pre-orchestrator configuration failures while paused', async () => {
    const clock = jest.fn(() => { throw new Error('Clock should not be called') })
    const error = await orchestrator.recordPlatformFailure(pool, 'ganamos', new Error('bad config'), clock, { CASINO_SYNC_PAUSED: '1' })
    expect(error).toBe(maintenance.CASINO_SYNC_PAUSED_MESSAGE)
    expect(clock).not.toHaveBeenCalled()
    noSideEffects()
  })

  it('returns four explicit failed/paused summaries without configuration or timestamp queries', async () => {
    const results = await pipeline.runAllPlatformSyncs({ pool, log, env: { CASINO_SYNC_PAUSED: 'true' } })
    expect(results).toHaveLength(4)
    expect(results.every(result => result.status === 'error' && result.paused && result.txInserted === 0)).toBe(true)
    noSideEffects()
  })

  it('does not start segmentation or priority requests when the pipeline begins paused', async () => {
    const segment = jest.fn(), priorities = jest.fn()
    const result = await pipeline.runPipeline({ pool, log, env: { CASINO_SYNC_PAUSED: 'true' },
      runSegmentacion: segment, runRecomputePrioridades: priorities })
    expect(result).toMatchObject({ ok: false, paused: true, errorCode: 'CASINO_SYNC_PAUSED' })
    expect(segment).not.toHaveBeenCalled()
    expect(priorities).not.toHaveBeenCalled()
    noSideEffects()
  })

  it('does not continue downstream steps when the orchestrator returns paused', async () => {
    config.getConfigAgents.mockReturnValue(['test-agent'])
    jest.spyOn(orchestrator, 'runOrchestrator').mockImplementation(async ({ platform }) => maintenance.pausedSyncResult(platform))
    const segment = jest.fn(), priorities = jest.fn()
    const result = await pipeline.runPipeline({ pool, log, env: {}, runSegmentacion: segment, runRecomputePrioridades: priorities })
    expect(result).toMatchObject({ ok: false, paused: true })
    expect(segment).not.toHaveBeenCalled()
    expect(priorities).not.toHaveBeenCalled()
    expect(pool.query).not.toHaveBeenCalled()
  })

  it('blocks priority work if maintenance is enabled after segmentation', async () => {
    const env = {}
    config.getConfigAgents.mockReturnValue(['test-agent'])
    jest.spyOn(orchestrator, 'runOrchestrator').mockResolvedValue({ ok: true, results: [] })
    pool.query.mockResolvedValue({ rows: [{ last: null }] })
    const segment = jest.fn(async () => { env.CASINO_SYNC_PAUSED = 'true' })
    const priorities = jest.fn()
    const result = await pipeline.runPipeline({ pool, log, env, runSegmentacion: segment, runRecomputePrioridades: priorities })
    expect(result).toMatchObject({ ok: false, paused: true })
    expect(segment).toHaveBeenCalledTimes(1)
    expect(priorities).not.toHaveBeenCalled()
  })

  it('CLI API checks pause before resolving an invalid platform', async () => {
    const result = await cli.runCli(['--platform=unknown', '--auto'], { pool, log, env: { CASINO_SYNC_PAUSED: '1' } })
    expect(result).toMatchObject({ platform: 'unknown', ok: false, paused: true })
    noSideEffects()
  })

  it.each(['pipeline', 'cli', 'wrapper'])('%s executable entry rejects maintenance before Pool construction or spawn', async entry => {
    process.env.CASINO_SYNC_PAUSED = 'true'
    const fs = require('fs')
    const originalRead = fs.readFileSync
    jest.spyOn(fs, 'readFileSync').mockImplementation((file, ...args) => {
      if (String(file).endsWith('/.env')) throw new Error('Paused entry must not read secrets')
      return originalRead.call(fs, file, ...args)
    })
    const result = await ({ pipeline, cli, wrapper }[entry].main())
    expect(result).toMatchObject({ ok: false, paused: true })
    expect(process.exitCode).toBe(1)
    noSideEffects()
  })
})
