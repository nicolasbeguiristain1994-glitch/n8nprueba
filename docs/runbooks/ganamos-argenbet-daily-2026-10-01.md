# Importación diaria de Argenbet y Ganamos — 01/10/2026

## Actualización operativa: colector local activado, 01/10 a las 15:26 ART

El titular eligió la opción de ejecutar Ganamos y Argenbet desde esta Mac.
La tarea de Codex `carga-diaria-de-ganamos-y-argenbet` está **ACTIVE**, todos
los días a las **08:00 ART**, con destino a esta misma conversación. El
procedimiento vigente es [casino-local-daily.md](casino-local-daily.md).

Railway quedó limitado a **`zeus,bet30`** en modo `apply`, cron **04:00 ART**.
Se reutilizó la imagen existente: despliegue
`9ea7d5c0-b6c0-4d6f-8560-5e79fcd7cf14`, `SUCCESS`, sin subir el checkout.
Se verificaron `CASINO_SYNC_PAUSED=true`, `CONNECTIVITY_ONLY=0` y
`SOURCE_PROBE=0`. La consulta final no tenía eventos de ejecución: no se
atribuye a este despliegue una nueva corrida exitosa de Zeus/Bet30.

Validación de la ruta local: 27 pruebas pasadas; Ganamos/adminzeus 30/09,
209 movimientos descargados nuevamente mediante Nstbrowser y conciliados
con sus mitades (60 + 149), replay aplicado con cero inserciones; Argenbet,
tres agentes y dos días, 266 movimientos comparados sin diferencias ni
inserciones. El chequeo de las **15:25:33 ART** confirmó los nueve cursores
hasta el 30/09. No se certificó aquí una nueva corrida completa de los seis
agentes de Ganamos: su cobertura general proviene de la recuperación previa.

Primera ejecución ordinaria: **02/10 a las 08:00 ART**, para cerrar el 01/10.
Requiere Mac encendida, Codex abierto y escritorio disponible para Nstbrowser;
una verificación personal del proveedor sigue siendo una dependencia humana.
Los datos del 22–30/09 siguen completos en producción. Evidencia adicional:
`.local-tools/casino-local-daily/verification-20261001/` y
`.local-tools/whatsapp-api-audit/local-daily-railway-split.json`.

---

## Investigación de una solución automática — desde 13:23 ART

Una consulta local espaciada de Ganamos, con las mismas credenciales del worker,
confirmó login e identidad HTTP 200 JSON; el historial devolvió HTTP 200
`text/html`, 2.531 caracteres, sin la estructura de la app y con una coincidencia
de los marcadores `captcha|cf-chl|challenge-platform`. Es evidencia compatible
con un control de navegador, no datos financieros ni prueba de un proveedor
concreto de CAPTCHA. No se procesó esa página como un historial vacío ni se
intentó completar o eludir una verificación.

La consulta mínima de Argenbet desde esta Mac terminó a las **13:29:23 ART**:
login HTTP 200 y tres páginas JSON, **72 movimientos** del agente `adminbtc`
del 30/09. Cada página respondió en 337–417 ms. Las credenciales fueron leídas
en memoria desde Railway; no hubo acceso a PostgreSQL durante esa prueba.

El diagnóstico comparable en Railway (`09804189-0991-4ccb-b9f9-da0b158a289a`)
comenzó a las 13:29:48 ART. Login HTTP 200 JSON en 773 ms; la consulta del
historial terminó por timeout, sin respuesta HTTP, a las 13:31:48 ART.
Esto acredita una diferencia de acceso entre los dos entornos; no determina
por sí solo si la causa es una regla de red del proveedor, su protección de
aplicación u otro fallo de transporte. El primer temporizador individual no
interrumpió antes que el límite global; se reforzó con controladores y timers
explícitos antes de la última comprobación.

La última prueba remota (`f8a0fac1-effe-41b9-87e6-2d57d76b3a84`) terminó a las
**13:37:44 ART**. Primer login: timeout efectivo de 20.002 ms. Único reintento,
tras cinco segundos de pausa: `UND_ERR_CONNECT_TIMEOUT` a los 10.005 ms,
sin estado HTTP. Finalizó como `AUTH_NETWORK_UND_ERR_CONNECT_TIMEOUT`, dos
peticiones, cero consultas de historial y cero escrituras. Esta vez el fallo
fue anterior a la respuesta HTTP y no permite concluir rechazo de credenciales.
El transporte desde Railway es inestable incluso antes de consultar datos;
no se arregló aumentando reintentos ni se sustituyó por respuestas vacías.

Se añadió un modo de diagnóstico explícito al worker que no abre la base de
datos: `CASINO_EXACT_DAILY_SOURCE_PROBE=argenbet`. Sólo consulta un agente y un
día, espaciando solicitudes y filtrando todos los logs. La versión final tiene
**22 pruebas aprobadas**, incluidas dos integraciones PostgreSQL locales y una
respuesta cuyo cuerpo queda esperando. El modo normal requiere dejar esa
opción en `0`; desplegar el diagnóstico no equivale a habilitar una nueva carga.

Restauración verificada a las **13:40:36 ART**: deployment
`986362d8-cfb6-44bc-9f86-13f3867e693d` en `SUCCESS`, cron `0 7 * * *`, comando
`node daily.cjs`. Configuración leída de nuevo: habilitado, `apply`, cuatro
plataformas, pipeline antiguo pausado, `CONNECTIVITY_ONLY=0` y `SOURCE_PROBE=0`.
El diagnóstico quedó apagado; las pruebas de esta investigación no insertaron
movimientos ni modificaron contactos. La restauración del cron no significa
que Argenbet/Ganamos hayan superado una importación remota completa.

Evidencia adicional en `.local-tools/whatsapp-api-audit/`:
`ganamos-daily-local-readiness.json`, `provider-probe-local-20261001.json`,
los archivos `daily-extensions-status-<deployment>.json` de las tres versiones
indicadas y `daily-extensions-final-config.json`. Se preparó el pedido de
soporte siguiente, pero no se envió ni se creó un caso sin instrucción del titular.

### Caminos viables y condiciones

1. **Servidor autónomo (preferido para producción):** acordar con los proveedores
   el acceso autorizado al API de lectura o una exportación diaria servidor a
   servidor. Si requieren una lista de IPs permitidas, Railway ofrece IPs de
   salida fijas en el plan Pro. El servicio actual tiene IP fija e IPv6 saliente
   desactivados; no se modificaron para intentar sortear los rechazos. Primero
   debe confirmarse el método admitido por el proveedor; una IP fija por sí sola
   no demuestra que vayan a aceptar el acceso.
2. **Recolector en esta Mac:** Argenbet tiene lectura local comprobada; Ganamos
   podría recogerse mediante la sesión normal del navegador, con descargas
   secuenciales y validación antes de insertar. Requiere Mac encendida, conexión,
   sesión de escritorio/navegador disponible y posible intervención del titular
   ante verificaciones. Esta vía no es una garantía de operación desatendida
   ni quedó instalada mientras se consulta esa restricción operativa.

Fuentes oficiales: [red saliente Railway](https://docs.railway.com/networking/outbound-networking),
[IPs de salida fijas](https://docs.railway.com/networking/static-outbound-ips).
Se preserva el cron de las 04:00 ART y no se instala otro scheduler que duplique
sus escrituras.

### Texto preparado para el soporte del proveedor (no enviado)

> Necesitamos una importación diaria de sólo lectura de nuestras cuentas de
> agentes al panel interno. Desde la Mac el acceso funciona, pero desde nuestro
> servicio Railway no completa las consultas. El 01/10/2026, aproximadamente
> 13:06–13:31 de Argentina, Argenbet aceptó el login y el endpoint
> `/api/backoffice/v1/account-transfers/player` agotó el tiempo de espera;
> Ganamos respondió HTTP 403 en `/api/user/login`. Desde la Mac, Ganamos aceptó
> login e identidad, pero el historial respondió HTML con indicios de
> verificación de navegador. ¿Ofrecen API de lectura para integración, una
> exportación programada o autorización de IPs de servidor? Podemos enviar las
> IPs fijas por el canal que indiquen y respetar sus límites de consulta.

No incluir contraseñas, tokens, cookies ni información de jugadores en la consulta.

## Confirmación del titular y recálculo — 01/10/2026, 13:01 ART

El titular autorizó expresamente la prueba real del worker y el recálculo
pendiente. A las 12:58 ART se confirmó la segmentación sobre la misma corrida
manual `8ada31d2-37d8-47fa-bdd2-cf83ec7cd625`: 24.888 contactos vinculados, seis
cambios de nivel, ninguna plataforma excluida por falta de cobertura hasta el
30/09. A las 13:00:49 ART terminó Prioridades: 225.347 procesados y 5.616
elegibles. No se reinsertaron movimientos ni se duplicó la corrida manual.
Evidencia: `.local-tools/ganamos-recovery-20261001/production-metrics.json`.

Se volvió a leer la configuración real a las 12:57:50 ART: `apply`, habilitado,
cuatro plataformas, diagnóstico apagado y pipeline antiguo pausado. El reinicio
manual del worker fue aceptado y el evento **`daily_started` de las 13:01:13
ART** confirma que comenzó una ejecución real de 21 agentes hasta el 30/09;
el estado `SUCCESS` del deployment por sí solo no se usó como comprobación.

### Resultado de acceso a fuentes — 13:09 ART

| Plataforma | Agentes correctos | Filas comprobadas | Nuevas | Resultado |
| --- | ---: | ---: | ---: | --- |
| Zeus | 6/6 | 7.135 | 0 | Replay 29–30/09 correcto |
| Bet30 | 6/6 | 1.005 | 0 | Replay 29–30/09 correcto |
| Argenbet | 0/3 | 0 | 0 | `adminbtc`: `OPERATION_TIMEOUT`; otros dos: `SOURCE_NETWORK_FAILED` |
| Ganamos | 0/6 | 0 | 0 | `AUTH_HTTP_403` en el inicio de sesión de cada agente |

IDs de la prueba real:

- Zeus: `1cc5b01e-ec9b-4c5f-81a8-d1b8533b64d2`.
- Bet30: `caa05a84-013c-4c14-9c83-68f64e62ef68`.
- Argenbet: `b09f9158-29fe-45c2-852b-e423b0beaa87`.
- Ganamos: `4db3eb3c-bfbc-429f-a453-8d10ed1f85c1`.

Los fallos de Argenbet/Ganamos conservaron su cobertura previamente confirmada
hasta el 30/09; no se registraron como días vacíos ni se inventó cobertura.
La lectura de logs tuvo un timeout local transitorio, resuelto consultando
directamente el deployment. Ese fallo de monitoreo no se atribuyó al proveedor.

**La automatización de Argenbet y Ganamos continúa sin validar**, aunque está
programada y los datos recuperados están en producción. No se interpreta un
403 como prueba de contraseña incorrecta, ni un fallo de red como un 403.
No se cambiaron proxies, DNS, huellas ni verificaciones de seguridad. Tras
los rechazos de esta corrida no se repitieron manualmente las autenticaciones.

Para cerrar este pendiente, el administrador de cada proveedor debe revisar
el acceso de servidor al endpoint de historial (Argenbet) y al inicio de sesión
(Ganamos), indicando el método autorizado de integración. Evidencia útil para
esa consulta: ejecución del 01/10/2026 entre 13:06 y 13:09 ART; Argenbet
`GET /api/backoffice/v1/account-transfers/player` con timeout/error de red,
Ganamos `POST /api/user/login` con HTTP 403. El acceso desde el navegador y la
copia manual no acreditan que esos endpoints acepten el acceso desde Railway.
No se envió una solicitud a esos proveedores ni se abrió un caso de soporte.

Los eventos sanitizados de esta ejecución quedan en
`.local-tools/whatsapp-api-audit/daily-authorized-run-20261001.json`.

### Cierre de la corrida — 13:12:43 ART

El evento `daily_finished` confirmó el cierre en `apply` con **nueve agentes
fallidos** y doce correctos. El recálculo posterior de contactos terminó a las
13:10:21 ART (24.888 vinculados, cero cambios adicionales, ninguna plataforma
preservada); Prioridades terminó a las 13:12:43 ART con 225.347 procesados y
5.616 elegibles. El worker reporta fallo global si alguna fuente falla; no debe
presentarse esta ejecución como un éxito integral.

La consulta independiente de producción de las 13:11 ART comprobó:

- 21 cursores hasta el 30/09; los nueve de Ganamos/Argenbet conservan la
  cobertura previamente validada, sin avance atribuido a esta prueba fallida.
- Ganamos: 5.896 movimientos del 22 al 30/09, con los mismos conteos y sumas
  por agente que la importación confirmada.
- Argenbet: 1.411 movimientos en ese rango, 1.411 originales, cero diferencias
  de precisión ni redondeo y cero identidades duplicadas en ambas plataformas.
- Las dos reglas de automatización de mensajes siguen inactivas.

La configuración se leyó de nuevo a las 13:12:34 ART y permanece habilitada,
`apply`, cuatro plataformas, conectividad de diagnóstico apagada y pipeline
antiguo pausado. Cron configurado: **04:00 ART diariamente**. El próximo día
cerrado por intentar es el 01/10 en la ejecución prevista del 02/10. La existencia
del cron no resuelve los fallos de acceso documentados y no acredita una futura
carga completa hasta que se observe una corrida exitosa de esas dos fuentes.

Lectura final de Railway a las **13:13:51 ART**: deployment `CRASHED` por la
salida no exitosa de esta corrida, con `daily_finished` presente y cron
`0 7 * * *` / comando `node daily.cjs` conservados. No hubo relanzamiento
automático ni otro intento manual posterior al cierre.

## Actualización de producción — 01/10/2026, 11:48 ART

Ganamos fue recuperado mediante los navegadores autorizados y se importó a
producción con comparación exacta: **5.426 nuevos + 470 existentes = 5.896
movimientos**, seis agentes, 22–30/09. El replay posterior confirmó cero
inserciones pendientes y cero diferencias. El dashboard muestra esos 5.896
movimientos para el rango. Evidencia y conteos por agente en
[recuperación Ganamos](ganamos-browser-recovery-2026-10-01.md).

Los seis cursores Ganamos se registraron hasta el 30/09 mediante una corrida
manual de rango `8ada31d2-37d8-47fa-bdd2-cf83ec7cd625`, tras reconciliar la
cobertura de los archivos con la base de producción. Es evidencia de la carga
manual, no de funcionamiento automático del proveedor. Segmentación y
prioridades no fueron recalculadas durante este paso.

La configuración real de Railway se volvió a leer a las 11:35 ART: habilitado,
modo `apply`, cuatro plataformas, pipeline antiguo pausado y diagnóstico de
conectividad apagado. El deployment `cfcb2622-1945-4588-8722-ee71ec76d886`
estaba `SUCCESS`, cron `0 7 * * *` (04:00 ART), comando `node daily.cjs` y sin
eventos de ejecución nuevos. Publicación correcta no equivale a una corrida.

Una prueba local con las credenciales del worker confirmó coincidencia con las
credenciales autorizadas del documento local, login JSON y comprobación de
identidad JSON. El historial respondió HTTP 200 `text/html` y fue rechazado por
el validador. Otro intento posterior falló por `ENOTFOUND`, antes de recibir
HTTP; no constituye rechazo nuevo de credenciales. El diagnóstico remoto por
SSH no pudo ejecutarse porque esta Mac no tiene una clave SSH configurada;
no se agregó acceso persistente para ese fin.

En ese momento la revisión automática había rechazado iniciar manualmente el
worker y recalcular segmentación, métricas y prioridades sin confirmación
explícita. El titular la concedió posteriormente; la sección superior registra
su ejecución. La carga manual no acredita por sí sola funcionamiento automático
del proveedor.

## Alcance y resultado comprobado

Se extendió `services/casino-exact-daily` para los tres agentes Argenbet y los
seis agentes Ganamos. Habilitar el cron no acredita disponibilidad del proveedor.
Los resultados de cada agente quedan en las tablas de monitoreo y un fallo
conserva el último cursor confirmado; HTML o tiempo de espera nunca se convierten
en un historial vacío exitoso.

Argenbet se actualizó desde la Mac contra la base de producción, con credenciales
del worker obtenidas en memoria. Ejecución `f1e622b9-a1af-4fe4-b97a-273f8b13afad`,
01/10/2026 08:21–08:27 ART: tres agentes correctos, 27 tramos diarios del
22 al 30/09, 1.411 movimientos comprobados, 1.204 nuevos y 207 preexistentes.

| Agente | Movimientos comprobados | Nuevos |
| --- | ---: | ---: |
| adminbtc | 426 | 373 |
| adminzeus | 519 | 445 |
| adminroyal | 466 | 386 |

Los tres cursores llegan al 30/09. Se conserva el piso de cobertura anteriormente
registrado del 21/09, pero esta ejecución sólo vuelve a certificar desde el 22/09.
La segmentación finalizó correctamente a las 08:24 ART: 24.882 contactos
vinculados, una variación de nivel y actividad de Ganamos preservada por falta
de cobertura actual. Prioridades finalizó a las 08:27 ART: 225.347 procesados,
5.630 elegibles. Las dos reglas de automatización permanecen inactivas.

Una lectura independiente completa del proveedor, finalizada a las 08:27:46 ART,
volvió a comparar los 27 tramos: cero inserciones pendientes, cero originales
pendientes y cero conflictos. La consulta directa del ledger encontró cero
identidades duplicadas y cero diferencias entre el importe original y su copia
de auditoría, o entre éste y el importe operativo redondeado.

## Precisión e idempotencia

- Argenbet devuelve algunos importes con 11 y 12 decimales. La migración 135
  amplía exclusivamente la copia de origen de `numeric(28,10)` a
  `numeric(38,20)`. Fue aplicada con locks y comparación bidireccional de las
  9.256 filas anteriores: cero diferencias.
- Se preserva el literal original y se mantiene el redondeo HALF_UP a dos
  decimales del ledger operativo, compatible con la importación histórica.
  El cálculo usa enteros/decimales exactos, no `Number` para dinero.
- La identidad es `(platform, source_id)`; los UUID mantienen el hash negativo
  del importador anterior. Un conflicto de identidad, monto, fecha u original
  detiene el tramo; no sobreescribe historia.
- Días cerrados en Argentina, comprobación día completo contra ambas mitades,
  paginación de 30 en Argenbet y 500 en Ganamos, replay de los últimos dos días,
  recuperación desde el primer pendiente, máximo 31 días por agente y corrida.
- Las seis sesiones Ganamos se aíslan y validan contra su ID y usuario antes de
  consultar movimientos. No se desactivó TLS ni se eludieron verificaciones.
- La actividad/antigüedad de las plataformas incompletas se preserva al
  recalcular contactos. Las plataformas correctas pueden terminar aunque otra
  falle.

## Validación del servidor y bloqueos

El primer preview remoto (`2ade93d9-bf47-44f4-a829-2343fc5ff897`) falló al iniciar
sesión en Argenbet por tiempo de espera. Ganamos autenticó sus seis agentes,
pero devolvió HTTP 200 `text/html` al solicitar el historial; cero movimientos
insertados y sin avances de cursor para esa plataforma.

Un diagnóstico remoto separado (`4d587758-1037-4ee4-af02-1ee79a7d6592`) confirmó
resolución IPv4 y TLS válido con Argenbet. No acredita funcionamiento HTTP ni
constituye evidencia de rechazo de credenciales. El nuevo login tiene timeout
de 30 segundos y un único reintento ante error de red/5xx; no reintenta un 401.

El segundo preview (`d9da9ef7-b2ba-4b47-bb69-1842ce9f92ab`) comenzó a las
08:32:54 ART. Superó el login Argenbet, pero el primer agente agotó el límite de
120 segundos de consulta del día. Se agregó clasificación explícita
`OPERATION_TIMEOUT` para evitar registrar este caso como error genérico.
Terminó a las 08:36:05 ART sin escrituras: Argenbet 0/3, otros dos agentes con
`SOURCE_NETWORK_FAILED`; Ganamos 0/6, todos con `AUTH_HTTP_403` al iniciar sesión.
Son fallos del acceso remoto al proveedor, no rechazos nuevos de Meta. No se
deduce de ellos que las contraseñas sean incorrectas. La corrida deja Railway
en `CRASHED` por su salida 1 deliberada; no se ocultó como ejecución correcta.
IDs de monitoreo: Argenbet `f4a9a238-7dcf-4eb5-af16-fe9b93a27d19`, Ganamos
`20b6c8dd-e93e-44f9-9db5-8f84b26f616e`.

Ganamos tiene una pestaña abierta en `https://agents.ganamosnet.org/` para que
el titular inicie sesión y complete una eventual verificación. Completarla en
el navegador no garantiza que se autorice también el acceso desde Railway:
después debe repetirse la lectura de los seis agentes y comprobar el historial.
No hay caso de soporte abierto ni confirmación de habilitación del proveedor.

## Pruebas y evidencia

18 pruebas aprobadas, cero fallidas y cero omitidas con Node 20; incluye dos
integraciones en PostgreSQL temporal local. Cubren replay, rollback de cursor,
precisión de origen, límites temporales, paginación repetida, aislamiento de
sesiones, identidad, respuestas HTML, refresh acotado, bloqueo entre escritores
y preservación de actividad de plataformas incompletas.

Evidencia sanitizada bajo `.local-tools/whatsapp-api-audit/`:

- `daily-source-precision-apply.json`: migración y comparación del historial.
- `daily-extensions-argenbet-apply.log` está en `/private/tmp/`.
- `daily-argenbet-replay.json`: segunda lectura completa de Argenbet.
- `daily-extensions-verification.json`: integridad y cobertura de producción.
- `daily-extensions-status-<deployment>.json`: eventos reales del worker.
- `daily-extensions-release-manifest.json`: archivos y hashes del paquete.

Se despliega únicamente un paquete aislado del worker, sin secretos ni
exportaciones de clientes. No se publica el checkout raíz con cambios ajenos.
No se envían WhatsApp ni se inician campañas como parte de esta importación.

## Operación

Railway `casino-daily-sync`, servicio `56151abf-b88c-42bd-9a50-c9e63e077eb4`.
Cron previsto `0 7 * * *` (04:00 ART), comando `node daily.cjs`, reinicio `NEVER`.
Mantener `CASINO_SYNC_PAUSED=true`: el pipeline anterior no es seguro para
esta importación monetaria. El modo de conectividad debe quedar apagado y el
worker en `apply` después del diagnóstico.

Configuración final leída desde Railway a las **08:39:36 ART**:

```text
CASINO_EXACT_DAILY_ENABLED=1
CASINO_EXACT_DAILY_MODE=apply
CASINO_EXACT_DAILY_PLATFORMS=zeus,bet30,argenbet,ganamos
CASINO_EXACT_DAILY_CONNECTIVITY_ONLY=0
CASINO_SYNC_PAUSED=true
```

Paquete final de 28 archivos, deployment
`cfcb2622-1945-4588-8722-ee71ec76d886`, publicación `SUCCESS` confirmada a las
08:39:50 ART con cron y comando correctos. Se conserva la ejecución diaria de Zeus y
Bet30 y se agregan intentos seguros de Argenbet y Ganamos. Los fallos del proveedor
impiden certificar el flujo automático de esas dos extensiones. La lectura final
de PostgreSQL a las 08:39 ART confirmó la cobertura local Argenbet hasta 30/09,
cero duplicados y cero diferencias de importes, sin escritor activo.
La nueva imagen queda para la próxima corrida programada; los diagnósticos
remotos ejecutados y sus resultados son los indicados arriba.

La publicación de una imagen cron no es una corrida: se comprueban eventos
`daily_started`/`daily_finished` y las tablas de monitoreo. Para recuperación se
reutiliza el mismo worker, sin borrar cursores ni movimientos. Un respaldo en
esta Mac requiere que permanezca encendida y una elección explícita del titular;
no se instaló un scheduler local durante esta validación.
