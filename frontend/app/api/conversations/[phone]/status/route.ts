import { NextRequest, NextResponse } from 'next/server'
import { requireConversation } from '@/lib/conversation-access'
import { query } from '@/lib/db'
import { checkPermissionWithUser } from '@/lib/permissions'
import { emitUpdate } from '@/lib/sse-events'

type Params = { params: Promise<{ phone: string }> }

// PATCH /api/conversations/[phone]/status — actualiza current_flow de la conversación
export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await checkPermissionWithUser(req, 'conversations', 'update')
  if (!auth.ok) return auth.response

  const { phone } = await params
  let body: { flow?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const flow = body.flow?.trim() || null

  try {
    const scope = await requireConversation(auth.user, phone, req.nextUrl.searchParams.get('agent'))
    // UPSERT: si existe conversación activa la actualiza, sino la crea
    await query(
      `INSERT INTO agent_conversation_state (phone_number, current_flow, agent_key)
       VALUES ($1, $2, $3)
       ON CONFLICT (agent_key, phone_number)
       DO UPDATE SET current_flow = $2, updated_at = NOW()`,
      [phone.replace(/\D/g, ''), flow, scope.agent]
    )
    emitUpdate(phone, 'status')
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof Response) return e
    console.error('[PATCH /api/conversations/[phone]/status]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
