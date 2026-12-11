# WhatsApp Cloud API — preparación del panel

**Actualización 30/09/2026, 19:22 Argentina:** Meta sigue habilitando el envío (`can_send_message=AVAILABLE`) desde **+54 9 11 6469-3330**, Phone ID `1342795235584729`, WABA `1124300660047709`, con token/activos y `campa_prueba` / es_AR válidos. Se publicó en producción la política solicitada para que fallos confirmados no consuman frecuencia y puedan reintentarse conservando cada intento. Despliegue `441cb138-14c6-452a-929a-d3b699a70fb0` SUCCESS, migración aditiva 132 aplicada y 232 pruebas aprobadas. «Prueba» está **pausada con 12 pendientes**, sin lock ni reservas activas de frecuencia para esos contactos; los tres mensajes fallidos originales y sus IDs siguen conservados. Está lista para **Reanudar** desde el panel. No hubo nuevos envíos ni entrega confirmada en esta preparación. Los plazos de 48 h registrados antes no aplican ya a esos intentos fallidos. Los mensajes entregados/en curso/resultados inciertos siguen protegidos. Prueba1 continúa cancelada y 4106 suspendido/desconectado. Evidencia en el [runbook del incidente](meta-api-blocked-2026-09-29.md).

La conexión directa sigue el flujo del manual proporcionado para Meta, adaptado a este software. No requiere StringsCRM. No se compran cuentas, eliminan administradores ni realizan cambios en Business Manager automáticamente.

## Lo implementado

- `/lines/cloud-onboard`: conexión directa mediante App ID, WABA ID, Phone Number ID y token de usuario del sistema. Valida el token contra la aplicación, permisos de gestión y envío, expiración y pertenencia del número a la WABA. Registro opcional con PIN explícito de seis dígitos. Sólo activa números que Meta informa CONNECTED en CLOUD_API.
- Tokens cifrados en PostgreSQL; nunca devueltos al navegador ni almacenados en localStorage. Líneas nuevas con campañas deshabilitadas.
- `/lines/cloud-inbox`: bandeja, texto dentro de ventana de servicio y prueba manual de plantilla aprobada sin variables. Plantillas con variables siguen en Campañas.
- Webhook HMAC, persistencia antes de confirmar recepción, respuesta 503 ante fallos para permitir reintentos, idempotencia de mensajes entrantes y ventana basada en la hora original. Un eco saliente no abre la ventana.
- El error 131026 no se interpreta como una baja; STOP/BAJA sí bloquean futuros envíos. Estados de entrega también actualizan el registro de campañas/envío rápido.
- Permisos de línea en mensajes, números, plantillas, sincronización, verificación, bandeja y creación de inbox Chatwoot.
- Redis falla cerrado: si el límite distribuido no está disponible, el envío espera/falla en lugar de saltárselo. La cola requiere un worker explícitamente habilitado; no se activó ninguno.
- Embedded Signup conserva su flujo, maneja evento y código en cualquier orden, verifica activos y no declara activa una línea sólo por haber verificado el SMS.

## Configuración en Railway

Servicio `whatsapp-panel`, entorno `production`. La clave de cifrado y el token de webhook se guardan como variables privadas. Redis reutiliza el servicio existente mediante referencia. El 27/09 se agregaron `META_APP_ID` y `META_APP_SECRET` de la app Solbatt autorizada y se verificaron en el panel publicado.

- `META_APP_ID`: ID de la aplicación Meta que tiene WhatsApp.
- `META_APP_SECRET`: secreto de esa aplicación, sólo en las variables del servidor.
- `META_WEBHOOK_VERIFY_TOKEN`: secreto aleatorio elegido para verificar el webhook, mismo valor en Meta y Railway.
- `TOKEN_ENCRYPTION_KEY`: secreto aleatorio de al menos 32 caracteres, conservado fuera del repositorio. No rotarlo sin recifrar los tokens existentes.
- `REDIS_URL`: conexión a Redis accesible desde el servicio. Respetar TLS/contraseña si corresponde.
- `META_API_VERSION`: opcional, versión soportada de Graph API para la aplicación. El código conserva v21.0 como predeterminada; confirmar versión admitida en Meta antes de vincular.

No poner App Secret, tokens ni PIN en variables `NEXT_PUBLIC_*`. `NEXT_PUBLIC_META_CONFIG_ID` es sólo para Embedded Signup, no necesario en la conexión directa. Mantener `CLOUD_MESSAGE_WORKER_ENABLED` desactivado mientras no exista un worker comprobado.

## Vinculación del primer número

1. En Meta: aplicación con producto WhatsApp, WABA propia, permisos de administrador sobre los activos, número verificado por SMS/llamada y facturación configurada. Confirmar nombre visible/estado y permisos del token `whatsapp_business_management` y `whatsapp_business_messaging`.
2. Completar las variables de servidor anteriores. La pantalla de conexión muestra cuáles faltan sin revelar sus valores.
3. En el producto WhatsApp de la aplicación, configurar callback `https://whatsapp-panel-production-f768.up.railway.app/api/cloud/webhook`, mismo token de verificación y eventos `messages` y `message_template_status_update`. Coexistence requiere además configuración y elegibilidad específicas de Meta.
4. Abrir `/lines/cloud-onboard` y completar IDs y token. Si el número aún requiere registro Cloud API, marcar el registro e introducir el PIN de verificación en dos pasos (no el SMS).
5. Con un destinatario de prueba autorizado, enviar un mensaje entrante al número, verificar su recepción en la bandeja, responder y comprobar estados. Probar una plantilla aprobada fuera de la ventana de 24 horas. Ningún mensaje real fue enviado durante esta auditoría.
6. Habilitar campañas sólo después de validar ese recorrido y los permisos/opt-in correspondientes.

Las páginas públicas existentes son `/politica-de-privacidad`, `/terminos-y-condiciones` y `/eliminacion-de-datos`. El titular debe verificar su contenido y los datos de contacto antes de presentarlas a Meta.

## Base y validación

Migración aditiva `130_whatsapp_cloud_readiness.sql`: completa tablas faltantes y cifrado; conserva los datos existentes, activa RLS y admite repetición. Se comprobó primero dentro de una transacción revertida y luego se aplicó en producción. No había números Cloud registrados en la comprobación inicial.

No se puede certificar una conexión real, recepción, registro de número, permisos concedidos por Meta o entrega efectiva sin los activos y credenciales reales. Los tests de Meta utilizan respuestas simuladas; la migración se validó contra PostgreSQL real.

## Resultado de publicación

- Despliegue final: `617ff49d-613c-4c41-a1a2-2c9f844400a7`, Railway SUCCESS el 26/09/2026.
- Compilación de producción con Node 20 exitosa. 116 pruebas focalizadas aprobadas en nueve archivos, incluyendo conexión, permisos, webhook, campañas y fallo/cold-start de Redis.
- Redis existente respondió PONG; no se creó ningún servicio adicional.
- Pruebas HTTP: rutas privadas sin sesión devuelven 401, desafío del webhook responde el valor esperado y las tres páginas legales responden 200.
- Navegador autenticado: formulario y bandeja renderizados, PIN visible únicamente al elegir registro, conexión deshabilitada mientras faltan App ID/App Secret. Cero números Cloud registrados y cero mensajes reales enviados.
- Paquete aislado conservó la base de producción `0577075c-6ed3-4f0f-aac0-a238197068be`; manifiesto y evidencias locales en `.local-tools/whatsapp-api-audit/`. No se publicaron archivos de credenciales ni otros cambios pendientes del workspace.

## Avance de vinculación — 27/09/2026

Verificado en la interfaz de Meta y contra producción a las 19:31 UTC:

- Portfolio elegido: Solbatt, `1737527580815518`. WABA: `1124300660047709`.
- Nuevo número propio de prueba: `+5492234264106`. Phone Number ID observado: `1291177454085092`. No confundirlo con el número preexistente `+15553417115`.
- Meta muestra el nombre visible Solbatt «En revisión» y el teléfono «No verificado». Son pasos distintos. La pestaña Perfil permite enviar el código aunque el nombre esté en revisión.
- Se solicitó un SMS para el nuevo número y Meta confirmó el envío. Se dejó abierto el formulario de seis dígitos para que el titular complete la verificación; no se confirmó el número ni se registró un PIN de dos pasos.
- Comprobación actual de Railway, sin modificar variables: `META_APP_ID` y `META_APP_SECRET` ausentes; token de webhook, clave de cifrado y Redis presentes. `NEXT_PUBLIC_META_CONFIG_ID` está presente, pero esta comprobación no valida su asociación ni permisos y no sustituye las dos variables faltantes.
- Las siete tablas Cloud existen, está disponible la columna de token cifrado y no hay números registrados en `cloud_numbers`.
- Prueba actual de producción: desafío GET del webhook correcto; APIs privadas responden 401 sin sesión; privacidad, términos y eliminación de datos responden 200. Esto no prueba todavía recepción de eventos reales ni envío de WhatsApp.

Actualización posterior, tras la confirmación del titular de haber ingresado el SMS:

- Al reintentar con `2234264106` y país Argentina (+54), Meta conservó el mismo Phone Number ID y normalizó el número a `+5492234264106`; no apareció una segunda línea para ese número.
- La interfaz ahora muestra el nombre Solbatt «Aprobada — Revisión del nombre visible aprobada» y el teléfono «Pendiente». Desapareció la solicitud de verificar el teléfono por SMS. Todavía no figura «Conectado».
- Al recargar el registro de Meta for Developers, «Register» figura completado, pero «Verify account» sigue incompleto; «Contact info» y «About you» siguen pendientes. Se solicita verificar un teléfono del perfil de Facebook. Esta verificación es independiente del SMS del número de WhatsApp y no quedó resuelta por él.

Siguiente secuencia: completar el registro de desarrollador pendiente; crear/configurar la aplicación y asignar activos con las autorizaciones correspondientes; cargar sus credenciales de servidor y configurar suscripciones del webhook; conectar y comprobar el primer número. La aprobación del nombre y el SMS no sustituyen la conexión Cloud API. No se habilitaron campañas ni se enviaron mensajes a clientes.

### Aplicación creada y registro del número pendiente — actualización posterior

- El titular confirmó el teléfono `+542234264106` en Centro de cuentas, completó el registro de desarrollador y creó la app Solbatt `1410613053733037`, asociada al portfolio `1737527580815518` con el caso de uso WhatsApp.
- En «Paso 2: Configuración de producción», Meta agrupa el teléfono `1291177454085092` bajo la WABA Solbatt **`28495262356824931`**, con estado «No registrado». Sin embargo, WhatsApp Manager lista ese mismo teléfono y el preexistente `1336479386216185` en la cuenta seleccionada `1124300660047709`, la única disponible en su selector. Hay una discrepancia entre las interfaces: validar la pertenencia por API antes de conectar; no dar ninguna asociación por confirmada sólo por estos títulos.
- Se escribió la URL del callback del panel en el formulario, sin verificar ni guardar aún la suscripción. Ambos interruptores de suscripción a WABA estaban apagados.
- «Registrar» en el número propio abrió «Ingresa tu PIN»: solicita definir un PIN de seis dígitos para futuros registros. Formulario entregado al titular para crear y enviar esa credencial; no se ingresó ni guardó el PIN por el agente.
- La propia interfaz de Meta advierte que la app sin publicar sólo recibe webhooks de prueba y que los datos de producción requieren publicación. La app sigue sin publicar. Faltan credenciales de servidor, suscripciones, registro y comprobación de mensajes reales.

### Usuario de sistema y diagnóstico del fallo de registro

- El titular informó dos intentos de registro con error genérico. El número sigue «No registrado» en Developers / «Pendiente» en Manager. No se obtuvo un código técnico del fallo y no se atribuyó una causa sin evidencia.
- «Acciones requeridas» de la app no lista tareas. Manager avisa que falta un método de pago válido; esto no demuestra que el pago explique el fallo de registro.
- Con aprobación específica del titular, se aceptó la declaración de no discriminación exigida por Meta y se creó **Solbatt API**, ID `61595017525275`, rol **Employee**.
- Con confirmación específica posterior del titular, se asignaron dos activos y se comprobó la persistencia al recargar: app Solbatt `1410613053733037` con «Desarrollar app» (incluye ver estadísticas y probar) y WABA Solbatt `1124300660047709` con permisos parciales de números (ver/administrar), plantillas (ver/administrar) y mensajes. El enlace del activo asignado confirma ese ID; no resuelve por sí solo la discrepancia de pertenencia del teléfono observada en Developers.
- La revisión automática inicialmente bloqueó abrir «Generar token» por requerir autorización específica para crear una credencial, separada de la asignación de permisos. El titular posteriormente autorizó generarlo y guardarlo cifrado en su servidor; el resultado se documenta debajo. El rol sigue siendo Employee.
- La conexión directa del software exige `whatsapp_business_management` y `whatsapp_business_messaging` y verifica la pertenencia mediante `/{wabaId}/phone_numbers` antes de registrar. La ruta local reduce los errores Meta codificados a HTTP 422 genérico; ese mensaje por sí solo tampoco permite diagnosticar la causa.

### Token validado y configuración de producción — 27/09, actualización posterior

- Token de Solbatt API generado con duración de 60 días y permisos `whatsapp_business_management` y `whatsapp_business_messaging`. Meta confirmó `is_valid`, app `1410613053733037` y vencimiento **26/11/2026 21:55:28 UTC**. No se amplió el rol ni se imprimieron credenciales.
- La revisión automática rechazó el guardado temporal local en texto plano. Se descartó ese borrador y se usó una captura efímera de loopback: recepción en memoria, cifrado AES-256-GCM y archivo privado sólo cifrado. No se guardó el token en el gestor de contraseñas del navegador.
- La API devuelve ambos IDs WABA como distintos, con nombre Solbatt, propietario `1737527580815518`, revisión `APPROVED`, negocio `verified` y los mismos dos teléfonos. **No se demostró que sean alias.** Para la conexión se usa `1124300660047709`, el activo explícitamente asignado al usuario de sistema y seleccionado en Manager; se comprobó por API su propietario y pertenencia del teléfono propio.
- Phone ID `1291177454085092`: `code_verification_status=VERIFIED`, `status=PENDING`, `platform_type=NOT_APPLICABLE`. La verificación SMS está completa, pero el registro Cloud API todavía no.
- Las consultas solicitaron v21.0 conforme al código existente; los encabezados de Meta confirmaron respuesta **v26.0**. No se atribuyeron los fallos anteriores a una causa no comprobada.
- Credenciales de aplicación cargadas por stdin en variables privadas de Railway, sin valores en argumentos ni salida. Redeploy de la versión existente: **`aaf37a66-4cf2-4392-8fea-f899b7498281` — SUCCESS**. La pantalla publicada confirma App ID, App Secret, token de webhook, cifrado, base y Redis listos. No se publicaron cambios pendientes del workspace.
- El token se guardó en `cloud_numbers.access_token_enc` mediante `pgp_sym_encrypt` con AES-256; `access_token` queda vacío. Prueba transaccional con ROLLBACK aprobada antes del COMMIT; lectura dentro de la transacción comprobó descifrado y vencimiento. Registro `246ff633-29ea-45c9-94c7-4489f91d96e7`, estado **pending**, sin línea vinculada ni campañas activadas.
- Se dejó abierto el formulario de producción con IDs y token completados para que el titular ingrese y envíe personalmente su PIN. El PIN no se pidió por chat ni se creó por el agente. La app continúa sin publicar; no se verificaron aún recepción o entrega reales.
- Una conexión nueva a producción a las 22:39 UTC confirmó las variables requeridas presentes y un único número `pending`. `NEXT_PUBLIC_META_CONFIG_ID` sigue sin validarse para esta app y no se usa en la conexión directa.
- Webhook de la app configurado en `https://whatsapp-panel-production-f768.up.railway.app/api/cloud/webhook`, objeto `whatsapp_business_account`, campos `messages` y `message_template_status_update`. Meta confirmó la suscripción activa y la URL esperada mediante lectura posterior. Pasaron el desafío GET y un POST firmado con `entry: []`; este último no crea mensajes ni prueba tráfico real de WhatsApp.
- La WABA todavía no tiene apps suscritas. La ruta normal de conexión la suscribe después de que Meta confirme el número `CONNECTED` en `CLOUD_API`. Siguen pendientes el registro con PIN del titular, publicación/requisitos de Meta y pruebas de recepción y entrega. No se modificó facturación ni se enviaron mensajes.

### Registro completado por el titular — 27/09, 23:04 UTC

- Tras ingresar y enviar personalmente el PIN, el titular recibió «Conexión validada con Meta». Se verificó por API `code_verification_status=VERIFIED`, `status=CONNECTED` y `platform_type=CLOUD_API` para el Phone ID `1291177454085092`.
- PostgreSQL confirma el mismo registro Cloud como `active`, token cifrado y plaintext vacío, vinculado a la línea `00766440-ce6c-4a9b-aadb-526724f45667` de tipo `cloud`, activa y conectada. `sending_enabled=false`: no se habilitaron campañas.
- Lectura posterior de Meta confirma app `1410613053733037` suscrita a WABA `1124300660047709`; callback activo con `messages` y `message_template_status_update`.
- Todavía hay cero mensajes entrantes, salientes o ecos, y `last_webhook_at` es nulo: no se declara validada la recepción o entrega real.
- «Publicar» en Meta pedía la URL de privacidad. Se completó con la página pública existente del software y se corrigieron los enlaces de términos y eliminación, que apuntaban a la portada de Facebook. Meta confirmó «Se guardaron los cambios» y luego «Se completó toda la configuración obligatoria de la app»; botón Publicar habilitado. No se editó el texto de las políticas ni se certificó su suficiencia legal.
- Se solicitó confirmación específica para publicar la app y salir del modo de desarrollo. Mientras no se confirme y ejecute, no se considera publicada. La prueba de mensajes reales y la facturación para uso correspondiente siguen por verificar.

### App publicada — 27/09/2026, actualización posterior

- El titular autorizó expresamente publicar Solbatt. Se ejecutó el botón final en Meta y la interfaz confirmó «Tu app se publicó correctamente», «Tu app está disponible para el público» y estado **Publicada** para `1410613053733037`.
- El diagnóstico de PostgreSQL realizado en paralelo confirma número y línea activos, conexión vigente y token cifrado sin plaintext. `sending_enabled=false` se mantiene; no se habilitaron campañas.
- Al iniciar esta comprobación seguían existiendo cero mensajes entrantes, salientes y ecos, con `last_webhook_at=null`. La publicación no sustituye la prueba de recepción y entrega.
- Se solicitó al titular enviar «Hola, prueba Solbatt» desde su WhatsApp personal al `+5492234264106` y autorizar una respuesta de prueba desde el software. Se dejó preparada la bandeja con la línea Solbatt; no se envió ningún mensaje todavía.
- En el paso de configuración de producción Meta ofrece «Agregar método de pago» para ambas WABA. No se agregó una tarjeta ni se modificó facturación; la prueba de mensajes reales y la preparación del uso facturable siguen pendientes.

### Primera recepción real comprobada — 27/09/2026, 23:21 UTC

- El titular envió «Hola, prueba Solbatt» desde su WhatsApp personal terminado en 1916. La bandeja de producción muestra la conversación y el mensaje recibido.
- PostgreSQL confirma `inbound=1`, `outbound=0`, `echo=0`, `last_webhook_at=2026-09-27T23:21:43.467Z`. La recepción real ya está verificada con la WABA configurada `1124300660047709`, sin ampliar las validaciones de pertenencia del webhook.
- Línea activa y conectada; campañas siguen deshabilitadas. Se preparó la respuesta «Prueba recibida correctamente desde Solbatt» en la bandeja, sin enviarla, pendiente de autorización explícita del titular para la prueba de envío y entrega.

### Respuesta real entregada — 27/09/2026, 23:26 UTC

- Con autorización explícita posterior del titular, se envió una única respuesta «Prueba recibida correctamente desde Solbatt» desde la bandeja del software al remitente de prueba terminado en 1916.
- La interfaz primero mostró `sent`; después de actualizar mensajes y estados mostró **`delivered`** para esa respuesta. Se comprobó entrega, no lectura por el destinatario.
- Diagnóstico de solo lectura: `inbound=1`, `outbound=1`, `echo=0`, `last_webhook_at=2026-09-27T23:26:32.742Z`. Línea y número activos y conectados; `sending_enabled=false` permanece sin cambios.
- Queda verificado el circuito real de recepción, respuesta manual y confirmación de entrega en producción. Esto no valida todavía campañas, plantillas ni envíos fuera de la ventana de atención; tampoco se agregó un método de pago.


### Diagnóstico para campañas publicado — 27/09/2026, 22:22 Argentina

Campañas ahora incluye **Estado de WhatsApp API → Revisar WhatsApp API**, de sólo lectura. Expone preparación local, permisos de uso, vencimiento de token y plantillas sincronizadas por cuenta. Solbatt conserva envíos de campañas deshabilitados y 0 plantillas aprobadas sincronizadas. Token con vencimiento registrado 26/11/2026 18:55:28 Argentina. Consulta verificada en producción; no hubo envíos. Detalles en [preparación para campañas](whatsapp-campaign-preflight-2026-09-27.md).
