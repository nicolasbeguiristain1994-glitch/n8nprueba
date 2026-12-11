# Gestiones de soporte de Meta — 29/09/2026

Estado: el titular autorizó expresamente enviar el reclamo y aceptar las condiciones beta y de IA. Se ingresó la información en el formulario oficial de soporte comercial, pero **ninguna de las dos rutas ofrecidas creó un caso ni dio número de seguimiento**. La vía del perfil terminó en artículos de ayuda. La vía del negocio terminó en «No encontramos restricciones para este activo» y «Prueba seleccionar un activo o un problema diferente». Sigue pendiente recuperar el checkpoint; no declarar el incidente resuelto.

Actualización verificada el 30/09/2026 a las 01:40 UTC (29/09, 22:40 Argentina): tras la autorización específica del titular, se completó Facebook → «Reportar un problema» y se pulsó «Enviar reporte». Facebook cerró el formulario sin mostrar error. No se verificó un acuse explícito ni número de caso; el Buzón de ayuda no mostró una entrada o respuesta del reporte. Por lo tanto, registrar el intento de envío, sin afirmar recepción confirmada, atención por un agente ni desbloqueo.

## Texto del reclamo

Desde el 28/09/2026 no podemos recuperar el acceso a Meta for Developers ni enviar mensajes de WhatsApp Cloud API. Al abrir nuestra aplicación Solbatt, Meta muestra «Es necesario confirmar la cuenta» y «Detectamos actividad inusual en esta cuenta de desarrollador».

El checkpoint exige un código de seis dígitos al teléfono terminado en 4106, pero el código no llega. El titular comprobó que ese teléfono recibe mensajes enviados desde otro celular. La opción «Cambiar número de celular» sólo ofrece el número existente, sin permitir ingresar otro. No encontramos un método alternativo de verificación disponible en ese flujo.

Los envíos realizados por nuestra plataforma fallaron con «API access blocked.». Una consulta de diagnóstico de sólo lectura también devolvió HTTP 400 y código Meta 200. Por otra parte, Inicio de ayuda para empresas muestra la cuenta de WhatsApp sin incidencias y el origen de datos Solbatt sin problemas abiertos.

Solicitamos revisar la entrega del código de este checkpoint y habilitar un método alternativo oficial para confirmar al titular y recuperar el acceso a Meta for Developers. No solicitamos omitir los controles de seguridad.

Datos técnicos para localizar el incidente:

- App ID: 1410613053733037.
- Business ID: 1737527580815518.
- WABA ID: 1124300660047709.
- Phone Number ID: 1291177454085092.
- Último error confirmado de API: 29/09/2026, aproximadamente 22:50 UTC.
- `fbtrace_id`: `AtnlIubffHpHhqLpBa8uGJQ`.

No se adjuntan tokens, contraseñas, secretos de aplicación ni códigos de verificación.

## Versión ingresada en el formulario

El formulario truncó la versión extensa. Antes de continuar se reemplazó por este texto completo de 830 caracteres y se verificó visualmente que estuviera íntegro:

```text
Desde el 28/09/2026, Meta for Developers bloquea Solbatt: «Es necesario confirmar la cuenta» por actividad inusual. El checkpoint pide un código al teléfono terminado en 4106, pero no llega. El teléfono recibe mensajes comunes. «Cambiar número» sólo ofrece el actual y no permite otro. Solicitamos revisar la entrega del código y ofrecer un método oficial alternativo de confirmación del titular.

Los envíos Cloud API fallan: «API access blocked.». Un diagnóstico de lectura devolvió HTTP 400, código Meta 200. En Ayuda para empresas, la WABA no tiene incidencias y Solbatt no tiene problemas abiertos.

App: 1410613053733037. Business: 1737527580815518. WABA: 1124300660047709. Phone ID: 1291177454085092.
Error confirmado: 29/09/2026 22:50 UTC. fbtrace_id: AtnlIubffHpHhqLpBa8uGJQ.
No adjuntamos contraseñas, tokens ni códigos.
```

## Canal alternativo: Facebook → Reportar un problema

Se abrió el formulario «Detalles del reporte». Se eligió no incluir registros y diagnósticos completos y se retiró la captura automática del feed por no ser pertinente. Tras la autorización específica, se verificó que el texto completo estuviera en el campo y Facebook lo marcara como válido; luego se pulsó «Enviar reporte» una sola vez.

La revisión automática de permisos había rechazado ingresar los datos técnicos en este segundo formulario al interpretar que la autorización inicial cubría el formulario comercial anterior. El titular dio después autorización específica para Facebook → «Reportar un problema» y esa acción pudo ejecutarse. El contenido ingresado fue la versión de 830 caracteres anterior más lo siguiente:

```text
Pasos: abrir https://developers.facebook.com/apps/1410613053733037/; redirige a https://developers.facebook.com/r/user/error/; pulsar «Confirmar cuenta»; el checkpoint solicita el código que no llega. El perfil conserva acceso a Facebook. Solicitamos revisar el fallo de entrega del código y habilitar una alternativa oficial para completar el control. El soporte del perfil sólo ofreció artículos, sin generar caso.
```

Ese canal adjunta automáticamente información básica del dispositivo, cuenta y aplicación asociada al problema. No se autorizaron diagnósticos completos, volcados de memoria ni registros de red adicionales. No equiparar un reporte técnico enviado con un caso que disponga de número de seguimiento.

El titular autorizó expresamente el segundo destino con «sí». Después del clic de envío se revisaron `https://www.facebook.com/support?ref=contextual` y «Tus alertas». No apareció caso ni respuesta del reporte; «Tus alertas» mostró «Ninguna infracción». Esto no confirma la recepción del reporte técnico ni resuelve el checkpoint del desarrollador. No se duplicó el envío para intentar obtener un acuse.

## Resultado de las rutas comerciales

- Primera ruta: Meta clasificó automáticamente el reclamo como «Solucionar problema de autenticación en dos pasos (2FA)». Al elegir el perfil afectado, sólo ofreció «Servicio de ayuda de Facebook». Esta clasificación automática no demuestra que el checkpoint sea el 2FA ordinario.
- Segunda ruta: se describió el fallo de Cloud API sobre la WABA, conservando expresamente el contexto del checkpoint del desarrollador. Meta lo clasificó como «Activo desactivado o restringido». Al seleccionar el negocio Solbatt, respondió que no encontró restricciones para ese activo. No ofreció chat, formulario final de contacto ni número de caso.
- No se seleccionaron otros activos ajenos ni se modificó la descripción para ocultar el control de seguridad.

## Comprobaciones adicionales

- 30/09/2026 00:44 UTC: no se encontraron mensajes entrantes almacenados por la integración Cloud para esta línea en las últimas 48 horas. Esto no demuestra que Meta no haya intentado enviar un código, ni descarta un problema del webhook.
- 30/09/2026 00:47 UTC: el nuevo diagnóstico de sólo lectura terminó con `network_or_timeout`; no aportó un nuevo código de Meta ni permitió confirmar que el bloqueo haya cambiado.
- La pantalla de soporte distingue los activos comerciales sin incidencias del checkpoint del perfil de desarrollador. No se debe atribuir este bloqueo a la plantilla, al prefijo 9 o a token vencido sin evidencia adicional.

## Después de resolver el checkpoint

1. Confirmar que abre la aplicación en Meta for Developers.
2. Repetir el diagnóstico de lectura con las credenciales usadas por producción: token válido para la app correcta, permisos `whatsapp_business_management` y `whatsapp_business_messaging`, sin expiración ni errores de red o de Meta.
3. Verificar explícitamente el Phone ID `1291177454085092`, `VERIFIED`, `CONNECTED`, `CLOUD_API` y pertenencia a la WABA configurada `1124300660047709`. El indicador `assetValidationPassed` del script no basta: admite cualquiera de las WABA candidatas y no exige todos esos estados.
4. Leer el catálogo de esa WABA y comprobar `campa_prueba`, idioma `es_AR`, estado `APPROVED` y componentes correctos.
5. Conciliar el estado actual de la campaña y los IDs del proveedor antes de cualquier reintento para evitar duplicados. Los resultados históricos no deben tratarse como estado actual.

Estas comprobaciones sólo acreditan acceso y configuración. La entrega requiere luego un envío autorizado y su confirmación `delivered` por webhook.

## Seguimiento posterior a 2FA — 30/09/2026

El titular autorizó continuar las comprobaciones de sólo lectura y comunicar a soporte de Meta los IDs, errores y pasos de reproducción. Se confirmó 2FA activa con autenticador, pero la navegación nueva a la app volvió al error de confirmación y el checkpoint sólo ofreció SMS al teléfono terminado en 4106.

Antes de contactar nuevamente se revisaron el Buzón de ayuda y Business Support Home: no había una respuesta del reporte previo ni casos de ayuda activos o resueltos. La WABA seguía sin incidencias comerciales. Por ello se envió **una actualización en el asistente oficial de Business Support Home**, con la novedad de 2FA ya activa y un rechazo API reciente; no se volvió a enviar el mismo formulario de Facebook → Reportar un problema.

### Texto enviado al asistente oficial

```text
Necesito una revisión técnica o una vía oficial de confirmación para Solbatt. Hoy 30/09/2026 activé 2FA con app de autenticación, pero una navegación nueva a https://developers.facebook.com/apps/1410613053733037/ redirige a /r/user/error/ con «Es necesario confirmar la cuenta» por actividad inusual. El checkpoint sigue exigiendo SMS al teléfono terminado en 4106 y no ofrece el autenticador; el SMS no llega. Agregar otro teléfono dio error temporal al enviar SMS. A las 12:41 UTC, GET debug_token con las credenciales verificadas de producción devolvió HTTP 400, código Meta 200, fbtrace_id Aes-nZPJ8f4w7RmQbYfzxih. Business ID 1737527580815518; WABA 1124300660047709; Phone ID 1291177454085092. Soporte comercial muestra la WABA sin incidencias y no hay casos activos ni resueltos. Hubo un reporte técnico anterior sin acuse ni número de caso. Solicito escalar este bloqueo del perfil de desarrollador y el fallo del SMS, no desactivar 2FA ni eludir la verificación. ¿Pueden abrir un caso o indicar un método oficial alternativo para confirmar la identidad?
```

El mensaje apareció en el chat y generó una respuesta del **asistente automático**, no de un agente humano. Ofreció seleccionar «Solbatt — Business Portfolio» o «Cuenta personal — Gestionar bloqueo de perfil de usuario» para escalación. Se eligió **Cuenta personal** y se pulsó «Confirmar y continuar», ya que la restricción observable corresponde al perfil de desarrollador y el portfolio no muestra restricciones.

El asistente afirmó haber verificado identidad y detectado bloqueos de seguridad. Esas afirmaciones automáticas no se consideran una comprobación independiente del estado interno de Meta, una confirmación de desbloqueo ni un caso creado. El resultado de escalación debe constar con acuse o identificador verificable.

### Resultado del intento de escalación — 09:48 Argentina (12:48 UTC)

Tras confirmar «Cuenta personal», el asistente informó que la transferencia directa a un especialista **no está disponible para este tipo de bloqueos de seguridad automáticos**. No devolvió número de caso, confirmación de revisión humana ni desbloqueo.

Sugirió `facebook.com/hacked/`, `accountscenter.facebook.com/security_checkup/` y revisar la recepción de SMS de números cortos con la operadora. También mencionó una espera de 24 horas. Esa sugerencia automática **no es un plazo de desbloqueo confirmado** ni una prueba de que el perfil haya sido comprometido.

### Resultado de las rutas sugeridas y seguimiento en el mismo chat

En `facebook.com/hacked/` se seleccionó «No encuentro la opción correcta en la lista», porque no hay evidencia de hackeo. «Continuar» condujo únicamente al artículo general «Seguridad de la cuenta» (`facebook.com/help/235353253505947`). No se ofreció confirmación alternativa y no se cambiaron credenciales.

A las 09:51 Argentina, `accountscenter.facebook.com/security_checkup/` mostró «Completaste todas las acciones recomendadas» y «No hay acciones recomendadas». No presentó una acción para resolver el checkpoint.

Se envió este seguimiento en el mismo chat, sin crear otro reporte:

```text
Revisé las dos rutas: Security Checkup muestra «Completaste todas las acciones recomendadas» y «No hay acciones recomendadas». En facebook.com/hacked elegí «No encuentro la opción correcta en la lista», porque no hay evidencia de hackeo; sólo abrió el artículo general «Seguridad de la cuenta», sin verificación alternativa. El checkpoint de desarrollador sigue pendiente del SMS al 4106. ¿Existe una vía concreta disponible para solicitar revisión de este checkpoint o abrir un caso por la falta de entrega del código? Si no pueden generar un caso ni transferirlo a un especialista, por favor indíquenlo expresamente; necesito distinguir una respuesta automática de una revisión técnica confirmada.
```

A las 09:52 Argentina, el asistente confirmó expresamente que **no puede transferir a un especialista humano ni generar un número de caso** por este canal. Identificó su respuesta como automatizada. Sus afirmaciones sobre registros internos de ciberseguridad y la causa del fallo SMS no pudieron verificarse por separado.

Ofreció `developers.facebook.com/support/` y `facebook.com/help/contact/352541838931215`. Este último se abrió en la sesión actual y a las 09:53 Argentina mostró **«Esta página no está disponible»**, sin formulario. También sugirió usar otra cuenta con permisos; esa sugerencia no se siguió, de acuerdo con el alcance autorizado. No hay un plazo de recuperación confirmado.

A las 09:54 Argentina, la ayuda para desarrolladores abrió con **la misma cuenta**. La ruta «Ingeniería» → «Solucionar un error o un error inesperado» → «WhatsApp Business API» sólo ofreció documentación. Al responder «No» a «¿Pudiste resolver el problema con esta información?», mostró «Gracias por tus comentarios», sin formulario adicional, contacto humano ni caso. Abrir esta ayuda no acredita acceso a la app ni recuperación de la API.

## Nueva evidencia para eventual seguimiento — 30/09/2026, 10:23 Argentina

El titular autorizó desregistrar el teléfono terminado en 4106 de Cloud API para intentar recuperarlo en WhatsApp móvil. La operación oficial POST `1291177454085092/deregister` también fue rechazada: HTTP 400, código 200, **«API access blocked.»**, `fbtrace_id: A2VinYtzaMBfqXv_Mj-Qe9d`, a las 13:23:31–13:23:32 UTC. No hubo confirmación de desregistro. Se descartó separadamente un primer fallo de red de Railway que no llegó a intentar la mutación.

La recarga del panel mantiene el número «Conectado». El panel permite preparar una **eliminación irreversible**, que advierte pérdida de perfil, calidad/límites, historial y estadísticas, y exige contraseña de Meta. Se inspeccionó hasta el paso final, sin ingresar contraseña ni confirmar. No se envió un nuevo reporte por esta evidencia; permanece documentada para evitar duplicados.

### Actualización posterior — 30/09/2026, desde 13:35 Argentina

El titular completó personalmente la eliminación desde Meta. Se verificó en una pestaña nueva del Administrador de WhatsApp que la WABA configurada conserva únicamente el número de prueba terminado en 7115; el 4106 ya no figura. El titular todavía no registró el 4106 en WhatsApp móvil. La navegación nueva a Solbatt sigue redirigiendo a `/r/user/error/`. La eliminación no demuestra recuperación del perfil ni éxito del desregistro por API, que había sido rechazado. No se envió un nuevo reporte.

## Acceso recuperado — 30/09/2026, 17:41–17:42 Argentina

El titular recibió e introdujo personalmente el código de Facebook por WhatsApp. Informó que la pestaña permaneció en «Espera» durante una a cuatro horas. Una navegación directa en una pestaña nueva de la misma sesión ya abrió el panel de Solbatt, con «No tienes ninguna acción requerida para mostrar».

Las consultas de producción de las 20:41:45–20:41:55 UTC validaron el token para la app correcta, ambos permisos de WhatsApp, la identidad de la WABA configurada y `campa_prueba` / `es_AR` / `APPROVED`. El rechazo anterior de acceso no se reprodujo en esas lecturas. No se afirma que soporte haya intervenido: sigue sin haber acuse, número de caso o revisión humana confirmada.

El Phone ID anterior `1291177454085092` ya no está en la WABA y sus GET devuelven código 100, subcódigo 33, coherente con la eliminación previa. La integración aún conserva ese identificador; necesita un número nuevo y conciliación de su configuración. Prueba1 permanece pausada y no se probó el envío. No se creó otro reporte, dado que el acceso observado se recuperó. Evidencia y límites completos en la última sección del [runbook del incidente](meta-api-blocked-2026-09-29.md).
