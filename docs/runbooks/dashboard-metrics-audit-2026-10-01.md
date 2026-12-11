# Auditoría de métricas del dashboard — 1 de octubre de 2026

**Actualización, 19:29:** las diferencias de clasificación histórica descritas en esta auditoría quedaron corregidas y verificadas en producción. La conciliación de 65.660 cuentas dio cero diferencias. Ver [corrección y resultados finales](dashboard-classification-fix-2026-10-01.md). El contenido siguiente conserva los hallazgos de la auditoría inicial y sus límites de cobertura de fuentes externas.

## Resultado

Los importes financieros y los gráficos concilian con los movimientos registrados. No corresponde declarar correcto todo el dashboard: la clasificación histórica de cuentas de Zeus y Bet30 presenta diferencias que afectan primeros depósitos, niveles de gasto y riesgo.

Se publicaron y comprobaron en producción las correcciones de WhatsApp, alcance de CRM y presentación de fechas disponibles. La reconstrucción de clasificaciones históricas requiere una intervención separada sobre su modelo de lectura, con validación de integridad y rendimiento.

## Alcance comprobado

Se auditó la fuente exacta del deployment `cdd69319-c647-476b-aaf9-b4cb5592a832`, no todo el árbol local. La conciliación usa consultas independientes, transacciones de solo lectura y pruebas locales con rollback.

Períodos de las comprobaciones financieras:

- Consolidado, 25/09–01/10 inclusive.
- Consolidado, septiembre completo.
- Consolidado, agente royal, agosto completo.
- Consolidado, 01/10, sin movimientos cargados.
- Cada una de las cuatro plataformas por separado, 25/09–01/10.

Se verificaron 859 controles de respuestas y valores. La consulta adicional global de primeros depósitos alcanzó el límite de tiempo; se reemplazó por conciliaciones separadas de plataformas y agentes. No se cuenta esa consulta cancelada como una validación exitosa.

| Bloque | Resultado |
| --- | --- |
| Depósitos, retiros, bonos, saldo y movimientos | Coinciden con el libro registrado; los bonos se separan del efectivo. |
| Total de las cuatro plataformas | Suma exclusivamente las filas de plataforma; conserva el formato monetario de cada proveedor. |
| Caja, filtros y totales de paginación | Coinciden con el resumen para plataforma, agente y período. |
| Depósitos por plataforma, hora, día del mes y día de semana | Cantidades, importes y porcentajes conciliados. Las fechas se interpretan en Argentina. |
| Cuentas con movimientos en el período | Coinciden con cuentas distintas por plataforma en los movimientos. |
| Rendimiento por agente: depósitos y retiros | Conciliados con el resumen financiero. |
| Primer depósito, VIP, riesgo y segmentos | No validados como clasificación completa del historial: hay diferencias en Zeus y Bet30. |
| WhatsApp | Se corrigieron fuente Cloud, estados de envío, duplicados, reintentos y períodos de las etiquetas. |
| Tareas y contactos de CRM | Se corrigieron alcance de usuario y exclusión de contactos eliminados; en producción no había tareas activas durante la revisión. |

Los controles de fechas, agentes, comparación de períodos, importes con centavos, datos faltantes y filtros persistidos incluyen las pruebas de interfaz existentes. La comprobación no certifica que los sistemas externos hayan entregado todas sus operaciones.

## Correcciones de esta publicación

WhatsApp mostraba 34 como enviados en 24 horas, incluyendo siete intentos fallidos. También omitía los registros exclusivos de Cloud y dividía las lecturas por intentos salientes, incluidos fallidos. La consulta ahora comparte la definición de resultados con Estadísticas, incorpora Cloud, evita duplicados por identificador de proveedor y conserva el último intento por destinatario de campaña.

Valores observados en la conciliación; cambian conforme llegan mensajes:

| Métrica | Antes | Corregida |
| --- | ---: | ---: |
| Enviados en 24 horas | 34 | 27 |
| Recibidos en 30 días | 0 | 13 |
| Fallidos en 30 días | 16 | 13 |
| Tasa de lectura sobre enviados | 32,6 % | 53,6 % |

La tarjeta indica expresamente las ventanas de 24 horas y 30 días. El refresco de estadísticas consulta resultados actuales en lugar de reutilizar la caché del servidor.

El resumen de contactos incluía ocho eliminados: 225.347 frente a 225.339 activos en la misma comprobación. Se aplican permisos de sector, visibilidad y agentes de Contactos. Las listas y contadores de tareas se limitan a asignaciones para operadores; los administradores conservan el alcance global.

Las tarjetas financieras avisan cuando la fecha elegida supera el último movimiento cargado. Las cuatro plataformas tenían movimientos hasta el 30/09: un cero del 01/10 significa ausencia de registros cargados para ese día, no una confirmación de ausencia de actividad en el proveedor.

## Diferencias históricas pendientes

La vista de producción `casino_segmentation_players` agrega solamente transacciones con `source_id IS NOT NULL` y completa otras cuentas con `casino_players`. Si una cuenta mezcla importaciones y sincronizaciones, puede tomar una porción de su historial. Además, su clasificación no separa los bonos antiguos guardados como cargas de la misma manera que el libro financiero del dashboard.

La migración 127 del árbol local contiene cambios para ampliar el universo de movimientos, pero no se aplicó como parte de esta auditoría: contiene otros cambios de identidad y debe revisarse de forma aislada. Consultar todo el historial sin optimización también excedió el límite de consulta durante la auditoría.

Comparación de las cuentas clasificadas con sus depósitos identificados, usando los umbrales de clasificación existentes:

| Diferencia | Zeus | Bet30 |
| --- | ---: | ---: |
| Fecha del primer depósito | 95 cuentas | 5 cuentas |
| Fecha del último depósito | 142 cuentas | 40 cuentas |
| Importe acumulado de depósitos | 692 cuentas | 66 cuentas |
| Cantidad de depósitos | 2.827 cuentas | 62 cuentas |
| Nivel de gasto | 22 cuentas | 0 cuentas |

Las categorías de diferencia pueden corresponder a las mismas cuentas; no se suman como personas distintas. No se publican nombres ni teléfonos de cuentas en este informe.

En Bet30, dentro de las cuentas ya clasificadas, cuatro categorías de actividad difieren. Los primeros depósitos de septiembre pasan de 689 a 691 al usar sus movimientos; el recuento VIP en riesgo pasa de 2 a 3. El conteo de primeros depósitos de los últimos siete días coincide en 90 para ese mismo conjunto.

También hay una diferencia de universo: Zeus tiene 8.699 perfiles clasificados frente a 40.967 cuentas con depósitos identificados; Bet30, 2.947 frente a 19.063. La etiqueta «Cuentas clasificadas» no representa todas las cuentas con movimientos. Las cifras de personas no pueden deducirse de sumar cuentas entre plataformas.

Argenbet y Ganamos no presentaron diferencias de fechas de depósitos, importes, cantidades ni nivel de gasto en las cuentas comprobadas. Argenbet tiene 2.185 perfiles, de los cuales 2.180 tienen depósitos; Ganamos, 3.194 y 3.190 respectivamente. Las cuentas restantes registran otros movimientos.

Para validar completamente VIP, riesgo, primeros depósitos y rendimiento por agente sobre todas las cuentas, debe reconciliarse el historial por `(plataforma, cuenta)`, excluir bonos de los depósitos, verificar operaciones repetidas entre fuentes y reconstruir la clasificación con fechas de Argentina. La implementación debe evitar recalcular millones de movimientos en cada carga del dashboard.

## Cobertura y límites de los datos

- Se observaron 2.760.455 movimientos con plataforma identificada y 982 movimientos sin plataforma. Los últimos se excluyen del consolidado sin asignarles una plataforma por inferencia.
- Los bonos complementarios de Bet30 llegan hasta el 31/08 en `casino_financial_source_records`. No se demuestra cobertura completa de bonos de septiembre.
- Ganamos no tiene detalle de bonos en esa fuente complementaria; el aviso existente sobre bonos pendientes sigue siendo relevante.
- El saldo financiero es depósitos más bonos registrados menos retiros. No representa ganancia.
- El universo auditado son los registros de producción. No se volvió a importar información ni se certificó integralmente cada panel externo.

## Validación y evidencia

- 181 pruebas unitarias y de interfaz; 17 pruebas con PostgreSQL local: correctas.
- Repetición de las 36 pruebas del resumen tras añadir el aviso de fecha: correcta; no se suma nuevamente al total anterior.
- Compilación completa Next.js 16.2.3 con Node 20, incluida TypeScript: correcta.
- Preflight de las consultas corregidas sobre producción, de solo lectura: correcto.
- Fuente de publicación aislada: `/private/tmp/dashboard-metrics-release-20261001`.
- Manifiesto, resultados, scripts y capturas: `.local-tools/dashboard-metrics-20261001/`.
- Estado final de publicación y comprobación HTTP/visual: consultar `status.json` y `verification.json` en ese directorio.

## Comprobación después de publicar

El deployment `9ab0b6a1-9808-4379-83d3-9d998856aac1` quedó en `SUCCESS`. La verificación terminó el 01/10/2026 a las 17:10, hora de Argentina.

- Las seis rutas verificadas respondieron HTTP 200: resumen, CRM, movimientos por plataforma, depósitos, clasificación de casino y Caja.
- WhatsApp coincidió con una conciliación independiente de la base: 27 enviados en 24 horas; en 30 días, 28 enviados correctamente, 16 leídos, 13 fallidos y 13 recibidos. La lectura fue 57,1 %. Llegó una nueva confirmación de lectura entre las comprobaciones, por eso difiere del 53,6 % de la tabla inicial.
- CRM coincidió con 225.339 contactos activos y cero tareas pendientes o vencidas.
- Los totales financieros volvieron a coincidir entre resumen, depósitos y Caja para 25/09–01/10.
- Se comprobó la tarjeta de WhatsApp, los cuatro avisos de última fecha cargada, escritorio y móvil sin desbordamiento horizontal ni errores de JavaScript. La primera comprobación visual detectó un elemento de accesibilidad con `role="alert"` vacío; no era una alerta visible ni un fallo de carga. Se corrigió esa aserción del script y la verificación final pasó.

Estas comprobaciones confirman la publicación de las correcciones; no resuelven ni certifican las discrepancias históricas de clasificación descritas arriba.

No se ejecutaron campañas, mensajes, sincronizaciones de proveedores ni cambios en el historial financiero o las clasificaciones durante esta auditoría.
