import type { SessionUser } from './auth'
import { agentScope, AGENT_KEYS } from './agent-scope'
import { getAccessibleLineIds } from './line-visibility'
import { query } from './db'
import { AGENT_CONVERSATION_CTE } from './agent-messages'

export async function conversationScope(user: SessionUser, requested: string | null) {
  const agents = agentScope(user)
  const agent = requested || agents?.[0] || 'none'
  if (!(['all', 'none'].includes(agent) || AGENT_KEYS.includes(agent as typeof AGENT_KEYS[number]))) {
    throw Response.json({ error: 'Agente inválido' }, { status: 400 })
  }
  if (agents !== null && agent !== 'all' && !agents.includes(agent)) {
    throw Response.json({ error: 'Sin acceso a este agente' }, { status: 403 })
  }
  const lines = agents === null ? await getAccessibleLineIds(user) : null
  return { agent, agents, params: [lines, agents, agent] }
}

export async function requireConversation(user: SessionUser, phone: string, requested: string | null) {
  const scope = await conversationScope(user, requested)
  const [row] = await query<{ line_id: string | null; agent_key: string | null }>(`${AGENT_CONVERSATION_CTE}
    SELECT agent_key, CASE WHEN direction='inbound' OR status IN ('sent','delivered','read') THEN line_id END AS line_id
    FROM conversation_messages WHERE phone_number=$4
    ORDER BY (line_id IS NOT NULL AND (direction='inbound' OR status IN ('sent','delivered','read'))) DESC,
      created_at DESC NULLS LAST,id DESC LIMIT 1`, [...scope.params, phone.replace(/\D/g, '')])
  if (!row) throw Response.json({ error: 'Conversación no encontrada' }, { status: 404 })
  // "all" is a read filter, never an agent identity persisted by a CRM action.
  const agent = scope.agent === 'all' ? row.agent_key || 'none' : scope.agent
  return { ...scope, agent, params: [scope.params[0], scope.params[1], agent], lineId: row.line_id }
}
