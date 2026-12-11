# Acceso a bandeja WhatsApp API y Chatwoot — 28/09/2026

## Causa comprobada

El botón «Crear Inbox» de Líneas creaba una bandeja externa en Chatwoot. La comprobación de presencia de variables en Railway, proyecto `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`, servicio `whatsapp-panel`, entorno `production`, confirmó que faltan `CHATWOOT_API_URL`, `CHATWOOT_API_KEY` y `CHATWOOT_ACCOUNT_ID`. Sólo se imprimieron booleanos; no se leyeron ni mostraron valores de credenciales.

La bandeja propia `/lines/cloud-inbox` existe independientemente de Chatwoot. Se comprobó en producción que muestra la conversación de prueba de Solbatt: un mensaje recibido y la respuesta anterior con estado `read`. Esta revisión no envió mensajes.

## Corrección

- Líneas ofrece «Abrir bandeja» para cada línea Cloud con identificador de teléfono, también en el detalle. El enlace preselecciona únicamente una línea incluida en la respuesta autorizada de `/api/lines`.
- Sin parámetro y con una sola línea accesible, la bandeja la selecciona automáticamente. Un identificador inexistente o sin acceso muestra un aviso, sin seleccionar otra línea.
- Al cambiar la línea solicitada en la URL se limpian destinatario, borradores y mensajes anteriores; las respuestas canceladas no restauran datos viejos.
- Chatwoot se identifica como integración opcional. Su botón explica la falta de configuración y queda deshabilitado; también se comprueba el estado activo del número.
- `/api/lines` expone sólo el booleano `chatwootConfigured`. La creación devuelve `CHATWOOT_NOT_CONFIGURED` y HTTP 409 con texto fijo después de comprobar permisos y acceso al número. Los demás errores conservan respuestas genéricas sin datos sensibles.

## Validación y publicación

- Implementación principal delegada a Claude Code, con revisión independiente y corrección de navegación entre líneas.
- 26 pruebas pertinentes aprobadas con las dependencias del despliegue y Node 20: configuración de Chatwoot, permisos por línea, página de bandeja e integración Cloud simulada.
- Compilación Next 16.2.3 de producción y TypeScript correctos. Compilación aislada sin credenciales de producción.
- Una ejecución adicional de la suite antigua `qr-routes.test.ts` devolvió siete fallas por ausencia de `checkPermissionWithUser` en su mock. Ese archivo y la ruta QR son idénticos al despliegue anterior y no forman parte de esta corrección. Las 26 pruebas pertinentes no presentan errores pendientes.
- Fuente reconstruida por SHA-256 desde los 831 archivos del despliegue vigente `0bbfac7b-9997-4abe-98af-7f75ea110a24`; ocho archivos funcionales/de pruebas modificados o agregados. Next regeneró además `next-env.d.ts` para la versión de producción. Se conservó el resto del panel, incluidas campañas, prioridades y monitoreo.
- Despliegue `ddb6e245-ae5b-4a0d-b026-ba69b809bf07`: **SUCCESS** en Railway, iniciado a las 09:02 Argentina, control de salud `/login` aprobado.
- Comprobación visual autenticada posterior: Líneas muestra «Abrir bandeja», la explicación de Chatwoot no configurado y su botón deshabilitado. El enlace abre la bandeja con la línea de Solbatt seleccionada y su conversación de prueba visible. Los envíos de campañas continúan deshabilitados. Evidencias y manifiesto en `.local-tools/chatwoot-inbox-20260928/`.

## Límite

No se creó un inbox externo ni se instaló Chatwoot: falta configurar una instancia y cuenta de ese servicio. La bandeja propia permite consultar y responder mediante Meta directamente. No se modificaron credenciales, webhooks, habilitación de campañas, datos de contactos ni configuración de envíos.

## 30/09/2026 — Respuestas Cloud ausentes de Conversaciones

### Evidencia de producción, 19:31 Argentina (22:31 UTC)

- Pruebawn1, teléfono terminado en 2625, recibió la plantilla de campaña a las 19:24:41. La salida tiene estado `delivered`.
- El botón «Mas información» llegó a las 19:26:05 y se persistió a las 19:26:06 en `cloud_messages`, con ID `8ce85e39-e4eb-46bd-b57c-c02e3e417688`, tipo `button`, dirección `inbound` y estado `delivered`.
- La API principal `/api/conversations?phone=…` devolvía HTTP 200 y siete mensajes del registro anterior, sin esa respuesta. La causa era que consultaba sólo `whatsapp_messages`; el webhook Cloud guarda sus entradas en `cloud_messages` y `cloud_conversations`.
- La vista previa Cloud almacenada era `[button]`, aunque el contenido original conservaba el texto. La conversación tenía un mensaje sin leer y ventana de atención hasta el 01/10 a las 19:26:05 Argentina.

### Corrección

- Lista, contador y detalle de Conversaciones unifican ambos registros sin copiar ni volver a procesar eventos. Un mismo WAMID registrado en ambas fuentes aparece una sola vez. Se respeta el acceso por línea para los mensajes Cloud añadidos.
- El detalle devuelve los 200 mensajes más recientes ordenados cronológicamente, para que el historial antiguo no oculte respuestas nuevas.
- Un formateador compartido muestra el texto de botones, respuestas interactivas y leyendas de medios. La bandeja Cloud también obtiene la vista previa de mensajes ya almacenados, sin modificar su fecha, contador de no leídos ni ventana de atención.
- El webhook notifica la actualización después de persistir el mensaje; el sondeo de respaldo también considera nuevas entradas Cloud.
- No requiere migración de datos, reenvío del botón ni mensajes de prueba. No se cambió la configuración de Meta ni de las campañas.

### Validación previa a publicación

- 56 pruebas unitarias/de integración y 13 pruebas con PostgreSQL local aprobadas sobre el candidato exacto, incluida la respuesta ya persistida, permisos, deduplicación, últimos 200 mensajes y repetición del webhook sin duplicar no leídos ni extender la ventana.
- Compilación de producción Next.js y TypeScript aprobada, sin credenciales de producción.
- Candidato aislado `/private/tmp/cloud-conversations-20260930`, derivado del despliegue vigente `441cb138-14c6-452a-929a-d3b699a70fb0`, con únicamente once archivos funcionales/de pruebas agregados o modificados.
- Manifiesto y evidencias sin secretos en `.local-tools/whatsapp-api-audit/conversations-release-manifest.json`, `pruebawn1-inbound-before.json`, `conversations-release-tests.log`, `conversations-release-pg-tests.log` y `conversations-build.log`.

### Publicación y comprobación, 19:45 Argentina (22:45 UTC)

- Railway confirmó **SUCCESS** para `577c04cf-2655-4940-a570-3e97d8513bbf` a las 19:44:54. La comprobación de hashes no detectó cambios en el candidato después de su validación.
- A las 19:45:14, las lecturas autenticadas del listado principal, detalle y bandeja Cloud devolvieron HTTP 200. El detalle pasó de siete a ocho mensajes y contiene exactamente una vez la respuesta original «Mas información», a las 19:26:05, después de la plantilla entregada.
- El listado identifica a Pruebawn1, con vista previa «Mas información» y dirección `inbound`. La bandeja Cloud muestra la misma vista previa. Se mantuvieron un único mensaje Cloud, un no leído y la ventana original, sin reinsertar datos.
- Evidencia de sólo lectura: `.local-tools/whatsapp-api-audit/pruebawn1-conversations-after.json`. No se enviaron mensajes ni se reanudaron campañas durante este diagnóstico y corrección.
- Comprobación en la pestaña autenticada del usuario: Pruebawn1 aparece primero con «Mas información» a las 19:26; al abrir el hilo, la respuesta se ve después de la plantilla de las 19:24. Se dejó esa conversación abierta.
