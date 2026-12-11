# Integración de contactos sobre producción — 28/09/2026

**Completada en producción.** SHA final `4da994c83bcb01fd9c471e21b053dddb02667991`, panel `5ad2efb7-d0f2-412f-b4f4-d1bab74bf4ad` y worker `99ed00d0-37da-4503-9bf2-3b57020b7056`, ambos SUCCESS. Recálculo confirmado, respaldos verificados y corrida completa del proceso diario aprobada. Acceso funcional: https://whatsapp-panel-production-f768.up.railway.app. La incidencia del dominio personalizado se detalla abajo.

Origen autorizado: `110f86d01db15880c76af8d8777599ef40a60079`, rama de transporte `handoff/contactos-segmentacion-20260928`.

## Fuente y preservación

Se verificó en Railway que el panel vigente era `fd550d54-fdfd-4dd6-8225-6b9380564306`. Sus 841 archivos coinciden con el manifiesto de la corrección de plantillas. Se creó una rama aislada sobre ese snapshot y se aplicó sólo el commit de transporte, resolviendo diferencias. El checkout de trabajo y sus cambios sin confirmar se preservaron; hay un respaldo privado de los archivos locales.

El worker vigente era `d74451de-9717-41be-b374-ec01e5d646a7`; sus 19 archivos coinciden con `.local-tools/priorities-audit/worker-manifest.json`. Su fuente se incorpora bajo `services/casino-exact-daily` para registrar ambos artefactos. Se conserva el runner `daily.cjs`, cron `0 7 * * *`, restart NEVER, cursores, reglas financieras y recálculo de prioridades.

## Resolución de diferencias

- Listado, conteo, selección, descarga y CSV comparten filtros. Se conserva la consulta materializada de movimientos vigente y sus modos de último movimiento y movimientos dentro del período, con límites y zona horaria de Argentina.
- La página conserva esos controles e incorpora selección entre páginas, teléfonos y rechazo de respuestas atrasadas.
- Los scripts legacy de sincronización y pipeline se conservan: ya detienen segmentación/prioridades ante fallo, parcial u omisión. No se restaura el runner antiguo del traspaso.
- El job real ejecuta el motor compartido después de completar todos los agentes y antes de prioridades. Registra estado de segmentación y revierte su transacción ante error.
- `CASINO_SEGMENTATION_PRESERVE_ACTIVITY_PLATFORMS=ganamos,argenbet` conserva actividad y antigüedad de contactos vinculados a esas plataformas, incluyendo personas con varias cuentas. El nivel, métricas y riesgo se recalculan. La preservación debe retirarse sólo después de comprobar cobertura actual por agente. Las cargas observadas llegan al 22/23 de septiembre; Zeus y Bet30 sí tienen cursores completos hasta el 27.
- El módulo `.js` del worker es una copia idéntica del motor del panel; verificar su hash en cada publicación conjunta.

## Validación

- PostgreSQL temporal exclusivo `127.0.0.1:55438`, datos ficticios: 16 pruebas del motor, 6 de Excel, 22 de endpoints/filtros y 12 del runner diario, sin omisiones en su ejecución final.
- Suite combinada frontend: 67 pruebas aprobadas, incluyendo regresiones de movimientos y validación de plantillas.
- Total: **101 pruebas distintas** (67 frontend, que incluyen las 22 de contactos, más 16 del motor, 6 de Excel y 12 del worker).
- Build con Node 20 y Next.js 16.2.3; TypeScript sin errores.
- Staging `d8138db6-6a78-4760-8da6-dc4132dbb554` SUCCESS. Se descubrió que apuntaba a producción y se separó antes de las pruebas: base exclusiva `contacts_stage_20260928` en el PostgreSQL Railway de staging, credenciales de sesión independientes, scheduler y sync deshabilitados.
- Smoke HTTP autenticado aprobado: importación transaccional, etiquetas exclusivas, ficha con dos plataformas, filtros y paridad de audiencias, rechazo sin sesión y rechazo de exportación al operador sin permiso.

## Impacto previo

Simulación con rollback: 24.876 vinculados, 978 cambios de nivel entre ellos, 21.052 estimaciones históricas y 27 historiales parciales. Hay además 559 contactos sin vínculo respaldado: 457 tenían nivel derivado y 520 tenían fecha. Se investigó el desacuerdo entre panel explícito y agente fuente, además de las ambigüedades; no se fuerza asociación por nombre. La limpieza elimina métricas/etiquetas exclusivas sin sustento, no contactos ni etiquetas personalizadas.

La evidencia privada y los respaldos de campos afectados están fuera del repositorio, en `.local-tools/contacts-integration-20260928/`. Se incluyen `casino_accounts`, `platforms` y timestamps además de niveles, métricas, etiquetas con IDs y campos de `casino_players`. Los archivos comprimidos se vuelven a leer y verificar con conteos y SHA-256.

La publicación y el recálculo se registran a continuación. Revertir sólo la imagen no revierte los datos. Los identificadores anteriores de panel y worker indicados arriba permiten restaurar aplicación; la restauración de datos debe usar el respaldo previo y comprobar que no sobrescribe modificaciones posteriores.

## Acta de producción

- Rama local: `integration/contactos-production-20260928`.
- SHA de integración inicial: `a97fa05f2554ae50a5f6d13db0f77c8a4dbdb39a`, seguido por la corrección validada `4da994c83bcb01fd9c471e21b053dddb02667991`.
- Panel inicial: `fb9e2f02-4e26-40fd-8c0e-1954390015d5`, reemplazado por el despliegue final `5ad2efb7-d0f2-412f-b4f4-d1bab74bf4ad`, SUCCESS.
- Worker: `99ed00d0-37da-4503-9bf2-3b57020b7056`, SUCCESS.
- Ambos motores son idénticos por SHA-256. Las fuentes del paquete están en la rama; el checkout original permanece sin reemplazos.
- Ensayo real con rollback aprobado: 24.876 vinculados, 978 niveles distintos, limpieza de 559 sin vínculo; cero niveles inconsistentes, cero familias exclusivas duplicadas, actividad/antigüedad preservadas en 188 contactos. El ensayo incluyó triggers reales.
- Respaldo verificado del ensayo: 225.328 contactos, 98.587 etiquetas casino y 57.786 perfiles; gzip legible, conteos y SHA-256 guardados. El recálculo definitivo toma otro respaldo en su propia transacción y conserva también el estado posterior para un rollback condicionado.
- Rollback de datos: `.local-tools/contacts-integration-20260928/restore-data.cjs` ensaya por defecto con rollback; `--restore-and-commit` confirma. Compara el estado posterior respaldado y aborta si hubo cambios posteriores, para no pisar trabajo nuevo. No se ejecutó restauración permanente.

### Incidencia de dominio

Al verificar el panel, `royalpulse.tech` resolvió a `198.54.117.242` tanto en `1.1.1.1` como en `8.8.8.8`; HTTPS rechaza la conexión. Railway conserva el dominio asociado desde mayo, sin modificaciones en esta integración. La URL de servicio `https://whatsapp-panel-production-f768.up.railway.app` responde 200 en `/login`. No se atribuye el problema DNS al despliegue ni se cambió el DNS del registrador.

La herramienta de navegador no permitió completar validación visual (falló su conexión de control). Las verificaciones funcionales son pruebas de código, HTTP autenticado y PostgreSQL.

### Recálculo confirmado

Transacción iniciada el 28/09 a las 22:56:27 UTC y confirmada a las 23:08:23 UTC (20:08 Argentina). Ese intervalo incluye transferencia y verificación de respaldos antes y después; no es sólo tiempo SQL.

- 24.876 contactos vinculados; 978 cambios de nivel entre ellos.
- Limpieza de métricas/etiquetas exclusivas sin vínculo respaldado en 559 contactos, sin borrar contactos.
- 188 contactos con actividad/antigüedad protegidas por cobertura atrasada.
- 21.052 estimaciones históricas y 27 historiales parciales identificados; no se presentan como historia completa.
- Cero niveles inconsistentes y cero duplicados de familias exclusivas.
- Respaldo antes: 225.328 contactos, 98.587 etiquetas casino y 57.786 perfiles. Respaldo después: 225.328 contactos, 108.503 etiquetas casino y 57.786 perfiles. Los hashes previos coinciden exactamente con el ensayo, confirmando que esos campos no cambiaron entre ambas ejecuciones.
- Evidencia: `recalculation-applied.json` y sus seis archivos comprimidos, todos verificados. La copia posterior permite detectar modificaciones posteriores antes de restaurar.

Para rollback coordinado: pausar el job, restaurar la aplicación desde los snapshots anteriores y ensayar la restauración de datos; confirmar sólo después de resolver cualquier conflicto detectado. Tras restaurar contactos, volver a recalcular prioridades para no conservar puntajes derivados de la segmentación nueva. El restaurador aborta si detecta cambios posteriores; no los sobrescribe automáticamente.

### Corrección del filtro detectada en verificación productiva

La comprobación HTTP encontró un 500 por `Query read timeout` en rangos de movimientos. Se ajustó el plan de consulta sin modificar el motor ni repetir el recálculo: materialización de vínculos, estadísticas, filtro de audiencia sobre la tabla temporal y movimientos agregados por cuenta. Una conexión dedicada limita cada sentencia a 60 segundos, sin ampliar el timeout global. La medición real con rollback fue de 13–14 segundos para Zeus, incluida una búsqueda estrecha y otra amplia. No se mantienen tablas permanentes ni cachés de métricas.

Se restauró la columna CSV de días desde el último movimiento —o el último dentro del período— incluyendo retiros, y la importación usa zona horaria Argentina igual que CLI y worker. Las 22 pruebas de contactos y la compilación volvieron a pasar.

Staging final `f5df6587-49ec-411f-9a86-c7bf91cf329a`, SUCCESS: smoke HTTP aprobado el 28/09 a las 23:21:32 UTC, incluyendo valores exactos de días en CSV y timestamp de importación a medianoche Argentina. SHA candidato final `4da994c83bcb01fd9c471e21b053dddb02667991`; conserva el motor del worker publicado desde `a97fa05`.

La comparación independiente de respaldos contó **1.435 cambios de nivel totales**, de los cuales 978 son entre vinculados y 457 son retirada de niveles sin vínculo respaldado. Conservó exactamente los 225.328 IDs de contactos. El enriquecimiento afectó `casino_accounts` en 4.379 y `platforms` en 1.580; esos campos están respaldados.

### Proceso diario verificado

Se disparó manualmente el mismo despliegue `99ed00d0-37da-4503-9bf2-3b57020b7056`, conservando cron y configuración. Corrida completa del 28/09, 23:16:02–23:24:07 UTC:

- Zeus `bbd5316e-864b-4676-9985-f4952a5b1578`: 6/6 agentes, 12 rangos, 7.653 movimientos consultados, cero inserciones y cero fallos.
- Bet30 `380ab2e3-64e0-430a-b057-c781feb18aba`: 6/6 agentes, cero fallos y cero inserciones. Los 12 cursores quedan hasta el 27/09.
- Segmentación `success` después de ambas plataformas: 24.876 vinculados y **cero cambios de nivel adicionales**, preservando Ganamos/Argenbet.
- Prioridades: 225.336 procesados, 1.083 elegibles, 224.253 excluidos; 133.927 ms. Evento `daily_finished`, cero agentes fallidos.
- Consulta independiente posterior: 225.328 contactos no eliminados, cero familias de etiquetas duplicadas, job de prioridades sin lock activo y cero conexiones abiertas del worker. Los ejemplos quedaron: Andrea03zz `vip/frecuente`, Ale8676z y Agus796z `bajo/inactivo`, con sus fechas verificadas.

Esto valida una ejecución controlada del job publicado. No se afirma haber esperado la siguiente ejecución programada: continúa prevista para 29/09 a las 04:00 Argentina (`0 7 * * *`). La pausa del pipeline legacy se conserva.

### Cierre y verificación final

Panel final publicado a las 23:27:27 UTC. Smoke productivo aprobado a las 23:28:57 UTC: salud, rechazo sin sesión, los tres contactos de referencia, paridad de listado/selección/descarga/CSV, ambos modos de movimientos y endpoint de plantillas. La comprobación amplia de Zeus terminó a las 23:30:50 UTC: **1.108 contactos**, coincidentes con la consulta SQL independiente, selección y CSV.

La rama local `integration/contactos-production-20260928` apunta al SHA final; no se publicó la rama de transporte ni se reemplazó el checkout de trabajo. `workspace-preservation-final.json` confirma cero archivos originales alterados. Este acta es el único archivo agregado fuera de la carpeta privada de evidencia. Fuente final y manifiesto de 872 archivos: `release-final-source.tar.gz` y `release-final-manifest.json`. Evidencias finales: `production-smoke.json`, `production-wide-smoke.json`, `daily-config-final.json`, `daily-events.json` y `final-data-check.json`.
