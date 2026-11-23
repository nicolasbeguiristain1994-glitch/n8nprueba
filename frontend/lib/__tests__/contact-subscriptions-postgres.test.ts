// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Pool } from 'pg'
const mocks=vi.hoisted(()=>({query:vi.fn()}))
vi.mock('@/lib/db',()=>({query:mocks.query}))
import { contactFilters } from '../contact-filters'
import { readContactSubscriptions } from '../contact-subscriptions'
import { savedAudienceParams, resolveSavedAudience } from '../dynamic-audiences'
const id=(n:number)=>`11111111-1111-4111-8111-${String(n).padStart(12,'0')}`
const actor=id(1),other=id(2),a=id(11),b=id(12),hidden=id(13),revision=id(20)
const phone=(n:number)=>`549110000${String(n).padStart(4,'0')}`
describe.skipIf(!process.env.CONTACTS_TEST_DATABASE_URL)('contact subscription segments (PostgreSQL)',()=>{
  let db:Pool
  const schema=`contact_subscription_${process.pid}`
  beforeAll(async()=>{
    const url=new URL(process.env.CONTACTS_TEST_DATABASE_URL!)
    if(!['localhost','127.0.0.1'].includes(url.hostname))throw Error('LOCAL_ONLY')
    db=new Pool({connectionString:url.toString(),options:`-c search_path=${schema},public`})
    await db.query(`CREATE SCHEMA ${schema};
      CREATE TABLE contacts(id uuid PRIMARY KEY,phone_number text,panel text DEFAULT 'royal',deleted_at timestamptz,opt_in_marketing boolean DEFAULT true);
      CREATE TABLE operator_contact_visibility(contact_id uuid,operator_id uuid);
      CREATE TABLE whatsapp_lines(id uuid PRIMARY KEY,owner_user_id uuid,line_key text,display_name text,phone_number text);
      CREATE TABLE whatsapp_subscription_settings(line_id uuid PRIMARY KEY,revision uuid,enabled boolean DEFAULT true);
      CREATE TABLE whatsapp_subscription_events(id uuid PRIMARY KEY,line_id uuid,contact_phone text,revision uuid);
      CREATE TABLE whatsapp_line_subscribers(line_id uuid,contact_phone text,status text,event_id uuid,occurred_at timestamptz DEFAULT now(),PRIMARY KEY(line_id,contact_phone));
      CREATE FUNCTION get_accessible_line_ids(actor uuid) RETURNS SETOF uuid LANGUAGE sql AS 'SELECT id FROM whatsapp_lines WHERE owner_user_id=actor';`)
    mocks.query.mockImplementation(async(sql,params)=>(await db.query(sql,params)).rows)
  })
  beforeEach(async()=>{
    await db.query('TRUNCATE contacts,operator_contact_visibility,whatsapp_lines,whatsapp_subscription_settings,whatsapp_subscription_events,whatsapp_line_subscribers')
    await db.query(`INSERT INTO whatsapp_lines VALUES($1,$4,'a','Marca A','+5491100000011'),($2,$4,'b','Marca B','+5491100000012'),($3,$5,'hidden','Oculta','+5491100000013')`,[a,b,hidden,actor,other])
    await db.query('INSERT INTO whatsapp_subscription_settings(line_id,revision) VALUES($1,$4),($2,$4),($3,$4)',[a,b,hidden,revision])
    for(let n=1;n<=7;n++)await db.query('INSERT INTO contacts(id,phone_number) VALUES($1,$2)',[id(100+n),'+'+phone(n)])
    for(const [n,status,line,rev] of [[1,'subscribed',a,revision],[2,'pending',a,revision],[3,'unsubscribed',a,revision],[4,'subscribed',a,id(21)],[5,'subscribed',hidden,revision],[6,'subscribed',b,revision]] as const){
      await db.query('INSERT INTO whatsapp_subscription_events VALUES($1,$2,$3,$4)',[id(200+n),line,phone(n),rev])
      await db.query('INSERT INTO whatsapp_line_subscribers(line_id,contact_phone,status,event_id) VALUES($1,$2,$3,$4)',[line,phone(n),status,id(200+n)])
    }
  })
  afterAll(async()=>{if(db){await db.query(`DROP SCHEMA ${schema} CASCADE`);await db.end()}})
  const filter=async(status:string,line='',role:'admin'|'operator'='admin')=>{
    const f=contactFilters(new URLSearchParams({subscription_status:status,subscription_line:line}),{role,user_id:actor,allowed_agents:['royal']})
    return (await db.query(`SELECT id FROM contacts WHERE ${f.sql} ORDER BY id`,f.params)).rows.map(row=>row.id)
  }
  it('requires current explicit evidence and keeps pending, BAJA, old revisions and generic opt-in out',async()=>{
    expect(await filter('subscribed')).toEqual([id(101),id(106)])
    expect(await filter('subscribed',a)).toEqual([id(101)])
    expect(await filter('pending',a)).toEqual([id(102)])
    expect(await filter('unsubscribed',a)).toEqual([id(103)])
    expect(await filter('renewal_required',a)).toEqual([id(104)])
    expect(await filter('subscribed',hidden)).toEqual([])
    await db.query('UPDATE whatsapp_subscription_settings SET revision=$1 WHERE line_id=$2',[id(21),a])
    expect(await filter('pending',a)).toEqual([])
    expect(await filter('renewal_required',a)).toEqual([id(101),id(102)])
  })
  it('matches formatted phones, counts people once and intersects contact visibility',async()=>{
    await db.query("INSERT INTO contacts(id,phone_number,panel) VALUES($1,$3,'royal'),($2,$3,'other')",[id(108),id(109),'+54 (911) 0000-0001'])
    expect(await filter('subscribed',a,'operator')).toEqual([id(101),id(108)])
    const f=contactFilters(new URLSearchParams({subscription_status:'subscribed',subscription_line:a}),{role:'admin',user_id:actor})
    const counts=(await db.query(`SELECT count(*)::int AS accounts,count(DISTINCT regexp_replace(phone_number,'[^0-9]','','g'))::int AS phones FROM contacts WHERE ${f.sql}`,f.params)).rows[0]
    expect(counts).toEqual({accounts:3,phones:1})
    await db.query('INSERT INTO operator_contact_visibility VALUES($1,$2)',[id(108),actor])
    expect(await filter('subscribed',a,'operator')).toEqual([id(108)])
    await db.query('UPDATE contacts SET deleted_at=now() WHERE id=$1',[id(108)])
    expect(await filter('subscribed',a,'operator')).toEqual([])
  })
  it('returns only visible, selected-line evidence and dates, with no hidden-line metadata',async()=>{
    const rows=(await db.query('SELECT id,phone_number FROM contacts ORDER BY id')).rows
    const details=await readContactSubscriptions(rows,actor,new URLSearchParams())
    expect(details.get(id(101))?.[0]).toMatchObject({status:'subscribed',line_id:a,line_name:'Marca A'})
    expect(details.get(id(101))?.[0].occurred_at).toBeTruthy()
    expect(details.get(id(104))?.[0].status).toBe('renewal_required')
    expect(details.get(id(105))).toEqual([])
    const selected=await readContactSubscriptions(rows,actor,new URLSearchParams({subscription_status:'subscribed',subscription_line:a}))
    expect(selected.get(id(106))).toEqual([])
  })
  it('refreshes saved dynamic segments after BAJA, and line-only filters mean records on that line',async()=>{
    const saved={subscription_status:'subscribed',subscription_line:a}
    expect(savedAudienceParams(saved).get('subscription_line')).toBe(a)
    expect(await resolveSavedAudience(saved,{role:'admin',user_id:actor})).toEqual([id(101)])
    await db.query("UPDATE whatsapp_line_subscribers SET status='unsubscribed' WHERE line_id=$1 AND contact_phone=$2",[a,phone(1)])
    expect(await resolveSavedAudience(saved,{role:'admin',user_id:actor})).toEqual([])
    expect(await filter('',a)).toEqual([id(101),id(102),id(103),id(104)])
  })
  it('rejects malformed filters instead of broadening the audience',async()=>{
    await expect(filter("subscribed' OR true --")).rejects.toThrow('inválido')
    await expect(filter('subscribed','invalid')).rejects.toThrow('inválida')
  })
})
