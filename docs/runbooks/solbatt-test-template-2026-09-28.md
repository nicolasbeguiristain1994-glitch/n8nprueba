# Plantilla de prueba de Solbatt — 28/09/2026

El titular autorizó presentar una única plantilla neutral de prueba a Meta. No autorizó un envío de mensajes en esta operación.

- Cuenta WhatsApp Business: `1124300660047709` (Solbatt).
- Nombre: `solbatt_prueba_integracion`.
- Idioma: `es_AR`.
- Categoría: `MARKETING`.
- Identificador devuelto por Meta: `4540690212918105`.
- Presentación y lectura posterior: 28/09/2026, aproximadamente 12:15 Argentina.
- Estado inicial: `PENDING`, pendiente de revisión.
- Lectura posterior, 12:21 Argentina: **`APPROVED`**. Meta confirmó el mismo contenido, idioma y categoría.

Cuerpo:

> Hola, somos Solbatt. Este mensaje es una prueba de nuestra integración con WhatsApp.

Pie:

> Si no querés recibir más mensajes, respondé BAJA.

Se verificó que el número conectado pertenece a la WABA elegida y que no existía otra plantilla con el mismo nombre e idioma. Se presentó mediante Graph API con las credenciales existentes, descifradas sólo en memoria. La lectura posterior confirmó nombre, idioma, categoría y coincidencia del contenido. No se enviaron mensajes ni se habilitaron campañas.

Evidencia privada, sin credenciales: `.local-tools/whatsapp-api-audit/test-template-submission-20260928.json`.

## Incorporación al panel y limitación encontrada

El botón «Sincronizar desde Meta» falló dos veces. Se comprobó mediante consulta de sólo lectura que la tabla de producción conserva columnas históricas `domain` y `body` obligatorias y sin valor predeterminado. La inserción del sincronizador actual no proporciona estas columnas. Meta sí devuelve correctamente todos los campos solicitados por el sincronizador.

Se importó únicamente esta plantilla aprobada mediante una inserción acotada: `domain=support`, cuerpo original, componentes originales, categoría `MARKETING`, idioma `es_AR` y estado `APROBADA`. Primero se ensayó con `ROLLBACK`, luego se aplicó y se verificó. ID local: `d914cc87-1176-49c8-829d-7ae231548593`. No se cambiaron columnas, plantillas previas, líneas ni campañas.

Evidencia: `.local-tools/whatsapp-api-audit/test-template-import-20260928.json`. No se desplegó código en aquella operación. La compatibilidad del sincronizador general con el esquema histórico se corrigió y publicó después en el despliegue `fd550d54-fdfd-4dd6-8225-6b9380564306`; la sincronización del catálogo se comprobó en producción conservando esta plantilla. Ver [corrección del guardado](templates-save-fix-2026-09-28.md).
