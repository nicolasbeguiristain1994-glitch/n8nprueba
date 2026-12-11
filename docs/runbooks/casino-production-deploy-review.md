# Evidencia real posterior — 2026-09-22

- Código de producción descargado por consola Railway a
  `.local-tools/production-runtime-review/` (sólo conectores/config/scripts, sin env).
- `src/casino-connectors/base/BaseCasinoConnector.js:264` del runtime confirma
  `ON CONFLICT (username_lower)`: aplicar 127 ahora rompería ese escritor.
- `src/casino-connectors/sync/maintenance.js` implementa `CASINO_SYNC_PAUSED`.
  Consulta real: pausa activa (`true`), cero cursores y cero corridas registradas.
  No se alteró la pausa ni se aplicaron 127/128 a producción.
- Pipeline vigente sólo Zeus/Bet30. La integración debe conservar su runner,
  cursores, locks y mantenimiento, o migrarlos coordinadamente con sus lectores.
- Argenbet septiembre cargado por transferencia insert-only independiente:
  3.931 nuevos, total 35.619; comparación de todos los campos por source_id
  sin diferencias. Ganamos conserva 22.852 movimientos, incluidos 13 ajenos
  al lote local. Comprobado que no quedan transacciones transfer_stage abiertas.
- WF-030 guardado sin publicar en n8n: `ZORwqXOgxJW7udRe`, 04:00 Argentina.
  No se ejecutó. Faltan secreto cron, runtime compatible y cobertura Ganamos.
- La revisión automática rechazó delegar a Claude la fuente privada descargada.
  Se revisó localmente sin enviarla a ese servicio.

El informe anterior se conserva abajo como auditoría previa; sus afirmaciones de
que el runtime no puede leerse quedaron superadas por la descarga indicada arriba.

---

# Revisión de despliegue a producción — sync multi-plataforma (127/128)

Auditoría de solo lectura sobre el checkout local de `wip/traspaso`
(2026-09-22). No se conectó a ninguna base, no se llamó a ninguna API externa,
no se leyeron `.env` ni secretos, y no se aplicó ni ejecutó nada. Los números
de producción (56.242 `casino_players`, 2.425.583 `casino_transactions`, y el
desglose por agente) son los que aportó el dueño de la base; no se
verificaron contra una conexión real.

> Corrección del coordinador: las 31.688 filas Argenbet, 22.852 Ganamos y
> 42.328 Imperio ya tienen plataforma asignada en producción. No forman parte
> de las 2.425.583 filas NULL y la migración 127 no las desclasifica. La tabla
> y estimación de §2.2 que las incluyen como pendientes son incorrectas; el
> pendiente principal confirmado es bigwin (657.825) más agentes legacy sin
> mapeo. Los números proceden de consultas reales de Codex, no de una estimación
> del usuario. El runtime puede leerse por la consola y está pendiente extraerlo.

## 1. Hallazgo bloqueante: el runtime de producción no está en este repositorio

Se buscó en todo el historial de Git (`main`, `wip/traspaso`,
`fix/audit-hardening-round-2`, y `git log --all`) cualquier rastro de
`src/casino-connectors/sync/runner.js`, `casino_sync_runs`,
`casino_sync_cursors` o `agent_ranges`. **No existe ninguno.** El único
runner de sync que existe en este repo es
`scripts/sync-casino-players-live.js` + `scripts/lib/casino-sync-orchestrator.js`
(fase 4, código nuevo de esta rama), y la única tabla de historial que este
código escribe es `casino_sync_attempts` (migración 128 — nombre elegido
*a propósito* distinto de `casino_sync_runs` para no chocar con la tabla real
de producción, ver cabecera de esa migración).

Conclusión: lo que hoy corre en producción (`sync-casino-players-live.js`
dependiendo de `runner.js`, con `casino_sync_runs`/`cursors`/`agent_ranges`)
es una base de código **distinta**, que vive fuera de este checkout — otra
rama no fusionada en ningún remoto visible aquí, otro repo, o cambios hechos
directamente en el servidor. Antes de planear cualquier despliegue hay que
**localizar esa fuente real** (Railway build logs, el commit SHA que el
servicio tiene desplegado, o donde sea que viva) y diferenciarla contra
`wip/traspaso`. Sin eso, cualquier plan de "reemplazar" ese runtime por el de
esta rama es una apuesta a ciegas: no sabemos qué more hace ese código con
`casino_sync_runs`/`cursors`/`agent_ranges`, si algo más los lee (dashboards,
alertas, otro cron), ni si tiene su propia lógica de identidad de jugador.

## 2. Riesgo real y directo de aplicar 127 a producción

### 2.1 Rompe upserts que usan el índice único global (bloqueante)

Antes de 127, `casino_players.username_lower` es `UNIQUE` global (migración
025). Cualquier código que haga `INSERT ... ON CONFLICT (username_lower)
DO UPDATE` deja de tener un constraint que matchee ese `ON CONFLICT` en el
instante en que 127 reemplaza ese índice por el compuesto
`(platform, username_lower)` — Postgres devuelve el error duro
`there is no unique or exclusion constraint matching the ON CONFLICT
specification`, no un comportamiento raro silencioso.

En este repo, el único consumidor de ese patrón (`scripts/cargar-casino-players.js`)
ya está marcado obsoleto y sale con `exit 1` antes de tocar la base — no es un
riesgo aquí. **El riesgo real es el runtime de producción del punto 1, que no
podemos leer.** Si ese `runner.js` (o cualquier otro script que corra en el
servidor) hace upsert por `username_lower` a solas, aplicar 127 sin haber
migrado ese código en el mismo despliegue rompe la sincronización de
Zeus/Bet30 en producción de inmediato, en caliente, en el próximo ciclo de
escritura — no en el próximo deploy.

**No aplicar 127 sin antes leer el código fuente real que corre en
producción y confirmar (grep, no memoria) cada `ON CONFLICT` que toque
`casino_players`.**

### 2.2 Volumen de filas que quedan sin platform tras el backfill

El backfill de 127 solo resuelve agentes **no ambiguos**, tomados de listas
fijas copiadas de `frontend/lib/casino-agents.ts`:

- → `zeus`: `ofizeus, betcoin, royal, farabet, lasvegas`
- → `bet30`: `btcuno, btcdos, zeus, zeusroyal`
- → `ganamos`: `admbigwin, amdfarabet, adminimperio`

Contra los números aportados:

| agente | tx aproximadas | resuelve a | queda NULL? |
|---|---:|---|---|
| betcoin | 404.042 | zeus | no |
| ofizeus | 651.101 | zeus | no |
| royal | 356.838 | zeus | no |
| farabet | 150.024 | zeus | no |
| btcuno | 61.474 | bet30 | no |
| btcdos | 21.778 | bet30 | no |
| zeus | 76.817 | bet30 | no |
| zeusroyal | 44.702 | bet30 | no |
| **bigwin** | **657.825** | — | **sí, a propósito** (agente de zeus **y** bet30 en `platforms.config.json`; ambiguo por diseño, la migración lo reporta por `RAISE NOTICE` para resolución manual) |
| argenbet (agregado) | 31.688 | — | **sí** — argenbet no tiene lista de backfill en 127 (fase 2 es API-first, no legacy); esas filas necesitan revisión aparte, no están cubiertas por el `RAISE NOTICE` de esta migración salvo como "agente no mapeado" genérico |
| ganamos (agregado) | 22.852 | — | depende — solo los 3 agentes listados arriba resuelven; el resto de ese agregado queda NULL |
| **imperio** (bajo zeus) | **32.899** | — | **sí, y no es ambiguo, es simplemente el ausente**: `imperio` no aparece en NINGUNA de las tres listas de arriba (no es lo mismo que `adminimperio`, que sí resuelve a ganamos). No se reporta como "colisión conocida" como `bigwin` — el `RAISE NOTICE` lo mostrará agrupado como agente no mapeado, pero conviene que el dueño lo tenga previsto antes de correr la migración, no descubrirlo en el log. |
| **imperio** (bajo bet30) | **9.429** | — | mismo caso — `imperio` tampoco está en la lista de bet30 |

Sumando lo que **no** se resuelve automáticamente: del orden de
**730.000+ transacciones** (bigwin 657.825 + imperio 42.328 + argenbet 31.688
+ el resto de ganamos no listado) y una porción no cuantificada de los 56.242
`casino_players` quedan con `platform = NULL` después de correr 127. Esto no
es un bug de la migración — está documentado y es intencional (R6: "no
adivinar") — pero es una cantidad de datos huérfanos mucho mayor a lo que un
`RAISE NOTICE` en un log de migración suele comunicar bien a quien la corre.
Antes de aplicar en producción, correr el `SELECT` de diagnóstico de 127
(agrupado por agente) **contra una copia/réplica**, no contra producción en
caliente, para tener la lista completa y decidir qué hacer con `imperio`
específicamente (no está en ninguna lista de sync activo — confirmar si es
un agente real que debería agregarse a `platforms.config.json` o si es
puramente legado).

### 2.3 Índices nuevos y bloqueo de tabla

127 hace `ALTER COLUMN TYPE` sobre `total_cargas`/`total_retiros` (56.242
filas — trivial), dos `DROP VIEW`/`CREATE VIEW`, y dos `CREATE UNIQUE INDEX`
sin `CONCURRENTLY` (no puede llevar `CONCURRENTLY` dentro de la misma
transacción `BEGIN/COMMIT` que ya usa la migración). Sobre 56.242 filas de
`casino_players` esto es rápido, pero el `UPDATE` de backfill de
`casino_transactions` (2.425.583 filas, con dos subconsultas
`NOT EXISTS` por fila) es el paso costoso — con `SET LOCAL statement_timeout
= '10min'` ya declarado. **No hay evidencia de cuánto tarda ese `UPDATE`
contra un volumen real de 2.4M filas** (nunca se ejecutó contra un dataset de
ese tamaño, solo contra bases de desarrollo vacías/pequeñas, ver
`casino-api-sync-handoff.md`). Si el `UPDATE` no termina en 10 minutos, la
migración entera hace `ROLLBACK` (no deja nada a medio aplicar, que es lo
correcto), pero eso significa que el plan de despliegue debe prever ese
escenario y no asumir que 127 es rápida solo porque lo fue en local.

## 3. ¿Es viable un daily Ganamos/Argenbet independiente sin aplicar 127?

Sí, es viable, pero con matices reales, no gratis:

- **Ganamos y Argenbet no tienen datos legacy en `casino_players`/
  `casino_transactions` bajo el esquema viejo** (los conectores son código
  nuevo de fase 2/3 de esta rama; antes de esto solo entraban por el
  importador de Excel, migración 126, que ya escribe `platform` y `source_id`
  desde el día uno). Es decir: para Ganamos/Argenbet el problema de "identidad
  ambigua sin platform" que motiva 127 **no aplica retroactivamente** — sus
  filas ya nacen con `platform` poblado vía el importador o (si se despliega
  el conector) vía `BaseCasinoConnector`.
- El bloqueante real para correr Ganamos/Argenbet en vivo **sin** 127 es que
  `BaseCasinoConnector.recomputePlayers()` (el `INSERT ... ON CONFLICT
  (platform, username_lower)`) necesita que **el índice compuesto exista** —
  y ese índice lo crea 127, no 126. Sin 127, ese `INSERT` falla con el mismo
  error de "no existe constraint que matchee" pero en la dirección inversa
  (pide un compuesto que aún no está creado).
- **Camino real sin tocar el índice único legacy de `casino_players`:**
  crear *solo* el índice único compuesto `idx_casino_players_platform_username`
  (y el parcial `..._null_platform_username`) como una migración angosta,
  aparte de 127, sin las partes que sí tocan producción en caliente (el
  `ALTER COLUMN TYPE`, el backfill masivo de 2.4M filas, y el `DROP/CREATE
  VIEW` de `casino_segmentation_players`/`casino_contact_account_links`, que
  son las partes costosas y las que dependen de vistas ajenas). Ganamos y
  Argenbet, al ser 100% filas nuevas con `platform` ya poblado desde el
  conector, **nunca tocan una fila legacy con `username_lower` NULL de
  platform** — así que ese índice compuesto puede coexistir con el índice
  único legacy sobre `username_lower` **siempre que ese índice legacy siga
  activo solo para filas `platform IS NULL`**, que es exactamente lo que
  hace el índice parcial `idx_casino_players_null_platform_username` de 127.
  En la práctica esto significa: **sí es posible extraer del archivo 127 los
  dos `CREATE UNIQUE INDEX` (sección 4) como migración independiente,
  desplegarla antes que el resto**, y arrancar Ganamos/Argenbet en vivo sin
  tocar el `ALTER COLUMN TYPE` ni el backfill de 2.4M filas todavía. Eso deja
  Zeus/Bet30 corriendo exactamente como hoy (siguen escribiendo bajo el
  índice legacy si su código de producción no cambia) mientras Ganamos/
  Argenbet arrancan bajo el nuevo esquema — **pero solo si el `runner.js` de
  producción (punto 1) no también hace upsert sobre `username_lower` global
  para esas dos plataformas**, cosa que no se puede confirmar sin leer ese
  código.
- La vía `source_id`/vista 126 que se menciona en la consulta ya está resuelta
  en la migración 126: `casino_segmentation_players` agrega por
  `(platform, username)` sobre `casino_transactions` (no sobre
  `casino_players`) desde antes de 127 — 127 solo la extiende para dejar de
  filtrar por `source_id IS NOT NULL` (ver comentario "riesgo real" en la
  cabecera de la sección 5 de 127). Si se pospone 127, la vista sigue
  funcionando con su comportamiento actual (`imported` = solo lo cargado por
  Excel), y Ganamos/Argenbet en vivo simplemente no aparecerían ahí hasta
  que la vista se actualice — un delta acotado y conocido, no una rotura.

**Conclusión de esta sección:** sí es razonable separar el índice compuesto
(paso barato, aislado) del resto de 127 (paso caro, con backfill masivo) para
destrabar Ganamos/Argenbet antes. Pero eso es trabajo de migración nuevo, no
hecho todavía — 127 hoy es un solo archivo atómico que hace las dos cosas
juntas.

## 4. Ganamos, 6 agentes, y el timeout de 9 minutos — riesgo de starvation

`scripts/pipeline-diario.js` corre las 4 plataformas **secuencialmente, en un
solo proceso** (`zeus → bet30 → ganamos → argenbet`, orden de
`platforms.config.json`), y `/api/cron/casino-sync` mata ese proceso entero
con `SIGTERM` a los 9 minutos (`CHILD_TIMEOUT_MS`, deliberadamente por debajo
del timeout de 10 min del nodo HTTP de n8n en WF-030).

Puntos concretos de riesgo, ya visibles en el código, no hipotéticos:

- **Un chunk de Ganamos es la ventana COMPLETA de catch-up, no día por día
  a nivel de bookkeeping.** `_runAutoAgents()` arma para Ganamos
  `chunks = [{desde: range.desde, hasta: range.hasta}]` — un solo elemento
  cubriendo todo el rango a recuperar — y `GanamosConnector.fetchTransactions()`
  internamente pagina día por día pero **acumula todo en memoria y no llama
  `insertTransactions()` hasta terminar el rango entero**. Si el proceso es
  matado a mitad de ese fetch (por el timeout de 9 min, compartido con las
  otras 3 plataformas), **no se commitea nada de lo ya descargado** para ese
  agente — ni siquiera los días que sí se bajaron completos.
- **Orden secuencial + presupuesto compartido = Argenbet puede quedarse sin
  correr.** Si Ganamos consume la mayor parte del presupuesto de 9 minutos
  (6 agentes, cada uno con su propio login/cookie, `maxPages=200` páginas de
  500 por día, más `AGENT_POLITENESS_DELAY_MS=400ms` entre agentes), Argenbet
  —el último de la lista— puede no llegar a ejecutarse en absoluto en ese
  ciclo. Esto se repetiría cada 15 minutos mientras Ganamos siga necesitando
  más de lo que le queda de presupuesto, sin que el resumen lo señale como
  "Argenbet nunca corrió" de forma distinta a "Argenbet corrió y no tenía
  nada nuevo" — ambos casos hoy producen la misma ausencia de entrada de
  Argenbet en el summary de esa corrida (el `for` de `runAllPlatformSyncs`
  simplemente no llega a esa iteración).
- **Sin catch-up pendiente, esto no es un problema:** el caso normal
  (`gapDays <= 0`, agente ya al día) resuelve a `{desde: today, hasta:
  today}`, una sola ventana de 24h por agente — rápido. El riesgo se activa
  específicamente después de una caída, un despliegue con downtime, o el
  primer arranque en vivo de Ganamos (bootstrap = "solo hoy", no hay carga
  histórica automática) seguido de cualquier interrupción real del cron.
- **La recuperación entre ciclos existe pero no está acotada en el tiempo:**
  `_earliestUnresolvedFailureDesde` sí permite que un ciclo siguiente retome
  desde el punto no resuelto — pero si cada ciclo repite el mismo patrón
  (empieza el catch-up completo, es matado antes de terminar, nada se
  commitea), el agente puede quedar sin avanzar ciclo tras ciclo mientras el
  gap siga siendo mayor a lo que entra en el presupuesto restante después de
  Zeus/Bet30.

**Esto no se puede descartar con lectura de código solamente — es exactamente
el escenario que la consulta pide revisar ("completitud/fallos/timeout9min
Ganamos 6agentes") y no hay evidencia de que se haya probado con un gap
multi-día real.** El runbook de fase 4 confirma que no se corrió ninguna
sincronización real todavía (`casino-api-sync-handoff.md`, sección "Qué
falta").

**Mitigación recomendada antes de activar el cron en producción** (no
implementada en esta auditoría, solo la señalo): partir el chunk de Ganamos
por agente en unidades más chicas (p.ej. commitear por día, no por rango
completo) para que un kill a mitad de camino conserve el progreso ya hecho, y/o
mover Ganamos al final del orden de plataformas, y/o correr las 4 plataformas
en paralelo (el código ya lo permite — el comentario de `pipeline-diario.js`
dice explícitamente que las plataformas no comparten lock entre sí y podrían
correr concurrentes, se dejó secuencial "por simplicidad") para que un
catch-up largo de Ganamos no le quite presupuesto a Argenbet.

## 5. Orden de despliegue recomendado

1. **Localizar y leer el código real que corre en producción hoy**
   (`runner.js`, `casino_sync_runs`, `cursors`, `agent_ranges`) — sin esto,
   ningún paso siguiente es seguro. Confirmar en particular si algo ahí hace
   `ON CONFLICT (username_lower)` sobre `casino_players`.
2. Confirmar contra una **réplica o copia de producción** (no en caliente):
   - Que 126 ya está aplicada (127 depende de sus columnas/vistas).
   - El resultado completo del `RAISE NOTICE` de 127 (platform NULL por
     agente) — en particular cuantificar `imperio` y el resto de Argenbet/
     Ganamos no cubierto por las listas fijas.
   - El tiempo real que tarda el `UPDATE` de backfill de `casino_transactions`
     sobre un volumen comparable a los 2.425.583 registros reales (hoy no
     hay evidencia de esto, solo pruebas en bases vacías/chicas).
3. Migrar (o confirmar que ya no existe) cualquier upsert por
   `username_lower` global en el código de producción real del punto 1 —
   este paso debe ir **en el mismo despliegue** que 127, nunca antes ni
   mucho después.
4. Aplicar 127 en una ventana de mantenimiento (por el volumen del backfill
   y el `DROP/CREATE VIEW`), con el `RAISE NOTICE` capturado y revisado antes
   de seguir.
5. Aplicar 128 (`casino_sync_attempts`) — no toca `casino_sync_runs` de
   producción, coexiste sin romper nada existente; es seguro aplicarla
   independientemente del resto si se quiere tener la bitácora nueva antes.
6. Desplegar el código de esta rama (conectores + orquestador) **solo
   después** de 1-4, nunca antes (el `INSERT ... ON CONFLICT (platform,
   username_lower)` de `BaseCasinoConnector` fallaría duro contra un índice
   que todavía no existe).
7. Activar el workflow n8n (WF-030) al final, apuntando a
   `/api/cron/casino-sync`, y **antes** revisar/mitigar el punto 4 de este
   informe (starvation por el timeout de 9 min) — al menos con un primer
   ciclo manual controlado (botón del dashboard, una plataforma a la vez,
   agente por agente) antes de dejarlo en automático cada 15 minutos.
8. Desactivar cualquier disparador externo equivalente que hoy alimente el
   runtime viejo (`runner.js`), una vez confirmado que el nuevo lo reemplaza
   — este repo no puede confirmar por sí solo que no queda un cron duplicado
   corriendo ambos sistemas a la vez.

## 6. Evidencia que falta (no inventada, pendiente del dueño)

- Fuente y ubicación exacta del runtime real de producción (punto 1).
- Confirmación de si ese runtime hace `ON CONFLICT (username_lower)` en
  algún punto.
- Resultado del `RAISE NOTICE` de 127 contra un volumen real o una réplica
  fiel (no una base de desarrollo vacía).
- Tiempo de ejecución real del backfill de 127 contra ~2.4M filas.
- Si `imperio` es un agente real activo hoy en producción bajo zeus/bet30 (y
  si debería agregarse a `platforms.config.json`) o es puramente legado.
- Una corrida real de Ganamos con un gap multi-día simulando una caída, para
  medir cuánto tarda 1 agente y proyectar el riesgo de starvation del punto 4
  con datos reales en vez de sólo lectura de código.
- Confirmación de si `casino_sync_runs`/`cursors`/`agent_ranges` de
  producción son consumidos por algo más (otro dashboard, alertas) que
  quedaría ciego si se reemplaza ese runtime sin más.

---

Este documento es una revisión de riesgos, no un plan de implementación. No
se modificó código ni configuración como parte de esta auditoría.
