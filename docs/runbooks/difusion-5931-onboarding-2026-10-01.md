# Alta de Difusion, línea terminada en 5931

El titular solicitó agregar la línea 1165875931 al software como WhatsApp API y aclaró que su nombre debe ser **Difusion**. Se utilizó la sesión existente de Meta en NstChrome.

## Resultado confirmado

- Número normalizado por Meta: `+54 9 11 6587-5931`.
- Nombre solicitado y alias en el software: `Difusion`.
- Phone Number ID: `1432923343242923`.
- WABA: `1124300660047709`; negocio: `1737527580815518`; aplicación existente: `1410613053733037`.
- Línea de producción: `ba1fc9ab-dbea-48b6-95cf-63535075b40e`.
- Registro cloud de producción: `0b56bfe8-14b5-4a9e-9b33-c86b6231d795`.
- Lectura posterior al commit, **01/10/2026 16:24:14 UTC (13:24 Argentina)**: `VERIFIED`, `CONNECTED`, `CLOUD_API`, PIN habilitado; software `active`, `is_connected=true` y nombre `Difusion`.
- `sending_enabled=false`, estado inicial utilizado por el alta directa del software. No se iniciaron campañas ni se enviaron mensajes de prueba. La entrega/recepción real todavía no se probó.
- Meta mantiene `name_status=PENDING_REVIEW`. Salud del teléfono `LIMITED`, con explicación explícita de que el límite aumentará cuando se apruebe el nombre. WABA, negocio y aplicación informan `AVAILABLE` para mensajes. Las advertencias SIP corresponden a llamadas.

## Operaciones y comprobaciones

1. Se agregó exclusivamente este número en WhatsApp Manager, categoría Otro, nombre Difusion. Meta confirmó el alta y asignó el Phone Number ID indicado.
2. Se solicitó un SMS. El titular introdujo personalmente el código en Meta; la API confirmó `VERIFIED`.
3. Se preparó un formulario local de un solo uso para el registro oficial `POST /1432923343242923/register`. El titular eligió, introdujo y envió personalmente el PIN. La solicitud devolvió HTTP 200 y `success=true`; la lectura posterior confirmó `CONNECTED` y `CLOUD_API`. El PIN se usó sólo en memoria y no se guardó.
4. Se validaron el token vigente de la integración, sus dos permisos WhatsApp, la pertenencia del número a la WABA y el propietario de esta. Se confirmó que la aplicación ya estaba suscrita y que su webhook activo apunta al panel de producción, con `messages` y `message_template_status_update`. No se cambiaron esas suscripciones.
5. Se probó el alta con una transacción revertida. Tras confirmar rollback, se aplicó una segunda transacción con comprobación fresca de Meta y prevención de duplicados. Se creó una línea y un registro cloud, siguiendo el modelo de `connectDirectNumber`; se conservó el mismo propietario que la línea existente de la integración. No se modificaron las demás líneas ni campañas.
6. Se comprobó que el token se almacenó cifrado, con su campo de texto plano vacío, y se releyeron los datos persistidos después del commit.

## Evidencia local

Auxiliares y reportes en `.local-tools/whatsapp-api-audit/`, excluidos de Git:

- `difusion-5931-context.cjs` y `difusion-5931-latest.json`: diagnóstico de sólo lectura.
- `difusion-5931-register-local.cjs`, `difusion-5931-register.intent.json`, `difusion-5931-register-result.json`: único registro enviado personalmente por el titular; **no repetir**.
- `difusion-5931-webhook-check.json`: suscripciones existentes verificadas.
- `difusion-5931-connect.cjs`, `difusion-5931-connect-dry-run.json`, `difusion-5931-connect-applied.json`: rollback, commit y lectura posterior verificados.

No se publicaron cambios de código ni variables de entorno. No se crearon tokens nuevos ni se ampliaron sus permisos. La revisión pendiente del nombre en Meta no impidió el registro Cloud API.

## Corrección de acceso a la cuenta del titular — 13:30 Argentina

El titular informó que la línea no aparecía en Líneas. La verificación inicial comprobó Meta y la persistencia en producción, pero omitió comprobar la visibilidad con la sesión real del titular.

La cuenta abierta en Chrome es **Difusion**, `difusion@gmail.com`, usuario `bc5dba34-fb00-4966-811f-411f23f35811`, administrador sin privilegios de superadministrador. La línea anterior, Difusion 1, pertenece a la cuenta administradora de la integración y tiene un permiso `line_grants` para este usuario. La línea nueva heredó ese propietario, pero no tenía la asignación al titular; por eso `get_accessible_line_ids` devolvía únicamente la anterior.

Se agregó exclusivamente el permiso de la línea nueva para la cuenta Difusion, con auditoría y ensayo transaccional revertido previo. Grant confirmado: `928d3d68-dc37-45a8-a811-5c784b7179e4`. La lectura posterior al commit, a las **16:30:27 UTC**, confirma ambas líneas accesibles. Se verificó que no cambiaran los roles, las cuentas ni los accesos de otros usuarios. `sending_enabled` continúa en false.

Se pulsó **Actualizar líneas** en la pestaña real del titular. La interfaz confirmó **2 conectadas, 2 activas, 2 total** y mostró **Difusion / +5491165875931 / Cloud / active**, junto con Difusion 1. La nueva línea muestra «Envíos desactivados» y su enlace a la bandeja utiliza el Phone Number ID correcto.

Evidencias adicionales, excluidas de Git: `difusion-5931-visibility-before.json`, `difusion-5931-visibility.cjs`, `difusion-5931-visibility-dry-run.json` y `difusion-5931-visibility-applied.json`, bajo `.local-tools/whatsapp-api-audit/`.
