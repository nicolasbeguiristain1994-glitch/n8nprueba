'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')
const { TABLE_COLUMNS, parseArgs, inspectRuntime, credentialFlags, inspectSchema,
  destinationOptions, databaseSnapshot, reportFor } = require('../scripts/ops/casino-daily-preflight.cjs')

const SENTINEL = 'private-fixture-value-must-never-appear'
const AGENTS = ['adminbtc', 'adminzeus', 'adminroyal', 'admbigwin', 'adminfara', 'adminimperio']
const roots = []
function write(root, file, body) {
  const target = path.join(root, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, body)
}
function fixtureRuntime(legacy = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'casino-preflight-'))
  roots.push(root)
  const config = { platforms: ['zeus', 'bet30', 'ganamos', 'argenbet'].map(name => ({
    name, type: name, agents: name === 'zeus' || name === 'bet30' ? ['fixture'] : undefined,
    agentIds: name === 'ganamos' ? Object.fromEntries(AGENTS.map(a => [a, '1'])) : undefined,
    ...(legacy ? { loginClientId: SENTINEL, loginClientSecret: SENTINEL } : {
      loginClientIdEnvVar: name.toUpperCase() + '_LOGIN_CLIENT_ID',
      loginClientSecretEnvVar: name.toUpperCase() + '_LOGIN_CLIENT_SECRET',
    }),
  })) }
  write(root, 'src/config/platforms.config.json', JSON.stringify(config))
  write(root, '.env', 'DATABASE_URL=' + SENTINEL)
  write(root, 'scripts/pipeline-diario.js', legacy
    ? "const args = ['--platform=zeus', '--platform=bet30'];"
    : "const getConfigAgents = () => []; const platforms = []; for (const { name: platform } of platforms) getConfigAgents(platform);")
  write(root, 'scripts/sync-casino-players-live.js', legacy
    ? "require('../src/casino-connectors/sync/runner')"
    : "require('./lib/casino-sync-orchestrator')")
  write(root, legacy ? 'src/casino-connectors/sync/runner.js' : 'scripts/lib/casino-sync-orchestrator.js',
    'function guard() { return isCasinoSyncPaused(); }')
  write(root, 'src/casino-connectors/base/BaseCasinoConnector.js', legacy
    ? "const sql = 'ON CONFLICT (username_lower) DO UPDATE';"
    : "const sql = 'ON CONFLICT (platform, username_lower) DO UPDATE';")
  const connectorPaths = ['zeus/ZeusConnector', 'bet30/Bet30Connector', 'ganamos/GanamosConnector', 'argenbet/ArgenBetConnector']
  write(root, 'src/casino-connectors/index.js', `const paths = ${JSON.stringify(connectorPaths.map(p => './' + p))};`)
  for (const connector of connectorPaths) {
    write(root, `src/casino-connectors/${connector}.js`, legacy && /ganamos|argenbet/.test(connector)
      ? '/* missing implementation */' : "throw new Error('APPLICATION_CODE_MUST_NOT_EXECUTE');")
    if (legacy && /ganamos|argenbet/.test(connector)) fs.unlinkSync(path.join(root, `src/casino-connectors/${connector}.js`))
  }
  return root
}
function index(table, keys, changes = {}) {
  return { table_name: table, keys, is_unique: true, is_valid: true, is_ready: true,
    is_immediate: true, has_expressions: false, predicate: null, ...changes }
}
function schemaFixture(legacy = false) {
  const columns = Object.entries(TABLE_COLUMNS).flatMap(([table_name, names]) => names.split(' ').map(column_name => ({
    table_name, column_name, udt_name: 'text', numeric_precision: null, numeric_scale: null,
  })))
  const setType = (table, name, udt_name, numeric_precision = null, numeric_scale = null) => Object.assign(
    columns.find(c => c.table_name === table && c.column_name === name), { udt_name, numeric_precision, numeric_scale })
  setType('casino_transactions', 'monto', 'numeric', 20, 2)
  for (const key of ['total_cargas', 'total_retiros']) setType('casino_players', key, legacy ? 'int8' : 'numeric', legacy ? 64 : 20, legacy ? 0 : 2)
  setType('casino_sync_runs', 'run_id', 'uuid')
  for (const key of ['covered_from', 'covered_through']) setType('casino_sync_cursors', key, 'date')
  setType('casino_sync_attempts', 'id', 'int8')
  return { columns, indexes: [index('casino_players', legacy ? ['username_lower'] : ['platform', 'username_lower']),
    index('casino_sync_runs', ['run_id']), index('casino_sync_cursors', ['platform', 'agente']), index('casino_sync_attempts', ['id'])], counts: {} }
}
function environment() {
  const env = { CRON_SECRET: SENTINEL, CRON_APP_URL: SENTINEL, CASINO_SYNC_PAUSED: 'false' }
  for (const p of ['ZEUS', 'BET30', 'ARGENBET']) {
    for (const key of ['API_KEY', 'ADMIN_USER', 'ADMIN_PASSWORD', 'LOGIN_CLIENT_ID', 'LOGIN_CLIENT_SECRET']) env[`${p}_${key}`] = SENTINEL
  }
  for (const agent of AGENTS) {
    env[`GANAMOS_${agent.toUpperCase()}_USER`] = SENTINEL
    env[`GANAMOS_${agent.toUpperCase()}_PASSWORD`] = SENTINEL
  }
  return env
}
afterAll(() => { for (const root of roots) fs.rmSync(root, { recursive: true, force: true }) })

test('requires explicit mode and every database destination component', () => {
  expect(() => parseArgs([])).toThrow('CHOOSE_OFFLINE_OR_DATABASE')
  expect(() => parseArgs(['--offline', '--database'])).toThrow('CHOOSE_OFFLINE_OR_DATABASE')
  expect(() => parseArgs(['--database', '--expected-host', 'db.example', '--expected-database', 'postgres'])).toThrow('EXPLICIT_DATABASE_DESTINATION_REQUIRED')
  expect(() => parseArgs(['--offline', '--expected-port', '5432'])).toThrow('DATABASE_FLAGS_REQUIRE_DATABASE_MODE')
})
test('offline mode never loads .env or executes connector modules', () => {
  const root = fixtureRuntime()
  const result = inspectRuntime(root)
  expect(result.pause.environmentChecked).toBe(false)
  expect(result.platforms.every(p => p.credentialInputs === null)).toBe(true)
  expect(result.platforms.every(p => p.connectorSyntaxValid)).toBe(true)
  expect(result.syncProfile).toBe('attempts')
  expect(result.playerWriterIdentity).toBe('platform_username')
  expect(result.applicationModulesExecuted).toBe(false)
})
test('identifies actual legacy pipeline rather than four config declarations', () => {
  const runtime = inspectRuntime(fixtureRuntime(true), environment())
  expect(runtime.syncProfile).toBe('runs_and_cursors')
  expect(runtime.playerWriterIdentity).toBe('global_username')
  expect(runtime.platforms.filter(p => p.pipelineInclusionDetected).map(p => p.platform)).toEqual(['zeus', 'bet30'])
  expect(runtime.platforms.filter(p => p.connectorFilePresent).map(p => p.platform)).toEqual(['zeus', 'bet30'])
})
test('legacy inline OAuth inputs satisfy the presence test without OAuth env', () => {
  const env = { ZEUS_API_KEY: SENTINEL, ZEUS_ADMIN_USER: SENTINEL, ZEUS_ADMIN_PASSWORD: SENTINEL }
  const inline = credentialFlags('zeus', { loginClientId: SENTINEL, loginClientSecret: SENTINEL }, env)
  const modern = credentialFlags('zeus', { loginClientIdEnvVar: 'ZEUS_LOGIN_CLIENT_ID', loginClientSecretEnvVar: 'ZEUS_LOGIN_CLIENT_SECRET' }, env)
  expect(inline.renewableInputsPresent).toBe(true)
  expect(modern.renewableInputsPresent).toBe(false)
  expect(JSON.stringify(inline)).not.toContain(SENTINEL)
})
test.each(['1', 'true', 'off', 'unknown', ' FALSE-ish '])('pause value %s fails closed', value => {
  expect(inspectRuntime(fixtureRuntime(), { CASINO_SYNC_PAUSED: value }).pause.paused).toBe(true)
})
test.each([undefined, '', '0', 'FALSE', ' false '])('pause value %s follows maintenance semantics', value => {
  expect(inspectRuntime(fixtureRuntime(), { CASINO_SYNC_PAUSED: value }).pause.paused).toBe(false)
})
test('static cookies alone cannot count as renewable daily credentials', () => {
  const env = Object.fromEntries(AGENTS.map(a => [`GANAMOS_${a.toUpperCase()}_SESSION_COOKIE`, SENTINEL]))
  const flags = credentialFlags('ganamos', {}, env)
  expect(flags.inputsPresent).toBe(true)
  expect(flags.renewableInputsPresent).toBe(false)
  expect(flags.agents).toHaveLength(6)
})
test('preserves non-empty password whitespace for Ganamos and Argenbet', () => {
  expect(credentialFlags('argenbet', {}, { ARGENBET_ADMIN_USER: 'fixture', ARGENBET_ADMIN_PASSWORD: ' ' }).passwordPresent).toBe(true)
  const env = { GANAMOS_ADMINBTC_USER: 'fixture', GANAMOS_ADMINBTC_PASSWORD: ' ' }
  expect(credentialFlags('ganamos', {}, env).agents[0].passwordPresent).toBe(true)
})
test('legacy schema matches legacy identity but cannot preserve monetary cents', () => {
  const inspected = inspectSchema(schemaFixture(true), 'global_username', 'runs_and_cursors')
  expect(inspected.players.writerIdentityCompatible).toBe(true)
  expect(inspected.players.moneyPreservesCents).toBe(false)
  expect(inspected.sync.requiredSyncColumnsPresent).toBe(true)
  expect(inspected.sync.syncUniqueKeysCompatible).toBe(true)
})
test('partial username uniqueness cannot satisfy an unqualified global upsert', () => {
  const schema = schemaFixture(true)
  schema.indexes[0].predicate = '(platform IS NULL)'
  expect(inspectSchema(schema, 'global_username', 'runs_and_cursors').players.writerIdentityCompatible).toBe(false)
})
test('platform writer rejects surviving global uniqueness and invalid indexes', () => {
  const schema = schemaFixture()
  expect(inspectSchema(schema, 'platform_username', 'attempts').players.writerIdentityCompatible).toBe(true)
  schema.indexes.push(index('casino_players', ['username_lower']))
  expect(inspectSchema(schema, 'platform_username', 'attempts').players.writerIdentityCompatible).toBe(false)
  schema.indexes.pop(); schema.indexes[0].is_valid = false
  expect(inspectSchema(schema, 'platform_username', 'attempts').players.writerIdentityCompatible).toBe(false)
})
test('reports missing attempt columns independently of existing legacy tables', () => {
  const schema = schemaFixture()
  schema.columns = schema.columns.filter(c => c.table_name !== 'casino_sync_attempts')
  expect(inspectSchema(schema, 'platform_username', 'attempts').sync.requiredSyncColumnsPresent).toBe(false)
  expect(inspectSchema(schema, 'global_username', 'runs_and_cursors').sync.requiredSyncColumnsPresent).toBe(true)
})
test('presence and compatible schema never claim readiness for activation', () => {
  const report = reportFor(inspectRuntime(fixtureRuntime(), environment()), schemaFixture())
  expect(report.blockers).toEqual([])
  expect(report.readyForActivation).toBe(false)
  expect(report.status).toBe('prerequisites_observed_external_checks_pending')
  expect(report.unknowns).toContain('PROVIDER_AUTHENTICATION_AND_REACHABILITY')
  expect(JSON.stringify(report)).not.toContain(SENTINEL)
})
test('destination guard rejects URL mismatch without echoing connection details', () => {
  const opts = { expectedHost: 'db.example', expectedDatabase: 'postgres', expectedPort: '5432' }
  expect(() => destinationOptions(opts, `postgres://user:${SENTINEL}@other.example/postgres`)).toThrow('DESTINATION_MISMATCH')
  expect(() => destinationOptions(opts, `postgres://user:${SENTINEL}@db.example:6543/postgres`)).toThrow('DESTINATION_MISMATCH')
})
test('database collector uses one readonly transaction, catalogs and bounded counts', async () => {
  const schema = schemaFixture(), queries = []
  class FakeClient {
    constructor() { this.connectionParameters = { host: 'db.example', database: 'postgres', port: 5432 } }
    async connect() {}
    async end() { queries.push('END_CONNECTION') }
    async query(sql) {
      queries.push(sql)
      if (sql.includes('current_database()')) return { rows: [{ db: 'postgres', read_only: 'on' }] }
      if (sql.includes('information_schema.columns')) return { rows: schema.columns }
      if (sql.includes('FROM pg_index')) return { rows: schema.indexes }
      if (sql.includes('sampled_rows')) return { rows: [{ sampled_rows: 0, sampled_running: 0 }] }
      return { rows: [] }
    }
  }
  const result = await databaseSnapshot({ expectedHost: 'db.example', expectedDatabase: 'postgres', expectedPort: '5432' },
    { DATABASE_URL: `postgres://user:${SENTINEL}@db.example/postgres` }, FakeClient)
  expect(queries[0]).toBe('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
  expect(queries).toContain("SET LOCAL statement_timeout='30s'")
  // pg's installed parser handles text[]; PostgreSQL name[] otherwise arrives
  // as an opaque string and cannot be used to compare identity index keys.
  expect(queries.find(q => q.includes('FROM pg_index'))).toContain('a.attname::text')
  expect(queries.slice(-2)).toEqual(['ROLLBACK', 'END_CONNECTION'])
  expect(queries.filter(q => /FROM public\./.test(q)).every(q => q.includes('LIMIT 100001'))).toBe(true)
  expect(queries.some(q => /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|pg_advisory)\b/i.test(q))).toBe(false)
  expect(result.counts.casino_sync_runs).toEqual({ rowsObserved: 0, runningObserved: 0, exact: true, sampleLimit: 100001 })
})
test('parsed driver destination override is rejected before connecting', async () => {
  const connect = jest.fn()
  class FakeClient { constructor() { this.connectionParameters = { host: 'override.example', database: 'postgres', port: 5432 }; this.connect = connect } }
  await expect(databaseSnapshot({ expectedHost: 'db.example', expectedDatabase: 'postgres', expectedPort: '5432' },
    { DATABASE_URL: 'postgres://db.example/postgres?host=override.example' }, FakeClient)).rejects.toThrow('DESTINATION_MISMATCH')
  expect(connect).not.toHaveBeenCalled()
})
test('offline CLI emits no secrets and performs no environment checks', () => {
  const result = spawnSync(process.execPath, [path.resolve(__dirname, '../scripts/ops/casino-daily-preflight.cjs'), '--offline', '--runtime-root', fixtureRuntime()],
    { encoding: 'utf8', env: { DATABASE_URL: SENTINEL, ZEUS_ADMIN_PASSWORD: SENTINEL } })
  expect(result.status).toBe(0)
  expect(JSON.parse(result.stdout).runtime.pause.environmentChecked).toBe(false)
  expect(result.stdout + result.stderr).not.toContain(SENTINEL)
})
