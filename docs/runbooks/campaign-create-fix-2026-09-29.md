# Error al programar campañas — 29/09/2026

El POST de `Prueba1` falló con `column "delay_type" of relation "campaigns" does not exist`. La base de producción no tiene los seis campos del workflow retirado, pero la ruta seguía intentando insertarlos. Se verificó que `Prueba1` no llegó a crearse.

La ruta deja de insertar `delay_type`, `custom_delay_seconds`, `daily_limit_override`, `anti_ban_profile_id`, `enable_mini_sessions` y `mini_session_text`. Conserva el rechazo de opciones retiradas, las pausas mínima/máxima utilizadas por el procesador, los controles de permisos/listas/plantillas y la conversión de hora argentina. No requiere migraciones.

La candidata parte de `5803731`, fuente del despliegue activo `a2c0596e-1c13-4899-8e88-c258e69c75e0`, en `/private/tmp/campaign-create-fix-20260929`. Sólo cambian la ruta de creación y una prueba PostgreSQL nueva; no publica otros cambios del workspace.

Validación inicial: 71 pruebas aprobadas en cuatro suites. Tres ejercitan la ruta con INSERT real en PostgreSQL temporal sin las columnas retiradas: plantilla programada para contactos, plantilla programada para prospectos y borrador de texto. Verifican parámetros, propietario, límites, tipo y horario. La consulta exacta corregida también se ensayó en producción con ROLLBACK: inserción válida y cero campañas persistentes. No se programaron envíos ni se ejecutó el cron.

La compilación local de producción y su comprobación TypeScript finalizaron correctamente. El despliegue de la candidata es `ec8ee9f3-e40a-4ece-98d4-f66028ba5632`. El despliegue previo `a2c0596e-1c13-4899-8e88-c258e69c75e0` queda disponible para rollback; no hay cambios de esquema que revertir. Evidencias en `.local-tools/campaign-create-fix/`.

## Publicación completada

Railway confirmó `SUCCESS` para `ec8ee9f3-e40a-4ece-98d4-f66028ba5632`, con healthcheck aprobado. Smoke posterior: `/login` HTTP 200 y `/api/campaigns` sin sesión HTTP 401. La programación real no se activó como prueba: el usuario debe reintentar con una fecha futura. El INSERT está validado contra PostgreSQL local y producción con rollback; no se afirma una prueba de envío real ni una reparación del bloqueo de Meta API.
