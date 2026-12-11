# Respuestas desde la línea receptora — 2026-10-01

## Incidente y comprobación

La bandeja mostraba «No hay ventana de servicio abierta» en un chat con respuesta entrante reciente. Se confirmó mediante lecturas de producción que la respuesta de botón del 1 de octubre a las 10:24 ART abrió una ventana en Difusion 1 hasta el 2 de octubre a las 10:24 ART. La línea estaba activa, conectada, habilitada y con cupo.

Se encontraron dos defectos: `/api/send` elegía una asignación genérica o una línea aleatoria sin consultar la línea del mensaje recibido; además, el hook conservaba el aviso de envío al cambiar de conversación. El registro HTTP confirmó un POST reciente a `/api/send`, pero no se encontró un intento fallido persistido para el contacto de la captura. No se atribuye ese intento concreto a una línea que no quedó registrada.

## Corrección

`findConversationReplyLine` consulta el último mensaje entrante Cloud visible para el usuario, incluyendo respuestas de botones. La respuesta utiliza su línea y su `phone_number_id`. La consulta de origen incluye líneas visibles temporalmente inhabilitadas: si el origen no está disponible, devuelve un error y no cambia de remitente. Si no hay un mensaje entrante Cloud visible, se conserva la asignación anterior del envío manual.

La validación normal de ventana de servicio, permisos, bajas, cupos, estado de línea y rate limit sigue ejecutándose. No se modifican ventanas ni se altera el reparto de campañas. La corrección no necesita migraciones.

El hook limpia los errores al abrir otro chat. Si un envío anterior termina después de cambiar de conversación, no borra el borrador nuevo ni vuelve al chat anterior.

## Publicación y evidencia

- Base activa verificada: `bc5b2773-332b-4e58-afcb-9a28940c49fc`, snapshot `/private/tmp/campaign-routing-release-20261001` con 923 hashes verificados.
- Candidato: `/private/tmp/conversation-reply-release-20261001`, solo seis archivos agregados/modificados y ninguna eliminación.
- Deployment activo: `562a2ed9-20de-4035-ae23-853ccb905c6f`, estado `SUCCESS` confirmado a las 15:27 ART.
- Evidencia y scripts: `.local-tools/conversation-reply-20261001/`.
- Compilación completa con las dependencias de producción, Node 20 y Next.js 16.2.3: correcta, incluida TypeScript.
- 71 pruebas unitarias/de interfaz y 17 con PostgreSQL local: correctas. Cubren selección de línea, aislamiento de visibilidad, botones, línea no disponible, ventana cerrada y cambios de chat durante un envío.
- Preflight sobre datos reales en transacción de solo lectura: el código corregido selecciona Difusion 1 y confirma la ventana abierta. No envía mensajes.
- Verificación posterior al despliegue: cuatro controles HTTP correctos; la selección de línea para el chat real sigue siendo Difusion 1 y la ventana está abierta. El navegador confirmó que un error simulado desaparece al abrir otro chat, sin errores JavaScript y sin desbordes a 1440 y 390 px.
- El único intento de envío de la revisión se interceptó y simuló en el navegador; no se contactó a WhatsApp ni se envió el mensaje del usuario. Evidencia final: `verification.json`, terminado a las 15:27:47 ART.

## Reversión

Volver al deployment base indicado. No se requieren cambios en la base de datos. El directorio de trabajo contiene otras tareas; para futuras publicaciones, usar el manifiesto del snapshot y no copiar el workspace completo.
