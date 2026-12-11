# Carga diaria exacta de casinos

Proceso independiente de ejecución única, desplegable con el Dockerfile de esta
carpeta. No inicia Next, campañas, warmup ni el pipeline antiguo. Usa PostgreSQL
en modo sesión; conserva los locks existentes de importación y sincronización.

Estado de la extensión al 01/10/2026: [evidencia de Argenbet y Ganamos](../../docs/runbooks/ganamos-argenbet-daily-2026-10-01.md).
Argenbet y Ganamos tienen recuperación comprobada en producción del 22 al 30/09.
La prueba real del 01/10 a las 13:01 ART validó Zeus y Bet30 (12/12 agentes),
pero Argenbet tuvo timeout/error de red (0/3) y Ganamos HTTP 403 al autenticar
(0/6). El titular eligió el colector local para ambas plataformas. La tarea
`carga-diaria-de-ganamos-y-argenbet` está activa a las 08:00 ART en Codex;
procedimiento, límites y prueba real en [carga local](../../docs/runbooks/casino-local-daily.md).
La configuración objetivo de Railway vuelve a `zeus,bet30`, sin nuevos intentos
diarios de las fuentes que rechazaban la red del servidor. La carga local
requiere la Mac disponible; no equivale a acceso resuelto desde Railway.

## Operación

- Railway `casino-daily-sync`: cron `0 7 * * *` (04:00 Argentina), comando
  `node daily.cjs`, sin healthcheck HTTP y política de reinicio `NEVER`.
- `CASINO_EXACT_DAILY_ENABLED=1` habilita este proceso; `CASINO_EXACT_DAILY_MODE`
  admite `apply` o `preview`. El valor predeterminado es `apply`.
- `CASINO_EXACT_DAILY_PLATFORMS` selecciona plataformas explícitas, separadas
  por comas. Predeterminado: `zeus,bet30`; extensión disponible:
  `zeus,bet30,argenbet,ganamos` (21 agentes). La disponibilidad de código no
  acredita acceso al proveedor: sólo una corrida completa desde el servidor
  certifica funcionamiento automático. Un proveedor inaccesible queda fallido.
- `CASINO_SYNC_PAUSED=true` debe permanecer: bloquea el pipeline antiguo y no
  impide ejecutar este nuevo proceso explícitamente habilitado.
- Requiere `DATABASE_URL` y, para cada prefijo `ZEUS`/`BET30`, `API_KEY`,
  `ADMIN_USER`, `ADMIN_PASSWORD`, `LOGIN_CLIENT_ID`, `LOGIN_CLIENT_SECRET`.
  Los valores se guardan sólo en Railway, nunca en este paquete.
- Argenbet necesita `ARGENBET_ADMIN_USER` y `ARGENBET_ADMIN_PASSWORD`.
  Ganamos necesita `GANAMOS_<AGENTE>_USER` y `GANAMOS_<AGENTE>_PASSWORD` por
  agente. Cada sesión comprueba ID y usuario; no se comparten cookies.
- Zeus: betcoin, bigwin, farabet, ofizeus, royal, imperio. Bet30: btcuno, btcdos,
  zeus, zeusroyal, bigwin, imperio.
- Argenbet: adminbtc, adminzeus, adminroyal. Ganamos: adminbtc, adminzeus,
  adminroyal, admbigwin, adminfara, adminimperio.

## Integridad y recuperación

Se leen días cerrados en Argentina y se contrasta cada día con sus dos mitades.
Se rechazan truncamientos detectados, IDs ambiguos y diferencias respecto de
movimientos existentes. Zeus, Bet30 y Ganamos rechazan fracciones menores a un
centavo. Argenbet conserva su importe original hasta 20 decimales en
`casino_financial_source_records` (requiere migración 135) y en el metadato del
movimiento. Su importe operativo mantiene el HALF_UP a dos decimales compatible
con la importación anterior; ninguna conversión monetaria usa coma flotante. Se
normaliza el límite inclusivo observado de la API sin perder la medianoche.
IDs y dinero mantienen sus valores decimales exactos desde el JSON original.

Los cursores nuevos empiezan el **22/09/2026**, volviendo a verificar un día de
la carga manual. Esto no certifica ni modifica historias anteriores a ese piso.
Se revisan los dos últimos días confirmados y se recuperan huecos desde el día
más antiguo, hasta 31 días por agente y ejecución. No se salta a la fecha actual
si quedan pendientes. Límite operativo 35 minutos, corte absoluto 40 minutos.
Errores transitorios de consulta tienen hasta tres intentos; fallos de agente
quedan registrados y se reintentan en la siguiente ejecución diaria.

El ledger puede confirmar filas antes de recalcular perfiles. El cursor y los
perfiles se confirman juntos sólo después de validar todas las filas del agente.
Si el proceso se interrumpe, el cursor pendiente obliga a repetir los IDs sin
sumarlos nuevamente. Las cuentas con historia importada amplían esa misma vista;
las legacy se recalculan desde su historia. Homónimos entre plataformas conservan
su perfil anterior y se contabilizan como advertencias en logs.

Las identidades de Ganamos/Argenbet son `(platform, source_id)` y se mantienen
compatibles con el historial de Excel, incluidos los UUID con hash negativo.
El replay exige igualdad de identidad, fecha, importe y metadato original.
Argenbet pagina en lotes de 30 y Ganamos de 500; filas repetidas y páginas
incompletas no certifican cobertura. HTML, autenticación rechazada o una
verificación del proveedor son fallos explícitos, nunca historiales vacíos.

Después de completar al menos una plataforma se actualizan métricas, cuentas
vinculadas y etiquetas derivadas de los contactos usando la misma implementación
validada del panel (copia de `frontend/lib/casino-segmentation.js`, despliegue
090ab8af-d0f3-470a-b9f1-1738b59b596a). Se preservan consentimiento y etiquetas
ajenas a casino. Se conserva actividad/antigüedad de toda plataforma a la que le
falte un agente cubierto hasta ayer, también en contactos con varias cuentas.
La segmentación se marca exitosa sólo después del commit; sus errores no borran
el historial importado. Luego se recalculan Prioridades mediante la API interna. Usa el
CRON_SECRET ya configurado y un destino fijo; no envía mensajes. Preview y
ejecuciones sin ninguna plataforma completa omiten ese paso. Un fallo queda en los logs como
PRIORITIES_* y la lista anterior se conserva hasta un recálculo exitoso.

Se excluyen capital indirecto y movimientos de la propia cuenta del agente.
Los bonos sin carga/retiro cuentan como carga sólo en Zeus; en Bet30 se excluyen
y contabilizan por separado, manteniendo la regla de la carga manual validada.
La cobertura registrada se refiere a movimientos financieros de jugadores bajo
estas reglas, no a todos los tipos de eventos del proveedor.

Monitoreo: `casino_sync_runs`, `casino_sync_agent_ranges`,
`casino_sync_cursors` y eventos JSON de Railway (`agent_complete`,
`agent_failed`, `platform_finished`, `daily_finished`). El preview registra una
corrida pero no escribe movimientos, perfiles ni cursores. No incluye usuarios
de jugadores, credenciales, cuerpos de respuesta ni errores de red sin filtrar.

## Pruebas y despliegue

`browser-bundle.cjs` valida offline los reportes Ganamos guardados desde CUA.
El comando local `scripts/casino-local-daily.cjs` prepara planes, incorpora
descargas selladas, concilia y aplica a producción con los locks compartidos.
No contiene transporte HTTP de Ganamos ni controla un navegador desde Node.
Los archivos originales y manifiestos privados permanecen en `.local-tools/`.

`npm ci --ignore-scripts` y `npm test` ejecutan las pruebas independientes.
La integración SQL requiere `CASINO_TEST_DATABASE_URL` apuntando exclusivamente
a PostgreSQL local, puerto 55432; crea y elimina su propia base temporal. Se
verifica con Node 20.20.2, igual al Dockerfile. La prueba SQL no usa producción.

Desplegar sólo esta carpeta o un paquete aislado de estos archivos. No subir el
checkout raíz, archivos `.env`, capturas ni exportaciones de los proveedores.
Configurar el cron en Railway, ejecutar primero `preview`, comprobar todos los
agentes seleccionados, cambiar a `apply`, ejecutar y repetir para verificar
deduplicación. En un servicio cron, publicar la imagen no prueba una ejecución:
verificar `daily_started`/`daily_finished` y las filas de monitoreo.

`CASINO_EXACT_DAILY_CONNECTIVITY_ONLY=1` es un diagnóstico explícito de DNS/TLS
de Argenbet sin credenciales ni base de datos. Debe quedar `0` o ausente durante
operación normal. No desactiva validación TLS ni resuelve verificaciones del sitio.

`CASINO_EXACT_DAILY_SOURCE_PROBE=argenbet` ejecuta exclusivamente un diagnóstico
de lectura del último día cerrado de `adminbtc`, con las credenciales ya
configuradas. No abre PostgreSQL ni actualiza cursores. Tiene un máximo de ocho
peticiones, pausas de cinco segundos, timeout de veinte segundos por petición
y límite de dos minutos. Los logs contienen sólo etapa, estado HTTP, tiempos y
códigos de red sanitizados. Debe quedar **`0` o ausente durante operación diaria**;
ningún otro valor de plataforma es válido. Tras la prueba se restaura y despliega
el modo normal, verificando ambas opciones de diagnóstico apagadas.

Para pausar: establecer `CASINO_EXACT_DAILY_ENABLED=0` y aplicar la configuración
en Railway. Para revertir el servicio antiguo, mantener ambas pausas, restaurar
la imagen anterior y su comando `node server.cjs`, quitar el cron y recuperar
`/healthz`. No habilitar el pipeline antiguo: conserva normalizadores que
redondean centavos. Los datos y cursores no se borran durante una reversión.
