# Auditoría del dashboard — 23 de septiembre de 2026

## Resultado implementado

El dashboard incorpora depósitos, retiros, flujo neto, cuentas con movimientos y última fecha disponible para Zeus, Bet30, Ganamos y Argenbet. Permite desplegar el detalle de cada agente, incluidos los configurados que todavía no tienen movimientos registrados.

El resumen y Caja comparten plataforma, agente y período. El comparador por agente parte del período global y permite ajustar sus propios períodos de comparación. Los rangos predefinidos usan el calendario argentino y cuentan exactamente 7, 30 o 90 días inclusivos; los rangos guardados se recalculan al abrir la vista, salvo los personalizados.

## Errores corregidos

- El refresco principal descartaba las fechas y el agente elegidos. También podía mostrar una respuesta vieja después de cambiar de filtro.
- Los indicadores consultaban sólo `casino_players`, omitiendo cuentas de importaciones. Ahora usan `casino_segmentation_players`, disponible desde la migración 126.
- La actividad histórica dependía de la última fecha de depósito, perdiendo cuentas con depósitos posteriores al período consultado. Ahora cuenta movimientos efectivos del período y compara con otro de igual duración.
- Caja sólo distinguía Zeus y el alias Royal/Bet30: Ganamos o Argenbet podían devolver todas las plataformas. Se validan las cuatro plataformas; se conservan los alias `all` y `royal` para compatibilidad.
- Los importes de Caja llegaban como cadenas decimales, pero el cliente los trataba como números. Los nuevos totales financieros y Caja mantienen decimales como texto; el formato monetario no convierte importes a coma flotante. Los identificadores BIGINT también se conservan como texto.
- Los movimientos de una cuenta que cambió de agente podían desaparecer de la tabla por agente. Se incluye la unión de cuentas clasificadas y cuentas con movimientos del período.
- “Saldo” era un promedio por cuenta y “T. Respuesta” no medía respuestas. Se corrigieron ambas etiquetas, junto con los valores internos visibles de los selectores.
- La lista VIP incluía cuentas activas. Ahora incluye exclusivamente VIP en riesgo, inactivos o perdidos, con su plataforma visible y clave compuesta para evitar colisiones de nombres.
- CRM pedía `tasks.assigned_to`, inexistente en el esquema actual, y comparaba estados con `done`. Ahora consulta las asignaciones existentes y usa `pendiente`, `en_progreso` y `completada`, excluyendo tareas eliminadas.
- El botón de completar tarea no verificaba el resultado HTTP. Ahora muestra el fallo y sólo refresca tras confirmar éxito.
- Los errores de carga ya no aparecen como indicadores de cero o listas vacías exitosas. El refresco de Caja y del comparador se ejecuta también si otro bloque falla.

## Interpretación de datos

- Flujo neto significa depósitos menos retiros; no significa ganancia, balance de plataforma ni netwin.
- Una cuenta se identifica dentro de su plataforma; no se presenta la suma como personas únicas.
- La última fecha disponible describe movimientos observados de todo el historial. No demuestra cobertura completa de ese día ni ausencia de huecos históricos.
- Los movimientos sin plataforma identificada no se asignan por su agente ni se mezclan en los totales de las cuatro plataformas.
- VIP, riesgo y segmentos describen el estado actual según el historial disponible, no una fotografía histórica del período seleccionado.
- “Primer depósito” depende del primer depósito registrado en los datos disponibles; no equivale a fecha de registro del jugador.
- La tabla comparativa anterior mantiene importes numéricos abreviados para visualización. El nuevo resumen y Caja proporcionan los importes decimales sin abreviar.

## Validación

- Pruebas PostgreSQL sobre tablas temporales en la base local, con rollback: cuatro plataformas, mismo nombre de cuenta entre plataformas, agente compartido, cambio de agente, exclusión de plataforma desconocida, períodos comparables, centavos, BIGINT y estados/asignaciones de tareas.
- Pruebas de React: propagación de filtros, respuesta antigua descartada, fallos parciales, resumen no disponible y resultado de completar tareas.
- Pruebas de formatos: calendario argentino, fechas inválidas, años bisiestos e importes superiores al entero seguro de JavaScript.
- TypeScript y compilación Next.js con webpack.
- Revisión en Chrome de la aplicación local: resumen consolidado, filtro Ganamos/adminbtc, Caja y etiquetas. Pantalla móvil de 390 px: ancho del documento de 390 px, sin desbordamiento horizontal.

Comando de pruebas de integración (desde `frontend`, usando Node local):

```sh
RUN_DASHBOARD_PG_TESTS=1 ../.local-tools/bin/node --env-file=.env node_modules/vitest/vitest.mjs run lib/__tests__/dashboard-postgres.integration.test.ts
```

El test rechaza conexiones fuera de loopback y no modifica tablas persistentes.

## Publicación y límites pendientes

Cambios implementados y comprobados localmente. No se desplegó el panel de producción, no se ejecutaron migraciones ni se activaron sincronizaciones, campañas o warmup.

El panel en producción tiene diferencias respecto del árbol local. La publicación debe incorporar estos cambios sobre la versión efectiva del panel, preservando sus funcionalidades existentes; no corresponde desplegar todo el árbol local con sus cambios previos mezclados.

En la base local, el endpoint de estado de sincronización todavía devuelve 503 porque falta `casino_sync_attempts`. Se mantuvo el aviso visible; esta auditoría no ejecuta la migración 128. La sesión local bootstrap también genera un error previo en notificaciones por identificador no UUID. Ninguno impide consultar el resumen financiero.

Las fechas y cantidades observadas en la vista local no son certificación de cobertura completa de los datos de producción.

### Preparación de despliegue autorizada — 23 de septiembre

- Compilación y 20 pruebas unitarias/componentes correctas usando Node 20.20.2, versión del runtime de producción.
- Tres pruebas del candidato contra PostgreSQL de producción correctas, con transacción REPEATABLE READ READ ONLY y rollback: totales de las cuatro plataformas coherentes entre resumen y Caja; consultas de cuentas, segmentación y CRM compatibles. No se modificaron datos. Esto no sustituye una prueba HTTP del panel desplegado ni certifica todos los períodos posibles.
- Despliegue activo inspeccionado: `6069d9ce-6b08-4b41-8f35-5cb355328c2a`, del 17 de septiembre. El servidor conserva sólo salida compilada de Next.js 16.2.3, sin fuentes TypeScript ni mapas de código.
- La pantalla `/monitoreo` y la API `/api/monitoring/casino-sync` están publicadas pero faltan localmente. El repositorio configurado en Railway es el mismo origen GitHub local; las ramas consultadas no contienen los cambios identificados en los mensajes de despliegue.
- Pendiente localizar la copia fuente de producción, solicitada al usuario, para integrar las mejoras y conservar esas funciones. No se realizó despliegue.
- La llave SSH temporal fue autorizada expresamente, usada para inspección de sólo lectura y revocada al terminar. Sus archivos y enlaces locales se eliminaron; no se alteraron otras llaves.


### Publicación completada

El usuario trajo la fuente de la otra Mac. Las mejoras se integraron sobre la versión publicada, conservando Monitoreo, y se desplegaron con estado SUCCESS: `2222cf19-c2b7-4440-96ac-1d6ecc79d0de`. Se verificaron en el navegador las cuatro plataformas y el filtro Ganamos/adminbtc. Detalles, pruebas, ubicación de la fuente integrada y limitación del dominio en [registro del despliegue](dashboard-production-deployment-2026-09-23.md).
