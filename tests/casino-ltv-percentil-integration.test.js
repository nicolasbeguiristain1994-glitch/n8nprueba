const {Client}=require('pg')
const fs=require('fs')
const integration=process.env.CASINO_TEST_DATABASE_URL ? test : test.skip

// Regresión: PERCENT_RANK() devuelve double precision, y PostgreSQL no tiene
// round(double precision, integer) — solo round(numeric, integer). La
// migración 116 original (y 127, que reemplaza la misma función) llamaban
// ROUND(r.prank * 100, 2) sin cast, lo que revienta refresh_player_ltv() en
// runtime con "function round(double precision, integer) does not exist".
// Migración 127 corrige esto con ROUND((r.prank * 100)::numeric, 2). Este
// test extrae el CREATE OR REPLACE FUNCTION real de 127 (no una copia a
// mano) para que un futuro edit que reintroduzca el bug rompa el test.
integration('refresh_player_ltv() no falla por ROUND(double precision, integer) tras 127',async()=>{
  const schema='ltv_test_'+Date.now()
  const url=new URL(process.env.CASINO_TEST_DATABASE_URL)
  if (!['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('Local test database required')
  const c=new Client({connectionString:url.toString()});await c.connect()
  try {
    await c.query(`CREATE SCHEMA ${schema}; SET search_path=${schema},public`)
    await c.query(fs.readFileSync('db/migrations/025_casino_players.sql','utf8'))
    await c.query(`CREATE TABLE player_ltv (
      casino_player_id UUID PRIMARY KEY REFERENCES casino_players(id) ON DELETE CASCADE,
      ngr_total NUMERIC(18,2), arpu NUMERIC(18,2), dias_activo INTEGER,
      ltv_percentil NUMERIC(5,2),
      ltv_score SMALLINT NOT NULL DEFAULT 0 CHECK (ltv_score BETWEEN 0 AND 60),
      tier_ltv TEXT NOT NULL DEFAULT 'bajo' CHECK (tier_ltv IN
        ('super_vip','vip_alto','vip_medio','vip','medio','bajo')),
      calculado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      version INTEGER NOT NULL DEFAULT 1)`)

    const migration127=fs.readFileSync('db/migrations/127_casino_players_platform_identity.sql','utf8')
    const fnMatch=migration127.match(/CREATE OR REPLACE FUNCTION refresh_player_ltv[\s\S]*?\n\$\$;/)
    if (!fnMatch) throw new Error('No se encontró refresh_player_ltv en la migración 127')
    // Aislar también el search_path fijado dentro de SECURITY DEFINER.
    // Sin esto la función consultaría tablas reales de public durante el test.
    await c.query(fnMatch[0].replace('SET search_path = public, pg_catalog',
      `SET search_path = ${schema}, pg_catalog`))

    await c.query(`ALTER TABLE casino_players ADD COLUMN platform text`)
    const {rows:[p1]}=await c.query(
      `INSERT INTO casino_players (username, agente, total_cargas, cant_cargas, total_retiros, fecha_primera, fecha_ultima)
       VALUES ('jugador1','ofizeus',100000,3,20000,'2026-01-01','2026-06-01') RETURNING id`)
    await c.query(
      `INSERT INTO casino_players (username, agente, total_cargas, cant_cargas, total_retiros, fecha_primera, fecha_ultima)
       VALUES ('jugador2','ofizeus',50000,2,10000,'2026-01-01','2026-05-01')`)

    const {rows:[result]}=await c.query(`SELECT refresh_player_ltv() AS out`)
    expect(result.out.rows_processed).toBe(2)

    const {rows:[ltv1]}=await c.query(
      `SELECT ltv_percentil FROM player_ltv WHERE casino_player_id = $1`, [p1.id])
    expect(ltv1.ltv_percentil).not.toBeNull()
    expect(Number(ltv1.ltv_percentil)).toBeGreaterThanOrEqual(0)
    expect(Number(ltv1.ltv_percentil)).toBeLessThanOrEqual(100)
  } finally {
    await c.query(`DROP SCHEMA ${schema} CASCADE`)
    await c.end()
  }
})
