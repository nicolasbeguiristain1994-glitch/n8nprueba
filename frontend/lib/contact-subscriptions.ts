import { contactRead } from './contact-read'
import { distributorVisibilityClause } from './line-visibility'
import { SUBSCRIPTION_LABELS, type ContactSubscription } from './contact-subscription-types'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const state = `CASE WHEN sc.status IN ('subscribed','pending') AND e.revision<>s.revision
  THEN 'renewal_required' ELSE sc.status END`
const joins = `FROM whatsapp_line_subscribers sc
  JOIN whatsapp_subscription_events e ON e.id=sc.event_id AND e.line_id=sc.line_id AND e.contact_phone=sc.contact_phone
  JOIN whatsapp_subscription_settings s ON s.line_id=sc.line_id
  JOIN whatsapp_lines l ON l.id=sc.line_id`

function conditions(sp: URLSearchParams, actor: string, params: unknown[]) {
  const status = sp.get('subscription_status') || '', line = sp.get('subscription_line') || ''
  if (status && !Object.hasOwn(SUBSCRIPTION_LABELS, status)) throw Error('Estado de suscripción inválido')
  if (line && !uuid.test(line)) throw Error('Línea de suscripción inválida')
  const visibility = distributorVisibilityClause(actor, params.length + 1, 'l')
  params.push(...visibility.params)
  let sql = `TRUE ${visibility.clause}`
  if (status) { params.push(status); sql += ` AND (${state})=$${params.length}` }
  if (line) { params.push(line); sql += ` AND sc.line_id=$${params.length}::uuid` }
  return sql
}

/** Evidence-based, line-scoped segment. Global opt_in_marketing is not evidence.
 * BAJA and older revisions never match subscribed. Does not lift send blocks. */
export function contactSubscriptionFilter(sp: URLSearchParams, actor: string, params: unknown[]): string | null {
  if (!sp.get('subscription_status') && !sp.get('subscription_line')) return null
  const where = conditions(sp, actor, params)
  return `regexp_replace(contacts.phone_number,'[^0-9]','','g') IN (
    SELECT sc.contact_phone ${joins} WHERE ${where})`
}

export async function readContactSubscriptions(rows: {id:string; phone_number:string}[], actor: string, sp: URLSearchParams) {
  if (!rows.length) return new Map<string, ContactSubscription[]>()
  const params: unknown[] = [rows.map(row=>row.phone_number.replace(/\D/g,''))]
  const where = conditions(sp, actor, params)
  const records = await contactRead<ContactSubscription & {contact_phone:string}>(`
    SELECT sc.contact_phone,sc.line_id,COALESCE(NULLIF(l.display_name,''),l.line_key) AS line_name,
      l.phone_number AS line_phone,(${state}) AS status,sc.occurred_at
    ${joins} WHERE sc.contact_phone=ANY($1::text[]) AND ${where}
    ORDER BY sc.occurred_at DESC,sc.line_id`,params)
  const byPhone = new Map<string, ContactSubscription[]>()
  for (const {contact_phone,...record} of records) {
    const entries = byPhone.get(contact_phone) || []
    entries.push(record); byPhone.set(contact_phone, entries)
  }
  return new Map(rows.map(row=>[row.id,byPhone.get(row.phone_number.replace(/\D/g,'')) || []]))
}
