import { query, withTransaction } from '@/lib/db'
import { isSubscriptionStop, normalizeSubscriptionText, subscriptionPhone } from './line-subscription-message'

export interface SubscriptionSettings {
  line_id: string
  brand_name: string
  message_text: string
  normalized_message: string
  revision: string
  enabled: boolean
  active_since: string | Date
  updated_at: string | Date
}

export async function saveSubscriptionSettings(lineId: string, brand: string, message: string, enabled: boolean) {
  const [settings] = await query<SubscriptionSettings>(`
    INSERT INTO whatsapp_subscription_settings(line_id,brand_name,message_text,normalized_message,enabled)
    VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(line_id) DO UPDATE SET
      revision = CASE WHEN whatsapp_subscription_settings.normalized_message IS DISTINCT FROM EXCLUDED.normalized_message
        OR whatsapp_subscription_settings.brand_name IS DISTINCT FROM EXCLUDED.brand_name
        THEN gen_random_uuid() ELSE whatsapp_subscription_settings.revision END,
      active_since = CASE WHEN whatsapp_subscription_settings.normalized_message IS DISTINCT FROM EXCLUDED.normalized_message
        OR whatsapp_subscription_settings.brand_name IS DISTINCT FROM EXCLUDED.brand_name
        OR (NOT whatsapp_subscription_settings.enabled AND EXCLUDED.enabled)
        THEN date_trunc('second',NOW()) ELSE whatsapp_subscription_settings.active_since END,
      brand_name=EXCLUDED.brand_name, message_text=EXCLUDED.message_text,
      normalized_message=EXCLUDED.normalized_message, enabled=EXCLUDED.enabled, updated_at=NOW()
    RETURNING *`, [lineId, brand.trim(), message.trim(), normalizeSubscriptionText(message), enabled])
  return settings
}

export interface InboundSubscriptionMessage {
  provider: 'cloud' | 'evolution'
  sourceId: string
  phone: string
  text: string
  messageId: string
  timestamp: string | number
  isStop?: boolean
}

/** Called only after provider authentication and inbound / direct-chat validation. */
export async function recordInboundSubscription(input: InboundSubscriptionMessage): Promise<boolean> {
  const phone = subscriptionPhone(input.phone)
  if (!phone || !input.sourceId || !input.messageId || !input.text) return false
  const stop = input.isStop || isSubscriptionStop(input.text)
  const seconds = Number(input.timestamp)
  let occurredAt = new Date(seconds * 1000)
  if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(occurredAt.getTime())
    || occurredAt.getTime() > Date.now() + 300_000) {
    if (!stop) return false
    occurredAt = new Date() // A malformed timestamp must never discard BAJA.
  }
  return withTransaction(async client => {
    const {rows:[settings]} = await client.query<SubscriptionSettings>(`
      SELECT s.* FROM whatsapp_subscription_settings s
      JOIN whatsapp_lines l ON l.id=s.line_id
      WHERE ($1='cloud' AND l.line_type='cloud' AND EXISTS(
        SELECT 1 FROM cloud_numbers cn WHERE cn.whatsapp_line_id=l.id AND cn.phone_number_id=$2))
        OR ($1='evolution' AND l.line_type='evolution' AND l.evolution_instance=$2)
      LIMIT 1 FOR SHARE OF s`, [input.provider, input.sourceId])
    if (!settings) return false
    if (!stop && (!settings.enabled || normalizeSubscriptionText(input.text) !== settings.normalized_message
      || occurredAt < new Date(settings.active_since))) return false

    const event = stop ? 'unsubscribed' : 'subscribed'
    // Serialize a contact's events; event timestamps, not arrival order, decide state.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [settings.line_id + ':' + phone])
    const inserted = await client.query<{ id: string }>(`
      INSERT INTO whatsapp_subscription_events(line_id,contact_phone,event,provider,message_id,message_text,
        brand_name,revision,expected_message,occurred_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT(line_id,provider,message_id) DO NOTHING RETURNING id`,
    [settings.line_id,phone,event,input.provider,input.messageId,input.text,settings.brand_name,settings.revision,settings.message_text,occurredAt])
    if (!inserted.rows[0]) return true
    const state = await client.query(`
      INSERT INTO whatsapp_line_subscribers(line_id,contact_phone,status,event_id,occurred_at)
      VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(line_id,contact_phone) DO UPDATE
        SET status=EXCLUDED.status,event_id=EXCLUDED.event_id,occurred_at=EXCLUDED.occurred_at
      WHERE whatsapp_line_subscribers.occurred_at < EXCLUDED.occurred_at
        OR (whatsapp_line_subscribers.occurred_at = EXCLUDED.occurred_at AND EXCLUDED.status='unsubscribed')
      RETURNING line_id`, [settings.line_id,phone,event,inserted.rows[0].id,occurredAt])
    if (!state.rowCount || input.provider !== 'cloud') return true
    // Keep the existing Cloud send/queue guard in sync. Never lift a manual or
    // policy restriction as a side effect of a subscription message.
    await client.query(`
      INSERT INTO cloud_opt_outs(contact_phone,phone_number_id,opted_out,opted_out_at,reason)
      VALUES($1,$2,$3,CASE WHEN $3 THEN $4::timestamptz ELSE NULL END,CASE WHEN $3 THEN 'stop_keyword' ELSE NULL END)
      ON CONFLICT(contact_phone,phone_number_id) DO UPDATE
        SET opted_out=EXCLUDED.opted_out,opted_out_at=EXCLUDED.opted_out_at,reason=EXCLUDED.reason
      WHERE cloud_opt_outs.reason IS NULL OR cloud_opt_outs.reason IN ('stop_keyword','user_request')`,
    ['+'+phone,input.sourceId,stop,occurredAt])
    // Consume retries too, so they never fall through into legacy/global handling.
    return true
  })
}

export class SubscriptionConsentError extends Error {
  constructor(message: string) { super(message); this.name = 'SubscriptionConsentError' }
}

/** Configured lines require their own opt-in for marketing; unrelated lines keep existing behavior. */
export async function assertLineSubscription(lineId: string, rawPhone: string, marketing = true): Promise<void> {
  const phone = subscriptionPhone(rawPhone)
  if (!phone) throw new SubscriptionConsentError('Número de destinatario inválido.')
  const [state] = await query<{ status: string | null }>(`
    SELECT CASE WHEN c.status='subscribed' AND e.revision<>s.revision THEN 'renewal_required' ELSE c.status END AS status
    FROM whatsapp_subscription_settings s
    LEFT JOIN whatsapp_line_subscribers c ON c.line_id=s.line_id AND c.contact_phone=$2
    LEFT JOIN whatsapp_subscription_events e ON e.id=c.event_id
    WHERE s.line_id=$1`, [lineId,phone])
  if (!state) return
  if (state.status === 'unsubscribed') throw new SubscriptionConsentError('El contacto solicitó BAJA en esta línea.')
  if (marketing && state.status !== 'subscribed') throw new SubscriptionConsentError('El contacto todavía no autorizó promociones de esta línea.')
}

export async function assertProviderSubscription(provider: 'cloud' | 'evolution', sourceId: string, phone: string, marketing: boolean) {
  const [line] = await query<{id:string}>(`SELECT l.id FROM whatsapp_lines l
    WHERE ($1='evolution' AND l.line_type='evolution' AND l.evolution_instance=$2)
      OR ($1='cloud' AND l.line_type='cloud' AND EXISTS(SELECT 1 FROM cloud_numbers cn WHERE cn.whatsapp_line_id=l.id AND cn.phone_number_id=$2))
    LIMIT 1`, [provider,sourceId])
  if (line) await assertLineSubscription(line.id,phone,marketing)
}
