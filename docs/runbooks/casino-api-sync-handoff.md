# Entrega: sincronización de cuatro plataformas

## Ganamos histórico local validado — 2026-09-22

Se recuperó `Ganamos /Royal/ganamos_adminroyal_2026-08.xlsx` de la carpeta
Informes Plataformas proporcionada por el propietario. El importador existente
validó 3.256 movimientos, 303 jugadores, cero exclusiones y cero duplicados,
con fechas del 1 al 31 de agosto. SHA-256:
`0a6d707bff26f0ba890fe6f3450282255f7c4574f825f9eb72bc745dcb224e2c`.

Carga exclusivamente en PostgreSQL local: 3.256 insertados; recomputados los
303 jugadores desde transacciones. Depósitos 50.245.593,00 y retiros
25.961.577,20: coinciden con el panel. Repetición: 0 insertados, 3.256 existentes,
mismos hashes de movimientos y jugadores (excepto updated_at de jugadores).
El hash de movimientos Argenbet permaneció idéntico. Se utilizó
`--skip-segmentation`; no se modificaron contactos ni campañas. No se ejecutaron
migraciones ni se modificó el Excel o el importador. La procedencia es Excel;
esto no constituye validación de sincronización en vivo Ganamos ni de cron.

Informe agregado: `.local-tools/ganamos-excel-local-validation.json`.
Inventario de los restantes archivos preparado sin cargar sus datos:
66 Excel reconocidos, sin errores de lectura. Ganamos tiene 17 sin detalle
individual, 12 marcados parciales y 7 con detalle disponible. La clasificación
`detail_available` no prueba completitud por sí sola; debe reconciliarse.
La cuenta de archivos `adminfara` no debe equipararse automáticamente con
`amdfarabet`, que es la identidad confirmada del conector.

## Validación local completada — 2026-09-22

Con autorización del propietario se cargó Argenbet, agente `adminroyal`,
agosto de 2026, exclusivamente en PostgreSQL local `whatsapp_platform_dev`.

- Primera ejecución: **1.715 movimientos insertados y 184 jugadores**.
- Cargas: **22.898.554,00**; retiros: **14.920.991,67**. Coinciden con la referencia.
- Cada movimiento conserva `amount_original` exacto en `raw_detalles` JSON;
  tres contienen fracciones de centavo. Suma exacta de retiros: **14.920.991,66717**.
- Redondeo autorizado HALF_UP por movimiento a centavos; cero discrepancias
  al contrastarlo en PostgreSQL. El importador Excel no se modificó.
- Segunda ejecución: **0 inserciones**, mismos totales y mismos hashes de
  transacciones y jugadores (salvo `updated_at` de jugadores, excluido de la comparación).
- Ambas ejecuciones terminaron `ok`; cada una consultó 58 páginas con HTTP 200.
- Suite raíz: **385 tests aprobados y uno omitido**; `git diff --check` correcto.

Informes agregados privados: `.local-tools/argenbet-august-first-validation.json`,
`.local-tools/argenbet-august-second-validation.json` y
`.local-tools/argenbet-stored-precision-validation.json`.
No se activó el scheduler ni se accedió a producción. Los fallos iniciales
por límite de página y precisión permanecen como historial de diagnóstico.

## Actualización de autenticación — 2026-09-22

Argenbet: **inicio de sesión y renovación validados contra el servicio real**,
ambos HTTP 200, con autorización explícita del propietario. Access token:
10 minutos; refresh token: 14 días.

Ganamos: **cuatro de seis cuentas validadas** con login y `/api/user/check`:
`adminzeus`, `adminroyal`, `admbigwin` y `adminimperio`. ID y usuario coinciden
con cada agente. `adminbtc` y `amdfarabet` devuelven credenciales inválidas y
requieren corrección local del propietario. El login necesita `Origin` y
`Referer` del panel; se corrigió el adaptador tras comprobar este requisito.

No se consultaron movimientos ni se ejecutaron sincronizaciones o migraciones.
No se guardaron tokens/cookies ni se modificaron los `.env`.
Ver [evidencia y alcance exacto](casino-login-contract-evidence.md).
El flujo completo de sincronización y la recuperación ante un 401 real
siguen sin validarse.

## Migraciones en desarrollo local — 2026-09-22

127 y 128 **aplicadas y verificadas** en `whatsapp_platform_dev`, loopback:55432,
con autorización explícita. Se creó respaldo completo local, se repitieron las
migraciones para verificar idempotencia y se probó identidad por plataforma y
centavos dentro de una transacción revertida. Las tablas de casino estaban vacías.
Ver [resultado y respaldo local](casino-local-readiness.md).
El orden de instalación indicado abajo sigue siendo la guía para otros entornos;
producción permanece sin modificar y la primera carga real sigue pendiente.

## Alcance implementado

| Fase | Cambio | Hallazgos del plan |
|---|---|---|
| 1 | Agregados recalculados desde transacciones; jugador identificado por `(platform, username_lower)`; filtros y consumidores revisados; reautenticación una vez ante 401/403; fechas compartidas. | H1–H5, H11. La columna `platform` ya existía desde 123, pero su existencia no garantizaba que estuviera poblada. |
| 2 | Argenbet: Bearer, tres agentes confirmados, endpoint `/account-transfers/player`, páginas de 30 (límite real confirmado el 2026-09-22) y jugador identificado por su rol. IDs compatibles con Excel y guardas contra colisiones. | H8–H10. La migración 126 ya había resuelto los centavos, `platform`, `source_id` y la deduplicación en transacciones; se reutilizaron, sin modificar el importador. |
| 3 | Ganamos: seis sesiones y cookies independientes, consultas de 24 horas, páginas de 500, horas interpretadas como UTC y error visible por agente. | La investigación del plan ya había confirmado endpoint, IDs y necesidad de sesión propia por agente. Quedaba implementar el conector. |
| 4 | Incremental con solapamiento de 30 minutos y recuperación de rangos pendientes; bloqueo por plataforma; pipeline de cuatro plataformas; historial de corridas, estado en dashboard y workflow cada 15 minutos. | H7 y fallos silenciosos del pipeline. Un error deja salida distinta de cero y no impide intentar las demás plataformas. |

H6 estaba parcialmente resuelto: `casino_transactions.monto` ya era `numeric(20,2)` en 126. Se conservaron centavos también en jugadores, normalización y consumidores. Bonos, Realtime y rediseño del dashboard quedaron fuera de alcance.

El código está distribuido en cuatro commits, uno por fase, sobre `wip/traspaso`. No se hizo push ni se incluyeron los cambios previos ajenos del usuario.

## Orden de instalación manual

1. Verificar que el esquema previo y **126_casino_excel_import.sql** ya estén aplicados. Si faltara 126, aplicarla primero.
2. Aplicar **127_casino_players_platform_identity.sql**.
3. Aplicar **128_casino_sync_attempts.sql**.
4. Configurar las variables de entorno y desplegar el código actualizado.
5. Importar/actualizar **n8n/workflow-specs/WF-030-Casino-Daily-Sync.json** y activar únicamente ese scheduler de casino. Desactivar cualquier cron externo equivalente que hubiera sido configurado fuera del repositorio.
6. Verificar los estados del dashboard y realizar la validación real descrita abajo.

**No invertir 126 y 127**: 127 depende de columnas, índices y vistas de 126 y modifica esas vistas. El runner histórico de migraciones tiene una lista manual antigua; no asumir que ejecutarlo aplica estas migraciones recientes.

127 deja `platform=NULL` cuando la atribución es ambigua o hay una colisión. Esto incluye `bigwin` y los nombres compartidos entre Ganamos/Argenbet. No se adivina la plataforma ni se descartan filas. Revisar los avisos de la migración y los SELECT de diagnóstico del [informe técnico](casino-api-sync-implementation.md).

Ni las migraciones ni las cargas históricas fueron ejecutadas durante este trabajo.

## Variables de entorno

Configurar mediante Doppler o el entorno del servidor, nunca con valores reales en Git. Las entradas están documentadas en `.env.example`.

| Uso | Variables |
|---|---|
| Base de datos de los scripts | `DATABASE_URL` |
| Zeus | `ZEUS_API_KEY`, y `ZEUS_PLAYER_TOKEN` temporal o las credenciales de auto-login indicadas debajo |
| Bet30 | `BET30_API_KEY`, y `BET30_PLAYER_TOKEN` temporal o las credenciales de auto-login indicadas debajo |
| Auto-login Zeus | `ZEUS_ADMIN_USER`, `ZEUS_ADMIN_PASSWORD`, **`ZEUS_LOGIN_CLIENT_ID`, `ZEUS_LOGIN_CLIENT_SECRET`** |
| Auto-login Bet30 | `BET30_ADMIN_USER`, `BET30_ADMIN_PASSWORD`, **`BET30_LOGIN_CLIENT_ID`, `BET30_LOGIN_CLIENT_SECRET`** |
| Argenbet temporal | `ARGENBET_PLAYER_TOKEN` |
| Argenbet, login/refresh validado | `ARGENBET_ADMIN_USER`, `ARGENBET_ADMIN_PASSWORD` — wireadas por defecto en `createConnector` hacia `ArgenBetLoginAdapter` cuando ambas están presentes |
| Ganamos, por agente | `GANAMOS_<AGENTE>_USER`, `GANAMOS_<AGENTE>_PASSWORD`; temporalmente puede usarse `GANAMOS_<AGENTE>_SESSION_COOKIE` |
| Bases opcionales | `ZEUS_API_BASE`, `BET30_API_BASE`, `ARGENBET_API_BASE`, `GANAMOS_API_BASE` |
| Scheduler, servidor | `CRON_SECRET`; `CRON_APP_URL` para el recálculo de prioridades del pipeline |
| Scheduler, n8n | `PLATFORM_BASE_URL`, `CASINO_CRON_SECRET` con el mismo valor de `CRON_SECRET` del servidor |

Los nombres de agente Ganamos para las variables son **ADMINBTC, ADMINZEUS, ADMINROYAL, ADMBIGWIN, AMDFARABET, ADMINIMPERIO**. Cada cookie debe proceder de la sesión del propio agente. Una cookie del administrador general no sustituye esas seis sesiones.

Los nuevos `*_LOGIN_CLIENT_ID` y `*_LOGIN_CLIENT_SECRET` sustituyen valores que estaban embebidos en la configuración de Zeus/Bet30. Deben configurarse para conservar el auto-login. El modo de token estático sigue disponible cuando no se configura auto-login.

## Login: estado y datos que faltan

**Argenbet** ya tiene un adaptador de login/refresh real, `ArgenBetLoginAdapter`
(`src/casino-connectors/argenbet/ArgenBetLoginAdapter.js`), wireado por
defecto en `createConnector` cuando `ARGENBET_ADMIN_USER`/`ARGENBET_ADMIN_PASSWORD`
están configuradas. Se construyó a partir de evidencia **pública**, no de una
captura del propietario:

- El bundle estático servido por `https://admin.argenbet.net/`
  (`assets/index-DlJ9an2W.js`, descargado 2026-09-22) — el cliente desenvuelve
  `.data` de axios y hace `r = (await signin(...)).meta`, guardando ese
  objeto. Su forma: `meta.accessToken`, `meta.refreshToken`,
  `meta.accessTokenExpirationDate`, `meta.refreshTokenExpirationDate` (todas
  cadenas ISO datetime).
- Un HTTP 200 confirmado por el propietario del navegador sobre
  `POST https://admin.argenbet.net/api/backoffice/v1/auth/signin`, `Content-Type
  application/json`, cuerpo `{ username, password }`.
- El refresh (`POST .../auth/exchange-token`, cuerpo `{ refreshToken }`,
  `.meta` fusionado sobre los tokens previos) se identificó en el bundle y
  posteriormente se validó con HTTP 200, como se documenta arriba.

El signin y el refresh de Argenbet se validaron contra la cuenta real.
La recuperación ante un 401 real y la sincronización siguen pendientes.
El modo temporal con `ARGENBET_PLAYER_TOKEN` sigue disponible sin cambios si
se prefiere no usar el adaptador todavía.

**Ganamos** ahora tiene un adaptador de login (`GanamosLoginAdapter`), también
construido solo a partir de evidencia pública del bundle del panel —
`POST /api/user/login`, éxito con HTTP 200 y `status===0`, sesión leída desde
`Set-Cookie`. Wireado por defecto en `createConnector` (a diferencia de
Argenbet, el login de Ganamos es por agente: la precedencia de
`GANAMOS_<AGENTE>_SESSION_COOKIE` y el error visible por agente sin
credenciales no cambiaron). Ver
[evidencia de ambos contratos](casino-login-contract-evidence.md).
El login y la cookie se validaron con cuatro cuentas reales, como se detalla
al principio. El modo temporal con `GANAMOS_<AGENTE>_SESSION_COOKIE` continúa
disponible, con prioridad sobre usuario/contraseña.

La validación real pendiente de Ganamos debe confirmar:

- URL y método HTTP de login; `Content-Type` y estructura del cuerpo, incluidos los nombres exactos de los campos.
- Headers necesarios: `Origin`, `Referer`, CSRF y cualquier paso previo que genere cookies o un token CSRF.
- Ganamos: nombres y atributos de las cookies entregadas (`Set-Cookie`, dominio, path, expiración) y cómo cambia o renueva la sesión; confirmar el login por cada agente.
- Respuestas de éxito, credenciales inválidas y sesión expirada, incluyendo cualquier desafío adicional obligatorio.

Reemplazar contraseñas, tokens, cookies y otros valores secretos por marcadores en esas capturas. Los valores reales se configuran fuera del repositorio.

## Operación y validación

- El botón manual devuelve una solicitud **aceptada**, no un éxito anticipado. Consultar el estado de sincronización para conocer su resultado.
- El cron usa `POST /api/cron/casino-sync` y espera el resultado del pipeline. El botón usa `POST /api/dashboard/casino/sync`. Ambos comparten el mismo bloqueo por plataforma.
- Una segunda corrida de la misma plataforma se omite limpiamente mientras la primera mantiene el bloqueo. Un estado omitido no reemplaza el último resultado real.
- Ganamos recupera días pendientes dentro de su retención aproximada de 60 días y avisa si el último éxito supera siete días. El detalle más antiguo no puede reconstruirse a partir de los totales del panel.
- El bootstrap automático no equivale a una importación de todo el histórico. Para cargas históricas usar los rangos explícitos documentados; Excel sigue siendo el fallback sin cambios.

Pruebas realizadas con HTTP, PostgreSQL y procesos simulados; no se llamó a las APIs reales ni se aplicó SQL a una base real. La validación del propietario sigue pendiente: **Argenbet/adminroyal, agosto 2026: 1.715 transacciones, 184 jugadores, depósitos 22.898.554,00 y retiros 14.920.991,67**. Comparar también las repeticiones del mismo rango y la convivencia con un Excel ya importado.

### Resultado de pruebas al cierre

- Raíz: **312 aprobadas, 1 omitida** (`npm test -- --runInBand`).
- Frontend: **856 aprobadas, 6 omitidas** (`npx vitest run`).
- TypeScript: correcto (`npx tsc --noEmit --incremental false`).

Las omisiones son de integración con base de datos. Las migraciones siguen
pendientes de aplicación y validación por el propietario.

### Validación del adaptador Argenbet (2026-09-22)

Suite raíz: **338 aprobadas, 1 omitida**, con HTTP y base de datos simulados.
Incluye 26 pruebas nuevas de login, refresh, errores y conexión con el factory.
Esta corrida de pruebas fue simulada; la validación real posterior de Argenbet
está documentada al comienzo de esta guía.

### Adaptador Ganamos (2026-09-22)

Suite raíz final: **369 aprobadas, 1 omitida**. Incluye 31 pruebas nuevas
de login Ganamos, cookies aisladas por agente, errores y reautenticación.
La prueba real posterior validó cuatro cuentas; dos requieren corrección de credenciales.

### Corrección tras validación real de Ganamos

Se incorporaron `Origin` y `Referer` del origen configurado al login.
Suite raíz posterior: **370 aprobadas, 1 omitida**.

### Preparación local y revisión final

Ver [estado local y siguientes pasos](casino-local-readiness.md): configuración
local aislada de Git, esquema inspeccionado en modo de solo lectura, migraciones
127/128 posteriormente aplicadas y verificadas solo en desarrollo local. Corrección de expiración de cookies validada con **373
pruebas raíz aprobadas, 1 omitida**, y **41 pruebas frontend de sync aprobadas**.
