import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CurrentUserProvider, useCurrentUser } from '../useCurrentUser'

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
const body = (id = 'alice') => ({ user: { id, name: id }, permissions: { contacts: ['read'] } })
const response = (id = 'alice') => ({ ok: true, json: async () => body(id) })
function Consumer({ label }: { label: string }) {
  const { user, permissions, loading, error } = useCurrentUser()
  return <output data-testid={label}>{loading ? 'loading' : error ?? `${user?.id}:${permissions.contacts?.join(',')}`}</output>
}
function App({ path = '/contacts', extra = false }: { path?: string; extra?: boolean }) {
  return <CurrentUserProvider refreshKey={path}>
    {['sidebar', 'mobile', 'menu', 'commands', 'page'].map(label => <Consumer key={label} label={label} />)}
    {extra && <Consumer label="new-page-part" />}
  </CurrentUserProvider>
}
it('shares one request across layout and page consumers, including consumers mounted later', async () => {
  const fetcher = vi.fn().mockResolvedValue(response()); vi.stubGlobal('fetch', fetcher)
  const { rerender } = render(<App />)
  await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('alice:read'))
  expect(fetcher).toHaveBeenCalledTimes(1)
  rerender(<App extra />)
  await waitFor(() => expect(screen.getByTestId('new-page-part')).toHaveTextContent('alice:read'))
  expect(fetcher).toHaveBeenCalledTimes(1)
})
it('revalidates once on navigation and clears revoked permissions in every consumer', async () => {
  const fetcher = vi.fn().mockResolvedValue(response()); vi.stubGlobal('fetch', fetcher)
  const { rerender } = render(<App />)
  await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('alice:read'))
  fetcher.mockResolvedValue({ ok: false, status: 401 })
  rerender(<App path="/campaigns" />)
  await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('401'))
  expect(screen.getByTestId('sidebar')).toHaveTextContent('401')
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('does not reuse another login or accept a late request from an earlier navigation', async () => {
  let resolveOld!: (value: ReturnType<typeof response>) => void
  const fetcher = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
    .mockResolvedValue(response('bob'))
  vi.stubGlobal('fetch', fetcher)
  const { rerender, unmount } = render(<App />)
  rerender(<App path="/campaigns" />)
  await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('bob:read'))
  await act(async () => resolveOld(response('alice')))
  expect(screen.getByTestId('page')).toHaveTextContent('bob:read')
  unmount()
  fetcher.mockResolvedValue(response('carol'))
  render(<App />)
  expect(screen.getByTestId('page')).toHaveTextContent('loading')
  await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('carol:read'))
})
it('fails closed on a temporary outage and restores all consumers automatically', async () => {
  vi.useFakeTimers(); vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const fetcher=vi.fn().mockResolvedValueOnce(new Response('{}',{status:503,headers:{'Retry-After':'5'}})).mockResolvedValue(response())
  vi.stubGlobal('fetch',fetcher)
  render(<App />)
  await act(async()=>{})
  expect(screen.getByTestId('page')).toHaveTextContent('503')
  await act(async()=>{await vi.advanceTimersByTimeAsync(4999)})
  expect(fetcher).toHaveBeenCalledTimes(1)
  await act(async()=>{await vi.advanceTimersByTimeAsync(1)})
  expect(screen.getByTestId('sidebar')).toHaveTextContent('alice:read')
  expect(screen.getByTestId('page')).toHaveTextContent('alice:read')
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('lets the user retry a network failure without mounting another request per consumer', async () => {
  function Retry() { const {retry}=useCurrentUser();return <button onClick={retry}>Reintentar</button> }
  const fetcher=vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(response())
  vi.stubGlobal('fetch',fetcher)
  render(<CurrentUserProvider refreshKey="/contacts"><Consumer label="page"/><Retry/></CurrentUserProvider>)
  await waitFor(()=>expect(screen.getByTestId('page')).toHaveTextContent('network'))
  fireEvent.click(screen.getByRole('button',{name:'Reintentar'}))
  await waitFor(()=>expect(screen.getByTestId('page')).toHaveTextContent('alice:read'))
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('does not automatically retry a revoked session or retain its permissions', async () => {
  vi.useFakeTimers();vi.spyOn(document,'hidden','get').mockReturnValue(false)
  const fetcher=vi.fn().mockResolvedValue(response());vi.stubGlobal('fetch',fetcher)
  const view=render(<App />);await act(async()=>{})
  fetcher.mockResolvedValue(new Response('{}',{status:401}))
  view.rerender(<App path="/campaigns"/>);await act(async()=>{})
  await act(async()=>{await vi.advanceTimersByTimeAsync(60_000)})
  expect(screen.getByTestId('page')).toHaveTextContent('401')
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('suspends retries for hidden tabs, recovers when visible and cancels retries on unmount', async () => {
  vi.useFakeTimers();const hidden=vi.spyOn(document,'hidden','get').mockReturnValue(true)
  const fetcher=vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));vi.stubGlobal('fetch',fetcher)
  const view=render(<App/>);await act(async()=>{})
  await act(async()=>{await vi.advanceTimersByTimeAsync(30_000)})
  expect(fetcher).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(false)
  await act(async()=>{document.dispatchEvent(new Event('visibilitychange'))})
  expect(fetcher).toHaveBeenCalledTimes(2)
  view.unmount()
  await act(async()=>{await vi.advanceTimersByTimeAsync(60_000)})
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('recovers immediately when the browser comes back online and deduplicates an in-flight retry', async () => {
  vi.spyOn(document,'hidden','get').mockReturnValue(false)
  let finish!:(value:ReturnType<typeof response>)=>void
  const fetcher=vi.fn().mockRejectedValueOnce(new TypeError('Offline')).mockImplementation(()=>new Promise(resolve=>{finish=resolve}))
  vi.stubGlobal('fetch',fetcher);render(<App/>)
  await waitFor(()=>expect(screen.getByTestId('page')).toHaveTextContent('network'))
  await act(async()=>{window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'))})
  expect(fetcher).toHaveBeenCalledTimes(2)
  await act(async()=>finish(response()))
  expect(screen.getByTestId('page')).toHaveTextContent('alice:read')
})
