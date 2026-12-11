# Recuperación de Ganamos desde Opera y Nstbrowser — 01/10/2026

Solicitud: intentar recuperar los movimientos faltantes desde los navegadores
indicados por el titular, con consultas secuenciales y pausadas.

## Recuperación descargada y validada — 01/10/2026, 11:25 ART

El titular autorizó usar las credenciales de los agentes del documento local.
Se usaron únicamente para el inicio de sesión normal de Ganamos, sin incluirlas
en este informe ni en los archivos de resultados. Opera permitió iniciar sesión
como `adminzeus`; Nstbrowser permitió iniciar sesión con los seis agentes,
comprobando su identificador de cuenta antes de cada descarga.

| Agente | Días completos descargados | Movimientos validados | Pendiente |
| --- | --- | ---: | --- |
| adminroyal | 22–30/09 | 1.156 | Ninguno en ese rango |
| adminbtc | 22–30/09 | 688 | Ninguno en ese rango |
| admbigwin | 22–30/09 | 1.140 | Ninguno en ese rango |
| adminfara | 22–30/09 | 287 | Ninguno en ese rango |
| adminzeus | 22–30/09 | 2.078 | Ninguno en ese rango |
| adminimperio | 22–30/09 | 547 | Ninguno en ese rango |

Total: **54 días por agente completos**, **5.896 movimientos** y **56 archivos
fuente**. Todos los agentes tienen los nueve días del 22 al 30 de septiembre.
La descarga parcial inicial de `adminzeus` del 22/09 (200 filas) quedó
reemplazada para fines de cobertura por una descarga completa de 289 filas.
Los 200 IDs anteriores están presentes y coinciden en importe, operación,
fecha y participantes; no se sumaron dos veces al resultado.

La Mac se bloqueó durante el guardado del último día de `adminfara`. Tras la
intervención del titular, se retomó en ese punto y se completó la recuperación.
No quedan archivos diarios pendientes para el rango indicado.

### Método y controles de esta recuperación

- Se observó la consulta de historial del panel y se abrió su respuesta JSON
  en el navegador autenticado, con `role=0`, depósitos y retiros activados,
  fechas de un día cerrado y páginas de hasta 500 filas. Se guardó cada
  respuesta mediante el diálogo normal del navegador en Descargas.
- Una consulta amplia de nueve días devolvió un timeout SQL del proveedor
  (`QueryCanceled`); por eso se continuó con intervalos diarios. Los días 22 y
  25 de `adminimperio` también agotaron el tiempo del servidor y se recuperaron
  en dos mitades consecutivas: 00:00–12:00 y 12:00–24:00 ART. Las mitades
  sumaron respectivamente 37 y 67 movimientos, con cobertura continua y sin
  solapamientos. No se interpretaron esos timeouts como bloqueos de la cuenta.
- Se mantuvo una sola consulta en curso y pausas explícitas de al menos
  15 segundos por día, además del tiempo de navegación, guardado y validación.
  No hubo cambios de DNS, proxy, huella, certificados ni permisos. El ritmo
  efectivo de esta ejecución reemplaza la pauta preliminar de un minuto por
  día de la sección histórica inferior.
- Los intentos independientes por CLI fallaron por resolución DNS
  (`ENOTFOUND`) antes de obtener una respuesta HTTP. Una pestaña de Opera
  también presentó `ERR_NAME_NOT_RESOLVED`. Ninguno acredita un rechazo nuevo
  de autenticación de Ganamos ni que el acceso desde Railway esté resuelto.
- El validador conserva los lexemas numéricos de IDs e importes, normaliza las
  fechas al día local con el adaptador existente, comprueba el total informado,
  la continuidad de páginas e intervalos, el final de paginación y la ausencia
  de IDs duplicados dentro de cada día. La revisión final comprobó además
  cero duplicados entre días o agentes y cobertura de los 54 pares esperados
  de agente/fecha. Cada artefacto y fuente tiene un hash de contenido.
- La comprobación `partitionVerified` permanece en `false`: no se comparó
  cada descarga con una segunda consulta independiente del mismo día. Las
  mitades de `adminimperio` son fuentes complementarias, no una verificación
  independiente de una consulta diaria exitosa. Estos archivos acreditan la
  descarga completa según la paginación y los totales del proveedor; no
  certifican cursores de producción por sí solos.

Archivos originales: `~/Downloads/ganamos-<agente>-202609DD-page0-500.json`
y, para los intervalos divididos, `-h00-12-` o `-h12-24-` antes de `page0`.
Artefactos privados y resumen agregado:
`.local-tools/ganamos-recovery-20261001/`.
Validador: `.local-tools/validate-ganamos-browser-recovery-20261001.cjs`.
Manifiesto final con fuentes, hashes y comprobaciones:
`.local-tools/ganamos-recovery-20261001/browser-recovery-manifest.json`.

## Importación confirmada — 01/10/2026, 11:40 ART

Con autorización del titular, se importaron **5.426 movimientos nuevos**;
**470 ya existían** y se conservaron. Los **5.896** quedaron conciliados por
plataforma, ID de origen, ID operativo, agente, usuario, tipo, fecha, timestamp
e importe. Cero diferencias en los totales exactos por agente, día y tipo.
La operación fue insert-only, con locks de los importadores y una transacción;
no se reemplazaron movimientos históricos ni se cambiaron saldos del proveedor.

El preview previo terminó con rollback. Un segundo preview posterior al commit,
a las 11:41 ART, verificó las 5.896 filas y encontró **cero inserciones pendientes**.

| Agente | Nuevos | Preexistentes | Total comprobado |
| --- | ---: | ---: | ---: |
| adminbtc | 576 | 112 | 688 |
| adminzeus | 1.928 | 150 | 2.078 |
| adminroyal | 1.076 | 80 | 1.156 |
| admbigwin | 1.052 | 88 | 1.140 |
| adminfara | 274 | 13 | 287 |
| adminimperio | 520 | 27 | 547 |

A las 11:48 ART se registró la cobertura **manual** de los seis agentes hasta
el 30/09, corrida `8ada31d2-37d8-47fa-bdd2-cf83ec7cd625`, modo `range`, origen
`cli`. El registro exigió una nueva comparación bidireccional contra producción
antes de confirmar cursores. No se cambió `partitionVerified` ni se presentó
esta carga manual como una corrida automática validada.

Comprobación visual del dashboard de producción: Ganamos, todos los agentes,
22/09 inclusive–01/10 exclusivo, **5.896 movimientos**, **1.107 cuentas**,
depósitos **$73.303.859,00** y retiros **$37.309.203,96**. Se dejó esa vista abierta.

Evidencia privada: `production-preparation.json`, `production-apply.json`,
`production-preview.json` (replay posterior al commit) y
`production-completion.json` en `.local-tools/ganamos-recovery-20261001/`.

El cron existente permanece habilitado a las 04:00 ART. Tras la confirmación
explícita del titular, el 01/10 a las **12:58 ART** se completó el recálculo de
contactos: **24.888 vinculados**, seis cambios de nivel y ninguna plataforma
preservada por falta de cobertura hasta el 30/09. Persisten 20.980 niveles
estimados y 27 historias parciales anteriores; la recuperación de septiembre
no acredita integridad de toda la historia previa.

A las **13:00:49 ART** terminó Prioridades: **225.347 procesados**, **5.616
elegibles** y 219.731 omitidos según las reglas existentes. Se reutilizó la
corrida manual original, marcando su segmentación exitosa, sin crear una nueva
corrida ni volver a contabilizar las 5.426 inserciones. Evidencia adicional:
`production-metrics.json`. No se enviaron mensajes ni se activaron campañas.

La prueba real del worker de Railway empezó a las **13:01:13 ART**, modo
`apply`, cuatro plataformas y 21 agentes. Su resultado se documenta en
[importación diaria](ganamos-argenbet-daily-2026-10-01.md).

## Diagnóstico inicial conservado como antecedente

Las secciones siguientes describen el estado anterior a la autorización de
credenciales y a las descargas; la situación vigente es la de la sección anterior.

## Fechas pendientes

Lectura de producción de sólo lectura a las 09:00:24 ART:

| Agente | Última fecha con movimientos almacenados |
| --- | --- |
| adminbtc | 23/09, último registro a las 11:24 ART |
| adminzeus | 22/09 |
| adminroyal | 22/09 |
| admbigwin | 22/09 |
| adminfara | 22/09 |
| adminimperio | 22/09 |

No hay cursores certificados para Ganamos. La última fecha con registros no
certifica que ese día esté completo. Para cerrar septiembre corresponde
recuperar desde el 22/09 inclusive hasta el 01/10 exclusivo y conciliar los
IDs que ya existen. No volver a importar a ciegas todo el historial anterior.
Evidencia agregada sin jugadores: `.local-tools/whatsapp-api-audit/ganamos-browser-coverage.json`.

## Navegadores

- Opera GX estaba en un formulario de acceso de `adminzeus` con contraseña
  previamente completada. Un intento mediante el botón normal no abrió la sesión.
  El registro antiguo contenía errores de DNS y HTTP 400 del login; no todos
  tienen fecha verificable y no se atribuyen a la nueva prueba.
- Se recargó la página desde DevTools para obtener evidencia nueva: documento,
  JavaScript actual `main.eb10ea5b.chunk.js`, `/api/user/check` y configuración
  respondieron HTTP 200. La interfaz volvió al formulario sin sesión iniciada.
  Un HTTP 200 de `check` no acredita autenticación: el panel sigue pidiendo acceso.
- Nstbrowser tenía una sesión de Meta abierta; se preservó y se abrió una pestaña
  nueva en `https://agents.ganamosnet.org/`. Cargó correctamente el formulario
  de Ganamos sin una sesión iniciada.
- Se pidió al titular iniciar sesión con `adminroyal` en Nstbrowser, sin compartir
  la contraseña en el chat. No se cambiaron proxy, huella, DNS, certificados,
  permisos ni credenciales de ninguno de los navegadores.

## Plan inicial, previo al acceso autenticado

No se solicitó una exportación masiva ni se descargaron movimientos nuevos en
estos intentos. No se modificó producción, cron, cursores o campañas.

Una vez iniciada la sesión, comprobar la cuenta e intentar primero un solo día
cerrado. Preferir el exportador normal del panel. Procesar una cuenta y una
consulta a la vez; dejar al menos 15 segundos entre solicitudes iniciadas
manualmente y un minuto entre días. Guardar y verificar cada archivo completo
antes de continuar, sin mezclar sesiones ni agentes.

Ante 401/403, 429, CAPTCHA o HTML de verificación: detenerse, respetar
`Retry-After` si existe y resolver el acceso por el flujo oficial. No rotar
identidades ni perfiles para eludir un rechazo. Las pausas reducen carga pero
no garantizan que el proveedor permita la exportación.

La validación posterior debe conservar IDs/importes exactos, detectar páginas
truncadas o repetidas y conciliar fechas e identidades contra producción antes
de aplicar cualquier nueva carga. Una descarga parcial se conserva como tal,
sin declararla cobertura completa ni avanzar cursores.
