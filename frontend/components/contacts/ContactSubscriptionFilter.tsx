'use client'
import type { ContactSendingLine } from '@/lib/contact-sending-lines'
import { SUBSCRIPTION_LABELS, type ContactSubscriptionStatus } from '@/lib/contact-subscription-types'
import { Button } from '@/components/ui/button'

export function ContactSubscriptionFilter({status,line,lines,uniquePhones,onChange}: {
  status:ContactSubscriptionStatus|''; line:string; lines:ContactSendingLine[]; uniquePhones:number|null
  onChange:(status:ContactSubscriptionStatus|'',line:string)=>void
}) {
  return <section aria-label="Segmentación por suscripción" className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 space-y-1 text-sm font-medium">Suscripción por WhatsApp
        <select aria-label="Suscripción por WhatsApp" value={status} onChange={e=>onChange(e.target.value as ContactSubscriptionStatus|'',line)}
          className="block h-9 w-full max-w-full rounded-md border bg-background px-2 font-normal sm:w-80">
          <option value="">{line?'Todos los estados registrados':'Todos los contactos'}</option>
          {Object.entries(SUBSCRIPTION_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="min-w-0 space-y-1 text-sm font-medium">Línea de suscripción
        <select aria-label="Línea de suscripción" value={line} onChange={e=>onChange(status,e.target.value)}
          className="block h-9 w-full max-w-full rounded-md border bg-background px-2 font-normal sm:w-80">
          <option value="">Cualquier línea con acceso</option>
          {line&&!lines.some(item=>item.id===line)&&<option value={line}>Línea seleccionada no disponible</option>}
          {lines.map(item=><option key={item.id} value={item.id}>{item.name}{item.phone?` · ${item.phone}`:''}</option>)}
        </select>
      </label>
      {(status||line)&&<Button type="button" size="sm" variant="ghost" onClick={()=>onChange('','')}>Quitar filtro de suscripción</Button>}
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">Filtrá las autorizaciones recibidas por WhatsApp. Los suscriptos tienen autorización vigente en la línea indicada; las bajas y la blacklist siguen aplicándose a los envíos.</p>
    {(status||line)&&uniquePhones!==null&&<p role="status" className="text-sm font-medium">{uniquePhones.toLocaleString('es-AR')} teléfonos únicos en esta selección{status==='subscribed'?' · autorización vigente':''}. Un teléfono puede tener varias cuentas de contacto.</p>}
  </section>
}
