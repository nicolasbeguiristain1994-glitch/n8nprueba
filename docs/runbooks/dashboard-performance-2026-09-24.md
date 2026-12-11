# Dashboard: bloqueo de fechas y lentitud — 24/09/2026

## Base y causas

Base verificada en Railway: `ed03f051-d5a1-4d9f-898a-059a1a8f9219` SUCCESS.
Snapshot aislado `.local-tools/dashboard-speed/release` a partir del manifiesto
de la versión publicada, sin mezclar cambios pendientes del checkout.

Hallazgos:

- Los inputs personalizados aplicaban cada `onChange` a los filtros globales.
  Borrar una fecha o invertir temporalmente el rango activaba la normalización
  a siete días y podía desmontar los campos mientras se editaban.
- Normalizar un período persistido creaba otra referencia de objeto y otra carga
  aunque las fechas efectivas fueran iguales.
- Cada cambio de fechas recargaba cuentas, movimientos, gráficos, CRM y mensajes;
  Rendimiento por agente repetía la consulta completa de cuentas y Caja arrancaba
  simultáneamente. Cambiar `revision` disparaba más consultas de widgets.
- La API de cuentas consultaba cinco veces la vista de jugadores mediante cinco
  conexiones, además de sus escaneos de transacciones.
- `Promise.all` retenía los bloques rápidos hasta terminar el más lento. Auto
  podía iniciar otra carga cuando ya había una pendiente. No había plazo máximo
  de espera en el navegador.
- La pantalla dependía de preferencias del navegador, pero se prerenderizaba con
  valores por defecto distintos, causando reconstrucción por hidratación.

## Correcciones

- Fechas en borrador con Aplicar fechas y Cancelar; validación local. Ninguna
  consulta ni escritura de filtro hasta aplicar un rango completo y válido.
  La selección de presets sigue siendo inmediata. El banner muestra sólo el
  filtro aplicado. Los campos de comparación también tienen Aplicar.
- Dependencias por fechas efectivas, agrupación de cambios rápidos durante
  180 ms y descarte de respuestas anteriores.
- La tabla de agentes reutiliza la respuesta principal; sólo consulta períodos
  independientes cuando se abre Comparar. Caja espera la carga principal.
- CRM/mensajes se reutilizan hasta cinco minutos dentro de la instancia del
  dashboard; Refrescar vista fuerza su consulta. Los filtros financieros siempre
  consultan su ámbito nuevo. No se comparte esta memoria entre usuarios.
- Gráficos financieros se muestran en cuanto terminan. Las consultas de cuentas
  y auxiliares se escalonan para no saturar el pool. Auto no superpone cargas.
- Límite de 30 segundos: termina el indicador, muestra error y conserva los
  bloques completos. Los campos siguen disponibles para cambiar filtros.
- Una consulta SQL con jugadores materializados una sola vez, conservando cada
  indicador, agrupación, plataforma, agente y período. Sin migraciones, cambios de
  credenciales, importaciones ni aumentos artificiales de timeouts del servidor.
- Dashboard cargado sólo en cliente para respetar preferencias de localStorage
  desde el primer render. Resto del layout y autenticación se mantienen.

## Pruebas y medición

24 pruebas unitarias/interfaz y 11 pruebas PostgreSQL local aprobadas. Incluyen
edición incompleta/invertida, cancelar, una única aplicación, normalización de
fechas guardadas sin duplicar consultas, reutilización de widgets, respuesta
parcial y vencimiento de espera con conservación de gráficos.

Cuatro pruebas SELECT-only en producción aprobadas: comparación exhaustiva de
la respuesta anterior y nueva, y conciliación de depósitos/Caja/overview. No se
modificaron datos. Medición sobre una conexión con consultas serializadas en
REPEATABLE READ, período 18/09–24/09:

| Ámbito | Antes (5 consultas) | Después (1 consulta) |
| --- | ---: | ---: |
| Consolidado, todos | 7.378 ms | 2.842 ms |
| Consolidado, royal | 6.172 ms | 1.369 ms |

Es una comparación de trabajo SQL + ida/vuelta en ese entorno, no una garantía
del tiempo de toda la pantalla ni una medición de concurrencia real del pool.
Evidencia agregada: `.local-tools/dashboard-speed/benchmark.json`.
Compilación Next 16.2.3 / Node 20.20.2 y TypeScript aprobada.

## Publicación y comprobación

Proyecto Railway `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`, servicio
`5ed7c2b8-9348-4269-b291-4043a0dce5b4`, production.
Paquete `/private/tmp/royalpulse-dashboard-speed-rfhdt0mq`: 779 archivos,
14 cambiados respecto de la base. Manifiesto SHA256 en
`.local-tools/dashboard-speed/manifest.json`.
Despliegue `9456f3d2-d938-44b1-a32b-cf862181efaa` confirmado en SUCCESS.
Comprobación en Chrome sobre el panel publicado:

- Conserva Consolidado / farabet / Últimos 7 días al recargar.
- Personalizado deja el período aplicado intacto mientras se edita el borrador.
- Vaciar Desde mantiene los campos visibles y deshabilita Aplicar fechas.
- Aplicar 01/08–31/08 actualiza el banner, gráficos, tabla de agentes y Caja;
  Caja muestra 727 registros y depósitos por $23.372.265,00 para ese filtro.
- Un borrador invertido (Desde 18/09, Hasta 31/08) valida sin desmontar campos;
  Cancelar vuelve al rango aplicado de agosto sin cambiar las métricas.
- Se restaura el filtro original de Últimos 7 días, Consolidado / farabet.
- Sin errores ni timeouts en la muestra de logs del nuevo despliegue revisada.

Se conserva Monitoreo, Prioridades y los cuatro gráficos. Sin commits ni push.
