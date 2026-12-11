# Preparación local de sincronización

## Ganamos histórico local validado — 2026-09-22

Se recuperó `Ganamos /Royal/ganamos_adminroyal_2026-08.xlsx` de la carpeta
Informes Plataformas proporcionada por el propietario. El importador existente
validó 3.256 movimientos, 303 jugadores, cero exclusiones y cero duplicados,
con fechas del 1 al 31 de agosto. SHA-256:
`0a6d707bff26f0ba890fe6f3450282255f7c4574f825f9eb72bc745dcb224e2c`.

Carga exclusivamente en PostgreSQL local: 3.256 insertados; recomputados los
303 jugadores desde transacciones. Depósitos 50.245.593,00 y retiros
25.961.577,20: coinciden con el panel. Repetición: 0 insertados, 3.256 existentes,
mismos hashes de movimientos y jugadores (excepto updated_at de jugadores).
El hash de movimientos Argenbet permaneció idéntico. Se utilizó
`--skip-segmentation`; no se modificaron contactos ni campañas. No se ejecutaron
migraciones ni se modificó el Excel o el importador. La procedencia es Excel;
esto no constituye validación de sincronización en vivo Ganamos ni de cron.

Informe agregado: `.local-tools/ganamos-excel-local-validation.json`.
Inventario de los restantes archivos preparado sin cargar sus datos:
66 Excel reconocidos, sin errores de lectura. Ganamos tiene 17 sin detalle
individual, 12 marcados parciales y 7 con detalle disponible. La clasificación
`detail_available` no prueba completitud por sí sola; debe reconciliarse.
La cuenta de archivos `adminfara` no debe equipararse automáticamente con
`amdfarabet`, que es la identidad confirmada del conector.

## Validación local completada — 2026-09-22

Con autorización del propietario se cargó Argenbet, agente `adminroyal`,
agosto de 2026, exclusivamente en PostgreSQL local `whatsapp_platform_dev`.

- Primera ejecución: **1.715 movimientos insertados y 184 jugadores**.
- Cargas: **22.898.554,00**; retiros: **14.920.991,67**. Coinciden con la referencia.
- Cada movimiento conserva `amount_original` exacto en `raw_detalles` JSON;
  tres contienen fracciones de centavo. Suma exacta de retiros: **14.920.991,66717**.
- Redondeo autorizado HALF_UP por movimiento a centavos; cero discrepancias
  al contrastarlo en PostgreSQL. El importador Excel no se modificó.
- Segunda ejecución: **0 inserciones**, mismos totales y mismos hashes de
  transacciones y jugadores (salvo `updated_at` de jugadores, excluido de la comparación).
- Ambas ejecuciones terminaron `ok`; cada una consultó 58 páginas con HTTP 200.
- Suite raíz: **385 tests aprobados y uno omitido**; `git diff --check` correcto.

Informes agregados privados: `.local-tools/argenbet-august-first-validation.json`,
`.local-tools/argenbet-august-second-validation.json` y
`.local-tools/argenbet-stored-precision-validation.json`.
No se activó el scheduler ni se accedió a producción. Los fallos iniciales
por límite de página y precisión permanecen como historial de diagnóstico.

Revisión del 2026-09-22. La validación local completada se describe arriba; no habilita producción.

## Estado comprobado

- Argenbet: login y refresh reales correctos.
- Ganamos: login y comprobación de identidad correctos para `adminzeus`,
  `adminroyal`, `admbigwin` y `adminimperio`.
- Ganamos: `adminbtc` y `amdfarabet` requieren corregir usuario/contraseña.
- Zeus/Bet30: no hay credenciales utilizables configuradas en los `.env`
  locales revisados, incluidos sus campos OAuth client ID/secret.
- Cron: `CRON_SECRET` y `CRON_APP_URL` no están configurados. No se activó n8n.

## Configuración local preparada

Se creó `.local-tools/secrets/casino-sync.env`, con permisos `600` y excluido
por Git. Contiene únicamente los accesos validados de Argenbet y las cuatro
cuentas Ganamos, más `DATABASE_URL` de la base local existente. No incluye
las dos cuentas rechazadas. No se sobrescribieron `.env` ni `frontend/.env`.

Se carga de forma explícita con `node --env-file=.local-tools/secrets/casino-sync.env`.
No se carga automáticamente al iniciar Next.js y no es una configuración de
producción. Las variables ya existentes en el entorno del proceso tienen
prioridad sobre `--env-file`; revisar el destino antes de cualquier operación.
No subir este archivo a Git ni copiar su contenido en un chat.

## Base local: migraciones aplicadas

Con autorización explícita del propietario se aplicaron el 2026-09-22,
únicamente a `whatsapp_platform_dev` en loopback:55432 y en este orden:

1. `db/migrations/127_casino_players_platform_identity.sql`.
2. `db/migrations/128_casino_sync_attempts.sql`.

Antes de aplicar se creó una copia completa mediante `CREATE DATABASE WITH
TEMPLATE`: `casino_backup_127_128_20260922162021`, en el mismo servidor local.
No se interrumpieron conexiones existentes. El respaldo permanece disponible.

Comprobaciones realizadas:

- Los prerrequisitos de esquema de 126 ya estaban presentes.
- `total_cargas` y `total_retiros` quedaron como `numeric(20,2)`.
- Se reemplazó la unicidad global por `(platform, username_lower)` y se
  conserva la protección de usernames con plataforma NULL.
- `casino_sync_attempts` existe, con RLS habilitado y sus índices.
- Las dos vistas dependientes se pueden consultar.
- Ambas migraciones se repitieron correctamente, preservando el contenido
  de las tablas; sus checksums quedaron registrados en `_local_setup_migrations`.
- Una prueba transaccional insertó el mismo username en dos plataformas y
  comprobó centavos exactos. Se ejecutó `ROLLBACK` y se verificó que no dejó filas.

Las tablas de jugadores y movimientos estaban vacías antes y después:
esta aplicación local no valida el backfill sobre datos históricos poblados.
Informe local: `.local-tools/casino-local-migration-result.json`.
No se accedió a producción ni se consultaron APIs de movimientos.

## Siguiente validación controlada

El propietario autorizó consultar Argenbet, `adminroyal`, agosto de 2026,
cargar únicamente en PostgreSQL local y repetir para verificar idempotencia.
La consulta confirmó 1.715 movimientos y 184 jugadores, pero tres importes
contienen fracciones de centavo. La primera normalización detuvo la carga; tras autorizar el propietario el
redondeo conservando el original, se completaron la carga y su repetición. Véase la
[evidencia de precisión](casino-login-contract-evidence.md#precisión-de-importes-criterio-autorizado).

Secuencia de validación:

1. Elegir un único agente y un rango acotado para la primera carga local.
2. Ejecutar un rango acotado de un solo agente y comparar sus importes.
3. Repetir el mismo rango y comprobar que no cambian los totales ni crecen
   las transacciones por duplicados.
4. Revisar el historial `casino_sync_attempts` y el estado del dashboard.
5. Completar credenciales y verificaciones de las cuatro plataformas antes
   de activar el workflow cada 15 minutos.

La aceptación histórica de Argenbet es `adminroyal`, agosto de 2026:
1.715 transacciones, 184 jugadores, depósitos 22.898.554,00 y retiros
14.920.991,67. La carga y su repetición se completaron correctamente, como se detalla arriba.

Ver [entrega y orden de instalación](casino-api-sync-handoff.md) y
[evidencia de autenticación](casino-login-contract-evidence.md).

## Verificación de integración

La configuración local se cargó con `node --env-file` y ambos factories
crearon sus adaptadores sin hacer llamadas de red. Las cuatro cuentas válidas
de Ganamos aparecen configuradas y las dos rechazadas, ausentes.

Revisión con Claude: corregida la prioridad de `Max-Age` sobre `Expires`
al procesar cookies, ignorando `Max-Age` malformados. Suite raíz final:
**373 aprobadas, 1 omitida**. Pruebas frontend del sync: **41 aprobadas**.
Los cambios previos del usuario se conservaron; no se hizo commit ni push
de estos cambios de autenticación y preparación local.
