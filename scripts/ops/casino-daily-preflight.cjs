#!/usr/bin/env node
'use strict';

// Diagnostic only. Never imports application code or loads .env files.
// --offline inspects source without reading process credentials or connecting.
// --database requires an explicit expected host/database/port and uses READ ONLY.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const PLATFORMS = ['zeus', 'bet30', 'ganamos', 'argenbet'];
const GANAMOS_AGENTS = ['adminbtc', 'adminzeus', 'adminroyal', 'admbigwin', 'adminfara', 'adminimperio'];
const CONNECTORS = { zeus: 'zeus/ZeusConnector.js', bet30: 'bet30/Bet30Connector.js',
  ganamos: 'ganamos/GanamosConnector.js', argenbet: 'argenbet/ArgenBetConnector.js' };
const TABLE_COLUMNS = {
  casino_transactions: 'id id_rec fecha fecha_hora_utc agente username tipo monto raw_detalles platform source_id',
  casino_players: 'username username_lower agente platform total_cargas total_retiros cant_cargas cant_retiros fecha_primera fecha_ultima updated_at',
  casino_sync_runs: 'run_id platform mode triggered_by requested_desde requested_hasta requested_agents status started_at heartbeat_at finished_at instance_id segmentation_status segmentation_finished_at agents_total agents_ok agents_failed ranges_ok ranges_failed ranges_skipped tx_fetched tx_inserted tx_without_id players_recomputed error_code error_message',
  casino_sync_cursors: 'platform agente covered_from covered_through last_run_id updated_at',
  casino_sync_agent_ranges: 'run_id platform agente desde hasta status coverage cursor_moved fetch_started_at tx_fetched tx_normalized tx_inserted tx_updated tx_without_id tx_duplicate_ids tx_collapsed_without_id tx_invalid tx_excluded players_recomputed error_code error_message',
  casino_sync_attempts: 'id platform agente started_at finished_at status tx_inserted range_desde range_hasta error created_at',
};
const BOOKKEEPING = ['casino_sync_runs', 'casino_sync_cursors', 'casino_sync_agent_ranges', 'casino_sync_attempts'];
const COUNT_LIMIT = 100000;

function fail(code) { const error = new Error(code); error.safeCode = code; throw error; }
function parseArgs(argv) {
  const options = { runtimeRoot: process.cwd() }, seen = new Set();
  const values = { '--runtime-root': 'runtimeRoot', '--expected-host': 'expectedHost',
    '--expected-database': 'expectedDatabase', '--expected-port': 'expectedPort' };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (seen.has(flag)) fail('DUPLICATE_ARGUMENT');
    seen.add(flag);
    if (flag === '--offline' || flag === '--database') options[flag.slice(2)] = true;
    else if (values[flag]) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) fail('MISSING_ARGUMENT_VALUE');
      options[values[flag]] = argv[++i];
    } else fail('UNKNOWN_ARGUMENT');
  }
  if (!!options.offline === !!options.database) fail('CHOOSE_OFFLINE_OR_DATABASE');
  if (options.database && (!/^[a-zA-Z0-9.-]+$/.test(options.expectedHost || '') ||
      !/^[a-zA-Z0-9_-]+$/.test(options.expectedDatabase || '') ||
      !/^\d+$/.test(options.expectedPort || '') || Number(options.expectedPort) < 1 || Number(options.expectedPort) > 65535)) {
    fail('EXPLICIT_DATABASE_DESTINATION_REQUIRED');
  }
  if (options.offline && (options.expectedHost || options.expectedDatabase || options.expectedPort)) fail('DATABASE_FLAGS_REQUIRE_DATABASE_MODE');
  options.runtimeRoot = path.resolve(options.runtimeRoot);
  return options;
}
function sourceFile(root, relative) {
  try { return fs.readFileSync(path.join(root, relative), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; fail('RUNTIME_SOURCE_READ_FAILED'); }
}
function executableSource(source) {
  return (source || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}
function parseable(source) {
  if (source === null) return false;
  try { new vm.Script(source); return true; } catch { return false; }
}
function presence(env, key, preserveWhitespace = false) {
  if (!env || typeof key !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(key)) return false;
  return typeof env[key] === 'string' && (preserveWhitespace ? env[key].length > 0 : env[key].trim().length > 0);
}
function credentialFlags(platform, config, env) {
  if (env === null) return null;
  if (platform === 'ganamos') {
    const agents = GANAMOS_AGENTS.map(agent => {
      const prefix = `GANAMOS_${agent.toUpperCase()}`;
      const userPresent = presence(env, `${prefix}_USER`), passwordPresent = presence(env, `${prefix}_PASSWORD`, true);
      return { agent, userPresent, passwordPresent, sessionCookiePresent: presence(env, `${prefix}_SESSION_COOKIE`),
        renewableInputsPresent: userPresent && passwordPresent };
    });
    return { agents, inputsPresent: agents.every(a => a.renewableInputsPresent || a.sessionCookiePresent),
      renewableInputsPresent: agents.every(a => a.renewableInputsPresent), presenceDoesNotVerifyAuthentication: true };
  }
  const prefix = platform.toUpperCase();
  const userPresent = presence(env, config?.adminUserEnvVar || `${prefix}_ADMIN_USER`);
  const passwordPresent = presence(env, config?.adminPasswordEnvVar || `${prefix}_ADMIN_PASSWORD`, platform === 'argenbet');
  const tokenPresent = presence(env, config?.playerTokenEnvVar || `${prefix}_PLAYER_TOKEN`);
  const needsApiKey = platform === 'zeus' || platform === 'bet30';
  const apiKeyPresent = needsApiKey ? presence(env, config?.apiKeyEnvVar || `${prefix}_API_KEY`) : null;
  // Old runtime embeds OAuth application constants; report only their presence.
  const oauthInputsPresent = !needsApiKey ? null :
    (config?.loginClientIdEnvVar || config?.loginClientSecretEnvVar
      ? presence(env, config.loginClientIdEnvVar) && presence(env, config.loginClientSecretEnvVar)
      : Boolean(config?.loginClientId && config?.loginClientSecret));
  const renewableInputsPresent = userPresent && passwordPresent && (!needsApiKey || (apiKeyPresent && oauthInputsPresent));
  return { userPresent, passwordPresent, tokenPresent, apiKeyPresent, oauthInputsPresent,
    inputsPresent: (!needsApiKey || apiKeyPresent) && (renewableInputsPresent || tokenPresent),
    renewableInputsPresent, presenceDoesNotVerifyAuthentication: true };
}
function inspectRuntime(root, env = null) {
  const pipeline = sourceFile(root, 'scripts/pipeline-diario.js');
  const cli = sourceFile(root, 'scripts/sync-casino-players-live.js');
  const factory = sourceFile(root, 'src/casino-connectors/index.js');
  const base = sourceFile(root, 'src/casino-connectors/base/BaseCasinoConnector.js');
  const runner = sourceFile(root, 'src/casino-connectors/sync/runner.js');
  const orchestrator = sourceFile(root, 'scripts/lib/casino-sync-orchestrator.js');
  const code = Object.fromEntries(Object.entries({ pipeline, cli, factory, base, runner, orchestrator })
    .map(([key, value]) => [key, executableSource(value)]));
  let config = null;
  try { const parsed = JSON.parse(sourceFile(root, 'src/config/platforms.config.json')); if (Array.isArray(parsed?.platforms)) config = parsed; }
  catch { /* Invalid/missing config is reported as a flag. */ }
  const legacy = /casino-connectors\/sync\/runner/.test(code.cli);
  const attempts = /casino-sync-orchestrator/.test(code.cli);
  const profile = legacy && attempts ? 'mixed' : legacy ? 'runs_and_cursors' : attempts ? 'attempts' : 'unknown';
  const globalWriter = /ON\s+CONFLICT\s*\(\s*username_lower\s*\)/i.test(code.base);
  const platformWriter = /ON\s+CONFLICT\s*\(\s*platform\s*,\s*username_lower\s*\)/i.test(code.base);
  const configuredLoop = /getConfigAgents/.test(code.pipeline) && /for\s*\(const\s*\{\s*name:\s*platform\s*\}\s*of\s*platforms\)/.test(code.pipeline);
  const platforms = PLATFORMS.map(platform => {
    const entry = config?.platforms.find(p => p.name === platform);
    const connector = sourceFile(root, `src/casino-connectors/${CONNECTORS[platform]}`);
    const agentCount = Array.isArray(entry?.agents) ? entry.agents.length : entry?.agentIds && typeof entry.agentIds === 'object' ? Object.keys(entry.agentIds).length : null;
    const expectedGanamosAgentsConfigured = platform === 'ganamos' ? GANAMOS_AGENTS.every(a => Object.hasOwn(entry?.agentIds || {}, a)) : null;
    return { platform, configured: Boolean(entry), connectorFilePresent: connector !== null,
      connectorSyntaxValid: parseable(connector), factoryMappingDetected: code.factory.includes(`./${CONNECTORS[platform].replace(/\.js$/, '')}`),
      pipelineInclusionDetected: configuredLoop ? Boolean(entry) : new RegExp(`--platform=${platform}['"]`).test(code.pipeline),
      configuredAgentCount: agentCount, expectedGanamosAgentsConfigured,
      credentialInputs: credentialFlags(platform, entry, env) };
  });
  const pauseValue = env === null ? null : String(env.CASINO_SYNC_PAUSED ?? '').trim().toLowerCase();
  return { inspection: 'static_source_only', applicationModulesExecuted: false,
    configReadable: config !== null, pipelineSyntaxValid: parseable(pipeline), syncCliSyntaxValid: parseable(cli),
    baseConnectorSyntaxValid: parseable(base), syncProfile: profile,
    syncImplementationSyntaxValid: profile === 'runs_and_cursors' ? parseable(runner) : profile === 'attempts' ? parseable(orchestrator) : false,
    playerWriterIdentity: globalWriter && platformWriter ? 'mixed' : globalWriter ? 'global_username' : platformWriter ? 'platform_username' : 'unknown',
    pause: { environmentChecked: env !== null, configured: env === null ? null : Object.hasOwn(env, 'CASINO_SYNC_PAUSED'),
      paused: pauseValue === null ? null : !['', '0', 'false'].includes(pauseValue),
      sourceGuardCallDetected: /\bisCasinoSyncPaused\s*\(/.test([code.pipeline, code.cli, code.runner, code.orchestrator].join('\n')) },
    cron: { environmentChecked: env !== null, secretPresent: env === null ? null : presence(env, 'CRON_SECRET'),
      appUrlPresent: env === null ? null : presence(env, 'CRON_APP_URL'),
      alternateCasinoSecretPresent: env === null ? null : presence(env, 'CASINO_CRON_SECRET') }, platforms };
}

function hasUnique(schema, table, keys, predicate = null) {
  return schema.indexes.some(index => index.table_name === table && index.is_unique && index.is_valid && index.is_ready && index.is_immediate &&
    !index.has_expressions && index.keys.length === keys.length && [...index.keys].sort().join('|') === [...keys].sort().join('|') &&
    (index.predicate || null) === predicate);
}
function centsType(column) {
  return Boolean(column && column.udt_name === 'numeric' &&
    (column.numeric_scale === null || column.numeric_scale >= 2) &&
    (column.numeric_precision === null || column.numeric_precision >= 20));
}
function inspectSchema(schema, writer, profile) {
  const tableReports = {};
  for (const [table, names] of Object.entries(TABLE_COLUMNS)) {
    const columns = schema.columns.filter(c => c.table_name === table);
    const missingColumns = names.split(' ').filter(name => !columns.some(c => c.column_name === name));
    tableReports[table] = { present: columns.length > 0, missingColumns, requiredColumnsPresent: missingColumns.length === 0 };
  }
  const column = (table, name) => schema.columns.find(c => c.table_name === table && c.column_name === name);
  const globalUnique = hasUnique(schema, 'casino_players', ['username_lower']);
  const platformUnique = hasUnique(schema, 'casino_players', ['platform', 'username_lower']);
  const playerAmounts = ['total_cargas', 'total_retiros'].map(name => column('casino_players', name));
  const playerIdentityCompatible = writer === 'global_username' ? globalUnique : writer === 'platform_username' ? platformUnique && !globalUnique : false;
  const requiredSync = profile === 'runs_and_cursors' ? BOOKKEEPING.slice(0, 3) : profile === 'attempts' ? ['casino_sync_attempts'] : [];
  const requiredSyncColumnsPresent = requiredSync.length > 0 && requiredSync.every(table => tableReports[table].requiredColumnsPresent);
  const syncUniqueKeysCompatible = profile === 'runs_and_cursors'
    ? hasUnique(schema, 'casino_sync_runs', ['run_id']) && hasUnique(schema, 'casino_sync_cursors', ['platform', 'agente'])
    : profile === 'attempts' ? hasUnique(schema, 'casino_sync_attempts', ['id']) : false;
  const typeChecks = profile === 'runs_and_cursors'
    ? [['casino_sync_runs', 'run_id', ['uuid']], ['casino_sync_cursors', 'covered_from', ['date']], ['casino_sync_cursors', 'covered_through', ['date']]]
    : profile === 'attempts' ? [['casino_sync_attempts', 'id', ['int8', 'int4']], ['casino_sync_attempts', 'range_desde', ['text', 'varchar']], ['casino_sync_attempts', 'range_hasta', ['text', 'varchar']]] : [];
  const requiredSyncKeyTypesCompatible = typeChecks.length > 0 && typeChecks.every(([table, name, types]) => types.includes(column(table, name)?.udt_name));
  return { checked: true, tables: tableReports,
    players: { globalUsernameUnique: globalUnique, platformUsernameUnique: platformUnique,
      writerIdentityCompatible: playerIdentityCompatible,
      monetaryTypes: Object.fromEntries(['total_cargas', 'total_retiros'].map((name, i) => [name, playerAmounts[i]?.udt_name || null])),
      moneyPreservesCents: playerAmounts.every(centsType) },
    transactions: { moneyPreservesCents: centsType(column('casino_transactions', 'monto')) },
    sync: { requiredSyncColumnsPresent, syncUniqueKeysCompatible, requiredSyncKeyTypesCompatible,
      counts: schema.counts || {}, countsRespectCurrentRoleVisibility: true } };
}
function destinationOptions(options, databaseUrl) {
  if (!databaseUrl) fail('DATABASE_URL_MISSING');
  let url;
  try { url = new URL(databaseUrl); } catch { fail('DATABASE_URL_INVALID'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname.toLowerCase() !== options.expectedHost.toLowerCase() ||
      url.pathname !== '/' + options.expectedDatabase || Number(url.port || 5432) !== Number(options.expectedPort)) fail('DESTINATION_MISMATCH');
  return { connectionString: databaseUrl, connectionTimeoutMillis: 10000, application_name: 'casino-daily-preflight-read-only' };
}
async function collectSchema(client) {
  const schema = { columns: [], indexes: [], counts: {} };
  const tables = Object.keys(TABLE_COLUMNS);
  schema.columns = (await client.query(`SELECT table_name,column_name,udt_name,numeric_precision,numeric_scale
    FROM information_schema.columns WHERE table_schema='public' AND table_name=ANY($1::text[])`, [tables])).rows;
  schema.indexes = (await client.query(`SELECT t.relname AS table_name,i.indisunique AS is_unique,
    i.indisvalid AS is_valid,i.indisready AS is_ready,i.indimmediate AS is_immediate,
    i.indexprs IS NOT NULL AS has_expressions,pg_get_expr(i.indpred,i.indrelid) AS predicate,
    ARRAY(SELECT a.attname::text FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum,ord)
      LEFT JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.attnum
      WHERE ord<=i.indnkeyatts ORDER BY ord) AS keys
    FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace
    WHERE n.nspname='public' AND t.relname=ANY($1::text[])`, [tables])).rows;
  for (const table of BOOKKEEPING) {
    const columns = schema.columns.filter(c => c.table_name === table);
    if (!columns.length) continue;
    const status = columns.some(c => c.column_name === 'status');
    // Table names are the fixed allowlist above; source rows/error text are never returned.
    const count = (await client.query(`SELECT count(*)::int AS sampled_rows${status ? ",count(*) FILTER (WHERE status='running')::int AS sampled_running" : ''}
      FROM (SELECT ${status ? 'status' : '1'} FROM public.${table} LIMIT ${COUNT_LIMIT + 1}) bounded`)).rows[0];
    schema.counts[table] = { rowsObserved: count.sampled_rows, exact: count.sampled_rows <= COUNT_LIMIT,
      runningObserved: status ? count.sampled_running : null, sampleLimit: COUNT_LIMIT + 1 };
  }
  return schema;
}
async function databaseSnapshot(options, env, ClientClass) {
  const connection = destinationOptions(options, env.DATABASE_URL);
  const Client = ClientClass || require('pg').Client;
  const client = new Client(connection), parsed = client.connectionParameters;
  if (parsed.host.toLowerCase() !== options.expectedHost.toLowerCase() || parsed.database !== options.expectedDatabase ||
      Number(parsed.port) !== Number(options.expectedPort)) fail('DESTINATION_MISMATCH');
  let open = false;
  try {
    await client.connect();
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY'); open = true;
    await client.query("SET LOCAL statement_timeout='30s'");
    await client.query("SET LOCAL lock_timeout='3s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout='45s'");
    await client.query('SET LOCAL search_path=pg_catalog,public');
    const identity = (await client.query("SELECT current_database() AS db,current_setting('transaction_read_only') AS read_only")).rows[0];
    if (identity.db !== options.expectedDatabase || identity.read_only !== 'on') fail('READ_ONLY_DESTINATION_CHECK_FAILED');
    const schema = await collectSchema(client);
    await client.query('ROLLBACK'); open = false;
    return schema;
  } finally {
    if (open) { try { await client.query('ROLLBACK'); } catch { /* Original error is reported without details. */ } }
    try { await client.end(); } catch { /* No writes were performed. */ }
  }
}
function reportFor(runtime, schema = null) {
  const blockers = [], unknowns = ['PROVIDER_AUTHENTICATION_AND_REACHABILITY', 'DAILY_CATCHUP_COMPLETENESS_AND_TIME_BUDGET',
    'SCHEDULER_ACTIVATION_AND_DUPLICATE_TRIGGERS', 'SESSION_LOCK_TRANSPORT_COMPATIBILITY', 'APPLICATION_DEPENDENCIES_NOT_EXECUTED'];
  if (!runtime.configReadable || !runtime.pipelineSyntaxValid || !runtime.syncCliSyntaxValid || !runtime.baseConnectorSyntaxValid || !runtime.syncImplementationSyntaxValid) blockers.push('RUNTIME_SOURCE_INCOMPLETE_OR_UNRECOGNIZED');
  if (!runtime.pause.sourceGuardCallDetected) blockers.push('PAUSE_GUARD_NOT_DETECTED');
  if (runtime.pause.paused === true) blockers.push('SYNC_PAUSED');
  if (!runtime.pause.environmentChecked) unknowns.push('ENVIRONMENT_PRESENCE_NOT_CHECKED');
  if (runtime.cron.environmentChecked && (!runtime.cron.secretPresent || !runtime.cron.appUrlPresent)) blockers.push('CRON_INPUTS_MISSING');
  for (const platform of runtime.platforms) {
    if (!platform.configured || !platform.connectorFilePresent || !platform.connectorSyntaxValid || !platform.factoryMappingDetected) blockers.push(`CONNECTOR_UNAVAILABLE:${platform.platform}`);
    if (!platform.pipelineInclusionDetected) blockers.push(`PIPELINE_DOES_NOT_INCLUDE:${platform.platform}`);
    if (platform.expectedGanamosAgentsConfigured === false) blockers.push('GANAMOS_SIX_AGENT_CONFIG_MISSING');
    if (platform.credentialInputs && !platform.credentialInputs.renewableInputsPresent) blockers.push(`RENEWABLE_CREDENTIAL_INPUTS_MISSING:${platform.platform}`);
  }
  const database = schema ? inspectSchema(schema, runtime.playerWriterIdentity, runtime.syncProfile) : { checked: false };
  if (!schema) unknowns.push('DATABASE_SCHEMA_NOT_CHECKED');
  else {
    if (!database.tables.casino_players.requiredColumnsPresent || !database.tables.casino_transactions.requiredColumnsPresent) blockers.push('TRANSACTION_OR_PLAYER_COLUMNS_MISSING');
    if (!database.players.writerIdentityCompatible) blockers.push('PLAYER_WRITER_UNIQUE_INDEX_INCOMPATIBLE');
    if (!database.players.moneyPreservesCents || !database.transactions.moneyPreservesCents) blockers.push('MONETARY_COLUMNS_DO_NOT_PRESERVE_CENTS');
    if (!database.sync.requiredSyncColumnsPresent || !database.sync.syncUniqueKeysCompatible || !database.sync.requiredSyncKeyTypesCompatible) blockers.push('SYNC_BOOKKEEPING_SCHEMA_INCOMPATIBLE');
  }
  return { diagnosticCompleted: true, readyForActivation: false,
    status: blockers.length ? 'blocked' : 'prerequisites_observed_external_checks_pending',
    providerCallsMade: false, databaseWritesMade: false, environmentFilesRead: false,
    runtime, database, blockers, unknowns };
}
async function main() {
  const options = parseArgs(process.argv.slice(2));
  const runtime = inspectRuntime(options.runtimeRoot, options.offline ? null : process.env);
  const schema = options.database ? await databaseSnapshot(options, process.env) : null;
  const report = reportFor(runtime, schema);
  console.log(JSON.stringify(report));
  if (report.blockers.length) process.exitCode = 2;
}
module.exports = { TABLE_COLUMNS, parseArgs, inspectRuntime, credentialFlags, inspectSchema, destinationOptions, collectSchema, databaseSnapshot, reportFor };
if (require.main === module) main().catch(error => {
  const code = error.safeCode || (/^[A-Z0-9]{5}$/.test(error.code || '') ? error.code : 'PREFLIGHT_FAILED');
  console.error(JSON.stringify({ diagnosticCompleted: false, readyForActivation: false, error: code,
    providerCallsMade: false, databaseWritesMade: false, environmentFilesRead: false }));
  process.exitCode = 1;
});
