# Auditoría funcional del panel — 30/09/2026

> Actualización posterior: los pendientes de LTV, automatizaciones Cloud, métricas, permisos y selectores se trataron en [Cierre de pendientes y auditoría final](panel-completion-audit-2026-09-30.md). Este documento conserva la evidencia histórica de la primera auditoría; consultar el cierre para el estado vigente.

Última verificación: 30/09/2026, 21:16, Argentina (UTC−3).

## Resultado

Se recorrieron los 19 módulos visibles del panel, se ejecutaron pruebas automatizadas y consultas de producción, y se publicaron correcciones. **La auditoría no certifica que todas las funcionalidades estén perfectas:** hay un fallo reproducible de LTV y brechas de integración y métricas que siguen pendientes, detalladas abajo.

Producción: `https://whatsapp-panel-production-f768.up.railway.app`.

- Despliegue anterior: `a9a5a12d-15eb-4d8a-aa3e-15407907fddc`.
- Despliegue publicado: `a111bf17-febd-4904-8ea3-579c2f40434c`.
- Railway confirmó `SUCCESS` el 30/09/2026 a las 21:06:54 ART.
- Se usó una copia aislada de la versión de producción, `/private/tmp/panel-audit-20260930`, con 25 archivos modificados. No se desplegó el árbol de trabajo completo, que contiene otros cambios pendientes.
- Manifiesto de archivos y SHA-256: `.local-tools/whatsapp-api-audit/panel-audit-release-manifest.json`.

## Alcance y protección de datos

Se comprobaron navegación, carga, filtros y consultas del panel con la sesión administrativa existente. Las pruebas de altas, modificaciones, bajas, permisos y transiciones de estado se ejecutaron con datos aislados de PostgreSQL local o dependencias simuladas.

En producción no se enviaron mensajes, no se iniciaron/reanudaron campañas, no se activaron automatizaciones, no se recalcularon prioridades/LTV y no se reactivó la importación de casinos. Las consultas directas de base de datos se ejecutaron en transacciones de solo lectura. Las credenciales de Railway se procesaron en memoria, sin incluirlas en informes ni salidas.

Un HTTP 200 verifica que una consulta responde; por sí solo no demuestra entrega de WhatsApp, exactitud de todos los indicadores, ejecución de bots, aprobación de Meta ni sincronización de proveedores externos. No se ejecutó cada combinación posible de rol, filtro, volumen o dispositivo.

## Correcciones publicadas

1. **Estadísticas de campañas:** corregido el HTTP 500 causado por comparar un estado enum con una cadena vacía. Se validan período e identificador, se parametriza el filtro de propietario y el detalle comprueba que la campaña pertenezca al usuario cuando corresponde.
2. **Historial de Automatizaciones:** restaurado el endpoint de historial que faltaba en la versión desplegada y terminaba en la ruta dinámica de ID. Incluye paginación, filtros y validación. La pantalla distingue carga, error con reintento e historial vacío.
3. **Dashboard Casino:** restringido el ledger financiero al período y ámbito solicitado antes de materializarlo, evitando dos lecturas completas del historial. Se verificó igualdad de resultados con la consulta anterior para Zeus, consolidado y consolidado/royal. Duraciones de referencia: 6069→3425 ms, 6538→3844 ms y 6417→3614 ms, respectivamente. No es una garantía de latencia máxima bajo carga.
4. **Líneas:** corregida la evaluación de elegibilidad para incluir Cloud API con registro activo, además de Evolution. La verificación visual posterior muestra **1 conectada, 1 activa y 1 elegible**, sobre 3 líneas registradas.
5. **Reportes:** una edición parcial de respuestas o cargas ahora calcula el estado con los valores nuevos y los existentes. Antes podía mantener el reporte pendiente después de completar ambos campos en operaciones separadas. Se impiden altas, ediciones y eliminaciones con rol de solo lectura.
6. **Permisos efectivos:** incluidos los módulos de plantillas, automatizaciones y estadísticas que ya reconocía la comprobación de acceso, pero que no se reflejaban en la respuesta de permisos efectivos.
7. **Retiro de Calentamiento:** el endpoint antiguo de perfiles anti-ban responde 410, en lugar de intentar consultar una tabla retirada y devolver 500.

También se corrigieron fixtures desactualizados de pruebas. Estas correcciones de pruebas no se contabilizan como nuevas funcionalidades del producto.

## Cobertura por módulo

| Módulo | Comprobado | Resultado y límite |
|---|---|---|
| Dashboard | Pantalla, CRM, casino, depósitos, resumen por plataforma; comparación SQL con datos reales | Consultas responden después de la optimización; los datos de casino dependen de la importación pausada |
| Contactos | Listado, búsqueda de contacto conocido, listas y segunda página; pruebas de consultas y reglas | Consultas 200; no se editaron/importaron contactos reales |
| Campañas | Listado, formulario sin guardar, estados, readiness Cloud; pruebas de envío, reintento y distribución | Consulta y validaciones comprobadas; no se ejecutó una nueva campaña real |
| Prioridades | Listado y filtros; cálculo, persistencia, permisos y aislamiento en pruebas locales | Lectura 200; no se recalcularon puntuaciones de clientes reales |
| Segmentación | Pantalla, ámbito por plataforma, configuración y pruebas de segmentación | Lecturas 200; frescura de casino limitada por la pausa de importación |
| Envío WA | Prospectos, lotes, partes, distribución y pruebas del procesador | Lecturas 200; no se pulsó enviar ni se consumieron cuotas |
| Reportes | Listado, segunda página, estadísticas, validación de formulario; altas/ediciones/permisos en PostgreSQL local | Corregida la transición de pendiente a completo al editar por partes |
| Conversaciones | Lista, selección de conversación, historial y compositor; pruebas de inbound Cloud, botones, entrega y duplicados | Lecturas y pruebas pasan; sin respuesta real enviada en esta auditoría |
| Líneas | Listado, salud, números/configuración Cloud, readiness y elegibilidad | Cloud activa y elegible confirmada en pantalla; Chatwoot no configurado, bandeja nativa disponible |
| Mis Tareas | Lista, estadísticas y transiciones con datos locales | Lecturas 200; lista real vacía |
| Calendario | Vista de mes/día/horas, tareas, no programadas y calendario de marketing; CRUD local | Lecturas 200; sin crear eventos reales |
| Estadísticas | Resumen, campañas, líneas, plantillas, filtros, detalle y exportación CSV | Eliminado el error 500; quedan diferencias de semántica y zona horaria, ver pendientes |
| Automatizaciones | Listado de reglas, historial, filtros, paginación y manejo de error | Historial confirmado visualmente vacío; integración de respuestas solo con Evolution |
| Blacklist | Listado y pruebas de exclusión/opt-out | Lectura 200; no se agregaron ni quitaron clientes reales |
| Plantillas | Listado, aprobadas, formulario sin guardar y pruebas de validación/almacenamiento/sincronización | 5 plantillas en el listado; no se enviaron nuevas solicitudes a Meta |
| Tareas | Listado, archivadas, formulario; crear/asignar/iniciar/completar/eliminar/restaurar con datos locales | Lecturas y transiciones probadas; no se crearon tareas reales |
| Usuarios | Pantalla, listado, controles y pruebas RBAC | Lectura 200; no se cambiaron usuarios, credenciales ni permisos reales; no equivale a una auditoría exhaustiva de seguridad |
| Ajustes | Configuración general, segmentación, scoring, frecuencia, auditoría y LTV | Lecturas 200 excepto distribución LTV, que falla por tablas ausentes |
| Monitoreo | Últimas ejecuciones, cobertura, alertas e importación pausada | La pantalla responde y muestra fallos reales anteriores; no se limpiaron alertas ni se reanudaron trabajos |

## Validación automatizada

- Suite frontend de la copia desplegada: **1619 pruebas aprobadas, 0 fallidas y 12 omitidas por sus condiciones de entorno**, sobre 1631 casos.
- De esas 12: **6 comprobaciones de producción de solo lectura** se ejecutaron por separado y aprobaron.
- Las otras **6 pruebas de persistencia de prioridades** se ejecutaron en PostgreSQL local usando el harness seguro del workspace (sin carga de `.env` y con restricción a localhost). Aprobaron. El archivo de prueba antiguo de la copia desplegada no se ejecutó con credenciales de producción.
- Conectores/importación de la copia desplegada: **426 pruebas aprobadas, 0 fallidas, 18 suites**, con red de proveedores simulada.
- Total de casos aprobados en las ejecuciones anteriores: **2057**. Este total mezcla comprobaciones unitarias, integración local y 6 consultas de producción; no son 2057 flujos reales de extremo a extremo.
- Build de producción de Next.js: completado correctamente.
- Verificación HTTP posterior al despliegue: **62 consultas, 61 respuestas esperadas y 1 fallo real (LTV)**. Entre las respuestas esperadas se cuentan el 401 de un endpoint interno sin Bearer y el 410 del endpoint retirado; no se presentan como errores.

## Pendientes comprobados

### 1. LTV no instalado completamente en producción

`GET /api/contacts/ltv/distribution` devuelve 500. La consulta de catálogo confirmó que no existen `player_ltv` ni `mv_player_ltv` en `public`; PostgreSQL devuelve `42P01`. La pantalla actual atrapa el error y muestra un mensaje de ausencia de datos, lo que oculta la causa real.

La revisión de código encontró además que `LtvRepository.refreshAll()` espera columnas planas de `SELECT * FROM refresh_player_ltv()`, mientras la función SQL definida en las migraciones devuelve un objeto JSONB. Antes de habilitar el recálculo debe corregirse y probarse ese contrato.

Trabajo necesario: preparar la instalación faltante respetando la identidad por plataforma de la migración 127, corregir el contrato JSONB y la presentación de errores, validar localmente y decidir el primer recálculo. No se aplicó una migración ni se modificaron puntuaciones de clientes durante esta auditoría. **No basta con pulsar “Recalcular LTV” en el estado actual.**

### 2. Automatizaciones sin integración de respuestas con Cloud API

El motor `automation-engine.ts` selecciona líneas Evolution y usa su endpoint de envío. La evaluación de reglas está conectada al webhook Evolution; el flujo Cloud inspeccionado no la ejecuta. Por eso cargar correctamente la pantalla o su historial no demuestra que un bot responda desde la línea Cloud.

Las dos reglas existentes estaban desactivadas y así quedaron. Para usar bots en Cloud se necesita implementar esa integración con sus condiciones de ventana de conversación, deduplicación, permisos y selección de línea; después probarla con un destinatario autorizado.

### 3. Importación de casinos pausada y fallos previos de Ganamos

Monitoreo mostró importación pausada, 27 ejecuciones y 25 alertas. Había 7 alertas críticas históricas de Ganamos, 3 avisos de cobertura de Argenbet y otros avisos históricos/preparatorios. El último intento de Ganamos observado, del 23/09, estaba fallido con `AGENT_FAILURES` y seis agentes con estado `UNKNOWN`. Zeus/Bet30 tenía una ejecución correcta del 30/09 y Argenbet una del 23/09.

Hay 982 transacciones históricas sin plataforma certificada. No se alteraron sus clasificaciones. La prueba local de conectores no valida credenciales ni sesiones reales actuales de cada agente. Reanudar importaciones exige comprobar esas dependencias; la pausa se conservó.

### 4. Estadísticas: contadores y zona horaria por unificar

La pestaña Campañas de Estadísticas mostró para “Prueba” 15 enviados y 5 fallidos, mientras la tarjeta de Campañas mostraba 10 enviados y 2 fallidos. El código de Estadísticas cuenta todos los registros salientes como enviados, incluyendo intentos fallidos y reintentos; Campañas usa el estado de sus destinatarios. Además, el contador de entregados de Estadísticas no incluye mensajes ya leídos. Estos indicadores no son directamente comparables y aún no se corrigió su semántica.

El 30/09 a las 21:14 ART, el rango inicial de Estadísticas terminaba el 01/10. Sus helpers usan `toISOString()` (UTC). Falta unificar los límites de día con la zona horaria del producto y comprobar el tratamiento de fechas en filtros/exportaciones. La corrección del 500 no equivale a certificar estas métricas.

### 5. Integraciones y acciones que no se certificaron en vivo

- Chatwoot aparece sin vincular y su creación de inbox está deshabilitada porque la integración no está disponible. La bandeja nativa es el camino existente.
- No se ejecutaron nuevos envíos de WhatsApp, aprobaciones de plantillas, cobros, respuestas automáticas ni solicitudes a proveedores de IA.
- No se cambió la configuración de seguridad ni se validó cada combinación personalizada de permisos. Queda revisar la coherencia de permisos entre módulos: varias rutas de estadísticas usan el permiso de Dashboard y Reportes usa Contactos.
- Algunos selectores muestran valores internos como `all`, `__all` o `todos`; es un pendiente de presentación que no quedó incluido en esta publicación.

## Evidencia local sin secretos

Dentro de `.local-tools/whatsapp-api-audit/`:

- `panel-modules-before.json`: consultas iniciales.
- `panel-modules-after.json`: 62 consultas posteriores, estado HTTP, duración y estructura de respuesta sin contenido sensible.
- `panel-audit-ltv.json`: existencia de relaciones y error PostgreSQL de LTV.
- `panel-audit-schema.json`: estructura relevante y estado de reglas.
- `panel-audit-dashboard-plan.json`: diagnóstico de la consulta previa del Dashboard.
- `panel-audit-release-manifest.json`: archivos y hashes del cambio publicado.
- `panel-audit-watch-status.json`: confirmación de despliegue `SUCCESS`.

Resultados de pruebas: `/private/tmp/panel-audit-all-pg.json`, `/private/tmp/panel-audit-all-pg.log`, `/private/tmp/panel-audit-production-preflight.log`, `/private/tmp/panel-audit-priority-pg.log`, `/private/tmp/panel-audit-connectors.json`, `/private/tmp/panel-audit-connectors.log` y `/private/tmp/panel-audit-build.log`. Son artefactos locales y pueden caducar con la limpieza del directorio temporal.

## Criterio para cerrar los pendientes

Cerrar cada incidencia requiere una prueba específica: distribución y recálculo LTV con contrato correcto; mensaje entrante autorizado que ejecute una regla Cloud exactamente una vez; sincronización de cada proveedor con estado y cobertura correctos; y contadores/fechas de Estadísticas consistentes con el comportamiento definido. Las pruebas de lectura realizadas aquí no reemplazan esas verificaciones.
