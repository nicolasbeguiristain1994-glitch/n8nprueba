'use client'
import { EMPTY_BROADCAST, broadcastError, type BroadcastRange } from '@/lib/broadcast-range'
import { useEffect, useState } from 'react'
import { Bookmark, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EMPTY_INACTIVITY, inactivityError, normalizeContactInactivity, type InactivityRange } from '@/lib/inactivity-range'
import { SUBSCRIPTION_LABELS, type ContactSubscriptionStatus } from '@/lib/contact-subscription-types'

export interface ContactViewState {
  subscriptionStatus?: ContactSubscriptionStatus | ''; subscriptionLine?: string
  sendingLine?: string; sendingMode?: 'assigned' | 'other'
  broadcast?: BroadcastRange
  quality?: string; recent?: string
  search: string; segments: string[]; gaming: string; panel: string; linea: string | string[]; lineaSub: string
  inactivity: InactivityRange; actividad: string[]; antiguedad: string[]; plataforma: string
  sinMovimiento: boolean; tag: string; list: string; columns: Record<string, boolean>
}
export const CONTACT_COLUMNS = { gaming: false, casino: false, created_at: false, opt_in: false }
export const DEFAULT_CONTACT_VIEW: ContactViewState = { subscriptionStatus:'',subscriptionLine:'',sendingLine:'',sendingMode:'assigned',broadcast:EMPTY_BROADCAST, quality:'', recent:'', search:'', segments:[], gaming:'', panel:'', linea:[], lineaSub:'', inactivity:EMPTY_INACTIVITY, actividad:[], antiguedad:[], plataforma:'', sinMovimiento:false, tag:'', list:'', columns:CONTACT_COLUMNS }
// Older browser views stored one line as a string. Normalize at the boundary
// so applying and recognizing those views keeps the same audience.
export function normalizeContactLines(value: string | string[]): string[] {
  return [...new Set((Array.isArray(value) ? value : value.split(',')).map(line => line.trim()).filter(Boolean))]
    .sort((a, b) => Number(a) - Number(b))
}
const normalizeView = (state: ContactViewState): ContactViewState => {
  const {sendingLine,sendingMode,subscriptionStatus,subscriptionLine,...rest}=state
  return {sendingLine:sendingLine||'',sendingMode:sendingMode||'assigned',subscriptionStatus:subscriptionStatus||'',subscriptionLine:subscriptionLine||'',...rest,linea:normalizeContactLines(state.linea),inactivity:normalizeContactInactivity(state.inactivity)}
}

export function isContactView(value: unknown): value is ContactViewState {
  if (!value || typeof value !== 'object') return false
  const v = value as ContactViewState
  if (v.subscriptionStatus!==undefined && v.subscriptionStatus!=='' && !Object.hasOwn(SUBSCRIPTION_LABELS,v.subscriptionStatus)) return false
  if (v.subscriptionLine!==undefined && typeof v.subscriptionLine!=='string') return false
  if (v.sendingLine!==undefined && typeof v.sendingLine!=='string') return false
  if (v.sendingMode!==undefined && !['assigned','other'].includes(v.sendingMode)) return false
  return (v.broadcast===undefined || (v.broadcast!==null && typeof v.broadcast==='object' && ['mode','period','days','from','to'].every(k=>typeof v.broadcast![k as keyof BroadcastRange]==='string') && !broadcastError(v.broadcast))) && (v.quality===undefined||typeof v.quality==='string') && (v.recent===undefined||typeof v.recent==='string') && ['search','gaming','panel','lineaSub','plataforma','tag','list'].every(k=>typeof v[k as keyof ContactViewState]==='string') &&
    (typeof v.linea==='string' || (Array.isArray(v.linea) && v.linea.every(line=>typeof line==='string'))) &&
    [v.segments,v.actividad,v.antiguedad].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string')) &&
    typeof v.sinMovimiento==='boolean' && !!v.inactivity && typeof v.inactivity.min==='string' && typeof v.inactivity.max==='string' && (v.inactivity.mode===undefined || v.inactivity.mode==='period' || v.inactivity.mode==='missing') && !inactivityError(v.inactivity) &&
    !!v.columns && typeof v.columns==='object' && !Array.isArray(v.columns) && Object.values(v.columns).every(x=>typeof x==='boolean')
}
interface SavedView { id: string; name: string; state: ContactViewState }
export function SavedContactViews({userId,state,onApply}: {userId?:string; state:ContactViewState; onApply:(state:ContactViewState)=>void}) {
  const [views,setViews]=useState<SavedView[]>([])
  const [open,setOpen]=useState(false)
  const [name,setName]=useState('')
  const [error,setError]=useState('')
  const key=userId ? `crm:contact-views:${userId}` : null
  useEffect(()=>{setViews([]);setError('');if(!key)return;try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))setViews(data.filter(v=>typeof v?.id==='string'&&typeof v?.name==='string'&&isContactView(v.state)).slice(0,20).map(v=>({...v,state:normalizeView(v.state)})))}catch{setError('No se pudieron leer las vistas guardadas.')}},[key])
  const persist=(next:SavedView[])=>{if(!key)return false;try{localStorage.setItem(key,JSON.stringify(next));setViews(next);setError('');return true}catch{setError('No se pudo guardar la vista en este navegador.');return false}}
  const normalizedState=normalizeView(state)
  const active=views.find(v=>JSON.stringify(v.state)===JSON.stringify(normalizedState))
  const save=()=>{const label=name.trim();if(!label)return;if(views.some(v=>v.name.toLowerCase()===label.toLowerCase())){setError('Ya existe una vista con ese nombre.');return}if(persist([...views,{id:crypto.randomUUID(),name:label,state:normalizedState}])){setOpen(false);setName('')}}
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2" aria-label="Vistas de contactos">
      <Bookmark size={15} className="text-muted-foreground" aria-hidden="true"/>
      <select aria-label="Vista de contactos" className="h-8 min-w-0 max-w-full rounded-md border bg-card px-2 text-sm" value={active?.id||''} onChange={e=>{const view=views.find(v=>v.id===e.target.value);if(view)onApply(view.state);else onApply(DEFAULT_CONTACT_VIEW)}}>
        <option value="">{JSON.stringify(normalizedState)===JSON.stringify(normalizeView(DEFAULT_CONTACT_VIEW))?'Todos los contactos':'Vista actual · personalizada'}</option>
        {views.map(v=><option value={v.id} key={v.id}>{v.name}</option>)}
      </select>
      <Button variant="ghost" size="sm" onClick={()=>onApply(DEFAULT_CONTACT_VIEW)}>Restablecer</Button>
      <Button variant="ghost" size="sm" disabled={!key||views.length>=20} onClick={()=>{setError('');setOpen(true)}}><Plus size={14}/>Guardar vista</Button>
      {active&&<Button variant="ghost" size="icon-sm" aria-label={`Eliminar vista ${active.name}`} onClick={()=>persist(views.filter(v=>v.id!==active.id))}><Trash2 size={14}/></Button>}
      <span className="text-xs text-muted-foreground sm:ml-auto">Vistas personales · este navegador</span>
    </div>
    {error&&!open&&<p role="alert" className="text-xs text-destructive">{error}</p>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Guardar vista</DialogTitle></DialogHeader>
      <form onSubmit={e=>{e.preventDefault();save()}} className="space-y-4">
        <p className="text-sm text-muted-foreground">Guardá los filtros y columnas actuales para volver a esta selección. No modifica tus listas.</p>
        <label className="block space-y-1 text-sm">Nombre de la vista<Input autoFocus maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder="Ej.: VIP de mi agente"/></label>
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" disabled={!name.trim()}>Guardar vista</Button></div>
      </form>
    </DialogContent></Dialog>
  </div>
}
