# Contactos: error transitorio al abrir el listado — 29/09/2026

## Diagnóstico

La solicitud de la captura falló el 29/09 a las 11:05:13 UTC (08:05 Argentina): `GET /api/contacts`, HTTP 500, 11.205 ms, despliegue `5ad2efb7-d0f2-412f-b4f4-d1bab74bf4ad`. El log del servidor registra `Query read timeout`. La base de datos conserva los contactos: las siguientes lecturas sin filtros devolvieron 225.328 contactos y páginas de 50 filas. El servidor respondió en 336 y 309 ms. El motivo específico de esa demora aislada no se pudo determinar; no se atribuye a pérdida de datos ni a un fallo permanente del plan SQL.

`EXPLAIN ANALYZE` de solo lectura sobre la consulta real: listado de 50 filas, 5,6 ms SQL; conteo, 59,9 ms SQL. Las pruebas anteriores de la integración no simulaban un timeout transitorio de la carga inicial.

## Corrección

Commit `cdd166c9a4575981ae33992d2a3acc797df27613`, sobre `4da994c`, en `integration/contactos-production-20260928`:

- Las lecturas SELECT de listado, conteo y selección reintentan una sola vez cuando reciben `Query read timeout` o una cancelación por `statement timeout` de PostgreSQL. No se amplían los límites globales ni se reintentan escrituras.
- Si ambas lecturas agotan el plazo, responden HTTP 503 con `Retry-After: 3` y un mensaje recuperable. Los errores SQL y las cancelaciones explícitas no se reintentan.
- La pantalla diferencia una carga fallida de una audiencia vacía e indica usar el botón de actualizar.
- No se modifican datos, segmentación, cron ni worker. El checkout con cambios locales se conserva; el código se registra en la rama aislada de integración.

## Validación

- 16 pruebas aprobadas: seis de recuperación (incluido el timeout exacto observado, éxito del reintento, límite de intentos y errores no recuperables) y diez de endpoints con PostgreSQL temporal local.
- TypeScript y build de producción con Node 20 aprobados.
- Staging `42f72a89-d769-4926-bd78-f0d835f64847`, SUCCESS. Comprobación HTTP de solo lectura aprobada a las 11:12:51 UTC: carga inicial, paginación, selección y autenticación.
- Evidencias privadas en `.local-tools/contacts-integration-20260928/`: `contacts-http-20260929.private.jsonl`, `default-plan-list.json`, `default-plan-count.json`, `timeout-fix-build.log`, `timeout-fix-staging-smoke.json` y `timeout-fix-source.tar.gz`.

El despliegue previo `5ad2efb7-d0f2-412f-b4f4-d1bab74bf4ad` permite rollback de aplicación; no hace falta restauración de datos para esta corrección.

## Producción verificada

Despliegue `984426e4-5ec8-4a94-b58f-2ae368030af7`, **SUCCESS**. Verificación terminada a las 11:16:37 UTC (08:16 Argentina): seis solicitudes autenticadas, todas HTTP 200, entre 614 y 1.314 ms de extremo a extremo. Páginas 1, 2 y 3: 50 filas por página y total 225.328. Filtro Zeus: 69.670; nivel VIP: 452; búsqueda Andrea03zz: un contacto. Evidencia: `timeout-fix-production-smoke.json` y `timeout-fix-production-deployment.json`.
