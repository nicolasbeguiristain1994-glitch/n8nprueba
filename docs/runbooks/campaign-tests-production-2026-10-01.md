# Publicación de pruebas de campañas y retiro de Monitoreo — 2026-10-01

## Alcance

- Botón **Enviar prueba** en el detalle de campañas con plantilla, disponible para administradores. Requiere registrar explícitamente un número propio o del equipo y elegir una línea elegible de la misma WABA.
- Las pruebas omiten la frecuencia del contacto; conservan las bajas, bloqueos, cupos de línea, validaciones de plantilla y controles del proveedor. Tienen historial independiente y protección contra duplicados. Ver [comportamiento y uso](campaign-test-sends.md).
- **Usar nombre del contacto** vincula un parámetro de plantilla, por ejemplo `{{1}}`, con `{{first_name}}`. El cuerpo capitaliza la primera letra; `pablo` se convierte en `Pablo`. Los valores literales siguen siendo literales.
- Retiro de `/monitoreo`, `/api/monitoring/casino-sync`, la entrada de navegación y sus componentes/helpers exclusivos. La validación compartida del POST de sincronización se conserva en `frontend/lib/casino-sync-validation.ts`. También se retiran los mensajes que invitaban a abrir Monitoreo.
- Se conservan los registros de sincronización y los procesos de sincronización existentes.

## Release

- Base publicada: `f6bff03c-e3c4-44ca-b9de-eb6491ae8a75`.
- Snapshot base: `/private/tmp/crm-premium-release-20261001`; sus 913 hashes coinciden con el manifiesto anterior.
- Snapshot de esta publicación: `/private/tmp/campaign-tests-release-20261001`.
- Deployment activo: `0ad91581-06c7-41af-86db-28f6df8d1161`, estado `SUCCESS` confirmado el 2026-10-01 a las 10:53 ART.
- Proyecto Railway: `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`; servicio `whatsapp-panel`; entorno `production`.
- Manifiesto, scripts operativos y evidencia: `.local-tools/campaign-tests-release/` (local, ignorado por Git).

La publicación se preparó sobre el snapshot exacto de producción, con 24 archivos agregados/modificados y 6 eliminados. Conserva los paquetes, Dockerfile y configuración de producción. El directorio de trabajo contiene cambios de otras tareas; **no representa íntegramente el contenido publicado**. En particular, el endpoint de sincronización del directorio de trabajo tiene otra implementación: la publicación conserva la versión activa y solo separa su validador y actualiza los mensajes.

## Base de datos

Migración `136_campaign_test_sends.sql` aplicada a la base del panel el 2026-10-01, luego de una ejecución de ensayo con rollback. Crea `campaign_test_recipients` y `campaign_test_sends`; ambas usan RLS y revocan acceso de `PUBLIC`, `anon` y `authenticated`. La API del servidor controla el acceso administrativo. No se registran números ni se envían mensajes durante la activación.

## Verificación

- Compilación de producción con Next.js 16.2.3 y Node 20, incluida la comprobación de TypeScript: correcta.
- 140 pruebas de rutas, personalización, envío Cloud, interfaz, navegación, CSP y sincronización: correctas.
- 17 pruebas con PostgreSQL local, migración repetible y concurrencia: correctas. Proveedor simulado.
- TypeScript del directorio de trabajo: correcto tras regenerar los tipos de rutas y retirar el archivo generado obsoleto de Monitoreo.
- Verificación de la publicación: 13 comprobaciones HTTP correctas. La página y API retiradas devuelven 404 con sesión administradora; los endpoints de campañas, contactos, líneas y ajustes responden correctamente.
- Interfaz real de producción revisada a 1440 y 390 px: panel de pruebas visible, sin desbordes ni errores JavaScript, menú sin Monitoreo y selección de nombre con ejemplo `Pablo` correcta. Capturas en el directorio de evidencia.
- El detalle de pruebas carga una línea disponible. Al activar la versión hay cero números registrados y cero intentos; el administrador debe registrar su número desde el panel.
- La verificación solo leyó datos: no envió WhatsApps, no registró números y no guardó campañas. El script `verify.cjs` bloquea solicitudes de escritura del navegador; no se detectó ninguna.

## Reversión

Para revertir la aplicación, volver al deployment base indicado. La migración es aditiva y se puede conservar: la versión anterior ignora las tablas nuevas. No borrar los intentos registrados para revertir una publicación.
