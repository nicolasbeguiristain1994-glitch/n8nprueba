# Auditoría de campañas — 27/09/2026

## Alcance

Panel Railway `whatsapp-panel`, entorno `production`, proyecto `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`.
Base de publicación: despliegue exitoso `aaf37a66-4cf2-4392-8fea-f899b7498281`, fuente registrada en el manifiesto de WhatsApp Cloud. Se reconstruyó la fuente por SHA-256 y se agregaron sólo los cambios de esta auditoría, sin publicar el checkout completo ni realizar commits.

## Correcciones

- Campañas con plantillas conservan tipo, identificador y parámetros. Se validan aprobación, WABA, acceso a la línea, variables y componentes compatibles. Las plantillas importadas se editan en Meta; el catálogo se sincroniza explícitamente desde Campañas. La paginación debe terminar antes de deshabilitar entradas ausentes.
- Los estados de plantilla recibidos por webhook actualizan la tabla que utiliza Campañas. El detalle y listado respetan el acceso a la WABA; no se usa el token global legado para operar plantillas importadas de otra cuenta.
- La programación utiliza hora de Argentina y requiere permiso de envío y una lista válida. El cron reclama campañas vencidas con bloqueo transaccional y revalida permisos/listas. Las configuraciones inválidas quedan pausadas y no bloquean otras campañas.
- El temporizador se registra desde `instrumentation.ts`, compatible con `server.js` standalone de Railway. No se inicia en build/desarrollo ni sin habilitación y secreto. No recupera automáticamente campañas antiguas que quedaron ejecutándose.
- Envíos Cloud verifican habilitación de la línea, límites, consentimiento, ventana de atención y plantillas antes del envío. Se conserva un registro durable previo al proveedor; los resultados ambiguos no se reenvían automáticamente.
- Pausas, cancelación, liberación de bloqueo y finalización respetan cambios concurrentes. Se revalida la propiedad de listas antes de iniciar, incluidas listas de difusión.
- Reintentos admiten sólo fallos confirmados sin aceptación previa del proveedor. Reinicios requieren administrador y confirmación, preservan registros e impiden reenvíos de aceptados o ambiguos; para un envío nuevo se crea otra campaña.
- Métricas calculadas por destinatario y último intento: aceptación, entrega, lectura, fallo y omisión separados. Un fallo anterior no se cuenta como fallo actual mientras su reintento confirmado está pendiente. La sincronización de estados usa la línea original de cada mensaje.
- La interfaz distingue fallos de consulta de listas vacías, evita respuestas obsoletas al cambiar de detalle, evita recargas de catálogos en cada sondeo y muestra errores al sincronizar estados.

## Verificación

- 314 pruebas de frontend/backend con proveedores simulados; otras 2 pruebas ejecutadas realmente en PostgreSQL local con tablas temporales y ROLLBACK. Incluye permisos, concurrencia, recuperación, plantillas y programación.
- TypeScript correcto y compilación Next de producción con Node 20 completada. La primera compilación local falló por el trazado de dependencias enlazadas fuera del directorio temporal; copiando dependencias al artefacto, la compilación standalone finalizó correctamente.
- Arranque del standalone compilado verificado: el temporizador llamó exactamente al cron local a los 45 segundos, con `fetch` simulado y sin credenciales reales ni red externa.
- Consulta de métricas ejecutada en producción dentro de transacción de sólo lectura: 216 ms.
- Migración `131_campaign_template_scope.sql`: respaldo privado del catálogo, ensayo revertido, doble aplicación para verificar idempotencia, comparación de filas y aplicación real. La plantilla preexistente se conservó intacta.
- Dos campañas `__smoke_test_campaign__`, bloqueadas desde hacía más de 150 días y sin registros de mensajes, se respaldaron y pasaron a pausa sin bloqueo. No se enviaron mensajes ni se borró historial.
- `CAMPAIGN_SCHEDULER_ENABLED=true`, usando el `CRON_SECRET` existente. Antes de habilitar no había campañas programadas. La línea Cloud Solbatt sigue con envíos de campaña deshabilitados.

- El smoke de producción descubrió que la tabla de perfiles del workflow legado no existe y sus opciones no son consumidas por los procesadores actuales. El formulario deja de consultar ese catálogo y retira controles inoperantes (perfil, tipo/base de demora, límite adicional y mini-sesiones). En su lugar edita las pausas mínima/máxima que sí utiliza el procesador, con validación de enteros entre 3 y 300 (mínimo real del procesador) y orden de límites. La API rechaza opciones legadas personalizadas en vez de ignorarlas. No se instaló un workflow viejo ni se inventaron perfiles.
- Sincronización real del catálogo de Meta: respuesta correcta, 0 plantillas en 1 WABA. No se creó ni envió ninguna plantilla.

## Límites comprobados

La auditoría no ejecuta campañas reales. Las pruebas del flujo de envío usan proveedores simulados; no prueban facturación ni aprobación de nuevas plantillas en Meta. La recepción y respuesta individual de Solbatt se verificaron previamente, según el runbook de WhatsApp Cloud. La cuenta conectada no tiene plantillas en Meta (consulta completa verificada). Para campañas reales con plantilla hay que crearla y obtener su aprobación, habilitar la línea y tener facturación válida cuando corresponda.

Un resultado incierto del proveedor exige conciliación manual antes de cualquier nuevo envío. Las campañas interrumpidas quedan bajo control manual; este trabajo no añade recuperación automática de trabajos `running` tras un reinicio del servidor.

Evidencias y respaldos privados: `.local-tools/campaigns-audit-20260927/`. No publicar sus respaldos ni archivos de credenciales.

## Publicación

Despliegue final `deb0001b-d12a-4ea4-8760-03d97b713954`, estado **SUCCESS** en Railway, iniciado 27/09/2026 21:50 Argentina. El despliegue anterior de esta auditoría fue `2c775af8-f459-490a-8b98-4365d617d6b7`.

- Compilación final y TypeScript completados sin errores; 826 archivos del artefacto coinciden con su manifiesto SHA-256.
- Smoke visual en producción: listado de campañas correcto, ambas pruebas antiguas pausadas, formulario sin error de perfiles, programación en horario argentino, pausas mínima/máxima reales de 3–300 segundos. Formulario cerrado sin crear una campaña.
- Verificación final de sólo lectura: login 200, Campañas sin sesión 401 y cron sin autorización 401; sin campañas programadas/ejecutándose y envíos Cloud deshabilitados.
- La revisión automática rechazó repetir el POST autenticado al cron por riesgo de carrera: podría reclamar una campaña creada entre la consulta y la llamada. Se sustituyó por consultas de sólo lectura y comprobaciones de acceso anónimo. El programador tiene pruebas locales y una comprobación del standalone con proveedor simulado. La primera publicación también había devuelto cron 200 con 0 trabajos reclamados; no se repitió la activación en la publicación final.
