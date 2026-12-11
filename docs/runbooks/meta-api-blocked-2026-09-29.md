# Meta API bloqueada — 29/09/2026

**Estado actualizado al 30/09/2026, 19:22 Argentina (22:22 UTC):** Meta mantiene `can_send_message=AVAILABLE`, token/activos válidos y `campa_prueba` / es_AR aprobada. Por solicitud del titular se publicó la política que permite reintentar fallos confirmados sin consumir frecuencia, conservando historial y bloqueos de resultados inciertos. Despliegue `441cb138-14c6-452a-929a-d3b699a70fb0` SUCCESS. «Prueba» quedó **paused, 12 pending, sin lock**, preparada por el endpoint normal de reintentos; los 12 contactos no tienen reservas activas con la política nueva. Los tres mensajes fallidos originales, WAMIDs e historial siguen conservados. **No se inició el procesador ni se envió un mensaje en esta preparación.** Los horarios de espera documentados antes corresponden a la política anterior y ya no impiden estos reintentos. Ver el cierre al final; lo siguiente conserva el historial.

La campaña Prueba1 devuelve `API access blocked.`. Lectura de las 22:49 UTC: 9 fallidos, 1 pendiente y 0 enviados. La consulta read-only `debug_token` también devuelve HTTP 400, código Meta 200; por ello no se pudo confirmar vigencia/permisos del token. No atribuirlo a caducidad sin evidencia.

Nstbrowser confirmó que `campa_prueba` sigue activa en WhatsApp Manager. Al abrir la aplicación `1410613053733037`, Meta for Developers redirige a `/r/user/error/` y muestra: «Es necesario confirmar la cuenta», con aviso de actividad inusual y exigencia de completar confirmación para recuperar acceso.

Se abrió «Confirmar cuenta», que conduce a un checkpoint de Facebook solicitando código de seis dígitos enviado al teléfono terminado en 4106. Se dejó esa pantalla abierta para el titular. No se introdujeron códigos, no se cambiaron credenciales/permisos y no se reintentaron mensajes.

Pendiente: completar la confirmación del titular, repetir las consultas de diagnóstico de solo lectura y verificar que Meta permite acceder a los activos. No asumir que confirmar por sí solo resuelve el bloqueo hasta verificarlo. Una eventual repetición de envíos requiere conciliación de resultados y autorización; esta operación no la ejecutó.

## Investigación de recuperación — noche del 29/09

Inicio de ayuda para empresas muestra la WABA Solbatt con «No account issues» y el origen de datos de la aplicación sin problemas abiertos. Esto no elimina el checkpoint del perfil de desarrollador.

La integración no registra mensajes entrantes de esa línea en las últimas 48 horas (consulta de lectura del 30/09 a las 00:44 UTC). No se encontró un código allí. No se cambiaron números ni credenciales.

Se encontró el formulario oficial «Contactar al equipo de ayuda». El titular autorizó aceptar condiciones beta y de IA y enviar el [reclamo técnico](meta-recovery-support-draft-2026-09-29.md). El formulario procesó la descripción, pero las rutas del perfil y del negocio terminaron respectivamente en artículos de ayuda y «No encontramos restricciones para este activo», sin crear un caso.

El titular también autorizó específicamente Facebook → «Reportar un problema». Se completó ese formulario y se pulsó «Enviar reporte» una vez. La pantalla cerró sin mostrar error, pero no se verificó acuse explícito, caso ni respuesta en el Buzón de ayuda (comprobación de las 01:40 UTC del 30/09). No afirmar recepción confirmada ni desbloqueo; tampoco se repitió el envío.

La consulta API adicional de las 00:47 UTC falló por red; no debe presentarse como un nuevo error de Meta confirmado. La campaña seguía pausada por acción manual según consulta de sólo lectura de las 00:48 UTC.

## Revisión del 30/09 — 08:00 Argentina (11:00 UTC)

A solicitud del titular, se volvió a navegar directamente a `https://developers.facebook.com/apps/1410613053733037/` en la sesión autenticada de Nstbrowser. La navegación nueva redirigió a `/r/user/error/` y mostró otra vez «Es necesario confirmar la cuenta» y «Detectamos actividad inusual en esta cuenta de desarrollador. Completa los pasos de confirmación para recuperar el acceso».

El bloqueo del acceso web al perfil de desarrollador **sigue vigente**. No se solicitó otro código, no se cambiaron credenciales y no se enviaron mensajes de WhatsApp en esta comprobación.

A las 11:02:11 UTC (08:02 Argentina), la consulta GET `debug_token` con credenciales reales de producción devolvió **HTTP 400, código Meta 200**, `fbtrace_id: AjW-_phaT9U4ObVn2jEfMnX`. Se comprobó en memoria que App ID, app secret y access token almacenados para el diagnóstico coinciden con producción, sin imprimir sus valores. El diagnóstico no captura el texto del error, así que no presentar la cadena histórica «API access blocked.» como una respuesta textual nueva. No fue posible validar permisos ni vigencia del token por ese rechazo.

El primer intento tuvo un problema de conexión/contexto de Railway, resuelto para esta comprobación posterior; no es el resultado final. Sólo se ejecutaron lecturas y una transacción `BEGIN READ ONLY`/`ROLLBACK`, sin cambios en producción ni envíos. La evidencia actual de web y API no acredita recuperación: el bloqueo continúa.

## Revisión posterior a activar 2FA — 30/09/2026, desde 09:36 Argentina

El titular activó 2FA con app de autenticación. Se verificó en la sesión existente de Nstbrowser que Meta muestra «La autenticación en dos pasos está activada», con «App de autenticación» como método y SMS/WhatsApp bajo «Agrega un método de respaldo». No se visualizaron códigos de recuperación, claves del autenticador ni credenciales.

### Acceso web y control pendiente

- A las 09:36–09:37 Argentina (12:36–12:37 UTC), se navegó nuevamente a `https://developers.facebook.com/apps/1410613053733037/`. La navegación nueva redirigió a `/r/user/error/`, con «Es necesario confirmar la cuenta» y el aviso de actividad inusual.
- «Confirmar cuenta» abrió el checkpoint. La lectura posterior a las 09:38 Argentina mostró «Control de seguridad», el teléfono terminado en 4106 y la acción «Enviar código de inicio de sesión» por SMS. No ofreció autenticador, códigos de recuperación ni otra alternativa en esa pantalla.
- La activación de 2FA está comprobada, pero **no levantó este control de confirmación del teléfono del perfil de desarrollador**. No se solicitaron nuevos SMS ni se introdujeron códigos en esta revisión.

### Diagnóstico con credenciales reales de producción

Se utilizó el diagnóstico existente `solbatt-token-diagnostics.cjs` mediante el auxiliar local `solbatt-post-2fa-readonly.cjs`. El auxiliar lee las variables del servicio Railway `whatsapp-panel` / `production` con IDs explícitos, compara App ID y app secret con la captura cifrada y descifra en memoria el token del registro de producción. Sólo usa GET en Meta y transacciones PostgreSQL `BEGIN READ ONLY` con `ROLLBACK`. Los valores secretos no se imprimen ni se escriben a archivos nuevos.

- Primer intento, 12:40:21–12:40:23 UTC: fallo de red de Railway; **ninguna petición a Meta**. No representa un rechazo de Meta.
- Reintento con conectividad autorizada, 12:41:18–12:41:23 UTC (09:41 Argentina): App ID, app secret y token coinciden con la captura cifrada; el registro de producción conserva WABA `1124300660047709` y Phone ID `1291177454085092`.
- GET `debug_token`, iniciado a las **12:41:23.436 UTC**, devolvió **HTTP 400, código Meta 200**, `fbtrace_id: Aes-nZPJ8f4w7RmQbYfzxih`.
- El diagnóstico conserva códigos y trace ID, no el texto libre del error. No atribuir a esta respuesta nueva la cadena histórica «API access blocked.» ni deducir token caducado.
- No se pudo confirmar por Meta la vigencia del token, los permisos `whatsapp_business_management` / `whatsapp_business_messaging`, los estados actuales `VERIFIED` / `CONNECTED` / `CLOUD_API`, la pertenencia del teléfono a la WABA ni `campa_prueba` / `es_AR` / `APPROVED`. Las consultas posteriores se omiten al fallar la validación del token.

Evidencia local saneada: `.local-tools/whatsapp-api-audit/post-2fa-2026-09-30T12-41-18-097Z.json`. El intento de red separado está en `post-2fa-2026-09-30T12-40-21-758Z.json`. Ambos archivos tienen permisos 0600 y permanecen excluidos de Git.

### Estado local de la integración (no equivale a estado actual en Meta)

- Prueba1, ID `53111d1f-b0b1-4f8e-b156-f497262549d8`: **paused**, `pause_reason=manual`.
- PostgreSQL conserva el número/línea como activos y conectados, token cifrado y plaintext vacío; vencimiento almacenado `2026-11-26T21:55:28Z`. Esta fecha no valida la vigencia actual ante Meta.
- La línea tiene actualmente `sending_enabled=true`; no fue modificado por este diagnóstico. No confundirlo con el estado de la campaña: **Prueba1 permanece pausada**.
- Mensajes almacenados: 1 entrante, 1 saliente y 0 ecos; último webhook registrado `2026-09-27T23:30:26.924Z`. Son datos anteriores al incidente, no una prueba de recuperación.
- No se enviaron mensajes, reanudaron campañas, cambiaron números o permisos, desactivaron factores ni recrearon aplicaciones.

### Soporte revisado

A las 09:43–09:44 Argentina, la página nueva del portfolio comercial volvió a mostrar WABA Solbatt sin incidencias y origen de datos Solbatt sin problemas. El Buzón de ayuda no mostró una respuesta ni un caso del reporte; «Tus alertas» muestra «Ninguna infracción». Business Support Home mostró «No hay casos de ayuda» tanto en **Activos** como en **Resueltos**. Esto no confirma la recepción del reporte técnico anterior ni elimina el checkpoint.

Una pestaña antigua de soporte se congeló al recargar («La página no responde»). Se conservó la sesión y se realizaron las lecturas anteriores en pestañas nuevas; ese fallo del navegador no se atribuye a Meta API.

Se comunicó una actualización técnica en el asistente de Business Support Home, con 2FA ya activa, los IDs autorizados y el rechazo reciente de API. El mensaje generó una respuesta automática. Al seleccionar «Cuenta personal» para la escalación, el asistente informó a las 09:48 Argentina que la transferencia a un especialista no estaba disponible para ese tipo de bloqueo. No se obtuvo número de caso ni confirmación de revisión humana. No se duplicó el reporte anterior de Facebook.

### Rutas oficiales sugeridas por soporte

- `facebook.com/hacked/`: se eligió «No encuentro la opción correcta en la lista», sin declarar un hackeo no demostrado. «Continuar» sólo abrió el artículo general «Seguridad de la cuenta» (`facebook.com/help/235353253505947`), sin verificación alternativa.
- `accountscenter.facebook.com/security_checkup/`, comprobado a las 09:51 Argentina: muestra «Completaste todas las acciones recomendadas» y «No hay acciones recomendadas». No ofrece resolver el checkpoint ni un canal alternativo de confirmación.
- El asistente sugirió consultar a la operadora por SMS de números cortos y esperar 24 horas. No se confirmó que exista un bloqueo de la operadora, ni que ese plazo garantice la recuperación.

Se comunicaron estos resultados en **el mismo chat** para solicitar una vía concreta de revisión. Las afirmaciones automáticas del asistente sobre identidad verificada o bloqueos internos no constituyen evidencia independiente ni confirman una recuperación. El detalle del intercambio y su resultado se registra en [el seguimiento de soporte](meta-recovery-support-draft-2026-09-29.md).

El seguimiento recibió una respuesta automática a las 09:52 Argentina: no hay transferencia humana disponible ni posibilidad de generar un número de caso por ese canal. El formulario sugerido `facebook.com/help/contact/352541838931215` mostró «Esta página no está disponible». La ayuda para desarrolladores sí abrió con la misma cuenta; la ruta de error de WhatsApp Business API sólo ofreció documentación y, al responder que no resolvía el problema, «Gracias por tus comentarios». No se creó un caso ni se verificó revisión humana.

### Cierre de esta revisión — 30/09/2026, 09:54 Argentina (12:54 UTC)

Una última navegación nueva a la aplicación volvió a `/r/user/error/`. Se pulsó «Confirmar cuenta» y se dejó **visible en Nstbrowser el checkpoint**, con el teléfono terminado en 4106 como única opción y «Enviar código de inicio de sesión» por SMS. No se seleccionó el número ni se solicitó otro código.

**El acceso no está recuperado.** 2FA con autenticador está activa, pero la confirmación adicional sigue pendiente. El último rechazo API confirmado corresponde a las 09:41 Argentina. No se validaron los permisos, el estado actual de los activos o de la plantilla ante Meta, ni la entrega de mensajes.

Acción externa pendiente: pedir a la operadora que revise la recepción de SMS de verificación de Meta y de números cortos/servicios automáticos para esta línea; no se ha probado que la operadora sea la causa. Si vuelve a funcionar la entrega, el titular debe seleccionar el teléfono en el checkpoint, solicitar un código e introducirlo personalmente allí. Si continúa fallando, se requiere una alternativa oficial habilitada por Meta. El autenticador recién configurado no fue ofrecido en esta pantalla. Luego deben repetirse las validaciones de lectura antes de evaluar cualquier envío, que sigue fuera del alcance autorizado.

### Alternativa consultada por el titular: separar número API y número de seguridad

El titular plantea usar otro número en Cloud API. Cambiar ese activo no cambia por sí mismo el teléfono del checkpoint ni levanta la restricción del perfil de desarrollador.

La documentación oficial de Meta en [Postman — Registration](https://www.postman.com/meta/whatsapp-business-platform/folder/zuoeksl/registration) describe desregistrar un teléfono de Cloud API para volver a usarlo en la aplicación WhatsApp del celular. Esto abre una **posibilidad a evaluar**, no una solución comprobada: liberar el número terminado en 4106, registrarlo personalmente en WhatsApp móvil y solicitar por ese canal el código si Facebook vuelve a ofrecer esa opción. [WhatsApp documenta](https://faq.whatsapp.com/1764236670806989) que los códigos de seguridad enviados por otras apps se consultan en el teléfono principal. No se garantiza que el checkpoint entregue el código ni que la baja esté permitida con el bloqueo actual.

Se abrió de nuevo «Números de teléfono» del Administrador de WhatsApp para la WABA configurada. El panel muestra el teléfono terminado en 4106, Phone ID `1291177454085092`, como «Conectado», calidad «Alta», con botones «Agregar número de teléfono», «Eliminar» y «Configurar». Sólo se inspeccionó «Configurar»; no se pulsó «Eliminar», no se probó una baja y no se añadió ningún número. Esta lectura del panel no demuestra acceso API restaurado.

Una migración a otro número de API requeriría verificar el nuevo teléfono y actualizar la integración con su Phone Number ID y credenciales autorizadas. El número 4106 dejaría de atender por Cloud API al desregistrarlo. No eliminar WABA ni aplicación ni desactivar 2FA de Facebook para intentar esta alternativa.

## Desregistro solicitado por el titular — 30/09/2026, 10:23 Argentina

Autorización explícita del titular: «bien, desregistra el 4106 de cloud api». Se preparó un auxiliar local específico, `solbatt-deregister-4106.cjs`, para una sola operación oficial [POST Deregister Phone](https://www.postman.com/meta/whatsapp-business-platform/request/u5q4lqs/deregister-phone). El auxiliar verifica App ID, Phone ID, WABA y coincidencia del token cifrado con producción en memoria. PostgreSQL sólo se consulta con `BEGIN READ ONLY` / `ROLLBACK`. Un registro de intento impide repetir automáticamente la mutación.

- 13:23:07 UTC: primer intento detenido por fallo de red de Railway antes de cualquier petición de desregistro a Meta; no fue un rechazo de Meta.
- 13:23:26–13:23:32 UTC, con conectividad autorizada: credenciales y destino de producción coincidentes.
- GET previo del teléfono: HTTP 400, código 200, texto confirmado «API access blocked.», `fbtrace_id: A1O_BMsXKzs3OvGUIr4uq_h`.
- **POST `1291177454085092/deregister`**, iniciado a las **13:23:31.839 UTC (10:23 Argentina)**: HTTP 400, código 200, texto confirmado **«API access blocked.»**, `fbtrace_id: A2VinYtzaMBfqXv_Mj-Qe9d`.
- **El desregistro no se completó.** No se recibió `success=true`, no se reintentó la mutación y no se modificaron registros de la integración, números de seguridad, 2FA, WABA o aplicación. No se enviaron mensajes.

Evidencia saneada: `.local-tools/whatsapp-api-audit/deregister-4106-2026-09-30.result.json`; registro de intento separado en `deregister-4106-2026-09-30.intent.json`. Ambos archivos locales sin secretos; no volver a ejecutar el auxiliar sin revisar el resultado y el estado del teléfono.

### Alternativa del panel: eliminación irreversible, pendiente de autorización específica

Después del rechazo se recargó WhatsApp Manager. El 4106 sigue figurando «Conectado», calidad «Alta». Se abrió el diálogo «Eliminar número de teléfono» para inspeccionar sus condiciones, sin completar la eliminación. Meta advierte pérdida de acceso a nombre visible/perfil, estado de empresa oficial si corresponde, límite/calificación de calidad, historial de chat y estadísticas. Al pulsar «Siguiente», el paso final pide la contraseña de Meta y muestra **«Esta acción no se puede deshacer»**.

Se dejó ese paso abierto, con contraseña vacía y botón «Eliminar» deshabilitado. No se ingresaron contraseñas ni se confirmó la eliminación. Esta alternativa tiene efectos adicionales al desregistro solicitado; requiere autorización específica antes de la acción irreversible conforme a las reglas de control del navegador. No afirmar que el número esté liberado ni que el checkpoint se haya resuelto. El titular debe introducir su contraseña personalmente en Meta, nunca en la conversación.

## Eliminación realizada por el titular — 30/09/2026, revisión desde 13:35 Argentina

El titular informó «listo, ya elimine el whatsapp» y aclaró «Sólo lo eliminé de Meta»; todavía no lo registró en WhatsApp móvil. La eliminación fue realizada personalmente por el titular, no por el auxiliar API, cuyo intento anterior quedó rechazado.

Se verificó la lista de números de la WABA `1124300660047709`: el teléfono terminado en 4106 ya no aparece; sólo figura el número de prueba terminado en 7115. Una recarga de la pestaña antigua quedó en blanco, por lo que se abrió una pestaña nueva con la URL de la misma WABA. La nueva carga confirmó esa lista sin filtros activos. Esto confirma su ausencia en el Administrador, pero no prueba que el registro en WhatsApp móvil vaya a completarse ni que Facebook esté desbloqueado.

Una navegación nueva a la aplicación `1410613053733037` volvió a `developers.facebook.com/r/user/error/`, con título «Error de usuario bloqueado en la plataforma de desarrolladores». No se enviaron nuevos códigos ni se repitió la baja. No hay una nueva validación API de recuperación en esta revisión.

Próximo paso personal: registrar el 4106 en WhatsApp del celular y completar la verificación de WhatsApp por SMS o llamada si se ofrece. [Registro oficial](https://faq.whatsapp.com/684051319521343/). Cuando WhatsApp funcione en el teléfono principal, volver al control de Facebook y utilizar «Enviar código por WhatsApp» si está disponible. Son verificaciones distintas; eliminar el número de la WABA no completa ninguna de ellas automáticamente. No reañadir el 4106 a Cloud API durante esta recuperación.

La integración conserva su configuración anterior hasta que se defina el número nuevo. La ausencia del activo en Meta no debe tratarse como una desconexión ya conciliada en la base local, ni debe usarse el Phone ID antiguo para reanudar envíos. No se modificó producción ni se reanudaron campañas en esta revisión.

## Recuperación tras confirmar por WhatsApp — 30/09/2026, 17:41–17:42 Argentina

El titular informó que recibió el código de Facebook por WhatsApp, lo introdujo personalmente y que la página permaneció en «Espera» entre una y cuatro horas. No se inspeccionó ni se solicitó el código. La pestaña anterior conservaba ese mensaje en `developers.facebook.com/r/user/error/`.

Se abrió una **pestaña nueva** en la misma sesión de Nstbrowser, navegando directamente a `https://developers.facebook.com/apps/1410613053733037/`. Esta vez abrió el panel de Solbatt en `/apps/1410613053733037/dashboard/?business_id=1737527580815518`, con App ID correcto y «No tienes ninguna acción requerida para mostrar». Se dejó ese panel abierto. La navegación nueva y las lecturas API siguientes acreditan recuperación del acceso; la pantalla antigua de espera no reflejaba ese estado. No se conoce el instante exacto en que Meta completó la confirmación ni se atribuye la recuperación a activar 2FA por sí sola.

### Lecturas con las credenciales reales de producción

Se ejecutó el mismo auxiliar `solbatt-post-2fa-readonly.cjs`, que utiliza `solbatt-token-diagnostics.cjs`, GET a Meta y PostgreSQL en transacción de sólo lectura. Se confirmó en memoria que App ID, app secret, token y WABA coinciden con producción, sin mostrar valores secretos.

- Primer intento a las 20:41:13 UTC: fallo de acceso/red de Railway antes de consultar Meta. No es un rechazo nuevo de Meta.
- Reintento con conectividad autorizada, **20:41:45–20:41:55 UTC (17:41 Argentina)**: diagnóstico completado.
- `debug_token`: **válido**, corresponde a Solbatt, no vencido; permisos `whatsapp_business_management` y `whatsapp_business_messaging` presentes, sin permisos requeridos faltantes.
- WABA `1124300660047709`: identidad legible y nombre **Solbatt**. La consulta de pertenencia funcionó y devolvió `containsPhone=false` para el Phone ID antiguo `1291177454085092`.
- Consultas del teléfono antiguo: **HTTP 400, código 100, subcódigo 33**. Trace de `phone_info`: `ABxw3X8jVGd1VDo5JSZHTD7`; estado: `AwoFMUSw4TG1tePUPrRq54H`; plataforma: `A1yhxnf5eD2TbQXZm3v_uzw`. Estos errores son compatibles con la eliminación realizada por el titular y su ausencia ya comprobada en WhatsApp Manager. No son el anterior código 200 que impedía incluso validar el token.
- Plantilla **`campa_prueba`**, **`es_AR`**, **`APPROVED`**, ID `2200354924156659`, componentes `BODY` y `BUTTONS`.
- Meta respondió con versión **v26.0**, confirmada por cabecera, aunque el diagnóstico solicitó el valor predeterminado v21.0.

Evidencia saneada: `.local-tools/whatsapp-api-audit/post-2fa-2026-09-30T20-41-45-747Z.json`. El fallo previo de Railway está separado en `post-2fa-2026-09-30T20-41-13-749Z.json`. Archivos locales excluidos de Git, con permisos 0600. El auxiliar terminó con salida 2 porque el teléfono eliminado no supera la validación de activos; no significa que la validación del token haya vuelto a fallar.

### Pendiente para recuperar la integración

El acceso web y las lecturas autorizadas se recuperaron, pero **el envío no está validado**. El Phone ID antiguo ya no pertenece a la WABA y no se pudieron verificar estados `VERIFIED`, `CONNECTED` o `CLOUD_API` para ese activo eliminado. `strictAssetChecksPassed=false`, `sendingValidated=false`, `messagesSent=0`.

La lectura de producción confirma que **Prueba1 sigue `paused`, con motivo `manual`**. La base conserva el Phone ID antiguo y los indicadores locales `active`, `isConnected=true` y `sendingEnabled=true`; están pendientes de conciliación con la eliminación en Meta y no representan una conexión operativa. No se modificó la base ni la campaña.

El siguiente trabajo requiere definir y registrar el número nuevo para Cloud API, actualizar la integración con su Phone ID y verificar su pertenencia/estados antes de considerar un envío expresamente autorizado. No volver a usar el ID eliminado ni reanudar Prueba1 con la configuración actual. No se enviaron mensajes, se alteraron credenciales o 2FA ni se creó otro reporte de soporte en esta comprobación.

## Preparación del número nuevo — 30/09/2026, 17:56 Argentina

El titular proporcionó el número nuevo terminado en 3330 para vincular a Cloud API. Se abrió «Agregar número de teléfono» en WhatsApp Manager, WABA `1124300660047709`, y se preparó el perfil con nombre Solbatt, categoría general «Otro» y descripción opcional vacía. El formulario quedó con Argentina (+54) y el número local proporcionado, sin pulsar «Siguiente» en el paso del teléfono ni solicitar SMS.

Se pidió aclarar si el número está libre o si ya está registrado en WhatsApp/WhatsApp Business para elegir el flujo correspondiente y evitar afectar una cuenta existente. Al cierre de esta preparación la respuesta está pendiente; el alta no se considera completada y todavía no hay un nuevo Phone Number ID verificado. No se modificó producción ni se enviaron mensajes o reanudaron campañas.

### Alta confirmada y verificación por SMS pendiente — 30/09/2026

El titular confirmó que el número nuevo está libre. Se continuó el formulario de WhatsApp Manager en la WABA `1124300660047709`; Meta confirmó «Se agregó tu número de teléfono» y normalizó el teléfono a `+54 9 11 6469-3330`. Nuevo **Phone Number ID: `1342795235584729`**, observado en la configuración del número. El nombre Solbatt figura «En revisión» y el teléfono «No verificado»; no equivale a registro Cloud API completado.

Desde Perfil → Enviar código de verificación se eligió «Mensaje de texto» y se solicitó una sola vez. Meta mostró «El código se envió correctamente» y el formulario de seis dígitos dirigido al número nuevo. Se dejó abierto para que el titular ingrese el código directamente en Meta. No se capturó ni guardó el código, no se configuró un PIN y aún no se cambió el Phone ID de la integración de producción. La comprobación API del nuevo activo y la conexión quedan pendientes de esta verificación; Prueba1 no se reanudó y no hubo envíos de mensajes de prueba.

### SMS verificado; registro Cloud pendiente de PIN — 30/09/2026, 18:00–18:02 Argentina

Tras el aviso «listo» del titular, WhatsApp Manager muestra el número nuevo en estado «Pendiente», nombre Solbatt «En revisión» y ya no solicita verificar por SMS. El diagnóstico de sólo lectura `solbatt-new-phone-3330-readonly.cjs` conserva el mecanismo seguro de credenciales de producción y consulta el Phone ID nuevo, sin modificar el registro antiguo de la base.

- Primer intento, 21:00:31 UTC: fallo de red de Railway anterior a toda petición a Meta; no representa un nuevo rechazo de Meta.
- Reintento con conectividad autorizada, 21:00:43–21:00:51 UTC: token válido y ambos permisos requeridos presentes; Phone ID `1342795235584729` con **`code_verification_status=VERIFIED`**, **`status=PENDING`**, **`platform_type=NOT_APPLICABLE`**. Pertenencia a WABA `1124300660047709` confirmada por API. Plantilla `campa_prueba` / `es_AR` / `APPROVED`.
- Evidencia local saneada: `.local-tools/whatsapp-api-audit/new-phone-3330-2026-09-30T21-00-43-220Z.json`. Sin secretos, excluida de Git. `strictAssetChecksPassed=false` porque aún no está conectado a Cloud API; no se confunde verificación SMS con registro.
- La lectura de producción confirma Prueba1 pausada por acción manual. La integración todavía conserva el Phone ID antiguo; no se modificó ni se enviaron mensajes.

En la app Solbatt → Paso 2: Configuración de producción → Registra tu número, el teléfono nuevo aparece «No registrado». La interfaz de Developers vuelve a agruparlo bajo WABA `28495262356824931`, mientras la consulta API confirma pertenencia a la configurada `1124300660047709`; no se cambió la WABA ni se asumió que sean alias. La suscripción visible de `1124300660047709` continúa encendida; no se cambiaron suscripciones.

Se abrió «Registrar» para el Phone ID nuevo y Meta solicita definir un PIN de seis dígitos, que se necesitará para volver a registrar el número. Se dejó el formulario **«Ingresa tu PIN»** abierto y vacío, con el botón «Registrarse». El titular debe crear, guardar e introducir esta credencial y completar el envío personalmente, conforme a la regla de control del navegador que exige entregar al usuario la creación o cambio de credenciales de autenticación. Este PIN es distinto del SMS y del 2FA del perfil de Facebook. No se creó ni se capturó un PIN. La comprobación de `CONNECTED` / `CLOUD_API` y la actualización de producción quedan pendientes de ese paso.

### Confirmación visual informada, pero registro no aplicado — 30/09/2026, 18:03–18:08 Argentina

El titular informó que Meta mostró registro correcto tras introducir el PIN. Sin embargo, una recarga de Developers volvió a mostrar «No registrado». Lecturas independientes de producción de 21:02:54–21:03:01 UTC y 21:05:13–21:05:36 UTC mantienen `VERIFIED`, `PENDING`, `NOT_APPLICABLE` para el Phone ID nuevo. La segunda consulta agrega **`name_status=APPROVED`**, **`is_pin_enabled=false`** y el teléfono correcto. No se inspeccionó el PIN. No hay evidencia suficiente para atribuir la discrepancia a demora de propagación, aprobación del nombre, token, WABA o un rechazo técnico concreto de `/register`, porque la respuesta de esa operación desde el panel no fue capturada.

Evidencias saneadas locales: `new-phone-3330-2026-09-30T21-02-54-285Z.json` y `new-phone-3330-2026-09-30T21-05-13-741Z.json` dentro de `.local-tools/whatsapp-api-audit/`. El token y los permisos siguen válidos, la pertenencia a la WABA está comprobada, `campa_prueba` sigue aprobada y Prueba1 pausada. No se cambió producción mientras el registro nuevo siga pendiente.

Se preparó `solbatt-register-3330-local.cjs` para el [registro oficial por API](https://www.postman.com/meta/whatsapp-business-platform/request/zb2u18b/register-phone), usando las mismas credenciales verificadas de producción, sin generarlas ni ampliar permisos. El auxiliar valida token, WABA, teléfono y aprobación del nombre antes de abrir un formulario local y nuevamente antes del envío. Sólo escucha en loopback, valida Host/Origin y nonce, limita el cuerpo y permite un único intento protegido por registro de intención. No envía mensajes ni escribe en PostgreSQL; el PIN sólo se usa en memoria y nunca se imprime o persiste. Guarda únicamente estado, códigos de error y trace ID saneados. No sigue redirecciones de la API.

A las 18:08 Argentina se dejó abierta en Nstbrowser la página **«Registro directo de Solbatt»**, con el campo PIN vacío, para que el titular ingrese y envíe personalmente el PIN que eligió. El formulario local caduca a los 20 minutos. El registro API todavía no se ejecutó al preparar este paso; debe verificarse su resultado antes de repetirlo. La vinculación y conciliación del número anterior permanecen pendientes de confirmar `CONNECTED` / `CLOUD_API`.

## Número nuevo conectado y vinculado en producción — 30/09/2026, 18:09–18:14 Argentina

El titular completó personalmente el formulario local. El único POST `1342795235584729/register` devolvió **HTTP 200, `success=true`**. La lectura posterior a las **21:08:57 UTC** confirmó `VERIFIED`, nombre `APPROVED`, **`CONNECTED`** y **`CLOUD_API`**. El formulario mostró «Registro confirmado» y el servidor local terminó; no se conservó el PIN. Evidencia saneada: `.local-tools/whatsapp-api-audit/register-3330-user-submitted-2026-09-30.json`. No volver a ejecutar el registro.

Se preparó una vinculación acotada siguiendo el modelo de datos de `connectDirectNumber`, mediante `.local-tools/whatsapp-api-audit/solbatt-connect-3330.cjs`. Se comprobó con credenciales reales de producción que el token coincide con la captura cifrada, es válido para Solbatt y tiene ambos permisos requeridos. La WABA `1124300660047709` pertenece al negocio `1737527580815518` y contiene el Phone ID nuevo. El nombre y teléfono coinciden con el alta autorizada.

También se verificó por GET que Solbatt ya está suscrita a la WABA y que el callback esperado está activo, con campos `messages` y `message_template_status_update`. No se cambiaron suscripciones, permisos, variables de Railway ni versión de la aplicación. `campa_prueba` continúa `APPROVED` en `es_AR`.

### Aplicación y comprobación en PostgreSQL

- **21:12:49–21:13:01 UTC:** prueba transaccional real de alta y desconexión, seguida de `ROLLBACK`; se comprobó que el estado original quedó intacto. Evidencia: `.local-tools/whatsapp-api-audit/connect-3330-dry-run.json`.
- **21:13:29–21:13:40 UTC:** se repitieron las comprobaciones de Meta y se aplicó la transacción. Bloqueos y comprobaciones previas protegieron el número, la línea anterior y Prueba1; la ejecución exigió una prueba revertida reciente del mismo código. `COMMIT` confirmado y lectura posterior independiente de la transacción de escritura correcta. Evidencia: `.local-tools/whatsapp-api-audit/connect-3330-applied.json`.
- Nuevo número **`+5491164693330`**, Phone ID **`1342795235584729`**, WABA **`1124300660047709`**.
- Nuevo registro `cloud_numbers`: **`d3c43b11-dee9-4bf9-80cd-ce77fa2d8bd3`**, `active`, token cifrado AES-256, plaintext vacío, vencimiento validado **2026-11-26T21:55:28Z**.
- Nueva línea **`66bb9fa6-32f9-4500-8f9c-df9d9a3fcade`**, clave `cld_1342795235584729`, tipo `cloud`, `active`, `is_connected=true`, **`sending_enabled=false`**. Se mantuvo el propietario del registro anterior; no se ampliaron permisos ni se copiaron asignaciones de campañas.
- Registro del 4106 `246ff633-29ea-45c9-94c7-4489f91d96e7`: **`suspended`**, credenciales locales retiradas de ese registro. Su línea `00766440-ce6c-4a9b-aadb-526724f45667` quedó **`offline`**, `is_connected=false`, **`sending_enabled=false`**. No se invalidó el token compartido ante Meta ni se eliminó historia; los dos mensajes históricos siguen asociados al número original.
- **Prueba1 permanece `paused`, `pause_reason=manual`**, sin reasignación o reanudación. No se enviaron mensajes, alteraron destinatarios ni migraron conversaciones al número nuevo.

Una recarga de WhatsApp Manager muestra el nuevo número **Conectado** y el nombre Solbatt aprobado. Se dejó esa pantalla abierta en Nstbrowser. El diagnóstico `solbatt-new-phone-3330-readonly.cjs` ahora obtiene las credenciales del nuevo registro activo; los auxiliares del 4106 se conservan como evidencia histórica y no deben utilizarse para diagnosticar la línea nueva.

**Resultado:** registro y vinculación de producción completados. No queda el bloqueo de acceso que impedía este trabajo. **Límite:** todavía no se verificaron recepción real, envío ni webhook de entrega con el número 3330; cero mensajes nuevos almacenados al aplicar. Antes de habilitar campañas se requiere una prueba autorizada y revisar su asignación a la línea nueva. No se extrapola la entrega histórica del 4106 al teléfono nuevo.

## Fallos de «Prueba» y bloqueo de facturación — 30/09/2026, 18:31–18:48 Argentina

Campaña nueva: `373a3412-5334-4240-95e8-8f75cf422e6c`, «Prueba», lista «Prueba-ultima», 12 destinatarios, plantilla `campa_prueba` / `es_AR`. Prueba1 figura cancelada por una acción anterior del titular.

### Evidencia y diagnóstico

- Lectura de producción 21:31:39–21:31:48 UTC: el titular ya había habilitado `sending_enabled=true` en el 3330. Línea activa/conectada, cuotas 0/50 por hora y 0/500 por día, accesible al propietario de Prueba y elegible según el SQL real del distribuidor. Token válido con ambos permisos de WhatsApp, pertenencia a la WABA y plantilla APPROVED confirmadas mediante GET; parámetros de campaña válidos. La primera hipótesis de línea deshabilitada quedó descartada para ese momento.
- El titular reanudó Prueba a las 21:33:02 UTC. La consulta autenticada GET `/api/campaigns/373a3412-5334-4240-95e8-8f75cf422e6c/dispatch` devuelve HTTP 200 y una línea elegible: no es un error actual de acceso al distribuidor.
- Ocho destinatarios omitidos: `[freq-blocked] Límite diario alcanzado: 1/1 mensajes en las últimas 24h`. El motor cuenta también intentos fallidos de forma conservadora. No se eliminaron reservas/historial ni se aumentaron límites para eludir esa regla.
- Tres mensajes obtuvieron ID de proveedor, pero sus registros `whatsapp_messages` terminaron `failed` por webhook. Los recipients permanecían `sent`, por lo que el progreso detallado discrepaba del listado. No hay filas correspondientes en `cloud_messages`; el handler antiguo actualizaba la tabla legacy sin conservar el código/detalle. El error exacto de esos tres webhooks no puede reconstruirse a partir de esos registros.
- Registro 21:34:28.521 UTC: `[delay:373a3412-5334-4240-95e8-8f75cf422e6c] PAUSA LARGA: 59.2 min (burst)`. El procesador había creado una personalidad aleatoria para una línea Cloud y aplicó la política de demoras de Evolution aunque la campaña mostraba 3–8 segundos. Quedó un destinatario pendiente.
- Se pausó mediante el endpoint normal PATCH de campaña a las 21:39:38 UTC, HTTP 200; GET posterior confirma `paused`. No se reanudó ni se enviaron pruebas durante el diagnóstico.
- GET de Meta `1342795235584729?fields=health_status`, lectura terminada **21:44:48 UTC**: estado global `BLOCKED`. PHONE_NUMBER, BUSINESS y APP indican `can_send_message=AVAILABLE`; **WABA `1124300660047709` indica `BLOCKED`, error 141006**, error con el método de pago que bloquea conversaciones iniciadas por la empresa. Las advertencias SIP son de llamadas y no explican este bloqueo de mensajes.
- Nstbrowser, WhatsApp Manager → Información general: «Falta un método de pago válido». Configuración de la WABA: «No se encontró ningún método de pago». Facturación y pagos → Solbatt: «No agregaste ningún método de pago», saldo 0 y sin gastos recientes. Esto confirma el bloqueo actual de facturación, sin atribuir retrospectivamente un código concreto a los tres webhooks cuyo detalle se perdió.

Evidencias locales saneadas: `ready-3330-read-2026-09-30T21-31-39-530Z.json`, `prueba-runtime-2026-09-30T21-38-49-421Z.json`, `prueba-runtime-2026-09-30T21-39-32-906Z.json`, `send-fix-meta-health.json`, bajo `.local-tools/whatsapp-api-audit/`. Credenciales Railway y tokens sólo en memoria; las sesiones de diagnóstico autenticadas usan el mecanismo existente, duran cinco minutos y no se imprimen. Sin tokens, contraseñas o códigos en este runbook.

### Corrección y acción personal pendiente

Se preparó una candidata a partir del snapshot de producción `/private/tmp/campaign-create-fix-20260929` (despliegue base `b7ba39ae-7758-4d4f-9c43-2a9dc9c9933e`), agregando únicamente dos archivos de lógica y dos de pruebas. No incluye los demás cambios locales sin publicar. Cloud deja de crear/aplicar personalidades, ventanas aleatorias y pausas burst; conserva el intervalo de campaña, cuotas, comprobaciones de permisos, opt-out y frecuencia. El webhook conserva código/detalle en el mensaje de campaña y concilia su recipient; un `sent` tardío o la escritura de aceptación no sobrescribe un fallo confirmado con ID de proveedor.

Validación: build Next.js correcto, 111 pruebas en la candidata publicable y cinco comprobaciones PostgreSQL de entrega/estadísticas en transacciones locales revertidas. Un primer intento de PostgreSQL falló por restricción local de red (`EPERM`); el reintento autorizado pasó. Despliegue solicitado: `28b25102-5057-4976-9f0a-7a6f3908a537`; resultado final pendiente de registrar.

Se dejó abierto **Agregar información de pago** de la WABA correcta, sin introducir ni guardar datos financieros. El formulario muestra Colombia, dírham de EAU y Dacca, y advierte que ubicación/divisa no se pueden cambiar luego. El titular debe seleccionar sus datos reales y completar personalmente el alta/verificación del método de pago. No asumir país fiscal o moneda a partir del número argentino; no modificar estos datos automáticamente.

Antes de continuar Prueba: comprobar que desapareció 141006 y la WABA tiene `can_send_message=AVAILABLE`. Conservar las protecciones contra reenvíos ambiguos y revisar los ocho omitidos antes de cualquier repetición; una tarjeta guardada o un GET exitoso por sí solos no validan la entrega.

### Publicación y conciliación verificadas — 30/09/2026, 18:52 Argentina

- Despliegue `28b25102-5057-4976-9f0a-7a6f3908a537`: **SUCCESS**. Anterior `b7ba39ae-7758-4d4f-9c43-2a9dc9c9933e`: **REMOVED**. La candidata coincide con el snapshot previo salvo dos archivos de lógica y dos pruebas; dependencias y otros cambios locales no se publicaron.
- La pausa anterior no interrumpía el temporizador de 59 minutos y retenía el lock. Un primer intento de conciliación se detuvo por ese guard sin cambios. Después de verificar mediante Railway que la versión anterior fue retirada, se liberó su lock residual por el endpoint normal `/force-unlock`: HTTP 200. No se inició un procesador nuevo.
- Se conciliaron exactamente **tres** recipients de Prueba cuyos mensajes ya figuraban `failed` y tenían el mismo ID de proveedor no nulo. No se eliminaron mensajes, IDs, destinatarios ni historial, y no se habilitó ningún reintento. Se documentó que el detalle original no se había conservado, sin inventar un código de error histórico.
- GET autenticado de producción a las **21:51:47 UTC**: HTTP 200, `paused`, total 12, `queued=1`, `processing=0`, `sent=0`, `failed=3`, `skipped=8`, `eligible_lines=1`. El lock estaba vacío antes de conciliar. El panel puede mostrar ahora el resultado coherente.
- Evidencia: `send-fix-release-manifest.json`, `send-fix-upload.json`, `send-fix-deployment.json`, `prueba-unlocked.json`, `prueba-reconciled.json`; todas en `.local-tools/whatsapp-api-audit/` y sin secretos.

**Pendiente externo:** el titular debe completar los datos correctos y el método de pago en el formulario de Nstbrowser. No se ingresaron datos de tarjeta, aceptaron cargos ni cambiaron país/moneda. La aplicación quedó reparada y pausada, pero no se declara recuperada la entrega mientras persista 141006. No se enviaron mensajes adicionales ni se reanudó la campaña durante esta intervención.


## Método de pago confirmado y continuación acotada — 30/09/2026, 18:58–19:02 Argentina

El titular informó que agregó personalmente el método de pago. No se consultaron ni registraron datos de tarjeta. Se ejecutó `solbatt-ready-3330.cjs` sin `--apply`, usando credenciales reales de producción sólo en memoria y peticiones GET.

- Diagnóstico terminado **21:58:04 UTC**: `health_status.can_send_message=AVAILABLE`; PHONE_NUMBER `1342795235584729`, WABA `1124300660047709`, BUSINESS `1737527580815518` y APP `1410613053733037` indican `AVAILABLE`. Ya no figura el error de pagos 141006. Las advertencias 138024/138025 corresponden a SIP/llamadas, no impiden mensajes.
- Token válido para Solbatt con ambos permisos WhatsApp; expiración 26/11/2026 21:55:28 UTC. Teléfono VERIFIED / CONNECTED / CLOUD_API, miembro de la WABA configurada. `campa_prueba`, `es_AR`, APPROVED; parámetros locales válidos. Línea activa, conectada y con envíos habilitados, una línea elegible.
- Se preparó una continuación de la campaña que el titular había iniciado y solicitado reparar. El auxiliar `prueba-post-payment-resume.cjs --resume-pending` exige campaña pausada/sin lock, exactamente 1 pendiente + 3 fallidos + 8 omitidos, ausencia de mensaje previo para el pendiente, diagnóstico reciente y una segunda lectura Meta `AVAILABLE`. Un archivo de intención exclusivo evita repetir el POST ante incertidumbre.
- **21:59:26–21:59:38 UTC:** POST normal `/api/campaigns/373a3412-5334-4240-95e8-8f75cf422e6c/dispatch/process`, HTTP 200, `started=true`. No se sembraron destinatarios nuevos, no se cambiaron fallidos/omitidos a pendientes, ni se alteraron reglas o historial de frecuencia.
- El último destinatario también resultó `[freq-blocked] Límite diario alcanzado: 1/1 mensajes en las últimas 24h`. La campaña terminó a las **21:59:44 UTC**. Lecturas posteriores autenticadas: `completed`, total 12, queued 0, processing 0, sent 0, failed 3, skipped 9, eligible_lines 1; lock vacío. Los mensajes almacenados siguen siendo exactamente los tres fallidos anteriores, con sus IDs de proveedor. **No salió un mensaje nuevo y no se verificó entrega.**
- El procesador ya respeta el rango configurado: registro de demora 7,9 segundos y micro-jitter 0, sin la pausa burst anterior.

### Restricción que resta para esta audiencia

La lectura directa de reglas a las **22:02:31 UTC** confirma una única regla global: `max_per_day=1`, `max_per_week=2`, `min_hours_between_sends=48`. Cada destinatario tiene un intento en los últimos siete días. Los intentos fallidos consumen el cupo por diseño del motor; esto no es una nueva restricción de Meta. Aunque el error visible primero cita 24 horas, el intervalo mínimo de 48 horas continúa aplicando después.

Si no se registran otros intentos:

| Grupo de Prueba | Vence el límite diario para todo el grupo (Argentina) | Vence el mínimo de 48 h para todo el grupo (Argentina) |
| --- | --- | --- |
| 9 omitidos | 30/09/2026 19:49:38 | **01/10/2026 19:49:38** |
| 3 fallidos anteriores | 01/10/2026 18:34:17 | **02/10/2026 18:34:17** |

No se borraron reservas, aumentaron límites, reintentaron IDs aceptados ni se programó automáticamente otra campaña. Los estados terminales de Prueba no vuelven a pendientes al vencer el intervalo. El flujo actual requiere una campaña nueva para un eventual reenvío, preservando el historial original y evaluando de nuevo frecuencia, permisos y estado del proveedor. Otros contactos sin restricciones locales pueden usarse en una campaña autorizada, pero una lectura AVAILABLE por sí sola no acredita entrega real.

Evidencia local saneada, excluida de Git: `post-payment-health.json`, `post-payment-resume.json`, `prueba-post-payment-resume-intent.json`, `post-payment-result.json`, `post-payment-frequency-final.json`, en `.local-tools/whatsapp-api-audit/`. Los reportes también tienen copias con fecha y hora. Esta revisión no modificó código desplegado, variables, permisos, números, 2FA ni datos financieros.


## Reintentar fallos sin consumir frecuencia — 30/09/2026, desde 19:04 Argentina

El titular solicitó cambiar el panel para poder enviar de nuevo un mensaje fallido. Se implementó una política de frecuencia que excluye fallos confirmados, sin reducir los límites para mensajes aceptados pendientes de confirmación, entregados o leídos. Se conservan los resultados inciertos con sus protecciones contra duplicados.

### Cambios

- El perfil de frecuencia excluye reservas cuyo mensaje saliente tiene un fallo confirmado posterior a esa reserva. Un mensaje en cola o un resultado marcado como incierto sigue contando. Se conserva el historial; no se borran reservas ni mensajes.
- «Reintentar» admite fallos de entrega informados por Meta aunque ya exista un WAMID. Archiva el intento anterior, conserva su WAMID, error y vínculo original, y prepara un intento nuevo para el mismo destinatario. La campaña se bloquea durante la preparación y los bloqueos de mensajes siguen el orden del webhook.
- También puede reevaluar omitidos específicamente por frecuencia que no tengan un mensaje o reserva propia pendiente de esclarecer. Las bajas y demás omisiones no se reinician. Al volver a enviar se aplican nuevamente las reglas vigentes.
- Las notificaciones del proveedor se vinculan con el intento original: un fallo tardío de ese intento no sobrescribe el reintento nuevo. Si aparece evidencia posterior de entrega, su reserva vuelve a contar para frecuencia.
- La reserva nueva se registra dentro del bloqueo por contacto con la hora efectiva de inserción. Esto impide que un fallo viejo libere por error el cupo de un intento nuevo mientras se persiste su mensaje en cola.
- Migración aditiva `132_confirmed_failure_retries.sql`: columnas de referencia al destinatario original en mensajes/historial, `frequency_released_at`, `failed_message_id` e índice. Compatible con la versión anterior. No modifica reglas, permisos, tokens ni números.

### Validación y publicación

- 217 pruebas de regresión en la candidata aislada; 15 pruebas PostgreSQL con datos sintéticos, tablas temporales y rollback. Incluyen fallos con/sin WAMID, mensajes entregados/en cola, resultados inciertos, protección de reservas, archivo de intentos, callback tardío e idempotencia/rollback de la preparación.
- Compilación Next.js de producción completada. El build no recibe credenciales de producción; sus avisos de configuración de DB ausente no son errores de Meta.
- Candidata `/private/tmp/confirmed-failure-retry-20260930`, basada en la versión publicada `28b25102-5057-4976-9f0a-7a6f3908a537`; se verificó que sólo difieran los diez archivos previstos. Se excluyeron los demás cambios locales, archivos de entorno y herramientas locales.
- Migración de producción aplicada **22:16:34–22:16:43 UTC**, después de ejecutar la misma migración y validarla dentro de un rollback. Sin campañas en ejecución ni locks. Lectura con la nueva política: **12/12 contactos de Prueba sin reservas de frecuencia activas**; los fallos anteriores explicaban toda la espera de esa audiencia. La campaña seguía completed, 3 fallidos y 9 omitidos, con exactamente los tres mensajes originales.
- Despliegue solicitado `441cb138-14c6-452a-929a-d3b699a70fb0`. La confirmación final y la preparación de Prueba se registran a continuación cuando se verifiquen.

Evidencia saneada en `.local-tools/whatsapp-api-audit/`: `retry-release-manifest.json`, `retry-release-tests.log`, `retry-release-pg-tests.log`, `retry-build.log`, `retry-schema-result.json`, `retry-deploy-upload.json`. Los auxiliares obtienen credenciales en memoria y no las imprimen. La preparación por API no inicia el procesador ni envía mensajes.


### Publicación y preparación confirmadas — 30/09/2026, 19:22 Argentina

- Railway confirmó **SUCCESS** para `441cb138-14c6-452a-929a-d3b699a70fb0` a las 22:21:32 UTC. Una primera invocación del auxiliar de seguimiento no pudo ejecutar la lectura con su ruta del CLI; se corrigió la ruta al binario ya utilizado. No fue un error de la aplicación ni de Meta.
- Diagnóstico Meta terminado 22:19:49 UTC: token/activos válidos, `can_send_message=AVAILABLE`, plantilla aprobada. No se ejecutó POST de mensajes.
- A las **22:21:55–22:22:03 UTC**, tras comprobar versión correcta, campaña completed sin lock, 3 fallidos + 9 omitidos y 12 contactos sin reservas activas según la política nueva, se invocó una vez **POST `/api/campaigns/373a3412-5334-4240-95e8-8f75cf422e6c/retry-failed`**. HTTP 200, `ok=true`, `reset_count=12`.
- Lectura posterior: campaña **paused**, 12 recipients **pending**, sin lock. Historial de mensajes: los mismos tres fallidos con sus tres IDs de proveedor, archivados con vínculo al destinatario original. Frecuencia nueva: 12/12 sin reservas activas. No se borraron registros, no se alteró Prueba1 ni se llamaron endpoints de dispatch.
- El titular puede actualizar Campañas y pulsar **Reanudar** en Prueba. Para futuros fallos, el botón **Reintentar** prepara los fallidos confirmados y reevalúa omitidos por frecuencia, pide la confirmación ya existente de la interfaz y continúa el envío. Los límites de frecuencia, cuotas de línea y demás validaciones siguen aplicando a mensajes válidos/en curso. La entrega final depende del resultado de Meta y sus webhooks; no se afirma que este cambio pruebe una entrega.
- Evidencia: `retry-watch-status.json`, `retry-final-health.json`, `retry-prepare-result.json`, `retry-prepare-intent.json`; el manifiesto de release registra 217 pruebas de regresión, 15 PostgreSQL y build correcto.

Verificación final independiente **22:23:21 UTC (19:23 Argentina)**: GET autenticado `/dispatch` HTTP 200, `paused`, total 12, queued 12, processing 0, sent 0, failed 0, skipped 0, eligible_lines 1. El historial conserva los tres fallidos anteriores con ID de proveedor. Evidencia `retry-final-runtime.json`.

### Cambio de nombre visible solicitado — 30/09/2026, 19:55 Argentina

El titular pidió reemplazar «Solbatt» por «Difusion», con megáfono si Meta lo permite. En la sesión existente de Nstbrowser se actualizó WhatsApp Manager y se seleccionó exclusivamente el teléfono terminado en **3330**, Phone Number ID `1342795235584729`, WABA `1124300660047709`.

- En Perfil → Nombre visible → Editar, el valor exacto `Difusion 📣` produjo la advertencia de Meta de que el nombre infringe sus normas, con indicación explícita de no agregar emojis, puntuación ni símbolos innecesarios. No se envió ese valor.
- Se reemplazó por **`Difusion`**; la advertencia desapareció y se pulsó **Enviar** una sola vez.
- La respuesta visible cerró el diálogo, cambió el estado del nombre del 3330 a **En revisión** y deshabilitó Editar. El número conserva el estado **Conectado** y el nombre vigente mostrado sigue siendo **Solbatt** mientras Meta revisa el cambio.
- No se afirma aprobación ni propagación a los clientes. No se modificaron los otros números, el nombre de la aplicación/WABA, el alias local, credenciales, registro Cloud ni campañas. No hubo mensajes de prueba.
- Normas oficiales consultadas en la sesión: https://www.facebook.com/business/help/757569725593362 y https://www.facebook.com/business/help/338047025165344. El formulario de Meta fue la evidencia directa de la restricción del emoji y de la recepción de la solicitud.
