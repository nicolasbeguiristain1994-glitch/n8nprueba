# campa_prueba — presentación a Meta, 29/09/2026

El titular autorizó tramitar la aprobación de la plantilla cargada en el software y continuar desde Nstbrowser.

- Registro local: `97a46099-20e9-4b06-a3e7-47a769b15b77`.
- WABA Solbatt: `1124300660047709`.
- Nombre: `campa_prueba`; idioma `es_AR`; categoría `MARKETING`.
- ID Meta confirmado en WhatsApp Manager: `2200354924156659`.
- Estado confirmado tras la presentación: **En revisión**. No equivale a aprobación.

Graph API devolvió código 200, `API access blocked.`, en la consulta de números de la WABA, antes de intentar crear la plantilla. Se verificó que las credenciales cifradas locales coinciden con las de producción; no se modificaron. La causa de ese bloqueo permanece sin determinar.

Se presentó mediante la sesión existente en Nstbrowser. WhatsApp Manager mostró «La plantilla de mensaje se envió para su revisión», y la lista y los detalles confirmaron nombre, idioma, categoría, estado e ID. La cuenta figuraba aprobada, negocio verificado y número conectado con calidad alta.

Se conservó el texto, ejemplo `Nombre cliente` y respuesta rápida `Mas información`. El editor de Meta eliminó el espacio final del cuerpo. No se enviaron mensajes ni se iniciaron campañas.

Cuerpo presentado:

> Hola {{1}} 😊
> Queremos mantenerte al tanto de las novedades y beneficios disponibles para vos.
> Responde este mensaje y te contamos la informacion vigente

El script local `campa-prueba-ui-sync.cjs` actualiza exclusivamente el borrador original a `EN_REVISION`, con WABA e ID Meta, y normaliza ese espacio final en BODY y body. La escritura exige que sigan intactos el estado, componentes e identificadores anteriores.

## Aprobación y corrección del estado local — 19:13 Argentina

Meta confirmó nuevamente «Activa: calidad pendiente» para el ID `2200354924156659`. El registro local seguía en `EN_REVISION`: la presentación inicial se había reflejado, pero no la aprobación posterior. Se corrigió únicamente ese registro a `APROBADA`, tras comprobar ID local, nombre, WABA e ID Meta. Una lectura posterior al commit confirmó `APROBADA`. Se limpió `rejection_reason` sin alterar contenido ni campañas.

Evidencia: `.local-tools/whatsapp-api-audit/campa-prueba-approved-sync.json`. Esta corrección puntual no repara ni valida la sincronización automática de estados.
