import { NextRequest } from 'next/server'
import { checkPermissionWithUser } from '@/lib/permissions'
import { conversationScope } from '@/lib/conversation-access'
import { AGENT_CONVERSATION_CTE } from '@/lib/agent-messages'
import { query } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const auth = await checkPermissionWithUser(req, 'conversations', 'read')
  if (!auth.ok) return auth.response
  try {
    await conversationScope(auth.user, req.nextUrl.searchParams.get('agent'))
  } catch (e) { if (e instanceof Response) return e; throw e }
  const encoder = new TextEncoder()
  let lastCheck = new Date()
  let stop = () => {}
  const stream = new ReadableStream({
    start(controller) {
      let closed = false, pending = false
      const send = (data: object) => { if (!closed) controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`)) }
      send({ type: 'connected' })
      const timer = setInterval(async () => {
        if (pending || closed) return
        pending = true
        try {
          const fresh = await checkPermissionWithUser(req, 'conversations', 'read')
          if (!fresh.ok) { stop(); return }
          const scope = await conversationScope(fresh.user, req.nextUrl.searchParams.get('agent'))
          const checkAt = new Date()
          const [row] = await query<{ has_new: boolean }>(`${AGENT_CONVERSATION_CTE}
            SELECT EXISTS(SELECT 1 FROM conversation_messages WHERE created_at>$4) OR
              EXISTS(SELECT 1 FROM conversation_notes n WHERE n.created_at>$4
                AND EXISTS(SELECT 1 FROM conversation_messages m WHERE m.phone_number=n.phone
                  AND COALESCE(m.agent_key,'none')=COALESCE(n.agent_key,'none'))) OR
              EXISTS(SELECT 1 FROM agent_conversation_state s WHERE s.updated_at>$4
                AND EXISTS(SELECT 1 FROM conversation_messages m WHERE m.phone_number=s.phone_number
                  AND COALESCE(m.agent_key,'none')=s.agent_key)) AS has_new`,
            [...scope.params, lastCheck.toISOString()])
          lastCheck = checkAt
          // Never forward global event payloads containing another agent's phone.
          if (row?.has_new) send({ type: 'update', source: 'message' })
        } catch (e) { if (e instanceof Response) stop() }
        finally { pending = false }
      }, 3000)
      const ping = setInterval(() => send({ type: 'ping' }), 25000)
      stop = () => {
        if (closed) return
        closed = true; clearInterval(timer); clearInterval(ping)
        req.signal.removeEventListener('abort', stop)
        try { controller.close() } catch {}
      }
      req.signal.addEventListener('abort', stop)
      if (req.signal.aborted) stop()
    },
    cancel() { stop() },
  })
  return new Response(stream, { headers: {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive', 'X-Accel-Buffering': 'no',
  } })
}
