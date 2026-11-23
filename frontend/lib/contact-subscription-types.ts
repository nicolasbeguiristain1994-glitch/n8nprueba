export const SUBSCRIPTION_LABELS = {
  subscribed: 'Suscriptos · autorización vigente',
  pending: 'Pendientes de OK',
  unsubscribed: 'Dados de baja',
  renewal_required: 'Por renovar',
} as const
export type ContactSubscriptionStatus = keyof typeof SUBSCRIPTION_LABELS

export interface ContactSubscription {
  line_id: string
  line_name: string
  line_phone: string | null
  status: ContactSubscriptionStatus
  occurred_at: string
}
