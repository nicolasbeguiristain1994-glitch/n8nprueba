'use strict'

/**
 * Maps platform `type` values (from platforms.config.json) to the module that
 * implements them. Register new platforms here when adding support for a new
 * backend.
 *
 * Los módulos se cargan bajo demanda, no al importar este archivo. platforms.config.json
 * lista plataformas cuyo conector todavía no está escrito (ganamos, argenbet); con
 * `require` en el tope, esa sola ausencia tiraba abajo el módulo entero y dejaba sin
 * sincronizar también a Zeus y Bet30, que sí están implementados.
 */
const CONNECTOR_MAP = {
  zeus:     { path: './zeus/ZeusConnector',       export: 'ZeusConnector' },
  bet30:    { path: './bet30/Bet30Connector',     export: 'Bet30Connector' },
  ganamos:  { path: './ganamos/GanamosConnector', export: 'GanamosConnector' },
  argenbet: { path: './argenbet/ArgenBetConnector', export: 'ArgenBetConnector' },
}

function createConnector(platformName, pool) {
  const config = _loadPlatformConfig(platformName)

  const entry = CONNECTOR_MAP[config.type]
  if (!entry) {
    const registered = Object.keys(CONNECTOR_MAP).join(', ')
    throw new Error(
      `No connector registered for platform type "${config.type}". ` +
      `Registered types: ${registered}. ` +
      `Add it to CONNECTOR_MAP in src/casino-connectors/index.js`
    )
  }

  let ConnectorClass
  try {
    ConnectorClass = require(entry.path)[entry.export]
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && err.message.includes(entry.path.replace('./', ''))) {
      throw new Error(
        `Platform type "${config.type}" is declared in platforms.config.json but its ` +
        `connector is not implemented yet (missing ${entry.path}).`
      )
    }
    throw err
  }

  const loginAdapter = _createDefaultLoginAdapter(config)

  return new ConnectorClass(config, pool, loginAdapter)
}

/**
 * Default (production) loginAdapter wiring, per connector type.
 * ArgenBet's `ArgenBetLoginAdapter` and Ganamos' `GanamosLoginAdapter` are
 * both built from public evidence. Argenbet signin/refresh were live-validated;
 * Ganamos is pending live validation. Wiring preserves the pre-existing, still-
 * required modes for both connectors:
 *   - explicitly-injected fake adapters (tests call `new ArgenBetConnector(...)`
 *     / `new GanamosConnector(...)` directly, bypassing this factory entirely).
 *   - ArgenBet's static token when admin credentials are absent; Ganamos'
 *     per-agent static cookie takes precedence over the wired adapter:
 *     GANAMOS_<AGENTE>_SESSION_COOKIE (checked inside GanamosConnector
 *     itself, per agent, before it ever calls into a wired adapter — see
 *     GanamosConnector._loginAgent).
 * ArgenBet only wires its adapter when both admin credentials are configured
 * (its login is connector-wide, one shared token) — without them,
 * `loginAdapter` stays `null` exactly as before this wiring existed. Ganamos'
 * login is per-agent (GanamosConnector resolves its own per-agent
 * credentials/session-cookie precedence internally), so its adapter is always
 * wired: an agent with neither a session cookie nor a user/password pair
 * still fails the same way it always has (GanamosConnector._loginAgent's own
 * "missing credentials" error), never by reaching into this adapter.
 */
function _createDefaultLoginAdapter(config) {
  if (config.type === 'argenbet') {
    const adminUser     = process.env[config.adminUserEnvVar]?.trim()
    const adminPassword = process.env[config.adminPasswordEnvVar]
    if (!adminUser || !adminPassword) return null

    const { ArgenBetLoginAdapter } = require('./argenbet/ArgenBetLoginAdapter')
    const baseUrl = (process.env[config.baseUrlEnvVar] || config.baseUrl).trim()
    return new ArgenBetLoginAdapter({ baseUrl })
  }

  if (config.type === 'ganamos') {
    const { GanamosLoginAdapter } = require('./ganamos/GanamosLoginAdapter')
    const baseUrl = (process.env[config.baseUrlEnvVar] || config.baseUrl).trim()
    return new GanamosLoginAdapter({ baseUrl })
  }

  return null
}

/**
 * Fase 4 (pipeline-diario.js): returns the agent list for a platform straight
 * from src/config/platforms.config.json — zeus/bet30 declare it directly as
 * `agents`; ganamos/argenbet declare it as the keys of `agentIds` (the only
 * agents their connectors are hardcoded to accept, see
 * ArgenBetConnector.ALLOWED_AGENT_IDS / GanamosConnector.ALLOWED_AGENT_IDS).
 * This is the SOLE runtime source of "which agents does platform X have" for
 * the automated pipeline — no DB inference, no hardcoded list duplicated in
 * scripts/pipeline-diario.js.
 */
function getConfigAgents(platformName) {
  const config = _loadPlatformConfig(platformName)
  if (Array.isArray(config.agents)) return [...config.agents]
  if (config.agentIds && typeof config.agentIds === 'object') return Object.keys(config.agentIds)
  throw new Error(`Platform "${platformName}" declares neither "agents" nor "agentIds" in platforms.config.json`)
}

function getDefaultPlatform() {
  const { defaultPlatform } = require('../config/platforms.config.json')
  if (!defaultPlatform) throw new Error('platforms.config.json is missing "defaultPlatform"')
  return defaultPlatform
}

function _loadPlatformConfig(platformName) {
  const { platforms } = require('../config/platforms.config.json')

  const config = platforms.find(p => p.name === platformName)
  if (!config) {
    const available = platforms.map(p => p.name).join(', ')
    throw new Error(
      `Unknown platform "${platformName}". Available platforms: ${available}`
    )
  }

  return config
}

module.exports = { createConnector, getDefaultPlatform, getConfigAgents }