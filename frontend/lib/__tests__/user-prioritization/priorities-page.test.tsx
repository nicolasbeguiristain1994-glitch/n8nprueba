import {cleanup,render,screen,fireEvent,waitFor,act} from '@testing-library/react'
import {afterEach,beforeEach,it,expect,vi} from 'vitest'
vi.mock('@/lib/fetchJson',()=>({fetchJson:vi.fn()}))
vi.mock('@/lib/useCurrentUser',()=>({useCurrentUser:()=>({user:{role:'admin'}})}))
import {fetchJson} from '@/lib/fetchJson'
import Page from '@/app/(protected)/prioridades/page'
const empty={data:[],total:0,page:1,pageSize:50,totalPages:0,computedAt:'2026-09-24T10:00:00Z'}
afterEach(cleanup);beforeEach(()=>vi.clearAllMocks())
it('shows a failed request as an error, with retry, not as an empty list',async()=>{
 vi.mocked(fetchJson).mockRejectedValueOnce(Error('No se pudo cargar')).mockResolvedValue(empty)
 render(<Page/>);expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
 expect(screen.queryByText('No hay contactos a difundir')).not.toBeInTheDocument()
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}))
 expect(await screen.findByText('No hay contactos a difundir')).toBeInTheDocument()
 expect(screen.getByText(/Último cálculo:/)).toBeInTheDocument()
})
it('ignores a late result from the previous platform and makes one request per change',async()=>{
 let finish:(v:unknown)=>void=()=>{}
 vi.mocked(fetchJson).mockImplementationOnce(()=>new Promise(r=>{finish=r})).mockResolvedValue({...empty,total:222})
 render(<Page/>);fireEvent.click(screen.getByRole('button',{name:'Ganamos'}))
 await waitFor(()=>expect(screen.getByText(/222/)).toBeInTheDocument())
 await act(async()=>finish({...empty,total:111}))
 expect(screen.queryByText(/111/)).not.toBeInTheDocument()
 expect(fetchJson).toHaveBeenCalledTimes(2)
 expect(vi.mocked(fetchJson).mock.calls[1][0]).toContain('platform=ganamos')
})
