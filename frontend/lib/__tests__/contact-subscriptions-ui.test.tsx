import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
vi.mock('@/lib/fetchJson',()=>({fetchJson:vi.fn()}))
vi.mock('@/lib/useCurrentUser',()=>({useCurrentUser:()=>({user:{id:'owner',role:'admin'},permissions:{contacts:['read','create']}})}))
import { fetchJson } from '@/lib/fetchJson'
import Contacts from '@/app/(protected)/contacts/page'
import { DEFAULT_CONTACT_VIEW, isContactView } from '@/components/contacts/SavedContactViews'
const line='11111111-1111-4111-8111-000000000011'
afterEach(()=>{cleanup();vi.useRealTimers();vi.clearAllMocks();localStorage.clear()})
it('filters by consent and line, shows unique phone counts, clears selections and restores saved views',async()=>{
  vi.useFakeTimers()
  localStorage.setItem('crm:contact-views:owner',JSON.stringify([{id:'subs',name:'Autorizados Commando',state:{...DEFAULT_CONTACT_VIEW,subscriptionStatus:'subscribed',subscriptionLine:line}}]))
  vi.mocked(fetchJson).mockImplementation(async input=>{
    const url=String(input)
    if(url==='/api/contacts/sending-lines')return {lines:[{id:line,name:'Commando BD',phone:'+5491169759649'}]}
    if(url.startsWith('/api/contacts/history'))return {history:[]}
    if(url.startsWith('/api/contacts?')){
      const sp=new URL(url,'http://local.test').searchParams
      const filtered=!!(sp.get('subscription_status')||sp.get('subscription_line'))
      return {contacts:[{id:'one',first_name:'Cliente',phone_number:'+5491100000001',subscriptions:filtered?[{line_id:line,line_name:'Commando BD',line_phone:'+5491169759649',status:'subscribed',occurred_at:'2026-11-20T12:00:00Z'}]:undefined}],total:2,unique_phones:filtered?1:undefined}
    }
    return {lists:[]}
  })
  render(<Contacts/>);await act(async()=>{})
  fireEvent.click(screen.getByLabelText('Seleccionar todas las filas de esta página'))
  fireEvent.change(screen.getByLabelText('Suscripción por WhatsApp'),{target:{value:'subscribed'}})
  fireEvent.change(screen.getByLabelText('Línea de suscripción'),{target:{value:line}})
  await act(async()=>{await vi.advanceTimersByTimeAsync(250)})
  expect(screen.getByLabelText('Seleccionar todas las filas de esta página')).not.toBeChecked()
  expect(screen.getByText(/1 teléfonos únicos en esta selección/)).toBeVisible()
  expect(screen.getByRole('button',{name:'Crear lista (2)'})).toBeVisible()
  const calls=vi.mocked(fetchJson).mock.calls.filter(([url])=>String(url).startsWith('/api/contacts?'))
  expect(String(calls.at(-1)![0])).toContain('subscription_status=subscribed')
  expect(String(calls.at(-1)![0])).toContain('subscription_line='+line)
  expect(screen.getAllByText('Commando BD · +5491169759649').length).toBeGreaterThan(1)
  fireEvent.click(screen.getByRole('button',{name:'Limpiar filtros'}))
  await act(async()=>{await vi.advanceTimersByTimeAsync(250)})
  expect(screen.getByLabelText('Suscripción por WhatsApp')).toHaveValue('')
  expect(screen.getByLabelText('Línea de suscripción')).toHaveValue('')
  expect(screen.queryByText(/teléfonos únicos en esta selección/)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Vista de contactos'),{target:{value:'subs'}})
  await act(async()=>{await vi.advanceTimersByTimeAsync(250)})
  expect(screen.getByLabelText('Suscripción por WhatsApp')).toHaveValue('subscribed')
  expect(screen.getByLabelText('Línea de suscripción')).toHaveValue(line)
  expect(screen.getByLabelText('Vista de contactos')).toHaveValue('subs')
})
it('accepts older saved views and rejects invalid consent states',()=>{
  expect(isContactView(DEFAULT_CONTACT_VIEW)).toBe(true)
  expect(isContactView({...DEFAULT_CONTACT_VIEW,subscriptionStatus:'unknown'})).toBe(false)
  expect(isContactView({...DEFAULT_CONTACT_VIEW,subscriptionLine:3})).toBe(false)
})
