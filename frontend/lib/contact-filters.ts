import { hasInactivityFilter } from './inactivity-range'
import type { ContactMovementRow } from './contact-last-movement'
import { contactBroadcastClause } from './contact-broadcast'
import { segmentationSQL } from './contact-segmentation'
import { configureBulkMovementRead, withContactMovementRead } from './contact-movement-read'
import { contactMovementQuery } from '@/lib/contact-movement-query'
import { readInactivityRange } from '@/lib/contact-inactivity'
import { contactScope, type VisibilityRole } from '@/lib/contact-visibility'
import { contactSendingFilter } from './contact-sending-lines'
import { contactSubscriptionFilter } from './contact-subscriptions'

const ACTIVITY = new Set(['nuevo', 'frecuente', 'regular', 'ocasional', 'en_riesgo', 'inactivo', 'perdido'])
const TENURE = new Set(['nuevo', 'reciente', 'establecido', 'veterano', 'leal'])
const PLATFORMS = new Set(['zeus', 'bet30', 'ganamos', 'argenbet', 'otros'])
const SEGMENTS = new Set(['casual', 'regular', 'whale', 'bajo', 'medio', 'vip', 'vip_medio', 'vip_alto', 'super_vip'])

export class ContactFilterError extends Error {}

/** One audience definition for list, count, selection and exports. */
export function contactFilters(sp: URLSearchParams, user: {
  role: VisibilityRole; user_id: string; allowed_agents?: string[] | null
}) {
  const profile = segmentationSQL()
  const params: unknown[] = []
  const where = ['TRUE']
  const bind = (value: unknown) => { params.push(value); return `$${params.length}` }
  const csv = (key: string, allowed?: Set<string>) => {
    const values = [...new Set(sp.getAll(key).flatMap(v => v.split(',')).map(v => v.trim()).filter(Boolean))]
    if (allowed && values.some(v => !allowed.has(v))) throw new ContactFilterError(`Filtro ${key} inválido`)
    return values
  }
  const q = sp.get('q')?.trim()
  if (q) {
    const p = bind(`%${q}%`)
    where.push(`(contacts.phone_number ILIKE ${p} OR contacts.first_name ILIKE ${p} OR contacts.last_name ILIKE ${p})`)
  }
  const segments = csv('segment', SEGMENTS)
  if (segments.length) where.push(`${profile.segment} = ANY(${bind(segments)}::text[])`)
  for (const key of ['panel', 'gaming'] as const) {
    const value = sp.get(key)?.trim()
    if (value) where.push(`contacts.${key}::text = ${bind(value)}`)
  }
  // A selection is the union of its lines, still intersected with every other
  // filter and the user's visibility scope. Single-line URLs keep their meaning.
  const lines = csv('linea')
  if (lines.length) {
    // Cast values, not the indexed column. Keep unknown/noncanonical values as
    // non-matches, including an entirely invalid selection (never unrestricted).
    const numbers = lines.filter(value => /^(?:[1-9]\d?|100)$/.test(value)).map(Number)
    where.push(`contacts.linea = ANY(${bind(numbers)}::int[])`)
  }
  // Retired A/B/C filters from old URLs apply to the whole base line.
  for (const [key, allowed] of [['actividad', ACTIVITY], ['antiguedad', TENURE]] as const) {
    const values = csv(key, allowed)
    if (values.length) where.push(`${key === 'actividad' ? profile.activity : profile.tenure} = ANY(${bind(values)}::text[])`)
  }
  const list = sp.get('list_id')?.trim()
  if (list) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(list)) throw new ContactFilterError('Lista inválida')
    where.push(`EXISTS (SELECT 1 FROM contact_list_members lm WHERE lm.contact_id = contacts.id AND lm.list_id = ${bind(list)}::uuid)`)
  }
  const tag = sp.get('tag')?.trim().slice(0, 100)
  if (tag) where.push(`EXISTS (SELECT 1 FROM contact_tags ct WHERE ct.contact_id = contacts.id AND ct.tag ILIKE '%' || ${bind(tag)} || '%' AND ct.tag NOT LIKE 'casino:%')`)
  const platform = sp.get('plataforma') || ''
  if (platform && !PLATFORMS.has(platform)) throw new ContactFilterError('Plataforma inválida')
  if (platform === 'otros') where.push(`NOT (COALESCE(contacts.platforms, '{}') && ARRAY['zeus','bet30','ganamos','argenbet'])`)
  else if (platform) where.push(`'${platform}' = ANY(contacts.platforms)`)
  if (sp.get('sin_movimiento') === 'true') where.push(`contacts.last_deposit_at IS NOT NULL AND contacts.last_deposit_at < NOW() - INTERVAL '12 months'`)
  const quality = sp.get('calidad') || ''
  if (quality && !['sin_datos','sin_depositos','estimado','parcial','observado'].includes(quality)) throw new ContactFilterError('Calidad inválida')
  if (quality) where.push(`${profile.quality} = ${bind(quality)}`)
  const recent = sp.get('depositos_recientes') || ''
  if (recent && !['30','90'].includes(recent)) throw new ContactFilterError('Período inválido')
  if (recent) where.push(`(contacts.segmentation_profile->>'deposits_${recent}d')::integer > 0`)

  try {
    const subscription = contactSubscriptionFilter(sp, user.user_id, params)
    if (subscription) where.push(subscription)
    const broadcast = contactBroadcastClause(sp, bind)
    if (broadcast) where.push(broadcast)
  } catch (error) { throw new ContactFilterError((error as Error).message) }

  const vis = contactScope(user, params.length)
  params.push(...vis.params)
  const sql = where.join('\n AND ') + ' AND ' + vis.sql
  try { return contactSendingFilter(sp, { sql, params }, user.user_id) }
  catch (error) { throw new ContactFilterError((error as Error).message) }
}


/** Resolve the movement audience once for listing, count, selection and export. */
export async function resolvedContactFilters(sp: URLSearchParams, user: Parameters<typeof contactFilters>[1]) {
  const audience = contactFilters(sp, user)
  let range
  try { range = readInactivityRange(sp) }
  catch (error) { throw new ContactFilterError((error as Error).message) }
  const movementHistory = new Map<string, ContactMovementRow>()
  if (!hasInactivityFilter(range)) return { ...audience, movementHistory, movementMode: range.mode }
  const platform = sp.get('plataforma') || ''
  const rows = await withContactMovementRead(async client => {
    // Indexed latest-date lookups stay cheaper for a few thousand contacts.
    // Only broad audiences should aggregate the entire transaction ledger.
    const sample = range.mode === 'period' ? [] : (await client.query(
      `SELECT contacts.id FROM contacts WHERE ${audience.sql} LIMIT 5001`, audience.params,
    )).rows
    const bulk = sample.length > 5000
    // JSON account arrays have no per-field statistics. On broad audiences the
    // planner underestimates username-only links and chooses a quadratic loop.
    if (bulk) await configureBulkMovementRead(client)
    const movementQuery = contactMovementQuery(audience, range, platform, bulk)
    return (await client.query<ContactMovementRow>(movementQuery.sql, movementQuery.params)).rows
  })
  for (const row of rows) movementHistory.set(row.contact_id, row)
  audience.params.push([...movementHistory.keys()])
  audience.sql += ` AND contacts.id = ANY($${audience.params.length}::uuid[])`
  return { ...audience, movementHistory, movementMode: range.mode }
}
