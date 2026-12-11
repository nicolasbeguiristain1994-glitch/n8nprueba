# Rendimiento del filtro de movimientos — 29/09/2026

## Problema y medición inicial

El filtro de la captura (`panel=royal`, `inactividad_desde=15`, `inactividad_hasta=60`, `movimiento_modo=periodo`) tardó **10.698 ms** por HTTP y devolvió 792 contactos. Cada solicitud reconstruía todos los vínculos de la agenda y luego eliminaba los ajenos a la audiencia. Además, la resta sobre la columna de fecha limitaba el uso del índice de fechas.

## Cambio

Commit `5803731` en `integration/contactos-production-20260928`, sobre la fuente vigente, manteniendo los arreglos anteriores:

- Se agrupan primero los movimientos que cumplen el período con límites indexables (`fecha < hoy - mínimo`, `fecha >= hoy - máximo`). En modo último movimiento se conserva el máximo del historial completo y se aplica el rango después.
- La resolución de identidades mantiene las cuatro ramas de la vista canónica: cuenta explícita por plataforma, cuenta por agente único, nombre globalmente único y nombre sin cuenta explícita contradictoria. La ambigüedad se calcula sobre todas las cuentas, incluidas las que no tuvieron movimientos en el período.
- Una función inmutable extrae claves de nombres/cuentas. Un índice GIN sobre esa expresión permite identificar contactos candidatos antes de expandir sus cuentas. PostgreSQL lo mantiene cuando cambian los nombres o cuentas; no es un caché de actividad financiera.
- Se conserva el filtro completo de audiencia y permisos. Listado, conteo, selección, descarga y CSV usan la misma resolución.
- La conexión transaccional limita sentencias a 30 segundos y usa 32 MB de `work_mem` y hash joins sólo localmente. No se amplían timeouts ni memoria globales.
- Migración 133 instalada con creación concurrente del índice: verificado `indisvalid=true`, `indisready=true` en staging y producción. No se modificaron contactos, importes, etiquetas, niveles ni el proceso diario.

## Validación

- 32 pruebas aprobadas, incluidas pruebas reales PostgreSQL de períodos, retiros, CSV, identidades ambiguas fuera del período, agentes contradictorios, fechas futuras y límites exclusivo/inclusivo.
- TypeScript y compilación local aprobados. La versión final conserva adicionalmente el comportamiento del modo último movimiento ante fechas futuras y se compila en staging antes de publicar.
- Comparación productiva de solo lectura en una transacción con rollback: igualdad exacta de IDs y días en seis escenarios. Royal/período: 792; Royal/último: 149; Zeus/período: 3.730; Ganamos/período: 165; Argenbet/último: 12; movimientos hoy/Royal: 0.
- La consulta Royal/período optimizada tardó 3.249 ms en la comparación. Es una medición SQL desde el cliente de auditoría; la medición HTTP final se registra al cierre.
- El índice nuevo deriva de los registros existentes y no necesita un respaldo de datos financieros. Rollback: volver al despliegue anterior; el índice puede permanecer sin afectar la versión anterior. Para quitarlo, `DROP INDEX CONCURRENTLY idx_contacts_movement_names` y luego retirar la función cuando ninguna versión la use.

Evidencias en `.local-tools/contacts-integration-20260928/`: `period-performance-before.json`, `movement-links-plan.json`, `period-index-plan.json`, `period-parity-report.json`, `movement-index-production.json`, `movement-index-staging.json` y `period-optimization-build.log`.

## Staging final

Despliegue `3633e9a9-caf7-4277-af6c-afd861e404ed`, SUCCESS confirmado por la API directa de Railway. Smoke HTTP aprobado el 29/09 a las 15:08:21 UTC; los logs de solicitudes confirman que este mismo despliegue respondió. Incluyó ambos modos, paridad entre listado/conteo/selección/descarga/CSV, denegación de exportación sin permiso y rechazo de rangos inválidos. El intento anterior `55d9b111-06d2-471d-91c2-139676eb375b` se canceló por estar reemplazado por el commit final.

Rama local actualizada al SHA completo `5803731385c7bf02449bb918b147cf8dad55efab`. Copia de fuente: `period-optimization-source.tar.gz`. No se reemplazaron los archivos locales del usuario. La instancia PostgreSQL local de pruebas quedó detenida.

## Cierre productivo

Despliegue `a2c0596e-1c13-4899-8e88-c258e69c75e0`, **SUCCESS**, confirmado mediante API directa de Railway. Verificación HTTP final terminada a las 2026-09-29T15:27:23.090Z: **792 contactos**, IDs exactamente iguales a la referencia, selección/CSV consistentes y listado normal Royal conservado en 143.317.

Tres mediciones de página: 5388 ms, 4990 ms y 5025 ms; mediana **5025 ms**, frente a 10.698 ms de la medición inicial (aproximadamente 53% menos tiempo). La consulta SQL aislada tarda unos 3,2 segundos, mientras que la respuesta HTTP completa incluye autenticación, conexiones, consulta de página/conteo y red; el resultado comunicado corresponde al tiempo HTTP real.

Una prueba durante la activación aún fue atendida por el contenedor anterior según los logs (10–13 segundos); se conserva separadamente en `period-production-before-cutover.json` y no se contabiliza como rendimiento nuevo. Evidencia final: `period-production-http.json`, `period-production-api-status.json` y `period-production-final-http-logs.private.jsonl`.

Para mantenimiento: si se cambia la definición de `contact_movement_names`, reconstruir el índice de expresión; sus claves se mantienen automáticamente ante cambios de contactos, pero no se regeneran sólo por redefinir la función.
