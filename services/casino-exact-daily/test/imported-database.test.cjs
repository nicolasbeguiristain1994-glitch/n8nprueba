'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Client}=require('pg');
const {normalizeRow}=require('../paginated.cjs'),{processImportedDay}=require('../imported-ledger.cjs');
const {processAgent}=require('../daily.cjs');
const enabled=process.env.CASINO_TEST_DATABASE_URL;
test('imported ledger: exact original, preview, replay, scoped identities, conflicts and cursor failure', {skip:!enabled},async()=>{
 const u=new URL(enabled);assert.ok(['localhost','127.0.0.1'].includes(u.hostname)&&['55432','55441'].includes(u.port));
 const cfg={host:u.hostname,port:Number(u.port),user:decodeURIComponent(u.username),password:decodeURIComponent(u.password),database:u.pathname.slice(1),ssl:false};
 const admin=new Client(cfg);await admin.connect();const name='imported_fixture_'+Date.now();let c,other;
 try{
  await admin.query('CREATE DATABASE "'+name+'"');c=new Client({...cfg,database:name});await c.connect();
  await c.query(`CREATE TABLE casino_transactions(id bigserial PRIMARY KEY,id_rec bigint,platform text,agente text,username text,tipo text,monto numeric(20,2),fecha date,fecha_hora_utc timestamptz,source_id text,source_file text,raw_detalles text,UNIQUE(platform,id_rec),UNIQUE(platform,source_id));
   CREATE TABLE casino_financial_source_records(platform text,source_id text,kind text,transaction_id bigint REFERENCES casino_transactions(id),agente text,username text,monto numeric(38,20),fecha date,fecha_hora_utc timestamptz,source_sha256 text,PRIMARY KEY(platform,source_id),UNIQUE(transaction_id));
   CREATE TABLE test_cursor(through date);`);
  const raw={id:'17884359-31f9-4c86-950b-664747164466',createdAt:'2026-09-22T08:00:00.123456Z',operation:'OUTCOME',toUserRole:'agent',fromUserRole:'player',toUsername:'adminbtc',fromUsername:'fixture',amount:'1.005000000001'};
  const row=normalizeRow(raw,'argenbet','adminbtc');
  const payload={platform:'argenbet',agent:'adminbtc',day:'2026-09-22',partitionVerified:true,sourceHash:'a'.repeat(64),sourceIds:[row.source_id],rows:[row],excludedIds:[],unsupportedIds:[]};
  assert.equal((await processImportedDay(c,payload,false)).wouldInsert,1);
  assert.equal((await c.query('SELECT count(*)::int n FROM casino_transactions')).rows[0].n,0);
  assert.equal((await processImportedDay(c,payload,true)).inserted,1);
  assert.deepEqual((await c.query('SELECT t.monto::text cash,s.monto::text original FROM casino_transactions t JOIN casino_financial_source_records s ON s.transaction_id=t.id')).rows,[{cash:'1.01',original:'1.00500000000100000000'}]);
  assert.equal((await processImportedDay(c,payload,true)).inserted,0);
  assert.equal((await processImportedDay(c,payload,true)).originalsInserted,0);
  // Identical numeric/hash IDs on a different platform are not the same event.
  await c.query("INSERT INTO casino_transactions(platform,id_rec,source_id) VALUES('ganamos',$1,$2)",[row.id_rec,row.source_id]);
  assert.equal((await processImportedDay(c,payload,true)).inserted,0);
  await c.query("UPDATE casino_transactions SET monto=1 WHERE platform='argenbet'");
  await assert.rejects(processImportedDay(c,payload,true),/REPLAY_AMOUNT/);
  await c.query("UPDATE casino_transactions SET monto=1.01 WHERE platform='argenbet'");
  await c.query('UPDATE casino_financial_source_records SET monto=1.004');
  await assert.rejects(processImportedDay(c,payload,true),/ORIGINAL_REPLAY/);
  await c.query('UPDATE casino_financial_source_records SET monto=1.005000000001');
  const source={platform:'argenbet',async fetchWindow(agent,w){return w.name==='secondHalf'?[]:[row];}};
  const store={async getCursor(){return null},async heartbeat(){},async saveCursor(){await c.query("INSERT INTO test_cursor VALUES('2026-09-22')");throw Error('CURSOR_FAILURE')},async recordRange(){}};
  const args={platform:'argenbet',agent:'adminbtc',runId:'fixture',until:'2026-09-22',apply:true,assertActive(){}};
  await assert.rejects(processAgent(c,store,source,args),/CURSOR_FAILURE/);
  assert.equal((await c.query('SELECT count(*)::int n FROM test_cursor')).rows[0].n,0);
  store.saveCursor=async()=>c.query("INSERT INTO test_cursor VALUES('2026-09-22')");
  assert.equal((await processAgent(c,store,source,args)).inserted,0);
  other=new Client({...cfg,database:name});await other.connect();await other.query("SELECT pg_advisory_lock(7125,hashtext('casino_sync:argenbet'))");
  await assert.rejects(processImportedDay(c,payload,true),/WRITER_BUSY/);await other.end();other=null;
  await c.query("UPDATE casino_transactions SET source_id='changed' WHERE platform='argenbet'");
  await assert.rejects(processImportedDay(c,payload,true),/REPLAY_SOURCE/);
 }finally{if(other)await other.end();if(c)await c.end();await admin.query('DROP DATABASE IF EXISTS "'+name+'"');await admin.end();}
});
