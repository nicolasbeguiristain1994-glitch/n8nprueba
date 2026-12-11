# Evidencia del contrato de login

Revisión: 2026-09-22. Primero se inspeccionaron recursos JavaScript públicos.
Después, con autorización explícita del propietario, se validaron únicamente
el inicio de sesión y la renovación de Argenbet, y el login y comprobación
de sesión de Ganamos. No se ejecutaron
sincronizaciones ni se consultaron movimientos.

## Argenbet

El propietario confirmó en Network de Chrome:

- `POST https://admin.argenbet.net/api/backoffice/v1/auth/signin`
- `Content-Type: application/json`
- Cuerpo con campos `username` y `password`.
- Respuesta HTTP 200; no se recibió su contenido privado.

El HTML público del [panel](https://admin.argenbet.net/) referencia este
[JavaScript](https://3pop.net/fe-static/9ef5b524aaa2f7762b8868fe8399213cd5d73016/assets/index-DlJ9an2W.js).
La implementación pública observada:

- El cliente `li` devuelve directamente `response.data` de Axios.
- `login` llama a `signin`, toma `s.meta` y guarda ese objeto como tokens.
- El esquema de tokens declara `accessToken`, `refreshToken`,
  `accessTokenExpirationDate` y `refreshTokenExpirationDate`.
- `exchangeToken` usa `POST /api/backoffice/v1/auth/exchange-token`, JSON.
- `refreshAccessToken` envía `{refreshToken: n.refreshToken}` y combina
  `s.meta` con los tokens previos.
- Las consultas autenticadas usan `Authorization: Bearer <accessToken>`.

Validación real autorizada, 2026-09-22 12:19 UTC, con `ArgenBetLoginAdapter`:

- `signin`: HTTP 200, `meta.accessToken` y `meta.refreshToken` presentes.
- Duración informada del access token: 600 segundos (10 minutos).
- Duración informada del refresh token: 1.209.600 segundos (14 días).
- `exchange-token`: HTTP 200, nuevo access token con duración de 600 segundos.
- La respuesta de renovación no incluyó un refresh token nuevo: el adaptador
  conserva el anterior, como requiere el cliente público.
- Se realizaron exactamente dos peticiones, exclusivamente de autenticación.
  Las credenciales se leyeron localmente; los tokens se mantuvieron en memoria
  y no se guardaron. No se cargaron credenciales en archivos `.env`.

Pendiente: recuperación ante un 401 real, expiración efectiva y acceso a
movimientos; esos escenarios no formaron parte de esta prueba autorizada.
No se deben guardar tokens o contraseñas reales en fixtures ni documentación.

## Ganamos: contrato y validación parcial

El [panel configurado](https://agents.ganamosnet.org/) referencia este
[JavaScript público](https://agents.ganamosnet.org/static/js/main.f965ccda.chunk.js).
Su clase de usuario define `baseUrl` como `<origen>/api/user` y `signIn`
envía un POST a `<baseUrl>/login` con `{username, password}` mediante
`sendQuery`. Por tanto, el cliente apunta a `/api/user/login`.

El cliente usa Axios con un cuerpo objeto (JSON) para el POST. Su función
`sendQuery` exige HTTP 200 y `body.status === 0` para considerar éxito.
`checkAuth` consulta `GET /api/user/check`; el perfil se extrae de
`body.result`, `body.data.result` o `body.data` según la respuesta.

### Prueba real autorizada — 2026-09-22 12:41 UTC

El POST requiere contexto de navegador: enviar `Origin` con el origen del
panel y `Referer` con ese origen más `/`. Sin ambos encabezados la prueba
recibió HTTP 400, `status: 1`, con validación `request_from` ausente. Con
ambos, el servicio procesa las credenciales; no se añadió un campo inventado
al cuerpo JSON.

| Agente | Login | Comprobación `/api/user/check` |
|---|---|---|
| adminbtc | HTTP 400, status -3: usuario o contraseña inválidos | No ejecutada |
| adminzeus | HTTP 200, status 0 | HTTP 200, status 0; ID y usuario coinciden |
| adminroyal | HTTP 200, status 0 | HTTP 200, status 0; ID y usuario coinciden |
| admbigwin | HTTP 200, status 0 | HTTP 200, status 0; ID y usuario coinciden |
| amdfarabet | HTTP 400, status -3: usuario o contraseña inválidos | No ejecutada |
| adminimperio | HTTP 200, status 0 | HTTP 200, status 0; ID y usuario coinciden |

Los logins correctos entregaron una cookie `session`, `Path=/`, sin Domain
explícito y con expiración a los 30 días; también `spid` y varias cookies
antiguas con fecha de borrado. El adaptador descartó las cookies vencidas y
la sesión resultante pasó `/api/user/check` para el agente esperado.

Las credenciales y cookies se mantuvieron en memoria, sin guardarlas ni
mostrarlas. No se consultaron movimientos. Falta corregir las credenciales
de las dos cuentas rechazadas y validar reautenticación por vencimiento real;
los tests simulados ya cubren reintentos y aislamiento por agente.

## Argenbet: consulta de movimientos autorizada — 2026-09-22

Durante la validación acotada a `adminroyal`, agosto de 2026,
`GET /api/backoffice/v1/account-transfers/player` rechazó `limit=50` con
HTTP 400: `limit: Too big: expected number to be <=30`.
El límite fijo del conector se ajustó a **30**, sustituyendo la referencia
histórica de 50 del plan. Una página con `limit=30` devolvió HTTP 200,
objeto `{items: [...]}`, con 30 filas, `id` y `amount` de tipo string.
No se cambiaron las fechas, el agente ni el importador de Excel.

### Precisión de importes: criterio autorizado

La consulta autorizada devolvió 58 páginas: 1.715 movimientos con IDs únicos
y 184 jugadores. La auditoría se realizó en memoria; sólo se guardó un informe
agregado, sin filas de movimientos, tokens ni usuarios individuales.

- Cargas: 1.573 movimientos, suma exacta **22.898.554,00000**.
- Retiros: 142 movimientos, suma exacta **14.920.991,66717**.
- Tres movimientos tienen fracciones de centavo; máximo observado: cinco decimales.
- Redondeando cada fila a centavos, el total de retiros es **14.920.991,67**,
  coincidente con la referencia histórica. El exportador de consola ya aplica
  `Math.round(v * 100) / 100` por movimiento.

El conector rechazó la normalización antes de insertar movimientos o jugadores,
conforme a la regla original «sin redondear». Las ejecuciones fallidas quedaron
en `casino_sync_attempts`. La carga y su repetición para verificar idempotencia
siguen pendientes; no presentar esta auditoría como una importación exitosa.
El propietario autorizó conservar el importe original exacto y usar centavos
para los totales operativos. Se implementa redondeo decimal HALF_UP por
movimiento sobre su magnitud, con el original firmado conservado como string
en `raw_detalles` JSON (`amount_original`). No se modifica el importador Excel
ni la precisión de las columnas monetarias. La validación de la carga se
documentará al completarse.

Tras ajustar el límite de página a 30, la suite raíz pasó: 373 tests aprobados
y uno omitido.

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


## Ganamos: validación de movimientos autorizada, bloqueada por conectividad

El 2026-09-22 el propietario autorizó `adminroyal`, agosto de 2026, carga
únicamente local y repetición para comprobar idempotencia. El sondeo previo
de un día falló antes de recibir respuesta de login: `EHOSTUNREACH`. La
consulta pública sin credenciales al mismo origen falló igual; Argenbet
respondió HTTP 200 desde la misma sesión. La resolución del sistema entregó
sólo direcciones IPv6 para Ganamos y la consulta DNS A devolvió NXDOMAIN.
Esto describe lo observado desde este entorno, no prueba una caída global.
No se descargaron ni insertaron movimientos de Ganamos; no se rechazaron
credenciales por parte del servidor, ya que no hubo respuesta HTTP.
Se solicitó comprobar en Chrome la URL actual del panel.

Auditoría offline delegada a Claude: revisar la semántica de zona horaria de
`date_from`/`date_to` antes de importar. El conector envía medianoche sin zona
y convierte `created_at` UTC a fecha argentina. Si el servidor interpreta
los filtros también en UTC, habrá un desfase de tres horas en los límites
del mes. La interpretación de los filtros requiere evidencia real; no se
cambió especulativamente el contrato. También queda por comprobar si el
endpoint de movimientos exige Origin/Referer y la semántica de
`result.details.total_count` como control de completitud.

### Revisión en Chrome con adminroyal — 2026-09-22

El propietario confirmó la URL y abrió la sesión adminroyal (ID 24044323).
Se verificó en su pestaña el reporte Depositos/Retiros Jugadores, selección
Usuario, depósito/retiro activos, bonus/directos/más alto desactivados.
El preajuste El mes pasado seleccionó 01.08.2026 a 01.09.2026.
Totales visibles: depósitos 50.245.593; retiros 25.961.577,20.
El detalle mensual se rechaza explícitamente por límite de 24 horas.

Se consultaron mediante el calendario y Aplicar filtro/Cargar operaciones:
- 01.08 a 02.08: depósitos 1.154.950; retiros 1.169.012,60; 0 registros.
- 31.08 a 01.09: depósitos 1.640.140; retiros 315.000; 0 registros.

Esto confirma discrepancia entre agregados y detalle para esas dos ventanas,
no demuestra por sí solo una política de retención ni ausencia en todo el mes.
La API directa volvió a autenticar con HTTP200/status0, pero movimientos
devolvieron HTML de verificación de navegador (Servicepipe), no JSON.
No se copiaron cookies ni se intentó eludir esa verificación. No se insertaron
movimientos Ganamos; la carga mensual y validación de idempotencia permanecen
pendientes hasta obtener detalle verificable mediante el servicio o un export
histórico. No inferir jugadores ni transacciones desde los totales agregados.
