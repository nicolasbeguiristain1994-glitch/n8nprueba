# Estado vigente — carga diaria Zeus/Bet30 activada

**Zeus y Bet30 ya tienen cron nativo en Railway para las 04:00 de Argentina.**
El código está en `services/casino-exact-daily/`; incluye seis agentes por
plataforma, autenticación renovable, importes exactos y cursores de días cerrados.
El despliegue de activación es `0e472674-8c3c-4103-a9e3-fbdb801988af`.
El preview y dos ejecuciones con persistencia aprobaron los 12 agentes desde
Railway, con cero errores y cero duplicados al repetir el día 22. La auditoría
SQL confirmó los estados, 24 rangos completos y el cierre de conexiones.
Los 12 cursores nuevos cubren el 22/09/2026. No se certifica historia anterior.

La pausa `CASINO_SYNC_PAUSED=true` conserva bloqueado el pipeline antiguo; el
nuevo proceso se habilita por `CASINO_EXACT_DAILY_ENABLED=1` y modo `apply`.
El worker ya no es un servidor HTTP. El workflow anterior de n8n sigue inactivo.
**Ganamos y Argenbet no se activaron**: persisten sus bloqueos documentados.
La conversión decimal y la carga manual Zeus/Bet30 del 23 ya se completaron.

Evidencia y operación: [activación diaria](zeus-bet30-daily-2026-09-23.md) y
[carga manual exacta](zeus-bet30-update-2026-09-23.md).

---

# Checkpoint histórico anterior — 2026-09-23

**La automatización diaria sigue inactiva y el worker está pausado.** El
despliegue de configuración `102fffd3-de07-4d71-a40b-79b9694add11` terminó
**SUCCESS**; el chequeo autenticado `/api/cron/casino-sync/check` confirmó HTTP
200, `ok:true`, `checkOnly:true`, **`paused:true`**. El panel también conserva
su pausa y n8n permanece sin publicar/activar. El canary del servidor falló con
HTTP 502 y cero movimientos fetched/inserted. Después, una ejecución manual
desde la Mac cargó **155 movimientos Argenbet en producción**, con auditoría
SQL independiente aprobada; el timeout desde Railway persiste. **Ganamos BTC ya agregó 62 movimientos nuevos**
mediante Opera; las otras cinco cuentas siguen pendientes de esta actualización. La atribución de plataforma de **4.026 filas legacy**
ya confirmó **COMMIT y exit 0**, sin cambios en otros campos, y su **auditoría
independiente pasó**. Son etiquetas de movimientos existentes, no nuevas
transacciones. Además del acceso a proveedores, bloquean la activación dos defectos
legacy: `Math.round` pierde centavos y el cursor puede avanzar con
`coverage:'limited'`. La atribución de plataforma no corrige ninguno de ellos.
Los apartados del 22 de septiembre se conservan abajo como historia.

- Servicio Railway `casino-daily-sync`, ID
  `56151abf-b88c-42bd-9a50-c9e63e077eb4`, desplegado como servicio Node independiente
  del panel. Despliegue actual de configuración
  `102fffd3-de07-4d71-a40b-79b9694add11`: **SUCCESS**, con pausa activa y sin
  cambio de código. El despliegue de código anterior
  `2260d593-931e-4fad-9303-86b8807416d9` también terminó **SUCCESS**. Healthcheck `/healthz` y
  start command `node server.cjs` están configurados mediante API de Railway;
  no hay `railway.toml` activo. La suite actual tiene **131 pruebas locales
  aprobadas**: 42 bridge, 52 errores de proveedor, 14 pipeline y 23 worker. El Dockerfile exige ejecutar
  esa suite en un `RUN` con Node **20.20.2** antes de producir la imagen final.
  Otras **14 pruebas SQL** pasaron contra PostgreSQL local sobre el hash anterior
  del bridge; se conserva ese informe. La corrección posterior de errores no
  cambia SQL ni hooks y se validó offline. No equivale a un canary productivo
  exitoso. El build confirmó **131 tests, 131 pass, 0 fail** en Node 20.20.2.
  Imagen confirmada del despliegue de código `2260d593…`:
  `sha256:429b02d1dc7029600aa3a57368c9408c0c19bda1dba971baad13226377474199`.
  El digest `sha256:da38b43fc4f688ec873f87c7d62b0551f9eb9148a85a8f910721ac3a69b6903e`
  corresponde al despliegue anterior `b943699f…`.
- Desde `whatsapp-panel`, sobre red privada, se comprobaron **health HTTP 200**,
  **POST sin secreto HTTP 401** y **POST autenticado con pausa HTTP 503**. El
  health indica liveness; no acredita acceso a los casinos ni una carga exitosa.
  Endpoint del worker:
  `http://casino-daily-sync.railway.internal:8080/api/cron/casino-sync`.
  El panel productivo no tiene compilada esa ruta de cron. Sí se confirmó
  `/api/contacts/recompute-priorities` en su manifiesto de rutas.
- Desde **n8n**, `POST /api/cron/casino-sync/check` respondió **HTTP 200** con
  `ok:true`, `checkOnly:true`, `paused:false` a las **2026-09-23T11:28:11Z**.
  Comprueba el secreto compartido y la configuración local del destino; no abre
  DB, toma locks ni ejecuta sync. Es evidencia histórica: después del despliegue
  de configuración `102fffd3…`, el mismo chequeo autenticado confirmó **HTTP
  200, `ok:true`, `checkOnly:true`, `paused:true`**. Ninguno prueba una carga.
- **Canary real ejecutado, fallido:** terminó a las **11:29:38 UTC**, duración
  **60.811 ms**, HTTP **502**, `PIPELINE_FAILED`. Las cuatro plataformas
  reportaron **cero movimientos fetched/inserted**. Zeus **5/5** y Bet30 **5/5**
  agentes fallaron por `LEGACY_UNCLASSIFIED` desde el 1 de septiembre. Ganamos
  **6/6** falló por `UNKNOWN`, sin clasificación específica en el describer
  legacy; Argenbet falló con `UNKNOWN` en el login inicial, antes de contar
  agentes. Estos son los códigos del canary original, anterior a la corrección
  de propagación de errores. No se tocaron las fuentes CSV por esta prueba.
- **Diagnóstico posterior de acceso:** Ganamos adminfara devolvió login HTTP
  200 JSON, `/api/user/check` HTTP 200 JSON e historial HTTP 200 **no JSON**.
  No se inspeccionó el cuerpo en ese sondeo: no atribuir esa respuesta específica
  a un sistema de protección concreto. Argenbet signin falló por
  `UND_ERR_CONNECT_TIMEOUT` tanto en el worker como en el panel existente.
  Un HEAD con HTTPS nativo/IPv4 respondió 200 una vez, pero HEAD con fetch agotó
  el tiempo y POST con HTTPS nativo/IPv4 terminó en `ETIMEOUT` a los 15 s.
  Desactivar la selección automática de familia en un hijo tampoco resolvió
  el acceso. No hay solución de transporte confirmada desde Railway ni evidencia
  de rechazo de credenciales. Persisten los bloqueos de ambos proveedores en
  ese entorno; la ejecución manual Argenbet desde Mac sí funcionó después.
- El despliegue `2260d593…` incorpora códigos estáticos `PROVIDER_*` seguros.
  El describer legacy conserva `error_code=INVALID_RESPONSE` y un marcador fijo
  en `error_message`, sin texto externo, cuerpo, credenciales ni usernames.
  HTML detiene el acceso; JSON 401 conserva un único refresh. La corrección
  permite distinguir errores; no acredita acceso ni carga. El último canary
  completo sigue con **4 plataformas fallidas y 0 fetched/inserted**.
- El sondeo posterior con el código nuevo confirmó en producción Argenbet
  `INVALID_RESPONSE` con `[PROVIDER_TIMEOUT]` y Ganamos `INVALID_RESPONSE` con
  `[PROVIDER_NON_JSON_RESPONSE]`. Evidencia agregada segura del worker:
  `/app/provider-diagnostics-confirmed.json`. El sondeo Ganamos nuevo usó sólo
  adminfara; no equivale a repetir el canary completo de seis agentes.
- **Carga manual Argenbet confirmada desde Mac a DB productiva:** se ejecutó el
  conector exacto del worker con Node 24 local y credenciales de Railway CLI
  mantenidas en memoria de proceso. Corrida
  `66f838e7-524b-45b6-bdf9-eb88a1e93bef`: `success`, exit 0, **3/3 agentes**,
  **9/9 rangos**, **363 fetched**, **155 inserted**, 0 sin ID y 0 jugadores
  recalculados. Reporte privado:
  `.local-tools/casino-daily-release/argenbet-production-manual-sync-20260923.json`.
  No ejecutó segmentación, recálculo de prioridades ni envíos. Esta ejecución
  manual no cambia el resultado del canary del servidor ni activa n8n.
- **Auditoría SQL independiente desde `whatsapp-panel`:** Argenbet quedó en
  **35.774 movimientos** (35.619 previos + 155), fecha máxima 2026-09-23;
  Ganamos estaba en **38.994** en esa auditoría previa, fecha máxima 2026-09-22. Nuevas Argenbet por agente:
  BTC **38** (22 del día 22 + 16 del 23), Royal **54** (47 + 7), Zeus **63**
  (52 + 11). El replay del día 21 insertó cero. Los tres cursores cubren
  **2026-09-21 a 2026-09-22**; el día 23 sigue abierto y no avanzó la cobertura
  cerrada. Evidencia: `/app/argenbet-post-load-audit-20260923.json` en el panel.
- **Actualización Ganamos BTC 22–23 confirmada:** Opera descargó 112 filas a
  las 14:33:22 UTC: 77 del filtro22 y35 del filtro23. El validador exacto aprobó
  112 movimientos de jugadores, cero exclusiones y duplicados. El preview
  productivo terminó en rollback: 50 existentes y62 nuevos. El COMMIT posterior
  confirmó62 inserciones y total Ganamos **39.056**. Verificación independiente
  sólo lectura aprobada a las **14:48:45 UTC**: 112 filas, los10campos exactos,
  cero duplicados, faltantes o diferencias en cuatro grupos día/tipo.
  Fuente/preparación SHA: `5c099652d029555a920bf480eeddc070bade885a7b91522adec5e40a3401f6f0`
  para el array preparado; evidencia `.local-tools/ganamos-adminbtc-update-20260923-*`.
  Día23 abierto, mes parcial, zona horaria de filtros upstream no certificada;
  esta carga no avanzó cursores ni recalculó jugadores/segmentos/prioridades.
  Las otras5cuentas aún no tienen la actualización22–23. La lectura completa
  del archivo de contraseñas en el navegador fue rechazada por la revisión
  automática; el usuario confirmó el uso exclusivo de los campos Ganamos, pero
  abrir DevTools en ese archivo volvió a ser rechazado. Se cerró el archivo y
  quedó solicitado que el usuario inicie adminzeus en Opera para continuar.
  El sondeo ordinario adminfara desde Mac (14:50UTC), con contraseña sólo en
  memoria, confirmó login/identidad200JSON e historial200HTML; cero DB/reintentos.
  Exportador, validador e importador siguen documentados en
  `.local-tools/ganamos-update-20260923-README.md`.
- **Preview de atribución aprobado:** el módulo separado
  `attribute-legacy-platform-preview.cjs`, SHA-256
  `c439f172d6410db48b9b6563163029b0f71a1122b3e95243b25f2eaeffd8f790`, pasó
  a las **2026-09-23T12:57:57Z** con **10/10 agentes y particiones**, **4.026
  candidatos**: **4.011 exactos y 15 con redondeo legacy corroborado**, Zeus
  **3.576** y Bet30 **450**, cero bloqueantes. Los diez IDs de bonos Bet30
  excluidos se consultaron globalmente y ninguno existe en DB. Evidence SHA:
  `b409ac1fbf516d482f396dcb86c32664b2325703949edee4891c9b55fa57d257`.
  El alcance preparado cambia exclusivamente `platform`; no corrige montos,
  ingresa nuevas filas ni establece cobertura. El resultado no reemplaza la
  historia del preview estricto.
- **Atribución aplicada con COMMIT confirmado:** después de una prueba SQL real
  con rollback y exit 0, la aplicación terminó con **exit 0**, COMMIT reconocido,
  **4.026 filas cambiadas y verificadas**, **0 cambios en otros campos**.
  Operation ID: `94a5da67-132a-45a4-8c6d-82fe14951ea2`. Cambió exclusivamente
  `platform`: Zeus 3.576 y Bet30 450; conserva 4.011 coincidencias exactas y
  15 con redondeo legacy como categorías distintas. Se registraron 91 diferencias
  de creador y 69 IDs fuente ausentes de DB; esas filas fuente ausentes no se
  insertaron. Backup privado:
  `public.casino_legacy_platform_backup_20260923`. Usa el evidence SHA anterior.
  Reportes agregados: `.local-tools/casino-daily-release/legacy-platform-attribution-rollback-20260923.json`
  y `.local-tools/casino-daily-release/legacy-platform-attribution-applied-20260923.json`.
  No corrige la pérdida histórica de centavos, no agrega transacciones ni
  avanza cursores. La pausa y los bloqueantes de carga diaria se mantienen.
- **Auditoría independiente posterior aprobada:** exit 0, comprobada a las
  **2026-09-23T13:07:18.291Z**. Verificó **4.026 filas** (Zeus 3.576, Bet30
  450), plataforma atribuida fila a fila, **cero cambios en otras columnas**,
  unicidad global de IDs, metadata del backup y protección RLS sin privilegios
  para PUBLIC, anon ni authenticated. Evidencia agregada:
  `.local-tools/casino-daily-release/legacy-platform-attribution-audit-20260923.json`.
  Fue una comprobación SQL de sólo lectura, distinta de las verificaciones del
  writer. Confirma la atribución aplicada; no representa una carga nueva ni
  certifica cobertura del runner o precisión histórica de importes.
- **Preview legacy corregido, sólo lectura:** el primer intento reportó
  0 fetched y 10 errores porque interpretaba `total` como contador de filas.
  Ese campo puede ser negativo en Zeus; no es cardinalidad. El comprobador
  omite únicamente ese campo del guard de conteos y exige por cada agente que
  la respuesta diaria coincida con dos mitades ART disjuntas: IDs únicos,
  timestamps dentro de ventana y seis campos fuente exactamente iguales.
  Conserva contadores explícitos, flags de paginación, límites y guardas de
  centavos/identidad. Es evidencia operacional, no garantía documental del
  proveedor. El helper privado pasó **42 pruebas locales**, sintaxis y revisión
  independiente del orden de exclusión de indirectos; no cambió el runtime.
  La revisión automática rechazó persistir un fixture fuente raw por datos
  personales innecesarios. Se resolvió con análisis en memoria y salida sólo de
  conteos/códigos, sin solicitud de aprobación pendiente ni cambios de datos.
- **Replay estricto histórico, 2026-09-23T12:29:07Z:** **10/10 agentes** y
  **10/10 pruebas de particiones** pasaron, **4.112 filas recibidas**, **6
  indirectos excluidos**, snapshot de **4.026 filas legacy**. Detectó **3.920
  coincidencias estrictas** (Zeus 3.562, Bet30 358), **15 diferencias de importe**
  y **2 agentes Bet30 con discrepancia de creador en movimientos directos**.
  Estos bloqueaban ese preview estricto. Los **91 LEGACY_ORIGIN_MISSING**
  representan evidencia no disponible para comparación: el normalizador se
  detiene ante la primera contradicción de cada agente; no prueban ausencia en
  la API. Hubo **69 IDs fuente sin fila DB**. Salida 2,
  `platformOnlyReviewPossible:false`, sin escrituras, cursores ni proof fuente.
  Sólo se guardó el resumen agregado privado
  `.local-tools/casino-daily-release/legacy-day-preview-final-summary-20260923.json`.
- Diagnóstico acotado previo: Bet30 recuperó DNS y respondió HTTP 200 en una
  lectura. Zeus tenía **4 discrepancias de creador, todas indirectas y ninguna
  directa**; se corrigió sólo el orden de exclusión, conservando creator exacto
  para movimientos directos y detección de IDs cruzados incluso en indirectos.
  Las **14 diferencias de importe observadas en el primer preview** coincidían
  exactamente con `DB = Math.round(abs(source))`, también con half-up exacto
  calculado en centavos. El replay de las 12:29 detectó **15**: en ese momento
  no se había comprobado la diferencia adicional. El preview separado posterior
  corroboró las 15 como categoría de redondeo legacy; conserva la diferencia de
  importes y no la presenta como coincidencia exacta. No se modificaron importes
  ni plataformas en esos previews.
- Auditoría SQL independiente del mismo alcance legacy (día 1 y agentes de
  Zeus/Bet30 configurados): **4.026 filas**, cero timestamps faltantes, cero IDs
  faltantes y cero `source_id` existentes. Todas tienen importes enteros; esto
  no prueba que coincidan con los centavos de la fuente. Consulta `READ ONLY`
  finalizada con rollback, sin cambios de registros.
- El worker tiene **14 variables de credenciales Ganamos/Argenbet** y otras **15
  variables de configuración/referencias**, configuradas privadamente. El panel
  original permanece intacto con `CASINO_SYNC_PAUSED=true`. El worker también
  tiene ahora **`CASINO_SYNC_PAUSED=true`**, confirmado por `/check` después
  del despliegue `102fffd3…`. Antes estuvo en false para el canary controlado;
  esa condición histórica ya terminó. n8n sigue inactivo. El guard admite
  `uselibpqcompat=true` o `false` una sola vez
  para la URL productiva existente; no se alteró la URL ni la configuración TLS.
- Se conserva el runner/Base/store legacy y sus locks por plataforma. El worker
  agrega exclusión local y un advisory lock global de sesión
  `(7125, hashtext('casino_sync:daily_worker'))`. Ejecuta Zeus, Bet30, Argenbet y
  Ganamos en ese orden; los fallos quedan visibles y no impiden intentar las
  plataformas siguientes. Ganamos queda al final. Bootstrap para cursores
  ausentes: Zeus/Bet30 desde 2026-09-01, Ganamos/Argenbet desde 2026-09-21; estas
  fechas no certifican historia importada ni crean cobertura artificial.
- **Bloqueantes adicionales del runtime legacy Zeus/Bet30:** el normalizador
  Zeus usa `Math.round(Math.abs(Number(valor)))` y Bet30 hereda ese camino;
  redondea a unidades enteras y pierde centavos. Las 15 diferencias corroboradas se
  conservan como evidencia de esa limitación, no como importes corregidos.
  Además, el runner puede guardar el rango como exitoso y avanzar su cursor
  de días cerrados contiguos antes de registrar sólo una advertencia por
  `coverage:'limited'`. Los guards de día abierto y atomicidad se conservan.
  Por ello, exit 0, un cursor avanzado o HTTP 200 no acreditan cobertura completa de
  Zeus/Bet30. Corregir la precisión y hacer que cobertura limitada impida
  declarar cobertura cerrada requiere un cambio separado con pruebas antes de
  activar la carga diaria. Este checkpoint no cambia runner, Base ni montos.
- **Candidato decimal integrado, validado localmente y no desplegado:**
  `.local-tools/casino-daily-release/ops/legacy-decimal-candidate/` ya conecta
  transporte lexical, comparación de día/dosmitades, replay exacto, INSERT-only,
  recompute con centavos y guard de cobertura dentro de la transacción antes
  del cursor. El preview separado conserva dinero como strings decimales.
  **103/103 pruebas offline** aprobaron con Node24.19.0 y **Node20.20.2**, igual
  al servidor. **7/7 pruebas SQL integradas** aprobaron en PostgreSQL16.14
  con ambos Node: preview versus writer, replay, redondeo histórico rechazado,
  rollback completo al fallar cursor, conflicto con historia importada, colisión
  global de ID y bloqueo real entre sesiones. Sólo datos y HTTP sintéticos;
  todas las bases desechables se eliminaron. No certifica las APIs reales.
- **Cambio de tipos candidato SHA640f…:** los dos acumulados de players a
  numeric(20,2), identidadglobal/vistas126 conservadas. **5/5 pruebas DDL locales**
  también aprobaron con ambos Node. Se revisaron los seis eventtriggers reales:
  una TEMP VIEW reemplaza CREATE FUNCTION para evitar el trigger GraphQL; guard
  exacto de cuerpos, ACL, roles, tags y metadatos, sin desactivar triggers.
  El fixture local no tiene eventtriggers: esa política productiva aún no fue
  ejercitada en un ensayo real. El SQL original termina en ROLLBACK.
  Runner `numeric-production-rollback.cjs` preparado sin opciónCOMMIT, destino
  exacto, ambas pausas requeridas, lock5s y statements30s. La revisión automática
  rechazó ejecutarlo por requerir autorización explícita de DDL temporal en
  producción; **no se ejecutó**. Confirmación puntual solicitada al usuario.
  Siguen pendientes integración del candidato en un nuevo artefacto, revisión
  completa de consumidores, ensayo/aplicaciónproductiva, las15diferencias
  monetarias históricas,69movimientos ausentes y semántica de bonosBet30.
  No se cambia el runtime congelado, manifiesto, esquema productivo ni n8n.
- El worker espera la corrida en foreground, con límite de 540 s y terminación
  del grupo de procesos. Sólo devuelve HTTP 200 si las cuatro plataformas,
  segmentación y recálculo de prioridades reportaron éxito. Ese contrato no
  corrige el caso legacy `coverage:'limited'` descrito arriba. El nodo HTTP espera
  hasta 600 s. El borrador guardado y el spec versionado comprueban
  `statusCode === 200 && body.ok === true`. La rama falsa, `Capturar Error` y
  `Stop And Error` se probaron con el resultado real HTTP 502/`PIPELINE_FAILED`,
  sin repetir la carga API. No hay un paso de envío de mensajes.
- El segmentador exacto de producción y el logger se incluyen en el servicio.
  El recálculo usa `CRON_APP_URL` del panel y su `CRON_SECRET`. Limitación
  heredada conservada: el worker productivo configura exactamente cinco agentes
  Zeus (`betcoin`, `bigwin`, `farabet`, `ofizeus`, `royal`), sin LasVegas. La UI
  local enumera seis, incluido LasVegas; el segmentador legacy también lo
  excluye. Éxito del worker no acredita sync ni segmentación de LasVegas.
- n8n ya tiene `CASINO_CRON_SECRET` como referencia al `CRON_SECRET` del panel.
  Se redeployó la misma imagen fijada por digest
  `sha256:f3284c9ad6892dc578dadd506d0969adc28046a5e010cb0c3bc892cae1ef292d`;
  despliegue `c34ad8a7-a144-45d7-b358-f123a380c087` en estado **SUCCESS**.
  El export real guardado de WF-030,
  `.local-tools/casino-daily-release/n8n-confirmed-draft-20260923.json`, confirma
  `active:false`, `executionOrder:v1`, URL real de sync sin `/check` y horario
  04:00 `America/Argentina/Buenos_Aires`. Se corrigió la zona anterior de Nueva
  York y se guardó el borrador. El spec versionado se alineó con los parámetros,
  versiones de nodos y settings del export. Publicación/activación pendientes
  mientras falle la carga real.
- Historia breve del despliegue: el intento `b4a0f900…` falló antes de arrancar
  (`scheduling build`) mientras `67aa…` seguía activo. La API rechazó forzar
  `railwayConfigFile` por obsoleto; se conservó la plantilla como
  `railway-legacy-template.toml`. El despliegue SUCCESS `b943699f…` resolvió ese
  estado pendiente; luego `2260d593…` agregó el diagnóstico seguro y
  `102fffd3…` reactivó la pausa mediante configuración. La revisión automática
  había detenido guardado/prueba inicial por deploy fallido y secreto no
  verificado; ahora ambos prerrequisitos tienen evidencia comprobada. Eso no
  sustituyó la prueba real: el canary posterior falló como se registra arriba.
- El paquete reproducible y su `artifact-manifest.json` están en
  `.local-tools/casino-daily-worker/`, excluido de Git por `.git/info/exclude`.
  Su README deja el checkpoint técnico y los hashes de dependencias heredadas.
  Se regeneró el manifiesto privado para el despliegue `2260d593…`: **43 archivos
  verificados**, excluyendo README, el propio manifiesto, `.railway` y
  `node_modules`. SHA-256:
  `e94f4839deb8e85a852a354bac0e79ccda975265a4bd211fa919c4cfecd75e19`.
  Incluye el digest de imagen y las 131 pruebas de build confirmadas. El manifiesto
  no se regeneró por el despliegue de configuración `102fffd3…`; sigue siendo
  el registro del paquete de código `2260d593…`, no del último cambio de pausa.
  El manifiesto
  anterior se preservó como `casino-daily-release/artifact-manifest-b943699f.json`.
  El preview operativo de conciliación legacy sigue fuera de este paquete.
  La configuración heredada contiene constantes OAuth privadas: no publicar el
  paquete ni imprimir sus valores. No se aplicaron las migraciones 127/128 como
  parte de este despliegue del worker.
- La clave SSH propuesta sigue pendiente y no fue registrada.
  Ese pendiente no cambia los resultados de despliegue y controles HTTP ya
  indicados.

# Estado histórico — 2026-09-22

El propietario pidió todos los históricos Ganamos/Argenbet hasta hoy y carga
diaria de los cuatro paneles en producción. Estado confirmado:

- Ganamos septiembre 1–22: **16.142 movimientos nuevos de los seis agentes
  confirmados en producción** mediante preview con rollback y posterior COMMIT.
  BTC 2.310; Zeus 4.820; Royal 3.349; Bigwin 3.669; Fara 536; Imperio 1.458.
  Cada importación verificó campos y agregados antes del COMMIT. Los seis controles
  independientes posteriores y la auditoría conjunta terminaron correctamente,
  sin diferencias de registros ni importes (2026-09-22 23:53:00 UTC).
  Día 22 y mes abiertos: cada exportación tiene su propio momento de corte.
- **La carga diaria automática todavía no está activa.** Ganamos permite
  descargar desde las sesiones normales de Opera, pero su API directa devuelve
  verificación HTML de Servicepipe para el historial. También sigue pendiente
  el despliegue compatible con el runtime real y la configuración del cron.
- Preparación posterior: pausa operativa respetada en las entradas de sync
  manual, diagnóstico, cron, CLI y pipeline; sin nuevas escrituras de sync,
  procesos ni pasos subordinados al estar pausado. La autenticación web sigue
  comprobando permisos. Coordinación local/productiva mediante ambos locks
  de plataforma en la misma sesión PostgreSQL. Cambios locales, no desplegados.

- Respaldo local: `casino_backup_127_128_20260922175023`.
- 54 Excel importados localmente: 31.688 movimientos Argenbet, 22.839 Ganamos.
- Repetición completa: cero inserciones y mismos hashes de datos.
- Argenbet septiembre 1–22: 3.931 movimientos adicionales de sus tres agentes;
  consulta real terminó correctamente. Hoy es parcial hasta el momento de lectura.
- Total local Ganamos/Argenbet: 58.458 movimientos. Los meses Ganamos con
  detalle parcial/sin detalle siguen incompletos: no se inventaron movimientos.
- Fara confirmado como `adminfara (24050926)`, distinto de `amdfarabet`.
  El conector local fue corregido a esa cuenta; no se remapearon datos antiguos.
- WF-030 preparado para `0 4 * * *`, zona `America/Argentina/Buenos_Aires`;
  no desplegado ni activado. Se verificaron JSON y referencias entre nodos.
- Acceso de lectura a producción confirmado por consola Railway. El panel usa Supabase
  (`aws-1-us-east-2.pooler.supabase.com`), no el Postgres del proyecto Railway.
  Carga de septiembre Argenbet confirmada en producción durante esta sesión.
- Producción: Argenbet 35.619 (31.688 hasta agosto + 3.931 septiembre 1–22),
  Ganamos 38.994 (22.852 previos + 16.142 septiembre), Bet30 9.429, Zeus 32.899, y 2.425.583
  transacciones legacy sin plataforma. Preservar todas: no reemplazar con local.
- `casino_players`: 56.242 filas, todas sin plataforma, importes bigint e
  índice único global por username. Migración 127 todavía no aplicada.
- `casino_sync_runs` ya existe con esquema de corridas/cursors/ranges diferente
  del preparado localmente; tabla vacía al consultar. No aplicar 128 original.
  Adaptación de coexistencia preparada por Claude: nueva tabla
  `casino_sync_attempts` y consumidores actualizados, sin alterar tabla vieja.
  Tests raíz: 385 aprobados, 2 omitidos por requerir Postgres; frontend casino:
  32 aprobados; TypeScript correcto. Ninguna migración nueva aplicada aún.
- Pausa operativa existente confirmada: `CASINO_SYNC_PAUSED` activa; cero
  cursores en producción. Se preservó esa configuración. El código real usa
  `ON CONFLICT (username_lower)`, incompatible con aplicar 127 aisladamente.
- El runtime SÍ incluye `/scripts`, `/src`, `/db/migrations` fuera de `/app`.
  Pipeline desplegado sólo Zeus/Bet30; no incluye Ganamos/Argenbet.
- Transferencia insert-only de septiembre preparada, SHA-256
  `a4633b265bc12a75405d2fa910e5f1276474796d43f67e72abfe11553dbe5455`.
  Prueba local con rollback: 3.931 verificados, cero duplicados insertados.
  Subida por Chrome completada. Preview real de producción: 3.931 nuevos y
  3.931 verificados con rollback. Carga definitiva confirmada: 35.619 total.
  Comparación posterior por source_id de los 3.931 registros y todos sus campos:
  cero diferencias (objetos JSON ordenados y timestamps normalizados).
  Hash del JSON serializado difiere por representación; no es diferencia de datos.
  Una comprobación redundante lenta fue cancelada; era preview con rollback,
  sin afectar la carga ya confirmada.
- Borrador n8n creado (sin publicar): workflow `ZORwqXOgxJW7udRe`, horario
  04:00 Argentina, destino https://royalpulse.tech/api/cron/casino-sync.
  Acceso de usuario confirmado. Falta despliegue compatible y secreto del cron.
- Regresión SQL de percentil probada en esquema temporal local: 1 test aprobado.
  Se aisló el search_path SECURITY DEFINER del test para no tocar tablas reales.
- Los seis accesos Ganamos fueron comprobados, incluido BTC con la credencial
  corregida del Escritorio. Su API requiere resolver la respuesta HTML de
  verificación. Zeus/Bet30 sí tienen API key y acceso admin configurados en
  producción; su runtime usa constantes OAuth de configuración. El código local
  exige esas constantes en variables de entorno, adaptación aún pendiente.
  Los accesos Ganamos/Argenbet del Escritorio todavía no están configurados
  como variables del servicio productivo y faltan ambos conectores allí.

El horario usa la zona explícita del workflow conforme a la documentación de
[n8n Schedule Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/).

El texto siguiente es la auditoría previa al cambio de cadencia; referencias
 a la frecuencia de 15 minutos o destino pendiente son históricas.

# Auditoría — sync diario de historial completo (4 plataformas)

Auditoría de solo lectura, 2026-09-22. No se modificó implementación, no se
tocaron `.env`/secretos, no se hicieron llamadas de red ni consultas a base
de datos, no hubo commit/push. Objetivo del pedido: **todo el historial hasta
hoy de agentes Ganamos/Argenbet** + **carga diaria automatizada de las 4
plataformas**, con destino producción confirmado por el propietario.
Este documento describe qué hace el código *ya escrito* hoy, qué falta
configurar, y qué cambio acotado propondría — sin aplicarlo.

## 1. Qué existe hoy (evidencia de código)

### 1.1 Dos triggers distintos, un solo camino programado permitido

- `frontend/app/api/dashboard/casino/sync/route.ts:22-28` — botón manual del
  dashboard, **una plataforma por vez**, bajo demanda. El propio comentario
  del archivo prohíbe programar un cron contra esta ruta.
- `frontend/app/api/cron/casino-sync/route.ts:9-18` — el único disparador
  programado permitido. Ejecuta `scripts/pipeline-diario.js` como proceso
  hijo, **en foreground**, y espera a que termine (timeout interno
  `CHILD_TIMEOUT_MS = 9 min`, línea 6) antes de responder.
- `n8n/workflow-specs/WF-030-Casino-Daily-Sync.json:6-10` — el trigger de
  producción hoy dispara **cada 15 minutos** (`*/15 * * * *`), no una vez al
  día pese al nombre del archivo (`_readme.IMPORTANTE_fase4`, línea 194,
  documenta el cambio de "una vez al día a las 04:00 UTC" a "cada 15 min").
- `scripts/pipeline-diario.js:1-40` es el único orquestador de las 4
  plataformas + segmentación + recompute de prioridades; corre in-process
  (no subprocesos por plataforma) y comparte el mismo advisory lock por
  plataforma que el botón manual (`src/casino-connectors/shared/platformLock.js`).

Ambos endpoints ya son seguros de correr concurrentemente entre sí gracias al
advisory lock por `(platform)` — no hay riesgo de pisarse si local y
producción llegaran a apuntar a la misma base por error, **siempre que
apunten a la misma base**; si apuntan a bases distintas el lock no protege
nada entre ellas (ver §3).

### 1.2 Historial completo ("todo hasta hoy") — bootstrap vs incremental

`src/casino-connectors/shared/incrementalWindow.js` es el módulo que decide
`desde`/`hasta` en modo `--auto` (el que usa el pipeline diario). Puntos
relevantes:

- **Zeus/Bet30/Argenbet** (líneas 66-70, `AUTO_BOOTSTRAP_DESDE`): si no hay
  ninguna transacción para `(platform, agente)`, el primer `--auto` arranca
  desde una fecha fija por plataforma (`2024-01-01` zeus/bet30,
  `2026-01-01` argenbet) — **no** desde el origen real de cada cuenta. Si
  "todo el historial hasta hoy" para Argenbet significa antes de 2026-01-01,
  el `--auto` normal **no lo trae**; hace falta un backfill explícito
  (`--desde=... --hasta=... --chunk-days=7`, comentario línea 56-59) o el
  importador Excel para lo que el conector no pueda alcanzar.
- **Ganamos** (líneas 62-64, 203-209): no tiene `AUTO_BOOTSTRAP_DESDE` — su
  primer `--auto` sin historial ni intentos previos es **"solo hoy"**
  (`ganamos-current-day`), nunca retrocede sin un backfill manual explícito.
  Esto es intencional (comentario 203-209: "un backfill histórico es trabajo
  explícito y manual del dueño") pero es exactamente lo opuesto de "todo el
  historial hasta hoy" si se espera que el cron diario lo traiga solo.
- Ganamos además tiene un techo duro de **~60 días de retención upstream**
  (`GANAMOS_RETENTION_DAYS = 60`, línea 46) — nada anterior a esa ventana es
  recuperable vía API sin importar cuántas veces se reintente; el propio
  código lo loguea como advertencia y capa la ventana (líneas 218-227) en
  vez de fallar en silencio.

**Conclusión**: "todo el historial de Ganamos/Argenbet hasta hoy" **no** se
resuelve solo con activar el cron diario — se resuelve con un backfill
explícito por agente (fuera del `--auto`) antes de encender el cron, más el
importador Excel para lo que quede fuera de la ventana de 60 días de Ganamos
o antes de enero 2026 en Argenbet. El cron diario, una vez encendido, solo
mantiene el incremental hacia adelante.

### 1.3 La ventana diaria de Ganamos SÍ contempla el hazard pedido — con matices

El pedido explícitamente pide asegurar que el sync diario de Ganamos "no use
solo hoy y pierda transacciones tardías de ayer", que agentes fallidos se
recuperen, y que checkpoints parciales históricos no se traten como
completos. Los tres puntos ya están resueltos en el código actual, no son
gaps:

- **Ancla re-incluida, nunca `lastDay + 1`** (`incrementalWindow.js:139-141,
  221`): el día ancla (última transacción committeada, o `range_hasta` de la
  última corrida `ok`) se vuelve a pedir completo, no se salta al día
  siguiente — una corrida que se cortó a la mitad de un día se re-consulta
  entera. La deduplicación por `id` en `casino_transactions` hace esto
  idempotente.
- **El ancla usa el máximo entre "última tx committeada" y "última corrida ok"**
  (línea 197, `_maxYmd(lastCommittedDay, lastOkHastaDay)`): un día
  legítimamente sin movimientos no hace retroceder el ancla — evita
  re-caminar para siempre un día vacío, pero también evita anclar solo en
  transacciones (que fallaría si un día real tuvo cero tx).
- **Fallos de agente y fallos de plataforma completa amplían `desde` hacia
  atrás** (líneas 173-201, `_earliestUnresolvedFailureDesde` +
  `_findPlatformFailures`): un fallo de `authenticate()` a nivel plataforma
  (sin fila por agente) se pliega como un fallo sintético del mismo día
  (líneas 183-192), así que también amplía la ventana de recuperación — no
  solo los fallos por-agente.
- **Un éxito posterior solo "resuelve" un fallo si lo contiene por completo**
  (líneas 318-330, `_earliestUnresolvedFailureDesde`): un re-run manual
  chico no puede tapar un gap histórico más ancho — exactamente el
  requisito de "checkpoints parciales no tratados como completos".

**Matiz real que sí depende de la cadencia elegida** (no un bug, pero
condiciona la config diaria, ver §2): esta lógica de "re-incluir el día
ancla" depende de que exista una fila `casino_sync_attempts` con `status='ok'`
y `range_hasta` del día anterior. Si el cron **nunca corre** un día entero
(laptop apagada, Mac dormida, proceso no lanzado), no hay bug — el próximo
`--auto` simplemente ve un gap más ancho y lo recupera igual (dentro de los
60 días de retención). El riesgo real no es de datos sino operativo: nadie
se entera de que un día quedó sin sincronizar hasta que alguien mira
`casino_sync_attempts` o el dashboard, porque no hay alerta activa en el modo
local (ver §2.1).

### 1.4 `checkStaleSync` es solo un log, no bloquea ni alerta fuera de logs

`casino-sync-orchestrator.js:275-288` llama a
`connector.checkStaleSync(agente, lastSuccessfulSyncAt, now)` antes de cada
corrida de Ganamos — advierte (`log.warn`) si el último sync exitoso de ese
agente es más viejo que `GANAMOS_STALE_WARN_DAYS = 7`. Es un log estructurado
(pino), no un email/webhook/alerta — en local, sin nadie mirando la consola
ni un sistema de logs centralizado, esta señal se pierde en la práctica.

## 2. Cómo debería configurarse "diario" — local (launchd) vs producción (n8n)

### 2.1 Local (launchd)

No existe hoy ningún `.plist`/LaunchAgent en el repo (`scripts/dev/` solo
tiene `bootstrap-local-db.mjs`) — habría que crearlo desde cero. Puntos que
un `launchd` diario necesita resolver y que el n8n de producción ya resuelve
por sí solo:

- **`StartCalendarInterval` no reintenta automáticamente si la Mac está
  dormida o apagada a la hora programada.** macOS ejecuta el job "lo antes
  posible" al despertar si el disparo se perdió mientras dormía, pero **no**
  si la máquina estaba completamente apagada — un día apagado es un día sin
  sync, sin ninguna alerta salvo revisar `casino_sync_attempts` manualmente
  (mismo mecanismo de recuperación de §1.3, pero sin aviso proactivo).
- **El pipeline corre en foreground y puede tardar varios minutos** (el
  propio WF-030 documenta timeout de 9-10 min, `_readme.nota_timing`,
  línea 222) — un LaunchAgent diario debe invocar
  `frontend/app/api/cron/casino-sync` (mismo endpoint que producción, para
  no duplicar lógica) o `scripts/pipeline-diario.js` directamente vía
  `node --env-file=...`, nunca ambos a la vez ni contra bases distintas al
  mismo tiempo.
- **`CRON_SECRET`/`CRON_APP_URL` no están configurados en ningún `.env`
  local revisado** (`docs/runbooks/casino-local-readiness.md:60`,
  confirmado también en esta auditoría — no se leyeron los `.env`, solo se
  confirma que el runbook ya lo señaló como pendiente). Sin `CRON_SECRET`,
  `POST /api/cron/casino-sync` responde 503 (`route.ts:42-45`) — el
  LaunchAgent fallaría inmediatamente, de forma segura pero silenciosa si
  nadie revisa el log del job.
- **No hay alerta local equivalente al nodo `StopAndError` de n8n**
  (WF-030 líneas 88-122): en producción un fallo se ve como ejecución roja
  en n8n; en local, un LaunchAgent que falla solo deja stderr en un archivo
  de log (si se configura `StandardErrorPath`) — sin revisión manual
  periódica, un fallo diario pasa desapercibido indefinidamente.
- **Advisory lock por plataforma es a nivel de base de datos, no de
  proceso**: si el LaunchAgent local y el n8n de producción llegaran a
  apuntar por error a la MISMA base (`DATABASE_URL` compartida), el lock sí
  los protege de pisarse. Si apuntan a bases distintas (el caso esperado —
  local usa `whatsapp_platform_dev`), no hay ninguna protección cruzada
  porque no hace falta: son datasets independientes. Confirmar explícitamente
  cuál `DATABASE_URL` usa el LaunchAgent antes de crearlo — un typo que
  apunte a producción desde una laptop de desarrollo no tiene ninguna
  barrera técnica que lo impida.

### 2.2 Producción (n8n existente)

- Cambiar de "cada 15 min" a "diario" es un cambio de UNA línea en
  `n8n/workflow-specs/WF-030-Casino-Daily-Sync.json:9`
  (`cronExpression: "*/15 * * * *"` → algo como `"0 6 * * *"`), pero el
  propio `_readme` del workflow (líneas 192-204) documenta que la cadencia
  de 15 min fue una decisión de fase 4 explícita, reemplazando un disparo
  diario anterior a las 04:00 UTC — es decir, **volver a diario es revertir
  esa decisión**, no una config nueva. Vale confirmar con quien decidió el
  cambio a 15 min (mencionado como D4 en varios comentarios del código) si
  el motivo de esa decisión sigue vigente antes de revertirla.
- El horario UTC importa para Ganamos: su `hasta` es siempre "hoy" en hora
  ART (`utcToLocalDate`, `incrementalWindow.js:164`), fija UTC-3 sin DST. Un
  cron diario que dispare, por ejemplo, a las 04:00 UTC (01:00 ART) corre
  **después** de la medianoche ART, así que "hoy" ya es el nuevo día
  calendario — correcto. Si en cambio se programara antes de las 03:00 UTC
  (medianoche ART), "hoy" seguiría siendo el día anterior y el sync
  correría un día "adelantado" respecto a la intención de "una vez por día
  calendario ART". **Recomendación si se revierte a diario: elegir un
  horario ≥ 03:00 UTC**, no cualquier hora arbitraria.
- `n8n` ya tiene reintento/alerta (`StopAndError`) y no depende de que la
  laptop esté encendida — es el destino natural para "diario en
  producción". Nada en el pipeline mismo cambia entre 15 min y diario; el
  orquestador y la ventana incremental son agnósticos a la cadencia (según
  lo revisado en §1.3, salvo el matiz de "gap sin alertar" que también
  aplica acá si nadie mira las ejecuciones rojas de n8n).

## 3. Riesgos concretos si se activa sin resolver lo anterior

1. **Activar el cron diario esperando "todo el historial" y obtener solo
   incrementales desde hoy/2024/2026** — el bootstrap `--auto` no trae
   historial completo para ningún agente nuevo de Ganamos ni para Argenbet
   antes de 2026-01-01 (§1.2). Hace falta backfill explícito primero.
2. **Local y producción corriendo el mismo pipeline contra bases distintas
   sin que nadie lo documente** — hoy no hay ninguna variable ni chequeo que
   distinga "esto es el ambiente local de desarrollo" de "esto es
   producción" más allá de qué `DATABASE_URL`/`.env` se cargue a mano. Un
   `--env-file` equivocado en el LaunchAgent local es el único vector de
   riesgo real aquí, y es enteramente humano, no técnico.
3. **launchd sin salida de log visible** deja fallos (credenciales
   vencidas, `CRON_SECRET` faltante, Mac dormida) sin ninguna señal salvo
   revisar `casino_sync_attempts` a mano.

## 4. Próximo paso acotado propuesto (no aplicado)

No se propone tocar `incrementalWindow.js` ni `casino-sync-orchestrator.js`
— la lógica de recuperación/anclaje ya cubre los tres hazards pedidos
explícitamente (§1.3). El trabajo real pendiente, en orden:

1. **Decidir destino** (local vs producción) antes de escribir cualquier
   config — este documento no lo decide.
2. Si el objetivo es historial completo: correr el backfill explícito por
   agente (`--desde=...--hasta=...`) para Ganamos (dentro de sus ~60 días)
   y Argenbet (desde su fecha real de alta si es anterior a 2026-01-01),
   más el importador Excel para lo que quede fuera de esas ventanas — antes
   de depender del `--auto` diario para mantenerlo al día.
3. Si el destino es local: crear el `.plist` de LaunchAgent apuntando
   explícitamente a `whatsapp_platform_dev`, con `StandardOutPath`/
   `StandardErrorPath` a un archivo revisable, y confirmar `CRON_SECRET`/
   `CRON_APP_URL` antes de depender de él.
4. Si el destino es producción: decidir si "diario" reemplaza los 15 min
   actuales (revirtiendo D4) o convive con ellos, y si se revierte, fijar
   el horario en UTC ≥ 03:00 para no adelantar el corte de día ART de
   Ganamos.

Nada de esto requirió, ni requiere para el siguiente paso, tocar código de
sync — es configuración/operación, consistente con lo que pidió el
propietario para esta auditoría.

## Revisión de agentes faltantes Ganamos

- Archivo original del Escritorio revisado sin exponer contraseñas. Tiene
  adminbtc/amdfarabet; faltaba adminfara. Se agregaron al final los campos
  GANAMOS_ADMINFARA_USER=adminfara y PASSWORD vacío, preservando todo lo previo.
- Un intento de login por adminbtc y amdfarabet falló por red, no por rechazo
  de credenciales. DNS sistema y consulta pública devolvieron ENOTFOUND para
  agents.ganamosnet.org. No se repitieron contraseñas ni se probaron variantes.
- La sesión Chrome adminroyal muestra ahora 116 movimientos de 31 agosto
  (antes la UI estaba pendiente de cargar). Por tanto, no inferir falta de
  historial desde la observación previa de cero filas. No se importaron esas
  filas nuevamente.
- Pendiente del usuario: contraseña adminfara en archivo local y URL actual
  de inicio de sesión. No hubo escrituras nuevas en la base en esta revisión.

## Corrección de Fara confirmada por el propietario

- El usuario corrigió el archivo: la cuenta es adminfara, no admfarabet/amdfarabet.
  Ambas claves GANAMOS_ADMINFARA_USER/PASSWORD están completas. Se actualizaron
  las claves de ejecución local preservando literalmente la contraseña.
- Config, allowlist y selector frontend usan adminfara/24050926. Se conserva
  amdfarabet sólo como alias histórico para lecturas; no se remapearon datos.
- Se corrigió trim() de contraseña en GanamosConnector para preservar espacios.
- Pruebas: 109 Ganamos + 32 frontend aprobadas. Código local; no desplegado.
- Intentos de login adminbtc/adminfara fallaron por conexión, antes de validar
  credenciales. No hubo nuevos movimientos ni escrituras en producción.
- Revisión automática rechazó delegar código privado local a Claude; corrección
  realizada localmente sin el envío rechazado.

## Reintento de movimientos nuevos — 22 septiembre 2026

- La conexión volvió a responder. Login adminfara y consulta de perfil exitosos:
  cuenta adminfara, ID 24050926. Esta evidencia reemplaza el bloqueo DNS anterior.
- adminbtc devolvió HTTP 400 al iniciar sesión; no se probaron contraseñas alternativas.
- Historial propio adminfara del 21 septiembre devolvió una verificación JavaScript
  de Servicepipe en lugar de JSON. No se copiaron cookies del navegador ni se
  intentó eludir esa protección.
- En Chrome, sesión ADMGANAMOS, se seleccionó adminfara y fechas 21–22 septiembre.
  El resumen mostró depósitos 138.900 y retiros 1.305.473,87. Al pulsar Cargar
  Operaciones apareció «Error al procesar la solicitud» y se conservaron 116 filas
  antiguas de adminroyal del 31 agosto. No son detalle válido del filtro solicitado.
- No se importaron movimientos Ganamos en este reintento. Los totales agregados
  no permiten reconstruir transacciones. Hace falta recuperar el detalle válido
  del proveedor (API o exportación propia del panel).

### Comprobaciones adicionales tras recargar Chrome

- Una recarga normal eliminó el detalle viejo retenido. No se confirmó vaciado
  completo de caché. La recarga cambió «Busca en» a Agente; se corrigió a Usuario
  y se repitió selección adminfara y consulta 21–22 septiembre. La sesión raíz
  ADMGANAMOS muestra cero filas, que no certifica ausencia de movimientos propios.
- Sondeo independiente con login propio adminroyal: autenticación HTTP 200,
  status 0; historial del 21 septiembre HTTP 200 text/html con verificación
  Servicepipe. No devolvió transacciones y no se intentó eludir la verificación.
- Inventario de Descargas: exportaciones Ganamos disponibles hasta agosto;
  no se encontró un archivo de movimientos de septiembre para importar.
- Se solicitó iniciar sesión normal en Chrome como adminfara para comprobar
  el reporte desde la cuenta propia. No se solicitaron contraseñas por chat.

### Acceso por agente autorizado con archivo del Escritorio

- El propietario autorizó explícitamente leer las contraseñas del archivo local
  y entrar por cada agente. Se intentó iniciar sesión en Chrome como adminfara.
  El panel devolvió «Error al procesar la solicitud»; tras recargar, Chrome mostró
  ERR_NAME_NOT_RESOLVED para agents.ganamosnet.org.
- Comprobación DNS fuera del sandbox: Ganamos ENOTFOUND; admin.argenbet.net
  resuelve IPv4. El bloqueo actual impide llegar al servidor desde esta Mac,
  independientemente de la contraseña. No se intentaron el resto de cuentas
  contra un origen que no resuelve ni se importaron nuevos movimientos.
- El exportador original requiere correcciones: rango dentro de un mismo mes,
  identidad real por /api/user/check, paginación truncada y marcado de parciales.
  Se prepara una copia operativa privada, sin modificar el original del usuario.
- Copia creada: `.local-tools/ganamos-export-september.js`. Seis cuentas por
  ID/usuario; consultas diarias del 1 al 22 septiembre; XLSX y JSON fuente con
  trazabilidad, corte de mes parcial y aborto antes de descargar ante errores.
  `node --check` aprobado. Simulación sin red: 22 días completos, cuenta no
  autorizada, cambio de cuenta a mitad de ejecución y respuesta sin transfers;
  los cuatro casos aprobaron y los tres errores no generaron descargas.
- Segundo control DNS fuera del sandbox sigue ENOTFOUND. La copia no se ejecutó
  contra Ganamos; no equivale a una descarga, carga en producción o automatización
  diaria activada.

### Recuperación mediante Opera GX — 22 septiembre 2026

- Inicio de sesión de adminfara en Opera exitoso; perfil verificado id 24050926.
  El exportador directo de movimientos funciona desde esta sesión normal.
- Error transitorio API status -3 en el cuarto día, con sesión aún válida.
  Consulta individual repetida devolvió 16 filas; se añadió reintento acotado
  para ese error y recuperación en memoria/JSON por cuenta.
- Archivo final Ganamos adminfara: 22 días consultados, 536 movimientos,
  467 depósitos por 18.411.942,15 y 69 retiros por 14.882.667,67. Fechas locales
  1–22 septiembre. Mes y día actual abiertos: cobertura parcial, no mes cerrado.
- Validación local de IDs, centavos, fechas y esquema aprobada. Hash de transferencia
  preparada: 4899ad08d53e102894a5026aaaa13467447c4ecaf99fa5cc66aefaa3855db94e.
- Importador nuevo verificado con 152 filas de checkpoint en PostgreSQL local:
  preview con rollback, cero diferencias de campos/agregados. No dejó filas.
- Inicio de sesión adminroyal en Opera verificado id 24044323; descarga iniciada.
  Carga de adminfara en producción todavía pendiente al escribir esta entrada.

- Adminfara confirmado posteriormente en producción: importador insert-only,
  preview revertido y luego COMMIT de 536 filas nuevas. Antes Ganamos 22.852,
  después 23.388. Verificación de las 536 filas nuevas y agregados sin diferencias.
  Log privado del servidor: `/app/ganamos-fara-apply.log`, mode committed.
  Adminroyal continúa descargándose en su propia sesión de Opera.

- Adminroyal descarga terminada: 22/22 días, 3.349 movimientos válidos;
  3.055 cargas por 46.689.827,00 y 294 retiros por 38.836.776,80. Sin duplicados,
  exclusiones ni contrapartes sospechosas. Preparado SHA-256
  570d1a12accda7d220bc8289ff22bec2f6132c3cb7e1f5683c4ecf07314425d3.
  Transferido a `/app/ganamos-adminroyal-september-prepared-transactions.json`;
  preview productivo iniciado, todavía no equivale a COMMIT.
- Adminbtc probado con su credencial del Escritorio en Opera: primer intento
  falló por DNS; reintento alcanzó `/api/user/login` pero respondió HTTP 400.
  Se pidió revisar la credencial sin detener las otras cuentas.
- Adminzeus autenticado en Opera con perfil id 23851856; extracción diaria
  de septiembre iniciada. No se copió la sesión del navegador al servidor.

- Adminroyal confirmado después del preview: COMMIT de 3.349 filas nuevas,
  3.349 verificadas, cero diferencias de campos/agregados. Ganamos pasó de
  23.388 a 26.737 movimientos totales. Log `/app/ganamos-royal-apply.log`.
  La carga diaria automática sigue pendiente; estas cargas manuales no crean
  cursores ni habilitan el cron pausado.

- Verificación independiente de adminroyal después del COMMIT: 3.349 filas,
  diez campos exactos, 44 grupos día/tipo, cero faltantes, duplicados o diferencias
  de agregado. `/app/ganamos-royal-verification.log`, ok true.
- Adminzeus descargado y validado: 22/22 días, 4.820 filas, 4.417 cargas por
  50.002.094,00 y 403 retiros por 30.752.510,41. Cero exclusiones/duplicados.
  SHA preparado 84250e264af89b6bc1b36d8e9ccac384efdbfe8e4a1cd65f9a70bc1d18d73a94.
  Archivo transferido al servidor y preview iniciado; carga todavía pendiente.
- Admbigwin autenticado con perfil id 24045611; descarga iniciada en Opera.
- Endurecimiento local del conector Ganamos: identidad comprobada tras login
  o cookie estática, operación estricta 0/1, dos reintentos para status -3 con
  comprobación de identidad y protección de logins concurrentes. 149 pruebas
  simuladas aprobadas en cuatro suites. No desplegado a producción.

- Adminzeus preview productivo aprobado: 4.820 nuevas, cero diferencias de
  campos/agregados, rollback confirmado. Aplicación definitiva iniciada después.
- Nuevo control DNS desde Node en esta Mac: Ganamos vuelve a resolver IPv4/IPv6.
  Se prepara un único sondeo con login propio adminfara y un día cerrado, para
  comprobar acceso directo; resolver DNS no acredita todavía acceso al historial.

- Adminzeus COMMIT confirmado: 4.820 nuevas y verificadas, cero diferencias;
  total Ganamos 31.557. `/app/ganamos-zeus-apply.log`. Verificación independiente
  posterior iniciada con el comprobador de solo lectura.
- Admbigwin final: 22/22 días, 3.669 movimientos válidos; 3.315 cargas por
  44.207.456,00 y 354 retiros por 25.252.314,37. Cero duplicados/exclusiones.
  SHA preparado a49f31003adfb7b186d7379598bd31794c6e4c94d9621748ecaad452112b246d.
  Transferido y preview productivo iniciado. Adminimperio perfil 34139043
  autenticado en Opera y descarga iniciada en la consola enfocada.
- Sondeo directo adminfara: login y /api/user/check correctos, pero historial
  21/09 devolvió HTTP 200 text/html con Servicepipe. Se detuvo sin reintentos
  ni evasión, cero movimientos/DB. `.local-tools/ganamos-direct-access-recheck.json`.
  El acceso al historial por API sigue siendo un bloqueo para la automatización.

- Verificador adicional Zeus completo alcanzó statement_timeout (57014), sin
  modificar datos. El COMMIT y las verificaciones internas del importador ya
  estaban confirmados. Se preparó y probó versión de solo lectura por lotes de
  500 en el mismo snapshot, con sumas exactas de centavos; 18 controles locales.
- Admbigwin preview final aprobado y revertido: 3.669 nuevas y verificadas,
  cero diferencias. Aplicación definitiva iniciada.
- El archivo de accesos del Escritorio fue modificado por el propietario:
  la credencial de adminbtc cambió respecto del intento rechazado. Se reintentará
  después de completar la sesión de Imperio; no se incluyen secretos aquí.

- Bigwin COMMIT confirmado: 3.669 nuevas y verificadas, cero diferencias;
  total Ganamos 35.226. Verificación independiente por lotes iniciada.
- Zeus verificación independiente por lotes aprobada: 4.820 filas, cero
  diferencias; `/app/ganamos-zeus-verification-batched.log`, ok true.
- Imperio descargado y validado: 22/22 días, 1.458 filas; 1.291 cargas por
  10.125.382,00 y 167 retiros por 7.489.268,50. Cero duplicados/exclusiones.
  SHA preparado 1b17202964edd06aafdfe04984c1f693c9336605bec80b2235484d3d88e0f173.
  Transferencia al servidor iniciada; todavía sin COMMIT de Imperio.

- Bigwin verificación independiente posterior aprobada: 3.669 filas exactas,
  cero diferencias; `/app/ganamos-bigwin-verification.log`.
- BTC con credencial actualizada tuvo un error transitorio de DNS en Opera;
  tras comprobar recuperación DNS, login normal correcto, perfil 23851783.
  Exportador iniciado para los 22 días de septiembre. El bloqueo de credencial
  anterior queda superado; ya no requiere que el propietario vuelva a ingresarla.

- Imperio preview y COMMIT confirmados: 1.458 nuevas, 1.458 verificadas,
  cero diferencias. Cinco agentes suman 13.832 nuevas filas, total Ganamos
  36.684. `/app/ganamos-imperio-apply.log`. Control independiente iniciado.
  BTC sigue en extracción; todavía no se declara completa la carga de seis.

- Imperio verificación independiente aprobada: 1.458 filas exactas, cero
  diferencias; `/app/ganamos-imperio-verification.log`. Se ejecuta también el
  comprobador uniforme de diez campos sobre Fara, además del control posterior
  de conteo/totales que ya había aprobado.

- Fara comprobador uniforme aprobado: 536 filas exactas, cero diferencias,
  `/app/ganamos-fara-verification.log`.
- BTC final: 22/22 días, 2.310 movimientos; 2.114 cargas por 29.217.807,00 y
  196 retiros por 18.277.667,01. Cero duplicados/exclusiones.
  SHA preparado 81cfdc04e713b10821215581af0a4dec03e8212e5c0fe8246837feec76c1bb0b.
  Transferido al servidor y preview iniciado; no confirmar todavía su COMMIT.
- Manifiesto local de las seis fuentes: 16.142 filas, 14.659 cargas por
  198.654.508,15; 1.483 retiros por 135.491.204,76. 132 consultas diarias
  completadas, hashes conciliados, cero IDs duplicados entre agentes.
  `.local-tools/ganamos-september-six-agent-manifest.json`, SHA-256
  e2849616b7d13ec6f1e33c8d3ff210c804aaed171bb4905deaac1981d05d546d.
  Este manifiesto acredita archivos fuente, no por sí solo COMMIT en producción.

- BTC preview productivo aprobado y revertido: 2.310 nuevas y verificadas,
  cero diferencias. COMMIT iniciado después del preview; faltan todavía su
  confirmación y controles finales al escribir esta entrada.
- Auditor agregado de seis cuentas preparado y validado offline (siete casos),
  transferido a `/app/final-ganamos-september-audit.cjs`; solo lectura, seis
  conteos/importes esperados embebidos y rechazo de filas inesperadas del mes.

- Cierre BTC: COMMIT de 2.310 filas nuevas confirmado y verificación independiente
  posterior aprobada sobre los diez campos, sin diferencias. Logs
  `/app/ganamos-btc-apply.log` y `/app/ganamos-btc-verification.log`.
  Total productivo Ganamos confirmado: 38.994 filas, sin reemplazar las anteriores.
- Auditoría conjunta productiva de solo lectura aprobada a las
  `2026-09-22T23:53:00.763Z`: seis agentes, 16.142 movimientos de septiembre,
  14.659 cargas por 198.654.508,15 y 1.483 retiros por 135.491.204,76.
  Cero filas inesperadas, fuera del corte, con tipo/importe/fecha inválidos o
  diferencias frente al manifiesto. Evidencia del servidor:
  `/app/ganamos-september-final-audit.json` y su `.log`.
  Los seis controles independientes posteriores al COMMIT también aprobaron.
- La extracción en Opera quedó finalizada con DevTools cerrado. Septiembre 22
  sigue siendo un día abierto: cada archivo refleja su propio momento de descarga.
  Este cierre no acredita meses históricos incompletos ni activa la carga diaria;
  siguen pendientes el acceso directo al historial y el despliegue compatible.

## Preparación posterior para activar la carga diaria

- Confirmación de configuración productiva, sin revelar valores: pausa activa;
  API key y usuario/contraseña presentes para Zeus y Bet30; CRON_SECRET y
  CRON_APP_URL presentes. OAuth inline en el runtime vigente, OAuth env en el
  código local: no confundir ausencia de env nuevas con ausencia de acceso viejo.
  No se intentó login a proveedores como parte de esta comprobación.
- Correcciones locales: guards de pausa en las tres rutas que inician sync,
  scripts, orquestador, wrapper y etapas dependientes. No bloquea lecturas ni
  convierte la pausa de sync en una pausa global de toda operación administrativa.
  Lock local conservado más namespace productivo 7125 / casino_sync:<platform>,
  ambos liberados al terminar o al no poder adquirir el segundo.
- Corregida la captura de stdout del cron: conserva la cola cuando los logs
  exceden 256 KiB y sigue recibiendo el resultado final, incluido fallo parcial.
- Verificación: 59 pruebas frontend en cuatro suites y TypeScript correctos;
  78 pruebas backend en nueve suites, sintaxis y revisión independiente correctas.
  No se desplegaron estos cambios ni se modificó la pausa productiva.
- Próximo despliegue debe conservar los contratos del runtime real, resolver
  persistencia/identidad y preparar credenciales renovables antes del primer
  ciclo real. No inicializar cursores como completos a partir de un día abierto,
  de un archivo parcial o de un diagnóstico de presencia de configuración.
- Diagnóstico ejecutado también en producción, en transacción REPEATABLE READ
  READ ONLY con rollback y destino verificado: completado, salida 2 por bloqueos
  conocidos; no se consultaron proveedores ni se escribieron tablas. Evidencia
  `/app/casino-daily-preflight-20260922.json` (permisos 0600); comprobador con
  SHA-256 `092e3841d79ff6c3c556346e1a2680a691ec2724607338963940a5a9bd91ab7d`.
  Sus 25 pruebas offline también aprobaron.
- Resultado actual: runtime y esquema legacy de runs/cursors/ranges compatibles,
  las tres tablas vacías; índice global de jugadores compatible con su escritor
  actual. Importes acumulados de jugadores int8, sin centavos, mientras las
  transacciones importadas conservan numeric. No desplegar el escritor compuesto
  nuevo sobre este esquema ni aplicar 127 mientras subsista el escritor global.
  Zeus/Bet30 tienen módulos, inclusión en pipeline e inputs renovables presentes
  (sin validar login en este diagnóstico); Ganamos/Argenbet no. Falta también
  corregir la lista productiva Ganamos para sus seis nombres actuales.
  Activación diaria sigue pendiente; el diagnóstico no acredita conectividad,
  completitud, duración del ciclo, transporte de locks ni activación n8n.
