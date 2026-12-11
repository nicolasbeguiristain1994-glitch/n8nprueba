# Retiro de Calentamiento — 2026-09-30

## Solicitud y alcance

El usuario pidió eliminar el módulo Calentamiento del panel porque no lo utilizará.
Se retiraron las pantallas, enlaces de navegación (escritorio y móvil), buscador
principal, ayuda, ajustes y asignación de permisos. El formulario de tareas ya no
ofrece Calentamiento para tareas nuevas; el tipo histórico sigue siendo legible,
sin acceso rápido al módulo.

Los accesos `/warmup` y `/warmup/scripts` responden como página no encontrada.
El middleware responde HTTP 410 `MODULE_RETIRED` para `/api/warmup` y todas sus
subrutas antes de ejecutar handlers, incluidos procesos automáticos, cron y SSE.
Se eliminó el programador de calentamiento de `frontend/index.js`. Los permisos
heredados de Calentamiento ya no conceden acceso ni permiten crear/conectar
instancias QR mediante un permiso alternativo.

Se conservaron tablas, historial, tipos heredados y código interno sin acceso
operativo. No se eliminaron números de WhatsApp, mensajes ni campañas. No se
realizaron envíos de prueba ni se reanudaron campañas.

## Evidencia previa

- 30/09/2026 20:10 ART: consulta de producción, sólo lectura:
  `warmup_numbers` tiene 0 registros. `warmup_conversations` no está instalada.
- La configuración local no contiene las credenciales n8n identificadas por el
  script de despliegue de warmup; no se inspeccionaron ni modificaron workflows
  externos de n8n. Las llamadas de esos sistemas al panel quedan bloqueadas por
  HTTP 410 tras el despliegue.

## Validación y release

- Base de producción: `577c04cf-2655-4940-a570-3e97d8513bbf`.
- Se preparó `/private/tmp/warmup-removal-20260930` a partir del snapshot exacto
  de esa versión, conservando cambios anteriores de campañas y conversaciones.
- 16 archivos cambiados; comparación completa sin diferencias ajenas al alcance.
- 116 pruebas aprobadas en 5 suites: retiro del módulo, middleware/CSP, permisos,
  rutas QR y scheduler de campañas. Las pruebas no usan servicios de producción.
- `next build --webpack` aprobado con la versión y dependencias del release.
- Despliegue solicitado: `a9a5a12d-15eb-4d8a-aa3e-15407907fddc`.
- Evidencia local sin secretos en `.local-tools/whatsapp-api-audit/`:
  `warmup-removal-release-manifest.json`, `warmup-retirement-inspect.json`,
  `warmup-removal-deployment.json` y `warmup-removal-watch-status.json`.

## Resultado verificado — 30/09/2026 20:16 ART

Railway confirmó `SUCCESS` a las 20:15:54 ART. A las 20:16:13 ART:

- `/api/warmup`, `/api/warmup/process`, `/api/warmup/orchestrator/run`,
  `/api/warmup/conversations/process` y `/api/warmup/stream`: HTTP 410,
  código `MODULE_RETIRED`.
- `/warmup` y `/warmup/scripts`: HTTP 404 con sesión válida.
- `/api/auth/me`, `/api/conversations`, `/api/campaigns` y `/api/lines`: HTTP 200.
- Permiso `warmup` ausente de los permisos efectivos del administrador.
- Navegador de producción recargado: 0 enlaces Calentamiento; siguen visibles
  Líneas, Campañas, Conversaciones y Monitoreo. La conversación Pruebawn1 y su
  vista previa «Gracias» siguen disponibles.

Evidencia de verificación: `warmup-removal-verified.json` en el directorio local
mencionado arriba. Las credenciales se usaron sólo en memoria y no se incluyeron
en salidas ni documentación.
