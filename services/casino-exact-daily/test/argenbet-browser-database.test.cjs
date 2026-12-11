'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Client}=require('pg');
const {applyBundle}=require('../../../scripts/casino-local-daily.cjs');
const {makeBundle}=require('../argenbet-browser-bundle.cjs');
const {normalizeRow}=require('../paginated.cjs');
const {closedDay}=require('../schedule.cjs');
test('browser Argenbet apply uses its own platform locks, exact ledger, monitor and cursors; replay inserts nothing',{skip:!process.env.CASINO_TEST_DATABASE_URL},async()=>{
 const u=new URL(process.env.CASINO_TEST_DATABASE_URL);assert.ok(['localhost','127.0.0.1'].includes(u.hostname)&&['55432','55441'].includes(u.port));
 const cfg={host:u.hostname,port:Number(u.port),user:decodeURIComponent(u.username),password:decodeURIComponent(u.password),database:u.pathname.slice(1),ssl:false};
 const admin=new Client(cfg);await admin.connect();const name='argenbet_browser_fixture_'+Date.now();let db,other;
 try{
  await admin.query('CREATE DATABASE "'+name+'"');db=new Client({...cfg,database:name});await db.connect();
  await db.query(`CREATE TABLE casino_transactions(id bigserial PRIMARY KEY,id_rec bigint,platform text,agente text,username text,tipo text,monto numeric(20,2),fecha date,fecha_hora_utc timestamptz,source_id text,source_file text,raw_detalles text,UNIQUE(platform,id_rec),UNIQUE(platform,source_id));
   CREATE TABLE casino_financial_source_records(platform text,source_id text,kind text,transaction_id bigint REFERENCES casino_transactions(id),agente text,username text,monto numeric(38,20),fecha date,fecha_hora_utc timestamptz,source_sha256 text,PRIMARY KEY(platform,source_id),UNIQUE(transaction_id));`);
  const agent='adminbtc',day='2026-09-30',b=makeBundle([{agent,day}],'verification');
  const row=normalizeRow({id:'00000000-0000-4000-8000-000000000001',createdAt:day+'T06:00:00.123456Z',operation:'INCOME',toUserRole:'player',fromUserRole:'agent',toUsername:'fixture-player',fromUsername:agent,amount:'1.00500000000000000001'},'argenbet',agent);
  const p={platform:'argenbet',agent,day,partitionVerified:true,sourceHash:'a'.repeat(64),sourceIds:[row.source_id],rows:[row],excludedIds:[],unsupportedIds:[],fetchedAt:new Date().toISOString()};
  const platforms=[],cursor={coveredFrom:'2026-09-22',coveredThrough:closedDay()},store={
   async getCursor(platform){platforms.push(platform);return cursor;},async closeInterruptedRuns(platform){platforms.push(platform);},
   async startRun(run){platforms.push(run.platform);},async saveCursor(_db,platform,_agent,next){platforms.push(platform);assert.deepEqual(next,cursor);},
   async recordRange(_db,range){platforms.push(range.platform);assert.equal(range.coverage,'complete');},async heartbeat(){},async finishRun(_id,run){assert.equal(run.status,'success');}
  };
  other=new Client({...cfg,database:name});await other.connect();await other.query("SELECT pg_advisory_lock(7125,hashtext('casino_sync:argenbet'))");
  await assert.rejects(applyBundle(db,store,b,[p],{}),/WRITER_BUSY/);assert.equal((await db.query('SELECT count(*)::int n FROM casino_transactions')).rows[0].n,0);
  await db.query('SELECT pg_advisory_unlock_all()');await other.end();other=null;
  const first=await applyBundle(db,store,b,[p],{});assert.equal(first.txInserted,1);assert.equal(first.agentsOk,1);assert.ok(platforms.length>=5&&platforms.every(p=>p==='argenbet'));
  assert.deepEqual((await db.query('SELECT t.monto::text cash,s.monto::text original FROM casino_transactions t JOIN casino_financial_source_records s ON s.transaction_id=t.id')).rows,[{cash:'1.01',original:'1.00500000000000000001'}]);
  await db.query('SELECT pg_advisory_unlock_all()');assert.equal((await applyBundle(db,store,b,[p],{})).txInserted,0);
 }finally{if(other)await other.end();if(db)await db.end();await admin.query('DROP DATABASE IF EXISTS "'+name+'"');await admin.end();}
});
