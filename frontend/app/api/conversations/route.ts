import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { checkPermissionWithUser } from '@/lib/permissions'
import { conversationScope } from '@/lib/conversation-access'
import { AGENT_KEYS } from '@/lib/agent-scope'
import { AGENT_CONVERSATION_CTE } from '@/lib/agent-messages'
import { CONVERSATION_INBOX_CTE } from '@/lib/conversation-inbox'
import { LEVEL_DEFS, type CampaignOption } from '@/lib/scoring/conversation-scoring'

// Normaliza teléfono: quita + y espacios para comparar consistentemente
const normalize = (p: string) => p.replace(/^\+/, '').replace(/\s/g, '')

export async function GET(req: NextRequest) {
  const auth = await checkPermissionWithUser(req, 'conversations', 'read')
  if (!auth.ok) return auth.response

  const phoneRaw = req.nextUrl.searchParams.get('phone')

  try {
    const scope = await conversationScope(auth.user, req.nextUrl.searchParams.get('agent'))
    if (phoneRaw) {
      const phone = normalize(phoneRaw)
      const messages = await query(`
        ${AGENT_CONVERSATION_CTE}
        SELECT * FROM (
          SELECT id,phone_number,message_body,direction,status,created_at,evolution_message_id
          FROM conversation_messages WHERE phone_number=$4
          ORDER BY created_at DESC,id DESC LIMIT 200
        ) recent ORDER BY created_at ASC,id ASC
      `, [...scope.params,phone])
      return NextResponse.json({ messages })
    }

    const offsetRaw = req.nextUrl.searchParams.get('offset')
    const offset    = Math.max(0, parseInt(offsetRaw || '0', 10) || 0)
    const PAGE_SIZE = 200
    const campaign = req.nextUrl.searchParams.get('campaign') || 'all'
    const level = req.nextUrl.searchParams.get('level') || 'all'
    if (!['all', 'none'].includes(campaign) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(campaign)) {
      return NextResponse.json({ error: 'Campaña inválida' }, { status: 400 })
    }
    if (!['all', 'none', ...LEVEL_DEFS.map(item => item.key)].includes(level)) {
      return NextResponse.json({ error: 'Nivel inválido' }, { status: 400 })
    }
    const params = [...scope.params, campaign.toLowerCase(), level]

    // Count, campaign options and page share one snapshot and one inbox scan.
    // Filter before pagination, then enrich only the requested page.
    const [{ total, campaigns, conversations }] = await query<{
      total: string; campaigns: CampaignOption[]; conversations: Record<string, unknown>[]
    }>(`
      ${CONVERSATION_INBOX_CTE}, enriched_page AS (
      SELECT page.*,
          COALESCE(CASE WHEN page.agent_key='none' THEN cs.is_escalated END, false) AS is_escalated,
          CASE WHEN page.agent_key='none' THEN cs.escalation_reason END AS escalation_reason,
          CASE WHEN acs.phone_number IS NOT NULL THEN acs.current_flow WHEN page.agent_key='none' THEN cs.current_flow END AS conv_flow,
          EXISTS (
            SELECT 1 FROM blacklist bl
            WHERE bl.phone_number_normalized = page.phone_number
            AND   bl.removed_at IS NULL
          )                                        AS is_blacklisted,
          EXISTS (
            SELECT 1 FROM conversation_notes cn
            WHERE cn.phone = page.phone_number AND COALESCE(cn.agent_key,'none')=page.agent_key
            AND   cn.content LIKE '%Seguimiento programado%'
          )                                        AS has_follow_up,
          (SELECT REPLACE(tag, 'casino:actividad:', '')
           FROM contact_tags
           WHERE contact_id = page.contact_id AND tag LIKE 'casino:actividad:%'
           LIMIT 1)                                AS actividad,
          (SELECT REPLACE(tag, 'casino:valor_riesgo:', '')
           FROM contact_tags
           WHERE contact_id = page.contact_id AND tag LIKE 'casino:valor_riesgo:%'
           LIMIT 1)                                AS valor_riesgo
        FROM (SELECT * FROM filtered_inbox ORDER BY last_at DESC, phone_number LIMIT $6 OFFSET $7) page
        LEFT JOIN LATERAL (
          SELECT is_escalated, escalation_reason, current_flow FROM conversation_state
          WHERE phone_number = page.phone_number AND resolved_at IS NULL LIMIT 1
        ) cs ON true
        LEFT JOIN agent_conversation_state acs ON acs.phone_number=page.phone_number AND acs.agent_key=page.agent_key
      )
      SELECT (SELECT COUNT(*)::text FROM filtered_inbox) AS total,
        COALESCE((SELECT jsonb_agg(options ORDER BY options.name, options.id) FROM (
          SELECT id, name, COUNT(*)::int AS count FROM campaign_threads GROUP BY id, name
        ) options), '[]'::jsonb) AS campaigns,
        COALESCE((SELECT jsonb_agg(p ORDER BY p.last_at DESC, p.phone_number)
          FROM enriched_page p), '[]'::jsonb) AS conversations
    `, [...params, PAGE_SIZE, offset])
    const totalCount = parseInt(total, 10)

    return NextResponse.json({
      conversations: conversations.map(row => ({ ...row,
        last_at: row.last_at == null ? null : new Date(String(row.last_at)).toISOString(),
      })),
      campaigns,
      agent: scope.agent,
      agents: scope.agents ?? [...AGENT_KEYS, 'none'],
      total:    totalCount,
      has_more: offset + PAGE_SIZE < totalCount,
    })
  } catch (e) {
    if (e instanceof Response) return e
    console.error('[/api/conversations GET]', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
