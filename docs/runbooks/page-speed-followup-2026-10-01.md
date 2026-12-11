# Optimización de carga del panel — 1 de octubre de 2026

## Alcance y diagnóstico

Se midieron peticiones autenticadas de solo lectura en el panel de producción,
planes PostgreSQL y la navegación real en Chrome. No se enviaron mensajes ni se
activaron campañas, sincronizaciones o importaciones durante esta tarea.

Los mayores costos estaban en el dashboard y Caja: filtros por fecha convertían
cada fila de un historial de aproximadamente 2,76 millones de movimientos, aunque
se solicitaban siete días. Caja repetía tres consultas del mismo historial.
Conversaciones reconstruía dos veces la bandeja y normalizaba el teléfono de
más de 225.000 contactos sin un índice compatible.

La copia de trabajo contiene cambios ajenos. La publicación se preparó en una
copia aislada de la última versión desplegada, conservando los cambios de
contactos, campañas y respuestas. No se publicó la copia de trabajo completa ni
se actualizaron dependencias: la versión de Next.js de producción es 16.2.3.

## Cambios

- Predicados de fechas con índices nativos: los timestamps se comparan con los
  límites de medianoche argentina; los registros sin hora conservan su fecha.
  Los límites se aplican dentro de cada rama del libro financiero.
- Los alias de agentes se resuelven desde el filtro, evitando repetir toda la
  transformación para cada movimiento. Se conservan mayúsculas, espacios,
  equivalencias específicas de plataforma y agentes desconocidos.
- Caja obtiene página, cantidad y totales desde una sola consulta y un mismo
  snapshot. Se mantienen los importes originales, bonos separados, orden,
  paginación, búsqueda y formato de fechas.
- Conversaciones obtiene resultados, total y opciones de campaña desde una
  sola consulta. Se preservan permisos de líneas, deduplicación, filtros y
  paginación. La revisión adicional para mensajes antiguos cuya fecha puede ser
  nula está probada, pero su publicación quedó pendiente por el error de Railway
  descrito más abajo.
- Polling, cambios de visibilidad y eventos SSE comparten una petición activa
  y, como máximo, una actualización pendiente. Se cancelan lecturas obsoletas
  al cambiar de chat/filtro o salir de la página, con límite de 20 segundos.
  Los eventos que llegan durante una consulta generan una lectura posterior.
- Migración `141_page_query_indexes.sql`: índice cubriente del historial por
  plataforma/agente e índice del teléfono normalizado de contactos.

Los índices se crearon con `CONCURRENTLY`, una sentencia por vez fuera de una
transacción. Ambos quedaron `indisvalid=true` e `indisready=true`. Tamaño total:
aproximadamente 138 MiB. Son índices no únicos; no alteran datos ni reglas de
negocio. No se agregó caché de datos financieros o de autorizaciones.

## Validación

- 174 pruebas aprobadas para la versión publicada y 175 para la revisión final
  de compatibilidad, en 10 archivos: PostgreSQL local e interfaz.
- Compilación de producción y TypeScript sin errores.
- 12 comparaciones de versión anterior contra candidata, dentro del mismo
  snapshot de producción: resultados equivalentes para períodos semanales y
  mensuales, agentes, plataformas, Caja paginada y filtros de conversaciones.
- La comparación normaliza exclusivamente orden de claves/colecciones y
  representación equivalente de timestamps. Las pruebas locales verifican
  además el orden y la ausencia de duplicados al paginar Caja.
- Pruebas de medianoche argentina, fechas almacenadas inconsistentes con su
  timestamp, movimientos sin hora, importes originales y exclusión de bonos.
- Pruebas de eventos SSE durante peticiones lentas, navegación entre chats,
  paginación mientras llega una actualización y descarte de respuestas tardías.

Las mediciones SQL preliminares de siete días bajaron de 3.445 ms a 244 ms para
depósitos y de 4.952 ms a 1.719 ms para clasificación. La consulta de la bandeja
unificada ejecutó en aproximadamente 7 ms una vez creados los índices. Son
tiempos del servidor SQL; no representan por sí solos el tiempo total de página.

## Publicación y evidencia

Publicación de optimizaciones: `592bc32f-7400-46dd-b904-660cfba7b85f`, sobre
`3b77b6e8-26c0-4f58-99bd-053185df32e9`. Estado `SUCCESS`, confirmado nuevamente
el 1 de octubre de 2026 a las 20:59 ART. Los índices también están instalados en
producción.

Mediciones HTTP autenticadas, desde la misma máquina hacia producción. Cada
valor es el promedio de dos peticiones para el mismo período de siete días y
plataforma consolidada; no equivale al tiempo completo de renderizado del
navegador ni constituye una garantía bajo cualquier carga:

| Datos solicitados | Antes | Después | Reducción aproximada |
| --- | ---: | ---: | ---: |
| Caja | 4,62 s | 0,55 s | 88 % |
| Depósitos | 4,06 s | 0,64 s | 84 % |
| Clasificación | 5,83 s | 2,46 s | 58 % |
| Conversaciones | 1,66 s | 0,74 s | 55 % |

Contactos respondió correctamente pero no mostró mejora en esta muestra
(1,06 s antes y 1,55 s después). Campañas se mantuvo alrededor de 0,40 s. No se
atribuye una mejora uniforme a todos los módulos. Los períodos amplios y las
cargas iniciales pueden tardar más.

Las 24 peticiones de la medición posterior y otras 18 peticiones sobre nueve
módulos devolvieron HTTP 200. Se verificaron visualmente Dashboard, Contactos,
Campañas y Conversaciones en Chrome con datos cargados. Estas comprobaciones
son de lectura; no prueban envíos de campañas o importaciones.

La comprobación final añadió seis respuestas HTTP 200: Caja 0,88/0,53 s,
Conversaciones 1,52/0,88 s y Contactos 1,05/0,55 s. La variación entre muestras
confirma que los tiempos también dependen de red, conexiones y carga. En total,
48 lecturas posteriores al despliegue devolvieron HTTP 200.

### Revisión de compatibilidad pendiente

Una corrección adicional evita convertir `last_at=null` en una fecha en
Conversaciones y agrega una prueba PostgreSQL del caso. Está incluida en las
175 pruebas aprobadas y en la compilación final, pero **no está desplegada**.

Railway falló antes de iniciar la compilación en los intentos
`a447a238-9084-4347-a63d-d71cbb9f5075`,
`fd398438-275e-4458-bcf0-4be314c4c926` y
`f5cfb7d0-533d-4a91-8f89-50a88cb5da44`, con
`Failed to create code snapshot`. El último intento usó una copia física de
937 archivos y 6,62 MB, sin dependencias, caché de compilación ni secretos;
sus hashes coinciden con la versión probada. El CLI además notificó un error
de conexión durante esa subida, pero la consulta posterior confirmó el estado
`FAILED` de Railway. No se interpreta como fallo de TypeScript o de las pruebas.

La versión optimizada `592bc32f` siguió activa. No se realizaron más intentos
idénticos ni se cambiaron datos para sortear el error. Antes de volver a publicar,
comprobar cuál es la última versión activa y conservar cualquier cambio ajeno
posterior. Candidata verificada:
`/private/tmp/page-speed-upload-clean-20261001`.

Evidencia local sin credenciales en `.local-tools/page-speed-followup-20261001/`:

- `before.json`, `before-additional.json`: tiempos HTTP iniciales.
- `after.json`, `other-modules.json`, `final-live.json`: respuestas y tiempos
  HTTP posteriores.
- `sql-before.json`, `sql-after.json`: planes y tiempos de ejecución.
- `reconciliation.json`: las 12 comparaciones de resultados.
- `indexes.json`: instalación y validación de índices.
- `tests.json`, `build.log`, `typecheck.log`, `preflight.json`.
- `initial-release-manifest.json` y `release-manifest.json`: archivos y hashes.
- `initial-upload.json`, `upload.json`, `status.json`: identificadores Railway.
- `final-deployment-status.json`: consulta final de Railway, con la versión
  activa y los tres intentos fallidos de la revisión adicional.
- `verification.json`: resumen final de la versión activa, 48 lecturas HTTP
  satisfactorias y la corrección adicional todavía pendiente de publicación.

Las credenciales se obtienen mediante el mecanismo existente de Railway, se
usan en memoria y no se incluyen en estos archivos. Los reportes de rendimiento
guardan tiempos, estados HTTP y hashes; no guardan listas de contactos o chats.

## Operación y reversión

Los permisos se validan en cada petición como antes. Los datos financieros se
consultan frescos; los índices también sirven a datos importados en el futuro.
Un período muy amplio sigue requiriendo más procesamiento que un período corto.

Para revertir el código, usar una copia aislada verificada de la versión previa,
conservando cualquier publicación posterior. Los índices son compatibles con
el código anterior y pueden mantenerse. Si se decide retirarlos, usar
`DROP INDEX CONCURRENTLY` para cada uno, fuera de transacciones, nunca `CASCADE`.
