# Progreso de distribución — 29/09/2026

La carga de `GET /api/campaigns/[id]/dispatch` fallaba con `set-returning functions are not allowed in WHERE`. `distributorVisibilityClause` utilizaba `id = ANY(get_accessible_line_ids(...))`, pero la función de producción devuelve `SETOF uuid`.

Se sustituye por `id IN (SELECT id FROM get_accessible_line_ids(...) AS visible_lines(id))`. Se mantienen el usuario, los parámetros, los alias y el comportamiento sin contexto de usuario. No se alteran permisos ni configuración de líneas.

La consulta corregida se verificó en producción en transacción de solo lectura. `Prueba1` (`53111d1f-b0b1-4f8e-b156-f497262549d8`) estaba pausada con `no_eligible_lines`. La línea activa/conectada tenía `sending_enabled=false`; la otra estaba offline/desconectada. No se reanudó la campaña ni se habilitaron envíos.

La regresión PostgreSQL reproduce el error original y verifica alias, parámetros desplazados y resultado vacío cuando el usuario no tiene líneas. Las cinco fallas de la suite antigua `dispatch-route.test.ts` se reprodujeron también contra `line-visibility.ts` anterior; no fueron introducidas por este cambio. Evidencia: `.local-tools/dispatch-progress-fix/baseline-tests.log`.

La candidata conserva el arreglo anterior de creación de campañas ya publicado. Cambia únicamente `line-visibility.ts`, sus expectativas unitarias y una prueba PostgreSQL nueva respecto de `ec8ee9f3-e40a-4ece-98d4-f66028ba5632`.

Validación: 101 pruebas aprobadas en cuatro suites (visibilidad, regresión PostgreSQL, distribuidor y controles de despacho), compilación local con Node 20 y comprobación TypeScript aprobadas. Despliegue solicitado: `b7ba39ae-7758-4d4f-9c43-2a9dc9c9933e`; rollback de aplicación disponible a `ec8ee9f3-e40a-4ece-98d4-f66028ba5632`, sin migración de base.

## Producción verificada

Despliegue `b7ba39ae-7758-4d4f-9c43-2a9dc9c9933e`: `SUCCESS`. GET autenticado con el propietario de Prueba1 respondió HTTP 200 a las 22:48 UTC: total 10, pendientes 10, procesando 0, enviados 0, fallidos 0, omitidos 0 y una línea elegible. La campaña continúa pausada. En esta última lectura la línea conectada ya tenía `sending_enabled=true`; ese cambio no fue realizado en esta operación. La comprobación utilizó exclusivamente GET y transacción de solo lectura. Evidencia: `.local-tools/dispatch-progress-fix/verification.json`.
