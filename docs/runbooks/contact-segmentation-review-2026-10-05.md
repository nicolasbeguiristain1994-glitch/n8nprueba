# Revisión de la segmentación de Contactos — 5 de octubre de 2026

Revisión de código publicado y consultas agregadas de producción entre las 16:09 y 16:12, hora Argentina. No se modificaron contactos, reglas, campañas ni despliegues.

## Alcance y evidencia

- Despliegue vigente verificado: `889c2624-8bdc-4c93-adc6-c138aa03f240`, SUCCESS.
- Commit publicado, también confirmado por `/release.json`: `f56b11509f2ba21d271a171210e5b4231c2ebc45`.
- Se comprobó que ocho archivos relevantes del snapshot local coinciden byte a byte con ese commit. El checkout principal contiene versiones distintas; los hallazgos se basan en el snapshot publicado.
- Consultas de producción mediante transacciones `READ ONLY`, límite de 18 segundos por sentencia, resultados agregados sin teléfonos ni nombres.
- Evidencias temporales: `/tmp/contact-segmentation-review-20261005.json` y `/tmp/contact-segmentation-followup-20261005.json`. La primera consulta de cobertura usó un nombre de columna incorrecto; se corrigió tras leer el esquema y la consulta final terminó correctamente.
- No se recalculó toda la segmentación ni se conciliaron todas las cuentas con fuentes externas. Las diferencias entre motores se identifican en código; no se afirma que todos los contactos tengan un nivel incorrecto.

## Cómo funciona actualmente

El módulo combina nivel monetario, actividad, antigüedad y filtros operativos: plataforma, agente, línea, juego, etiquetas, listas y movimientos. Los valores elegidos dentro de nivel/actividad/antigüedad se combinan como alternativas; entre dimensiones se exige que se cumplan todas las condiciones.

El motor consolida las cuentas vinculadas de una persona. Suma depósitos y divide por meses distintos con depósitos, contando una sola vez un mes compartido por varias cuentas. Cuando no hay movimientos detallados, puede usar información histórica y estimar el período. Esa estimación se detecta internamente, pero no aparece en la ficha del contacto.

| Nivel | Promedio por mes activo |
|---|---:|
| Bajo | Menos de $100.000 |
| Medio | Desde $100.000 hasta menos de $500.000 |
| VIP Bajo | Desde $500.000 hasta menos de $1.000.000 |
| VIP Medio | Desde $1.000.000 hasta menos de $1.500.000 |
| VIP Alto | Desde $1.500.000 hasta menos de $3.200.000 |
| Super VIP | Desde $3.200.000 |

La actividad se calcula primero por recencia del depósito: 31–60 días, `en_riesgo`; 61–180, `inactivo`; más de 180, `perdido`. Entre los restantes, primera carga hasta 30 días implica `nuevo`; después se aplica frecuencia semanal promedio desde la primera carga: al menos 3, `frecuente`; al menos 1, `regular`; menos de 1, `ocasional`.

La antigüedad parte de la primera carga conocida: cortes de 30, 90, 150 y 270 días. El nombre `leal` describe antigüedad, no demuestra continuidad de uso. El indicador `valor_riesgo` cruza nivel con inactividad; no es una probabilidad de abandono calibrada.

El filtro de movimientos considera cargas y retiros. El filtro «Sin movimiento» usa ausencia de fecha de depósito o más de 12 meses desde ella. Son definiciones diferentes. Además, seleccionar una plataforma restringe los contactos que pertenecen a ella, pero su nivel y actividad siguen siendo globales, consolidados entre cuentas.

## Estado observado

| Comprobación | Resultado |
|---|---:|
| Contactos no eliminados | 225.328 |
| Con uno de los seis niveles calculados | 24.892 (11,05%) |
| Sin actividad ni fecha de último depósito identificadas en Contactos | 200.436 (88,95%) |
| Sin ningún nivel | 199.477 |
| Niveles heredados fuera de la escala actual | 958 `casual` y 1 `regular` |
| Contactos con varias plataformas | 7.297 |
| Contactos con exactamente un depósito registrado | 4.650 |
| Etiquetas exclusivas duplicadas | 0 |
| Actividad incompatible con la recencia del depósito registrado | 6 |
| Actividad con más de dos días sin actualizar | 179, todos vinculados a Ganamos |
| `opt_in_marketing` activado | 225.328 |

«Sin actividad identificada» no significa que esas personas nunca depositaron ni que estén inactivas. Puede faltar historia, un vínculo de cuenta válido o información suficiente. Tener un objeto en `casino_accounts` tampoco demuestra que se haya encontrado una cuenta con datos financieros utilizables.

Los seis desacuerdos de actividad son: dos `nuevo`, dos `ocasional` y un `regular` que por la fecha registrada corresponden a `en_riesgo`; un `en_riesgo` que corresponde a `inactivo`. La referencia de esta comprobación es la fecha almacenada en Contactos, no una certificación de la actividad real del usuario fuera del CRM.

La mayoría de las etiquetas se recalcularon el 5 de octubre. Las 179 anteriores son del 2 de octubre. La proyección financiera tiene últimos depósitos del 4 de octubre para Zeus, Bet30 y Argenbet, y del 1 de octubre para Ganamos. Esto describe la información registrada, sin certificar cobertura completa por agente. El panel conserva la configuración `CASINO_SEGMENTATION_PRESERVE_ACTIVITY_PLATFORMS=ganamos,argenbet`; los procesos diarios pueden tener configuraciones diferentes.

## Recomendaciones priorizadas

### 1. Alinear las reglas y la fuente de los niveles

Contactos usa umbrales fijos en el motor. Ajustes mantiene otra configuración consumida por Prioridades: Super VIP figura desde $10.000, VIP desde $3.000 y Medio desde $500; en Contactos son $3.200.000, $500.000 y $100.000 por mes activo, respectivamente. VIP Medio y VIP Alto sí comparten el importe nominal.

Esto no demuestra que hoy se estén asignando niveles por esos importes pequeños: `total_deposit_amount` está vacío en todos los contactos y Prioridades tiene otras fuentes/fallbacks, incluido LTV. Sí demuestra que editar «Segmentación» en Ajustes no redefine el cálculo de Contactos.

Definir expresamente la métrica y su período; después centralizar los umbrales o separar y nombrar claramente las configuraciones cuando tengan objetivos distintos. Mostrar una simulación de cuántos contactos cambiarían antes de aplicar una regla nueva.

El dashboard separa bonos identificados de depósitos de dinero mediante su proyección financiera. El motor de Contactos suma movimientos `tipo='carga'` sin esa exclusión. Unificar la definición del depósito real y la fecha de operación; conservar la diferencia legítima entre cuenta del dashboard y persona consolidada de Contactos. No esperar igualdad directa entre sus conteos.

### 2. Mostrar calidad, cobertura y explicación de cada clasificación

Agregar estados explícitos: «sin cuenta vinculada», «sin historial suficiente», «historial parcial», «valor estimado» y «datos actualizados hasta…». Hoy esos casos pueden verse simplemente vacíos y mezclarse en «Sin movimiento».

En la ficha, explicar: cuentas utilizadas, monto y período, último depósito, fecha del cálculo y regla aplicada. Revisar la actualización de Ganamos y la preservación de etiquetas antes de usar esos segmentos como información vigente. Evitar reemplazar desconocidos por «Bajo» o «Perdido».

Criterio de aceptación: cada persona tiene una clasificación explicable o un motivo visible por el que no puede calcularse; los seis desacuerdos quedan conciliados con datos actualizados.

### 3. Diferenciar listas estáticas, vistas y segmentos dinámicos

Las listas actuales guardan miembros al crearse. Las vistas guardadas recuperan filtros y columnas, pero se almacenan en el navegador del usuario. No equivalen a una audiencia compartida que se actualiza antes de cada campaña.

Mantener las listas estáticas para selecciones puntuales y agregar segmentos dinámicos con reglas persistidas, compartibles según permisos. Permitir guardar todos los filtros actuales, volver a resolverlos al preparar una campaña y mostrar quién entra o sale respecto de la selección anterior. Fijar una copia de la audiencia al iniciar cada ejecución para que sus métricas sean reproducibles.

Criterio de aceptación: un contacto que deja de cumplir la regla sale de la siguiente ejecución, sin alterar el historial de campañas anteriores.

### 4. Separar valor histórico, actividad reciente y plataforma

El promedio por meses activos es útil para describir la historia, pero omite meses sin depósitos. Una sola carga de $3.200.000 en un mes puede mantener un nivel histórico Super VIP mucho tiempo después. La frecuencia semanal calculada desde el primer depósito también puede ocultar cambios recientes.

Conservar ese valor histórico y agregar medidas explícitas de los últimos 30/90 días, indicando su cobertura. Separar «días desde último depósito», «días desde último movimiento» y «primera carga conocida». Si se filtra por plataforma, permitir elegir «perfil global» o «perfil en esta plataforma».

Renombrar «Sin movimiento» con su definición exacta y separar ausencia de información de 12 meses sin depósitos. Evitar presentar `leal` o `riesgo crítico` como inferencias más fuertes que sus reglas reales.

### 5. Mostrar la audiencia realmente contactable antes de guardar o enviar

Campañas ya comprueba consentimiento registrado, blacklist y frecuencia. Contactos podría mostrar el desglose previo: coinciden con reglas, elegibles ahora y excluidos por motivo, con revalidación al enviar.

El alta manual y la importación asignan `opt_in_marketing=true` por defecto. Que todos los contactos tengan ese booleano activo no prueba que todos tengan consentimiento documentado. Guardar origen, fecha y alcance del consentimiento y un estado «desconocido» cuando no haya respaldo. Las bajas deben tener prioridad sobre cualquier nivel comercial. La [política oficial de mensajes de WhatsApp](https://business.whatsapp.com/policy) exige consentimiento y respeto de solicitudes de baja; la elegibilidad del canal requiere además sus propias reglas.

### 6. Separar la edición manual del nivel calculado

Actualmente se puede editar `contacts.segment`, y el recálculo automático vuelve a escribirlo. Agregar una excepción manual explícita con motivo, autor y vencimiento, o reservar el nivel para cálculo y usar una etiqueta distinta para la decisión operativa. Mostrar cuándo se está aplicando la excepción.

También migrar los valores heredados `casual`/`regular` mediante reglas verificadas, sin convertirlos automáticamente en Bajo cuando falta historia.

## Orden propuesto

Primero: definición común de depósitos y umbrales, estado «sin datos», cobertura visible y conciliación de etiquetas. Después: segmentos dinámicos y elegibilidad previa. Finalmente: medidas recientes, perfiles por plataforma y evaluación de utilidad de cada segmento con respuestas, bajas y resultados medidos, sin atribuir causalidad sólo por coincidencia temporal.

Ya existen piezas que conviene conservar: filtros unificados para listado/selección/exportación, tratamiento de vínculos ambiguos, consolidación de meses compartidos, alcance por permisos, selección masiva que rechaza cortes silenciosos y ausencia actual de etiquetas exclusivas duplicadas. No se recomienda rehacer todo el módulo.

## Referencias de código del snapshot publicado

- Motor: [casino-segmentation.js](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/lib/casino-segmentation.js:6).
- Filtros y semántica de plataforma: [contact-filters.ts](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/lib/contact-filters.ts:14).
- Movimientos: [contact-movement-query.ts](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/lib/contact-movement-query.ts:5).
- Listas estáticas: [API de listas](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/app/api/lists/route.ts:82).
- Vistas locales: [SavedContactViews.tsx](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/components/contacts/SavedContactViews.tsx:31).
- Alta y consentimiento predeterminado: [API de contactos](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/app/api/contacts/route.ts:111) y [API de importación](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/app/api/contacts/import/route.ts:111).
- Nivel manual: [actualización del contacto](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/frontend/app/api/contacts/[id]/route.ts:35).
- Definición financiera del dashboard: [migración 139](/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/ci-backup-release-f56b115/db/migrations/139_dashboard_account_history.sql:39).
