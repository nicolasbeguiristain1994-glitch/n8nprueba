# Activación diaria de Zeus y Bet30 — 23/09/2026 (Argentina)

## Alcance autorizado y despliegue

El usuario pidió activar las actualizaciones automáticas después de la carga
manual exacta descrita en `zeus-bet30-update-2026-09-23.md`.

Se reemplazó el worker HTTP pausado `casino-daily-sync` por un cron nativo de
Railway, limitado a Zeus y Bet30. El panel no se redeployó. El workflow anterior
de n8n no se activó; Ganamos y Argenbet conservan los bloqueos documentados.

- Proyecto: `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`.
- Entorno: `17914f22-09e8-4969-ab1e-1ae6db094baa`.
- Servicio: `56151abf-b88c-42bd-9a50-c9e63e077eb4`.
- Código: `services/casino-exact-daily/`.
- Paquete aislado: `.local-tools/zeus-bet30-daily-release/`.
- Despliegue de código: `32ec7bb2-7140-436b-8907-3d675c35ee46`.
- Despliegue de activación: `0e472674-8c3c-4103-a9e3-fbdb801988af`.
- Imagen: `sha256:0c8e8e765d86e129351ae7f699b56bb0eb3c1f03923641562f742ba25038fa75`.
- Configuración confirmada por API: `node daily.cjs`, cron `0 7 * * *`,
  reinicio `NEVER`, healthcheck vacío.
- Próxima ejecución confirmada al activar: **24/09/2026 07:00 UTC = 04:00 ART**.
- `CASINO_EXACT_DAILY_ENABLED=1`, `CASINO_EXACT_DAILY_MODE=apply`.
- `CASINO_SYNC_PAUSED=true` sigue bloqueando el pipeline legacy. No se debe
  interpretar esa variable como pausa del nuevo cron.

El proceso corre completamente en Railway con la base del servidor. No requiere
la Mac ni sesiones abiertas de navegador. Cada plataforma inicia sesión en cada
corrida; las credenciales y los parámetros OAuth se mantienen en variables de
Railway. El paquete no incluye secretos ni exportaciones de jugadores.

## Garantías y límites

Se incluyen seis agentes por plataforma, incluidos ambos `imperio`. Se procesan
días cerrados de Argentina, se revisan los dos últimos días confirmados y se
recuperan días pendientes sin saltar huecos. Cada día se contrasta con dos medios
días y conserva IDs, microsegundos y centavos. Sólo se confirma el cursor tras
persistir y verificar el ledger y los perfiles correspondientes.

Los cursores comienzan el 22/09/2026 al comprobar nuevamente datos ya cargados.
No se afirma cobertura íntegra de historia anterior. Los movimientos del día
23 siguen siendo los de la carga manual hasta las 20:40 ART; el primer cron del
24 completará ese día una vez cerrado, si el proveedor responde correctamente.

Los homónimos entre plataformas conservan su perfil previo cuando no se puede
atribuir uno único; sus movimientos sí permanecen en el ledger. Las cuentas con
historia importada amplían esa vista; las legacy se recalculan con su historia.
No se modifican etiquetas, consentimiento, contactos ni envíos.

La cobertura se refiere a movimientos financieros de jugadores bajo las reglas
de normalización documentadas en el README: se excluyen capital indirecto,
cuenta propia del agente y bonos Bet30 sin carga/retiro. En Zeus se mantiene la
regla vigente de contar el bono independiente como carga.

## Validación previa

- Node 20.20.2, igual al servidor: pruebas de normalización, límite inclusivo,
  truncamiento, particiones, fecha Argentina, recuperación de atrasos y login.
- Prueba de integración en una base PostgreSQL temporal local: centavos e IDs
  grandes, deduplicación, perfiles legacy/importados, homónimos, locks, rollback
  de perfiles/cursores y repetición después de un fallo. Aprobada; base eliminada.
- Build Railway: cinco pruebas independientes aprobadas; integración SQL
  explícitamente omitida en el contenedor sin una base de prueba.
- Preview real desde Railway: 24/09/2026 **02:18:30–02:20:10 UTC**, 12/12 agentes,
  Zeus 3.711 filas fuente y Bet30 573, **cero movimientos pendientes de insertar**
  al repetir el día 22. Se excluyeron 38 bonos Bet30 sin carga/retiro.
- Corridas de preview: Zeus `9a30e09a-ef89-4573-8511-6887022bbe26`,
  Bet30 `847efde4-bed4-4bb9-a1f1-75ddb6ce69ac`.

La primera ejecución con persistencia terminó correctamente entre **02:22:07 y
02:24:39 UTC**: 12/12 agentes, cero errores y cero inserciones al repetir datos
existentes. Zeus recalculó 1.542 perfiles y Bet30 266. Se guardaron los doce
cursores con cobertura del 22/09/2026. Corridas:

- Zeus: `913a042d-cba1-4a14-a4b8-47a2e3a6274b`.
- Bet30: `f260eaa2-2261-4e1d-8c33-e485448510cd`.

La repetición desde esos cursores terminó correctamente entre **02:25:35 y
02:27:56 UTC**: nuevamente 12/12 agentes, cero errores y cero inserciones.
Corridas de repetición:

- Zeus: `a3edac31-1c79-4192-b57f-4c62fdde055a`.
- Bet30: `00bdd4f5-6349-4a94-a01e-c5ca441d310b`.

La auditoría SQL independiente de las **02:28:43 UTC** confirmó las cuatro
corridas con persistencia en `success`, los doce cursores, 24 rangos completos
(12 por ejecución), cero inserciones y **cero conexiones abiertas del worker**.
La configuración vigente se verificó por API: cron activo, modo `apply` y
próxima ejecución 24/09 a las 04:00 ART. No se esperó al horario del cron:
las dos comprobaciones productivas se lanzaron manualmente desde Railway con
el mismo despliegue y configuración que usará el cron.

Evidencia local sin secretos: `.local-tools/zeus-bet30-daily-ops/` contiene
`production-verification.json`, `railway-final.json` y `release-manifest.json`.
Los 17 archivos ejecutables y de build coinciden por SHA-256 entre el código
local y el paquete desplegado. No hubo commits ni push.

## Operación y pausa

Ver `services/casino-exact-daily/README.md`. Las corridas y rangos quedan en el
Centro de Monitoreo y en logs JSON del servicio. Si falla un agente, su cursor
conserva el último tramo confirmado; los datos parciales se pueden repetir sin
duplicar y la siguiente corrida recupera lo pendiente. No hay avisos externos
por Slack/correo configurados.

Para pausar este cron: cambiar `CASINO_EXACT_DAILY_ENABLED=0` y aplicar el
despliegue de configuración. Mantener la pausa legacy y el workflow n8n inactivo.
La imagen anterior puede restaurarse con ambas pausas, su comando HTTP y sin
cron. No requiere borrar datos, cursores ni restaurar columnas a enteros.
