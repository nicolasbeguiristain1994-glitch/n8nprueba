// @vitest-environment node
import { Client } from 'pg'
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest'
vi.mock('@/lib/db',()=>({query:vi.fn(),getLongRunningClient:vi.fn()}))
vi.mock('@/lib/segmentation-config-service',()=>({getAllTiers:vi.fn().mockRejectedValue(Error('test defaults'))}))
import {query,getLongRunningClient} from '@/lib/db'
import {UserPrioritizationRepository as Repository} from '@/lib/user-prioritization/UserPrioritizationRepository'
import {UserPrioritizationService as Service} from '@/lib/user-prioritization/UserPrioritizationService'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const oldRun=id(90), schema=`priority_audit_${Date.now()}`
describe.skipIf(process.env.RUN_PRIORITY_PG_TESTS!=='1')('priority audit real PostgreSQL',()=>{
 let db:Client; const repo=new Repository()
 beforeAll(async()=>{
  const u=new URL(process.env.DATABASE_URL!);if(!['localhost','127.0.0.1'].includes(u.hostname))throw Error('LOCAL_ONLY')
  db=new Client({connectionString:u.toString(),ssl:false});await db.connect()
  await db.query(`CREATE SCHEMA ${schema}; SET search_path TO ${schema},public;
  CREATE TABLE contacts(id uuid PRIMARY KEY,phone_number text,first_name text,last_name text,status text DEFAULT 'active',segment text DEFAULT 'vip',last_deposit_at timestamptz DEFAULT now()-interval '35 days',total_deposits int DEFAULT 2,total_deposit_amount numeric,last_deposit_amount numeric,do_not_contact bool DEFAULT false,opt_in_marketing bool DEFAULT true,deleted_at timestamptz,platforms text[] DEFAULT ARRAY['zeus'],panel text DEFAULT 'royal');
  CREATE TABLE contact_priority_scores(id uuid DEFAULT gen_random_uuid(),contact_id uuid UNIQUE,priority_score numeric,reactivation_segment text,value_tier text,value_score int,urgency_score int,days_inactive int,deposit_segment text,total_deposit_amount numeric,is_eligible bool,skip_reasons text[],run_id uuid,computed_at timestamptz,ltv_score int,ltv_tier text,is_broadcasted bool DEFAULT false,broadcasted_at timestamptz,broadcasted_by text);
  CREATE TABLE system_jobs(job_name text PRIMARY KEY,is_running bool DEFAULT false,started_at timestamptz,started_by text,lock_token uuid,expires_at timestamptz,last_success_at timestamptz,last_complete_run_id uuid,last_result jsonb);
  CREATE TABLE recompute_runs(run_id uuid,started_at timestamptz,finished_at timestamptz,status text,contacts_processed int,contacts_updated int,duration_ms int,error_message text,instance_id text);
  CREATE TABLE blacklist(phone_number_normalized text,removed_at timestamptz);
  CREATE TABLE operator_contact_visibility(contact_id uuid,operator_id text);
  CREATE TABLE contact_send_history(contact_id uuid,sent_at timestamptz);
  CREATE TABLE casino_contact_account_links(contact_id uuid,platform text,username_lower text);
  CREATE TABLE casino_transactions(platform text,username text,tipo text,fecha date);
  CREATE TABLE casino_players(id uuid,username_lower text,platform text);
  CREATE TABLE player_ltv(casino_player_id uuid,ltv_score int,tier_ltv text);
  INSERT INTO contacts(id,phone_number,first_name) VALUES ('${id(1)}','+549100000001','A'),('${id(2)}','+549100000002','B');
  INSERT INTO operator_contact_visibility VALUES ('${id(1)}','operator');
  INSERT INTO system_jobs(job_name,last_complete_run_id,last_success_at) VALUES('prioritization_recompute','${oldRun}',now()-interval '7 days');
  INSERT INTO contact_priority_scores(contact_id,priority_score,value_tier,is_eligible,run_id,computed_at,ltv_score,days_inactive) SELECT id,50,'vip',true,'${oldRun}',now()-interval '7 days',0,0 FROM contacts;
  INSERT INTO casino_contact_account_links VALUES('${id(1)}','zeus','player1');
  INSERT INTO casino_transactions VALUES('zeus','player1','retiro',CURRENT_DATE-2);
  INSERT INTO casino_players VALUES('${id(1)}','player1','zeus');
  INSERT INTO player_ltv VALUES('${id(1)}',0,'bajo');`)
  vi.mocked(query).mockImplementation(async(sql,params)=>(await db.query(sql,params)).rows)
  vi.mocked(getLongRunningClient).mockImplementation(async()=>{const c=new Client({connectionString:u.toString(),ssl:false});await c.connect();await c.query(`SET search_path TO ${schema}`);return c})
 })
 afterAll(async()=>{if(db){await db.query(`DROP SCHEMA ${schema} CASCADE`);await db.end()}})
 it('scopes reads and writes, excludes live opt-outs, and preserves zero values',async()=>{
  const access={role:'operator' as const,userId:'operator',allowedAgents:['royal']}
  const result=await repo.getPrioritizedContacts({access})
  expect(result.total).toBe(1);expect(result.data[0].ltvScore).toBe(0);expect(result.data[0].daysInactive).toBe(0)
  expect(await repo.markBroadcasted(id(2),'op',access)).toBe(false)
  expect(await repo.markBroadcasted(id(1),'op',access)).toBe(true)
  expect(await repo.unmarkBroadcasted(id(1),access)).toBe(true)
  await db.query('UPDATE contacts SET opt_in_marketing=false WHERE id=$1',[id(1)])
  expect((await repo.getPrioritizedContacts({access})).total).toBe(0)
  await db.query('UPDATE contacts SET opt_in_marketing=true WHERE id=$1',[id(1)])
  expect((await repo.getPrioritizedContacts({access:{...access,allowedAgents:['other']}})).total).toBe(0)
 })
 it('rolls back partial batches and preserves the complete run on failure',async()=>{
  const original=Repository.prototype.upsertScores;let calls=0
  const spy=vi.spyOn(Repository.prototype,'upsertScores').mockImplementation(async function(this:Repository,scores,run){
   if(++calls===2)throw Error('injected failure after first batch')
   await original.call(this,scores,run)
   expect((await db.query('SELECT count(*)::int n FROM contact_priority_scores WHERE run_id=$1',[oldRun])).rows[0].n).toBe(2)
  })
  try{await expect(new Service().recomputeAll({batchSize:1})).rejects.toThrow('injected failure')}
  finally{spy.mockRestore()}
  expect((await db.query('SELECT count(*)::int n FROM contact_priority_scores WHERE run_id=$1',[oldRun])).rows[0].n).toBe(2)
  const job=(await db.query('SELECT is_running,last_complete_run_id FROM system_jobs')).rows[0]
  expect(job).toEqual({is_running:false,last_complete_run_id:oldRun})
 })
 it('publishes all scores with one completed run and incorporates newly imported activity',async()=>{
  const result=await new Service().recomputeAll({batchSize:1});expect(result.processed).toBe(2)
  const rows=(await db.query('SELECT contact_id,days_inactive,is_eligible,run_id,ltv_score FROM contact_priority_scores ORDER BY contact_id')).rows
  expect(rows[0].days_inactive).toBeLessThanOrEqual(2);expect(rows[0].is_eligible).toBe(false);expect(rows[0].ltv_score).toBe(0)
  const job=(await db.query('SELECT is_running,last_complete_run_id FROM system_jobs')).rows[0]
  expect(job.is_running).toBe(false);expect(job.last_complete_run_id).not.toBe(oldRun)
  expect(rows.every(r=>r.run_id===job.last_complete_run_id)).toBe(true)
 })
 it('recomputes using configured tiers when optional LTV storage is absent',async()=>{
  await db.query('ALTER TABLE player_ltv RENAME TO player_ltv_unavailable')
  try {
   expect((await new Service().recomputeAll()).processed).toBe(2)
   expect((await db.query('SELECT count(*)::int n FROM contact_priority_scores WHERE ltv_score IS NOT NULL')).rows[0].n).toBe(0)
  } finally {await db.query('ALTER TABLE player_ltv_unavailable RENAME TO player_ltv')}
 })
})
