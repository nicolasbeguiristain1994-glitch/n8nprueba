# Auditoría de Prioridades: Coto58z2 — 14 de octubre de 2026

## Dictamen

La ejecución de Prioridades funciona y su aritmética es consistente, pero su clasificación no representa el nivel monetario que presenta Contactos. Un ranking relativo por agente/plataforma reemplaza el nivel comercial y se consume aunque esté desactualizado. Coto58z2 es un caso confirmado de ambos problemas.

Auditoría de solo lectura: consultas a producción con `BEGIN READ ONLY`, límites de 15–20 segundos por sentencia, inspección del código publicado y reproducción local de funciones puras. No se ejecutaron recálculos, campañas, migraciones, cambios de reglas ni despliegues.

## Versión y alcance

- `/release.json` productivo: commit `a24038c54789fefeb42e4fe03c8018484b57d98e`, validado el 14/10/2026.
- Se extrajeron los archivos relevantes de ese commit; el checkout principal contiene modificaciones ajenas y no se usó como prueba de lo publicado.
- PostgreSQL productivo identificado mediante la configuración del servicio del panel. Consultas directas y mediante el conector Supabase.
- Contraste con las capturas aportadas y el ledger importado. No se realizó una nueva extracción independiente del panel Zeus ni una conciliación exhaustiva de todas las cuentas.
- Horas humanas de este informe: Argentina, UTC−3.

## Caso Coto58z2

Una sola cuenta vinculada: Zeus, agente Betcoin. Tanto `contacts.segment` como `casino_players.seg_monto` indican `bajo`. No existe una clasificación manual para este contacto.

| Mes registrado | Cargas | Importe de cargas | Retiros |
|---|---:|---:|---:|
| Mayo 2026 | 8 | $85.000 | $0 |
| Junio 2026 | 5 | $32.000 | $0 |
| Julio 2026 | 6 | $40.000 | $23.000 |
| Agosto 2026 | 2 | $11.500 | $0 |
| Septiembre 2026 | 1 | $3.000 | $0 |
| Total registrado | 22 | $171.500 | $23.000 |

Julio en adelante suma 9 cargas por $54.500 y un retiro de $23.000; coincide con los totales y movimientos de la captura. El historial anterior a julio explica la diferencia con el total del CRM.

El perfil actualizado el 14/10 registra 5 meses con depósitos y promedio mensual de $34.300. Últimos 30 días: una carga, $3.000. Últimos 90 días: cinco cargas, $31.500. Último depósito: 30/09, 14 días antes del cálculo. El perfil está marcado como observado, no estimado ni parcial; esta marca no certifica historia previa a la disponible en el sistema.

Los umbrales monetarios actuales son: Medio desde $100.000 por mes activo; VIP Bajo desde $500.000; VIP Medio desde $1.000.000; VIP Alto desde $1.500.000; Super VIP desde $3.200.000. Con esos criterios, Coto58z2 corresponde a **Bajo**.

## Hallazgos

### P1 — Un ranking relativo reemplaza el nivel monetario

`scoring.ts:142` elige `ltvTier` antes que el segmento de Contactos. `prioritization-rules.ts` hace lo mismo para decidir elegibilidad y frecuencia de recontacto. No es solo una etiqueta visual.

La función productiva `refresh_player_ltv` calcula `total_cargas - total_retiros`, ordena las cuentas dentro de cada combinación de plataforma y agente y asigna categorías por percentil. A partir de P90 asigna `super_vip` y 60 puntos, sin exigir importe mínimo, depósitos recientes ni frecuencia mínima. Desde P40 ya asigna `vip`.

Esta medida describe un ranking histórico de depósitos menos retiros. No calcula por sí sola valor futuro esperado ni una rentabilidad neta auditada. Reutilizar los mismos nombres que el nivel monetario impide distinguir qué significa “Super VIP”.

En los 5.714 contactos elegibles de la última corrida:

- 5.501 tienen un nivel de Prioridades distinto del almacenado en Contactos.
- 1.438 aparecen como Super VIP en Prioridades: 854 son Bajo, 436 Medio, 102 VIP Bajo, 26 VIP Medio, 15 VIP Alto y solo 5 Super VIP en Contactos.
- 45 contactos Bajo aparecen como Super VIP con menos de 30 días de inactividad; Coto58z2 está entre ellos. Bajo tiene una ventana de elegibilidad de 30–45 días, mientras Super VIP tiene 7–180 días.

Estos conteos miden desacuerdo entre criterios; no equivalen a una certificación individual de error en cada cuenta. Los elegibles son el universo global del cálculo, no necesariamente la lista visible para cada operador después de permisos y filtros.

### P1 — Prioridades reutiliza un LTV del 30/09

Las 57.858 filas de `player_ltv` tienen la misma fecha: 30/09/2026 23:33:49 ART. El job `ltv_recompute` confirma esa última ejecución. Prioridades sí terminó correctamente el 14/10 a las 04:15:07 ART.

El repositorio lee `ltv_score` y `tier_ltv` sin validar antigüedad. El flujo diario publicado termina la segmentación y llama al recálculo de Prioridades; no incluye un refresco LTV entre ambos pasos. No se verificó la configuración desplegada de cada scheduler independiente, pero los timestamps productivos prueban que el LTV no se renovó.

Para Coto58z2, el LTV guardado contiene neto $145.500 y percentil 90,37. Con los datos actuales y la misma fórmula SQL, el neto es $148.500 y el percentil **53,86**. Su nivel relativo sería `vip`, no `super_vip`. El percentil depende también de las otras cuentas y su distribución; el cambio no se explica solo por los $3.000 adicionales de esta cuenta.

Simulación SELECT, sin persistir:

- 2.491 de las 57.858 cuentas con LTV cambiarían de categoría al actualizarlo.
- Entre los 5.653 contactos elegibles con LTV vinculable, 325 cambiarían de categoría relativa y 34 dejarían de ser Super VIP.
- 629 jugadores actuales carecen de fila LTV; 5.847 filas existentes tienen depósitos menos retiros distintos del dato actual del jugador.

La simulación compara niveles relativos con los mismos agregados de jugadores. No certifica esos agregados contra cada fuente externa ni recalcula la audiencia final con todos sus filtros.

### P2 — Información insuficiente para interpretar la clasificación

La pantalla muestra Nivel, LTV e inactividad, pero no la fecha del LTV, el percentil, la población comparada, los importes que lo sustentan ni que este nivel reemplaza al de Contactos. La fecha reciente del recálculo de Prioridades no demuestra que todas sus entradas sean recientes.

3.887 de los 5.714 elegibles tienen un perfil monetario marcado como estimado y 7 como parcial. Coto58z2 no pertenece a esos grupos. Conviene mostrar esa calidad en Prioridades y no presentar un ranking sin contexto como evidencia de alto valor absoluto.

### P2 — La inactividad también puede usar retiros

El repositorio agrupa `tipo IN ('carga','retiro')` para obtener el último movimiento y lo combina con `last_deposit_at`. Hay 38 elegibles cuya inactividad calculada es menor que la que resulta de la fecha de depósito del contacto. La lógica permite que un retiro reciente reinicie el contador; las 38 cuentas no se conciliaron individualmente. No afecta la explicación del caso Coto58z2.

Si el objetivo es detectar falta de depósitos, debe usarse exclusivamente la fecha de depósito real. Si se desea detectar falta de cualquier movimiento, debe nombrarse así y mostrarse separadamente.

## Lo que funciona en las comprobaciones realizadas

- Última ejecución exitosa: 226.501 contactos procesados, 5.714 elegibles, duración 143 segundos; lock liberado. Las cinco corridas recientes inspeccionadas terminaron con éxito.
- Cero scores fuera de rango o inconsistentes con valor + urgencia entre elegibles; cero filas fuera de la corrida completa vigente.
- Cero elegibles eliminados, de estado inválido, con exclusión/consentimiento negativo o en blacklist al momento de la consulta.
- El contacto y sus movimientos se vinculan a una sola cuenta Zeus/Betcoin; no se encontró mezcla con otra cuenta para explicar su nivel.

Reproducción local con las funciones del commit publicado y la configuración productiva, nueve aserciones aprobadas:

| Escenario para Coto58z2 | Nivel usado | Elegible | Score efectivo |
|---|---|---|---:|
| LTV guardado | Super VIP | Sí | 98 = 60 + 38 |
| Misma fórmula LTV con datos actuales | VIP relativo | Sí | 78 = 40 + 38 |
| Nivel monetario de Contactos, sin reemplazo LTV | Bajo | No: 14 días es menor que 30 | 0 |

El último escenario es una simulación de la corrección recomendada, no un cambio aplicado. Actualizar únicamente el LTV bajaría su puntaje, pero conservaría la confusión entre nivel comercial y ranking relativo.

## Recomendaciones por orden

1. **Unificar el nivel comercial.** Usar el nivel monetario canónico de Contactos para la etiqueta, las ventanas y el cooldown. Mantener el percentil como un campo separado, por ejemplo “ranking dentro de Betcoin/Zeus”, y decidir explícitamente cuánto influye en el orden.
2. **Corregir la dependencia de actualización.** Si el LTV sigue participando, ejecutar sincronización → segmentación → LTV → Prioridades. Validar cobertura y fecha antes de publicar el resultado; ante LTV vencido, mostrarlo y usar un fallback explícito al nivel monetario.
3. **Definir valor reciente además del histórico.** Exponer depósitos reales de 30/90 días, frecuencia y meses observados; acordar si el nivel refleja promedio por mes activo o una ventana calendario fija. No cambiar silenciosamente la métrica ni proponer importes arbitrarios sin simular la distribución.
4. **Hacer explicable cada fila.** Mostrar nivel comercial, ranking relativo, montos, fechas de depósito/cálculo y calidad del historial. Ofrecer un desglose del score. Definir depósito y movimiento por separado.
5. **Simular antes de aplicar.** Medir cambios de nivel, elegibilidad y orden para toda la base y agregar regresiones para Coto58z2, LTV vencido, historial parcial y retiro sin carga reciente. Los límites monetarios actualmente guardados ya coinciden con Contactos; aumentarlos por sí solos no soluciona la precedencia del LTV.

## Evidencia local

Directorio: `.local-tools/priorities-coto-audit-20261014/`.

- `inspect.json`: esquema, configuración, jobs, corridas y versión publicada.
- `deep-audit.json`: caso, función LTV productiva y agregados de control.
- `followup-evidence.json`: conciliación mensual, percentil actual, umbrales y cobertura.
- `simulation-evidence.json`: cambios de categoría al simular el LTV actual.
- `reproduction.json` y `reproduce.cjs`: reproducción y aserciones locales.
- `published/`: fuentes relevantes extraídas del commit publicado.

Dos consultas auxiliares iniciales fallaron por sintaxis de un alias y por una tabla de historial LTV inexistente. La conciliación mensual se volvió a ejecutar correctamente; el estado de LTV se obtuvo de `system_jobs` y `player_ltv`. No se interpretaron las consultas fallidas como evidencia de ausencia de datos.
