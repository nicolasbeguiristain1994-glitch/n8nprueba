# Actualización Zeus y Bet30 — 23/09/2026

Carga manual en PostgreSQL de producción, verificada contra fuentes al corte común **23/09/2026 20:40 ART**. El día actual continúa abierto.

## Movimientos confirmados

- Zeus: **93.236** movimientos nuevos; cargas ARS **1.077.656.392,94**, retiros ARS **703.792.434,30**.
- Bet30: **13.214** movimientos nuevos; cargas ARS **141.767.955,01**, retiros ARS **84.133.213,76**.
- Total: **106.450** movimientos en 266 archivos de agente/día; cero diferencias en conteos, IDs únicos y sumas contra producción.
- Período añadido: 02/09–23/09 para los cinco agentes configurados de cada plataforma, y 01/09–23/09 para imperio de ambas plataformas, detectado fuera de la configuración automática.
- Consulta adicional de lasvegas: la fuente no devolvió movimientos para 02/09–23/09.

| Plataforma | Agente | Movimientos añadidos |
|---|---|---:|
| bet30 | bigwin | 3.650 |
| bet30 | btcdos | 941 |
| bet30 | btcuno | 2.327 |
| bet30 | imperio | 1.702 |
| bet30 | zeus | 2.754 |
| bet30 | zeusroyal | 1.840 |
| zeus | betcoin | 17.487 |
| zeus | bigwin | 17.783 |
| zeus | farabet | 6.109 |
| zeus | imperio | 6.800 |
| zeus | ofizeus | 28.997 |
| zeus | royal | 16.060 |

## Criterios y evidencia

- IDs bigint y centavos conservados mediante lectura JSON exacta; marcas horarias conservadas a microsegundos.
- Cada día se comparó con la unión de sus dos mitades. El API incluye el extremo final: los registros exactamente a medianoche se asignan al día siguiente; se verificaron los dos casos observados.
- Hoy se consultó con un extremo fijo a las 20:40 ART para evitar diferencias por movimientos nuevos entre solicitudes.
- Se excluyeron 75 transferencias indirectas/operaciones de la propia cuenta del agente y 447 bonificaciones Bet30 que no se contabilizan como depósitos según la regla existente. Zeus mantiene la regla existente de bono como carga.
- No se corrigieron importes históricos redondeados ni se reconstruyó toda la atribución antigua sin plataforma. Esta actualización no certifica integridad de todo el histórico anterior al intervalo añadido.
- Evidencia privada: `.local-tools/zeus-bet30-update-20260923/verification.json`, `apply-report.json`, `prepared/`.

## Conversión decimal autorizada

El usuario autorizó expresamente respaldo, prueba con reversión y aplicación de `casino_players.total_cargas` y `total_retiros` de bigint a numeric(20,2).

- Respaldo privado persistente: `public.casino_players_backup_20260923_zeus_bet30`, 56.242 filas, RLS habilitado, sin permisos para PUBLIC/anon/authenticated/service_role.
- Prueba inicial revertida al detectar cambios en `atthasmissing/attmissingval` de labels: PostgreSQL materializa físicamente su valor predeterminado al reescribir la tabla.
- Se reprodujo con fixtures locales y se ajustó únicamente esa comparación física; permanecen verificaciones completas de valores, índices, identidad, ACL, RLS y vistas.
- Cinco pruebas PostgreSQL locales pasaron; prueba de reversión productiva pasó; conversión productiva confirmada y cotejada íntegramente con respaldo.
- SQL revisado SHA256: `75809d402beb753522e49114b2a6f045d9899cc4870d6c3e5219e44f10ce7064`.
- Evidencia: `schema-backup-report.json`, `schema-trial-report.json`, `schema-apply-report.json` y `numeric-postgres-validation.json` dentro del directorio de la tarea.

## Operación

- Automatizaciones diaria y n8n permanecen pausadas; no se avanzaron cursores de cobertura.
- ANALYZE actualizó estadísticas del planificador tras la inserción.
- Dashboard productivo ya muestra movimientos de Zeus y Bet30 del 23/09 y operaciones hasta el corte.
- Recálculo confirmado: **8.482 perfiles** actualizados (incluye **1.366 nuevos**), conservando etiquetas y sin eliminar jugadores.
- **7.397** movimientos nuevos de **616 cuentas** con historial importado previo recibieron procedencia `api:<plataforma>:<id_rec>` y `source_file=zeus-bet30-api-20260923`. Esto extiende la proyección importada existente; no crea una proyección parcial que oculte el historial legado de cuentas no importadas.
- Las 616 cuentas importadas se cotejaron contra `casino_segmentation_players`: cero diferencias en cantidades y sumas.
- **Cinco perfiles** con nombres compartidos entre plataformas permanecieron sin cambios, verificados contra el respaldo. Sus movimientos sí están cargados y correctamente identificados por plataforma. Lista privada: `.local-tools/zeus-bet30-update-20260923/ambiguous-profiles.json`.
- El recálculo legado usa sólo movimientos `source_id IS NULL`, mantiene su historial previo y excluye movimientos importados de otras plataformas. Se actualizan totales, cantidades, fechas y segmentos; no se modifican etiquetas ni contactos.
- Evidencia final: `profiles-apply-report.json` y `post-verification.json`; 0 etiquetas modificadas, 0 jugadores eliminados, 5 perfiles ambiguos intactos.
- Se repitió la verificación del libro después del recálculo: 106.450 movimientos, sin diferencias.
- Dashboard confirmado tras refrescar: Zeus y Bet30 con última fecha 23/09/2026; los nuevos acumulados y segmentos visibles. Pestaña productiva conservada abierta.

## Continuidad

- No reactivar aún el importador legado que redondea centavos. La automatización deberá incorporar el transporte exacto, el extremo final inclusivo del API, el corte del día abierto, la extensión de cuentas ya importadas y los agentes imperio ausentes de la configuración original.
- La identidad global por username de `casino_players` sigue intacta. Resolver los cinco perfiles ambiguos requiere identidad por plataforma o una decisión de atribución; no mezclarlos mediante un recálculo global.
- Los scripts de esta tarea son de alcance fijo y no constituyen todavía un servicio diario desplegado.
- El respaldo es una instantánea anterior a la conversión y al recálculo. Cualquier restauración debe ser selectiva y revisada; no sobrescribir cambios posteriores ni revertir decimales a enteros tras cargar centavos.
