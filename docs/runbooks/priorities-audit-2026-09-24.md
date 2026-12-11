# Auditoría de Prioridades — 24/09/2026

Solicitud: auditar el módulo y corregir fallos. No enviar comunicaciones ni
cambiar consentimiento. Checkout con trabajo previo: publicación aislada sobre
.local-tools/movement-period/release, despliegue 623568c9-ef9e-4957-92da-5346cc102d23.

## Hallazgos

- Último cálculo productivo: 17/09/2026, 225.336 scores y 2.943 elegibles.
- Booleanos de query con coerción convertían el texto false en true.
- El listado y las marcas de difusión omitían alcance de contactos/agentes del
  usuario. La ruta de marca tampoco validaba UUID ni booleano del body.
- Bajas, bloqueos y bajas de consentimiento posteriores al cálculo podían seguir
  apareciendo. Se aplican ahora al consultar, además del chequeo en recálculo.
- El UPSERT por contacto reemplazaba runs anteriores antes de completar la
  corrida: filtrar por last_complete_run_id no conservaba el snapshot anterior.
- Se reevaluaba la vista global de asociación contacto/jugador en cada batch.
- La elegibilidad usaba un tier distinto del scoring cuando había LTV.
- No existe player_ltv en producción, aunque sí existen sus columnas opcionales
  en scores. Se conserva el fallback por configuración/nivel, sin inventar LTV.
- 4.362 contactos vinculados con movimientos identificables; 4.312 tenían una
  fecha cacheada distinta y 129 no tenían fecha cacheada. Son conteos del sondeo.
- La pantalla ocultaba errores como listas vacías, duplicaba cargas, permitía
  respuestas fuera de orden y no sincronizaba paginación tras algunas acciones.
- Ayuda con montos/ventanas hardcodeados desactualizados frente a configuración.

## Correcciones

- Alcance reutilizado de Contactos en lecturas/escrituras, validación de inputs,
  corrida histórica de diagnóstico y recálculo global restringidos a admin.
- Recálculo con cliente dedicado, transacción, cachés temporales de asociaciones,
  actividad y LTV. Scores y marcador de corrida se confirman juntos; fallos
  revierten batches. Heartbeat independiente no retiene el lock hasta el final.
- Fecha de actividad: se incorpora la fecha más reciente de cargas/retiros
  identificables de las cuatro plataformas, preservando la fecha cacheada si es
  posterior (puede existir historia previa que aún no está en el ledger).
  No se cambian montos históricos con sumas de historia potencialmente parcial.
- Tier coherente entre elegibilidad y puntaje, niveles desactivados excluidos,
  urgencia limitada a 0–40, valor a 0–60 y valores cero preservados en la API.
- Orden estable por contacto para empates, fecha de última corrida en respuesta.
- Error/reintento en UI, descarte de respuestas viejas, una carga por cambio,
  reinicio de página tras acciones, errores al marcar visibles, Imperio en filtro,
  fecha de cálculo y aviso de más de 36 horas. Ayuda descriptiva del comportamiento
  vigente; marcar como difundido no envía nada.

## Validación y despliegue

Pruebas nuevas: booleanos, alcance, validación de marcas, LTV/eligibilidad,
urgencia, errores de UI y respuestas fuera de orden. PostgreSQL local con esquema
aislado: alcance real, cero valores, rollback tras batch parcial, publicación
atómica y funcionamiento sin tabla opcional de LTV. El esquema se elimina al final.
Validación final: 114 pruebas unitarias/interfaz aprobadas y cuatro pruebas
PostgreSQL aprobadas. Compilación aislada y TypeScript correctos.

Prueba productiva previa: sólo tablas temporales y rollback. Se detectó una
consulta lenta en la agregación sin limitar plataformas; corregida al consultar
las cuatro plataformas identificables, materializar el agregado y analizar las
tablas temporales. Preparación final: 10,4 s; 27.297 links, 4.362 fechas de
movimiento, LTV opcional ausente. Todos los temporales revertidos.
No se aplicaron migraciones ni se modificaron reglas monetarias guardadas,
cron de ingesta, contactos, campañas o permisos globales.

## Actualización diaria

Causa adicional de desactualización: el worker exacto termina después de guardar
movimientos/perfiles y no llamaba a Prioridades. El endpoint ya contempla
CRON_SECRET, pero middleware no reconocía esa vía. Se agrega validación constante
de esa credencial únicamente en POST /api/contacts/recompute-priorities; el resto
de rutas/métodos conserva autenticación por sesión. Tres pruebas de middleware
(incluidas variantes de credencial, ruta y método) aprobadas.

El worker queda preparado para llamar al endpoint fijo al terminar una ingesta
apply completa. Preview o fallos de agente omiten recálculo; 409 no duplica corridas.
No se muestra ni se cambia CRON_SECRET. 8 pruebas del worker aprobadas, una prueba
DB preexistente omitida (el SQL de ingesta no cambió). La comparación SHA256 con
la imagen vigente confirma sólo daily.cjs cambiado y dos archivos nuevos: helper
y pruebas. No cambian cron 04:00 ART, pausa legacy, cursores ni reglas de ingesta.

Panel primera corrección publicada: d3377bdf-7d63-46c7-a301-a92392cd735f (SUCCESS).
Panel final: eeca3a10-dcf1-4b32-9217-03c62ed6043b (SUCCESS).
Worker final: d74451de-9717-41be-b374-ec01e5d646a7 (SUCCESS), conservando
cron `0 7 * * *` y comando `node daily.cjs` (04:00 Argentina).

Se ejecutó el helper real de recálculo con el entorno del worker, sin mostrar
credenciales. Corrida 29c3b5c3-a3b8-4f5e-9372-3d92c5a7a50a: 225.336 procesados,
1.116 elegibles, 224.220 excluidos, duración 142.533 ms; finalizó el 24/09 a
14:19:03 UTC. PostgreSQL confirma lock liberado, cero puntajes inválidos y cero
filas fuera de la corrida completa. El listado visible tiene 1.116 contactos.
La interfaz muestra ese total y fecha de cálculo 24/09/2026 11:16:41 ART
(timestamp de inicio de la transacción); se verificó que conservaba la lista
anterior durante el procesamiento y publicaba la nueva al finalizar.
Filtro Ganamos verificado en producción: 24 elegibles; luego se restauró Todas.

La nueva ejecución programada completa de ingesta todavía no ocurrió: el
despliegue del cron no produjo logs de ejecución. Se validaron el hook con una
llamada real y sus condiciones con pruebas; la próxima carga programada será
25/09/2026 a las 04:00 ART. No se forzó una nueva importación para esta auditoría.

La versión final del panel cambia 11 archivos respecto del snapshot previo.
La edición de middleware se aplicó sobre el archivo de producción, conservando
la corrección de CSP publicada antes; no se copiaron cambios locales ajenos.

Snapshot panel: `.local-tools/priorities-audit/release`; manifiesto en el mismo
directorio padre. Paquete worker: `/private/tmp/royalpulse-priorities-worker-f2ghqpvj`,
con manifiesto `.local-tools/priorities-audit/worker-manifest.json` y fuentes en
`services/casino-exact-daily`. No se enviaron comunicaciones ni se marcaron
contactos como difundidos durante la validación.
