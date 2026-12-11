# Cierre de pendientes y auditoría final del panel

Actualización de importaciones del 01/10 por la mañana: ver
[Argenbet y Ganamos diarios](ganamos-argenbet-daily-2026-10-01.md). Ese informe
actualiza la cobertura de Argenbet y documenta los fallos actuales de acceso
desde Railway; los resultados de abajo conservan la fecha original de auditoría.

Verificación final: **01/10/2026 00:00:21 ART**. Publicación confirmada y auditoría ejecutada. Quedan dependencias identificadas de Ganamos, Argenbet y configuración de IA; no se certifica funcionamiento absoluto de todos los servicios externos.

## Correcciones

- LTV: migración aditiva 133 restaura `player_ltv`, `mv_player_ltv`, índices y función. Contrato JSONB corregido; percentiles independientes por plataforma/agente incluso al recalcular un jugador. Errores visibles con reintento. Validación de parámetros y recálculo reservado a administración.
- Automatizaciones: recepción Cloud integrada; respuesta por la misma línea, con controles de baja, ventana de 24 horas, habilitación y límite de envío. Migración 134 agrega recibos únicos y trabajos persistentes para ejecutar todos los pasos con demora. Reentregas no duplican respuestas; un resultado ambiguo no se reenvía automáticamente. Reglas y creador se comprueban nuevamente antes de cada paso. Derivación a operador detiene respuestas automáticas.
- Procesamiento diferido: `AUTOMATION_SCHEDULER_ENABLED=true`; independiente de la habilitación de campañas. Las dos reglas existentes siguen desactivadas.
- Estadísticas: resultados de campañas coherentes con su estado por destinatario; intentos fallidos sustituidos por reintentos, leídos incluidos en entregados. Resumen incluye mensajes manuales Cloud sin duplicar su espejo. Días de Argentina en filtros, series y CSV. Exportación conserva filtros y comunica errores; escape de celdas evita fórmulas inesperadas.
- Permisos: estadísticas usa su sector; reportes usa Campañas y estadísticas de reportes se limitan al propietario. Calendario comprueba permisos actuales, autoría y datos; eliminación administrativa y controles visuales coherentes.
- Asistente de Estadísticas: retirado el ejecutor de SQL arbitrario generado por IA. Se reemplaza por herramientas de consultas fijas, métricas agregadas y alcance del usuario. Acceso a resumen de casino exige además permiso de Dashboard. Validación de conversaciones, límite de iteraciones y errores controlados. Importes de casino en ARS, corregida la instrucción previa que los dividía por 100. No se envían nombres de jugadores, teléfonos ni nombres libres de campañas como resultados de herramientas.
- Calendario: fecha inicial y agrupación de tareas en hora argentina; evita el cambio de mes entre servidor y navegador y el error de hidratación. Navegar por días o seleccionar otra fecha actualiza el mes consultado; la consulta incluye las seis semanas visibles.
- Reportes (interfaz): paginación de 50 registros, fecha DD/MM/AAAA, fecha argentina al crear y exportar, y errores visibles de resumen, edición, eliminación y exportación. Se corrige el 500 del resumen usando TEXT para `operador_id`, según la migración real, manteniendo el filtro de propietario.
- Selectores: muestran etiquetas legibles desde el primer render, en lugar de valores internos.
- Dashboard: agregación histórica de fechas reducida antes de combinar resultados. Comparación de solo lectura: mismos valores; referencia 5296 → 3325 ms, sin prometer un máximo bajo carga.
- Monitoreo: se distingue la pausa del importador anterior del proceso diario exacto de Zeus/Bet30. Líneas identifica la bandeja nativa disponible cuando Chatwoot no está conectado.

## Publicación

- Base confirmada: `a111bf17-febd-4904-8ea3-579c2f40434c`.
- Candidato aislado: `/private/tmp/panel-completion-20260930`; no se publicó todo el workspace.
- Publicaciones intermedias: `adfb0cff-2f82-4cfc-8722-3b6493350e16` (correcciones principales), `8a160a93-c040-49ec-8ff8-fea4b0010850` (resumen de Reportes), `8868c438-47aa-4498-976a-126a3f9fdfc3` (UI de Reportes/Calendario).
- **Despliegue final: `090ab8af-d0f3-470a-b9f1-1738b59b596a`, `SUCCESS` confirmado el 30/09 a las 23:58:30 ART.**
- 49 archivos; manifiesto SHA-256: `.local-tools/whatsapp-api-audit/panel-completion-release-manifest.json`.
- Migraciones 133 y 134 ensayadas con ROLLBACK y luego aplicadas. Se verificó que `anon` y `authenticated` no pueden leer el almacenamiento ni ejecutar la función de recálculo; función SECURITY INVOKER y tablas con RLS. Se conservan accesos del backend.

## Pruebas ejecutadas

- Frontend: 1653 aprobadas, 0 fallidas, 7 condicionadas a producción.
- Las 7 consultas/comparaciones de producción de solo lectura: aprobadas por separado.
- Conectores e importación del paquete desplegado: 426 aprobadas, 0 fallidas, con red simulada y PostgreSQL local cuando corresponde. Este paquete contiene Zeus/Bet30; no certifica la implementación local de Ganamos/Argenbet ni sus sesiones reales.
- Proceso diario exacto: 9 comprobaciones de Node aprobadas, incluida integración SQL local. No se redeployó el worker.
- Total: 2095 comprobaciones aprobadas; no representan 2095 envíos reales ni todas las combinaciones posibles.
- Build de producción de Next.js completado.
- **Comprobación final de producción: 66/66 respuestas esperadas**, incluidas lecturas de los 19 módulos, LTV poblado, Reportes mensual/semanal y rechazos controlados de parámetros inválidos. El 401 sin Bearer y el 410 del módulo retirado son resultados esperados.
- Recorrido visual: módulos del menú cargan; verificación específica de resultados de Campañas/Estadísticas, Dashboard cargado, búsqueda de Contactos, hilo Pruebawn1 en Conversaciones, líneas, automatizaciones pausadas e historial, LTV, Monitoreo y permisos/control de calendario. Reportes confirma 50 + 50 + 10 registros; Calendario conserva el mes argentino durante la hidratación, sin un nuevo error React 418.
- Nuevas pruebas de PostgreSQL real local: LTV y bloqueo del job; deduplicación concurrente y pasos diferidos Cloud con proveedor simulado; bajas, handoff y fallos ambiguos; métricas, propiedad, CSV y límites de día. Pruebas del asistente impiden SQL libre y acceso a herramientas fuera de permisos.
- Una primera ejecución del preflight agotó el límite de 10 segundos del resumen histórico; los siguientes dos casos fallaron por la transacción abortada. Se comprobó el resultado en una nueva ejecución y se optimizó la agregación; el preflight final completo pasó. No se ocultó el primer fallo ni se aumentó el límite del producto.

## Dependencias externas y límites

**Zeus y Bet30:** el servicio diario separado `casino-daily-sync` está habilitado, programado a las 04:00 ART. Últimas corridas del 30/09 exitosas, seis agentes de cada plataforma, segmentación exitosa y cobertura hasta el 29/09. La pausa del importador antiguo es intencional; no debe levantarse para resolver el indicador de Monitoreo.

**Ganamos:** comprobación actual con las seis credenciales del servicio: login válido, pero historial HTTP 200 con `text/html`, no JSON. El endpoint coincide con el JavaScript público actual `main.eb10ea5b.chunk.js`. Esto no demuestra importación correcta. La comprobación adicional del conector verifica la identidad de sesión y confirma una página HTML de verificación del proveedor en el historial. Sigue sin cobertura nueva y requiere completar/resolver ese control por un medio oficial; no se simuló éxito ni se insertaron datos parciales.

**Argenbet:** los tres agentes responden con JSON al consultar una página de historial desde la Mac. La cobertura de producción sigue en 22/09 y no hay un proceso diario Argenbet habilitado dentro del worker exacto Zeus/Bet30. No se certificó conectividad actual desde Railway: SSH no tiene claves configuradas. El intento remoto no alcanzó al proveedor y no es un rechazo nuevo de Argenbet. No se reactivó el importador anterior, que tiene restricciones de precisión e identidad.

**IA Analytics:** `ANTHROPIC_API_KEY` no está configurada en producción. La ruta devuelve un 503 explicativo y las pruebas validan permisos y herramientas seguras, pero la función requiere configurar la cuenta del proveedor para responder. Se consultó la preferencia al usuario sin pedir claves por chat.

**Histórico de casino:** permanecen 982 movimientos sin plataforma certificada. No se inventaron asociaciones para eliminarlos del monitoreo.

**Chatwoot:** integración opcional sin configuración. Se mantiene la bandeja propia; no se creó una instancia ni se cambiaron credenciales.

No se enviaron mensajes WhatsApp, no se reanudaron campañas ni se activaron reglas como parte de la auditoría. Las respuestas automáticas requieren una prueba real controlada antes de considerarlas verificadas de extremo a extremo. Tampoco se hicieron cobros, altas de plantillas en Meta ni solicitudes reales al proveedor de IA. No es una certificación exhaustiva de seguridad, carga, dispositivos ni disponibilidad futura de terceros.

## Evidencia sin secretos

En `.local-tools/whatsapp-api-audit/`: `completion-final-state.json` (LTV, prioridades, configuración de IA, reglas y trabajos), `completion-ganamos-connector-probe.json`, `panel-completion-modules-report-fixed.json` (62/62), `completion-preflight.json`, `completion-worker-preflight.json`, `completion-casino-state.json`, `completion-provider-probe.json`, `completion-provider-remote.json`, `completion-migrations-rollback_preview.json`, `completion-migrations-apply.json`, `panel-completion-release-manifest.json`, `panel-completion-upload.json`.

En `/private/tmp/`: `panel-completion-tests.json`, `panel-completion-full-final.log`, `panel-completion-connectors.json`, `panel-completion-connectors.log`, `panel-completion-production-final.log`, `panel-completion-build-final.log`, `panel-completion-daily-tests.log`, `panel-completion-calendar-final.log`. Estos artefactos temporales pueden caducar.

## Cálculos verificados en producción

- LTV ejecutado desde Ajustes → LTV a las 23:33 ART del 30/09: **57.858 jugadores**, 3.037 ms de cálculo. La vista materializada contiene esas 57.858 filas; job finalizado y resultado exitoso confirmado en otra conexión.
- Prioridades ejecutado después del LTV a las 23:47 ART: **225.347 contactos procesados, 5.639 elegibles, 219.708 omitidos, 127.861 ms**. Se verificó el mensaje de éxito en la pantalla y el job sin ejecución activa. La diferencia respecto de los 1.096 elegibles anteriores corresponde a la nueva corrida con LTV disponible; no se enviaron mensajes ni se marcaron contactos como difundidos.
- Las dos reglas de automatización siguen desactivadas y la cola de trabajos de automatización está vacía.

## Hallazgos de la comprobación posterior

La primera publicación respondió correctamente 61/62 consultas: el resumen de Reportes falló por comparar `TEXT` con `UUID`. Se añadió una prueba contra la migración real y se corrigió; la segunda comprobación dio 62/62. El recorrido visual posterior descubrió fechas de Calendario distintas entre UTC/Argentina y falta de paginación en Reportes. Se corrigieron con pruebas de servidor/navegador, cruce de mes y segunda página. No se ocultan esos fallos iniciales en los totales finales.

## Verificación de WhatsApp con Meta

Se ejecutó `solbatt-ready-3330.cjs` **sin `--apply`**, obteniendo el token real cifrado de la línea nueva en memoria. Las consultas a Meta confirman token válido, permisos `whatsapp_business_management` y `whatsapp_business_messaging`, número verificado y `CONNECTED` en Cloud API, pertenencia a WABA `1124300660047709` y plantilla `campa_prueba` en `es_AR` aprobada. Salud de mensajería: `AVAILABLE` para teléfono, WABA, Business y App. Las llamadas SIP no están habilitadas y no se evaluaron como requisito del envío de mensajes. No se hizo ningún POST de envío, registro o configuración en Meta. Esto comprueba disponibilidad/configuración, no una nueva entrega real.

Evidencia final adicional: `.local-tools/whatsapp-api-audit/panel-completion-final-summary.json`, `panel-completion-final-release-status.json`, `panel-completion-modules-final.json`, `panel-completion-meta-readonly.json`.

Comprobación adicional del despliegue final a las **00:00:46 ART del 01/10**: recarga de Calendario después de medianoche. Servidor y navegador muestran Octubre 2026 desde el inicio; sin nuevos errores de consola. Se cerró la pestaña temporal de auditoría.
