# Entrega al programador — 11 de diciembre de 2026

Esta rama reúne los cambios de código del checkout local del titular, incluidos
archivos nuevos, modificaciones, eliminaciones y los cuatro commits locales que
seguían a `origin/wip/traspaso`. Es una entrega del estado de trabajo actual.

- Repositorio: https://github.com/nicolasbeguiristain1994-glitch/n8nprueba
- Rama de entrega: `codex/entrega-programador-20261211`
- Base local antes de la entrega: `dac0c05`.
- La publicación de esta rama no incluye una operación de despliegue ni una
  integración en `main`. La equivalencia con el sistema desplegado debe
  comprobarse por separado en el alojamiento.

## Obtener el código

Aceptar primero la invitación al repositorio con la cuenta propia de GitHub.

```sh
git clone --branch codex/entrega-programador-20261211 \
  https://github.com/nicolasbeguiristain1994-glitch/n8nprueba.git \
  whatsapp-automation-platform
cd whatsapp-automation-platform
```

Para un clon existente, guardar primero cualquier trabajo local y después:

```sh
git fetch origin
git switch --track origin/codex/entrega-programador-20261211
```

## Preparar un entorno de desarrollo

Las comprobaciones de esta entrega se ejecutaron con Node.js **24.24.0** y las
dependencias ya instaladas del checkout. Los Dockerfiles y el servicio
`casino-exact-daily` siguen declarando Node 20; esta entrega no certifica de nuevo
esa versión ni modifica los runtimes de producción.

```sh
npm ci
npm --prefix frontend ci
npm --prefix services/casino-exact-daily ci
cp .env.example frontend/.env.local
```

Completar `frontend/.env.local` con una base PostgreSQL de desarrollo y las
credenciales de prueba necesarias. Ver [variables de entorno](environment.md).
Los scripts de la raíz pueden necesitar su propio `.env`; algunos requieren
cargarlo expresamente con `node --env-file=.env ...`.

```sh
cd frontend
npm run dev
```

El panel se abre en `http://localhost:3000`. Para activar funciones que usan
servicios externos, se necesitan accesos independientes a esos servicios.

## Dónde continuar

- `frontend/app` y `frontend/lib`: panel web, API y lógica de aplicación.
- `db/migrations`: cambios del esquema. Revisar los archivos por nombre completo:
  hay numeración histórica duplicada y el runner antiguo contiene una lista
  manual incompleta. Preparar y probar el esquema en desarrollo antes de aplicar
  migraciones a una base existente.
- `services/casino-exact-daily`: servicio de carga diaria y recolectores locales.
- `scripts` y `src`: procesos operativos, importadores y conectores.
- `n8n`: especificaciones y material de configuración de los workflows.
- `docs/runbooks`: procedimientos y resultados de trabajos anteriores; sus
  fechas identifican el estado que describen.

## Configuración que se entrega por separado

Los archivos `.env`, claves privadas, bases de datos, exportaciones de jugadores,
sesiones del navegador y herramientas locales no forman parte del repositorio.
`output/` contiene documentos/capturas generados y también queda excluido.
`.env.example` conserva la plantilla sin credenciales de operación.

Para administrar el sistema desplegado, el titular debe conceder por separado
los accesos necesarios a Railway, la base de datos, Meta/WhatsApp, n8n y las
integraciones correspondientes. La invitación de GitHub da acceso al código.

Los recolectores Nstbrowser conservan configuración específica de la Mac del
titular: rutas de descargas y credenciales, perfiles y archivos de autorización
en `.local-tools/`. En particular, el lector de credenciales de `duendeverde`
depende de un adaptador privado de esa máquina. Configurar ese acceso con el
titular antes de activar el recolector en otra computadora. No trasladar
sesiones ni exportaciones privadas a GitHub.

El módulo de contexto de Railway usado por `scripts/casino-local-daily.cjs`
ahora está incluido en `scripts/lib/railway-context.cjs`; antes sólo existía
en `.local-tools/`. Conserva los identificadores del destino original, sin
tokens. Usa el CLI local existente, o `railway` desde PATH; también admite
`RAILWAY_CLI_PATH`. Ejecutar operaciones con ese script requiere autenticación
y permisos de Railway, y puede operar sobre el destino real configurado.

## Verificación de esta entrega

Las verificaciones se ejecutaron en una copia temporal del código sin copiar
`.env`, credenciales, datos ni `.local-tools/`. Se reutilizaron las dependencias
instaladas. No se ejecutaron migraciones ni envíos reales.

| Comprobación | Resultado |
| --- | --- |
| TypeScript (`tsc --noEmit --incremental false`) | Aprobado |
| Build de Next (`next build --webpack`) | Aprobado |
| Tests raíz (Jest) | 549 aprobados, 2 omitidos, 0 fallidos (36 suites aprobadas) |
| Tests `casino-exact-daily` | 38 aprobados, 4 omitidos, 0 fallidos |
| Tests frontend (Vitest, 2 workers) | 1.648 aprobados, 257 omitidos, 3 fallidos; además un worker terminó inesperadamente |
| Revisión de espacios de Git | Aprobada |

Pendientes detectados en las pruebas de frontend:

1. `lib/__tests__/cloud-inbound-notification.test.ts`: una prueba intentó conectar
   a PostgreSQL local (`localhost:5432`) y recibió `EPERM` en el entorno aislado.
2. `lib/__tests__/csp-nonce.test.tsx`: dos expectativas sobre el nonce de
   `ThemeProvider` y el script de `next-themes` no se cumplieron.
3. Vitest informó `Worker exited unexpectedly`. El conjunto de pruebas no
   quedó completamente aprobado y requiere revisión en el entorno del receptor.

Las pruebas SQL y contra producción habilitadas mediante flags explícitos
permanecieron omitidas. La compilación correcta no valida esas integraciones.

Se revisaron los archivos candidatos y los commits pendientes buscando formatos
de secretos y coincidencias con credenciales locales, sin imprimir sus valores.
Las coincidencias revisadas eran ejemplos, referencias a variables o fixtures.
Esta comprobación de entrega no sustituye una auditoría de seguridad del software.
