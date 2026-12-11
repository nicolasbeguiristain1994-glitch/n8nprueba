import { NextRequest, NextResponse } from 'next/server'
import { requireConversation } from '@/lib/conversation-access'
import { query } from '@/lib/db'
import { checkPermissionWithUser } from '@/lib/permissions'
import { emitUpdate } from '@/lib/sse-events'

type Params = { params: Promise<{ phone: string }> }

// GET /api/conversations/[phone]/notes — notas internas del equipo
export async function GET(req: NextRequest, { params }: Params) {
  const auth = await checkPermissionWithUser(req, 'conversations', 'read')
  if (!auth.ok) return auth.response

  const { phone } = await params
  try {
    const scope = await requireConversation(auth.user, phone, req.nextUrl.searchParams.get('agent'))
    const notes = await query(
      `SELECT id, content, author_name, created_at
       FROM conversation_notes
       WHERE phone = $1 AND COALESCE(agent_key,'none')=$2
       ORDER BY created_at DESC
       LIMIT 50`,
      [phone.replace(/\D/g, ''), scope.agent]
    )
    return NextResponse.json({ notes })
  } catch (e) {
    if (e instanceof Response) return e
    console.error('[GET /api/conversations/[phone]/notes]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/conversations/[phone]/notes — agregar nota interna
export async function POST(req: NextRequest, { params }: Params) {
  const auth = await checkPermissionWithUser(req, 'conversations', 'update')
  if (!auth.ok) return auth.response

  const { phone } = await params
  let body: { content?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const content = body.content?.trim()
  if (!content) return NextResponse.json({ error: 'content requerido' }, { status: 400 })

  const authorName = auth.user.name || auth.user.email

  try {
    const scope = await requireConversation(auth.user, phone, req.nextUrl.searchParams.get('agent'))
    await query(
      `INSERT INTO conversation_notes (phone, content, author_id, author_name, agent_key)
       VALUES ($1, $2, $3, $4, NULLIF($5,'none'))`,
      [phone.replace(/\D/g, ''), content, auth.user.user_id, authorName, scope.agent]
    )
    emitUpdate(phone, 'note')
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof Response) return e
    console.error('[POST /api/conversations/[phone]/notes]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
