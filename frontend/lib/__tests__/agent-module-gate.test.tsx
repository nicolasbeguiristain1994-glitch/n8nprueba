import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({path:'/campaigns',replace:vi.fn(),error:null as string|null,retry:vi.fn()}))
vi.mock('next/navigation', () => ({usePathname:() => mocks.path,useRouter:() => ({replace:mocks.replace})}))
vi.mock('@/lib/useCurrentUser', () => ({useCurrentUser:() => ({
  user:mocks.error?null:{role:'operator'},loading:false,error:mocks.error,retry:mocks.retry,
  permissions:{conversations:['read','send'],estadisticas:['read'],calendar:['read']},
})}))
import { ModuleGate } from '@/components/layout/ModuleGate'
afterEach(() => { cleanup(); mocks.replace.mockClear();mocks.retry.mockClear();mocks.error=null })
it('redirects a direct URL to the first permitted module without mounting the forbidden page',async()=>{
  mocks.path='/campaigns'
  render(<ModuleGate><p>Campaign content</p></ModuleGate>)
  expect(screen.queryByText('Campaign content')).toBeNull()
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/conversations'))
})
it('shows an allowed module',()=>{
  mocks.path='/calendario'
  render(<ModuleGate><p>Calendar content</p></ModuleGate>)
  expect(screen.getByText('Calendar content')).toBeTruthy()
  expect(mocks.replace).not.toHaveBeenCalled()
})
it.each(['503','network'])('shows a recoverable connection error instead of denying permission on %s',error=>{
  mocks.path='/conversations';mocks.error=error
  render(<ModuleGate><p>Private conversations</p></ModuleGate>)
  expect(screen.queryByText('Private conversations')).toBeNull()
  expect(screen.queryByText('No tenés acceso a este módulo.')).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor')
  fireEvent.click(screen.getByRole('button',{name:'Reintentar ahora'}))
  expect(mocks.retry).toHaveBeenCalledOnce()
  expect(mocks.replace).not.toHaveBeenCalled()
})
it('redirects expired sessions to login without reporting a missing module permission',async()=>{
  mocks.error='401';render(<ModuleGate><p>Private content</p></ModuleGate>)
  expect(screen.getByRole('status')).toHaveTextContent('Tu sesión venció')
  expect(screen.queryByText('Private content')).toBeNull()
  await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith('/login'))
})
