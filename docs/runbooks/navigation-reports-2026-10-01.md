# Menú y retiro de Reportes — 2026-10-01

Conversaciones ahora aparece en Clientes y campañas, inmediatamente después de Campañas y antes de Envío WA. La configuración compartida aplica al menú lateral de escritorio y al menú móvil. Se conserva el sector de permisos propio de Conversaciones.

Se retiró Reportes del menú y del buscador, junto con su página y las tres rutas de API exclusivas. Se eliminaron sus pruebas y se conservaron las pruebas compartidas de tareas y calendario. No hay cambios de esquema ni eliminación de datos históricos; Estadísticas sigue disponible.

## Publicación

- Base: deployment `562a2ed9-20de-4035-ae23-853ccb905c6f`, snapshot `/private/tmp/conversation-reply-release-20261001`; se verificaron sus 925 hashes.
- Candidato: `/private/tmp/navigation-reports-release-20261001`, con tres archivos modificados y cinco eliminados. No incluye otras modificaciones del workspace.
- Deployment: `cdd69319-c647-476b-aaf9-b4cb5592a832`, `SUCCESS` confirmado a las 15:59 ART.
- Manifiesto, scripts y evidencia: `.local-tools/navigation-reports-20261001/`.

## Verificación

- Compilación completa con Node 20 y Next.js 16.2.3, incluida TypeScript: correcta.
- Tres pruebas existentes de navegación y cuatro de tareas/calendario con PostgreSQL local: correctas.
- Nueve controles HTTP en producción: Conversaciones, Campañas y Estadísticas disponibles; página y API de Reportes responden 404.
- Navegador a 1440 y 390 px: orden Campañas → Conversaciones → Envío WA, sin Reportes en menú ni buscador, sin errores JavaScript ni desborde horizontal.
- Verificación final completada a las 16:00 ART, con consultas de solo lectura y bloqueo de mutaciones en el navegador. No se enviaron mensajes.

## Reversión y futuras publicaciones

Se puede volver al deployment base sin cambios en la base de datos. Para futuras publicaciones, partir del snapshot y su `release-manifest.json`; el workspace contiene trabajo de otras tareas y no debe subirse completo.
