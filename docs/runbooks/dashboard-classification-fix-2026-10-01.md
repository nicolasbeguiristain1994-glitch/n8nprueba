# Corrección de la clasificación histórica del dashboard — 01/10/2026

Publicada y verificada en producción. Las 65.660 cuentas conciliaron sin diferencias contra sus movimientos identificados.

## Problema corregido

El dashboard combinaba una vista que agregaba solamente movimientos importados con perfiles acumulados en `casino_players`. Eso excluía cuentas presentes en sincronizaciones, podía usar una parte del historial y contaba bonos antiguos como cargas. También atribuía primeros depósitos al agente actual cuando la cuenta había cambiado de agente.

## Implementación

La migración 139 crea una proyección independiente para el dashboard, con identidad `(plataforma, nombre de cuenta en minúsculas)`. Usa todos los movimientos con plataforma explícita, tanto importados como sincronizados. Conserva las reglas de gasto mensual existentes y calcula la actividad con la fecha actual de Argentina.

- Los bonos de Zeus y Bet30 no cuentan como depósitos, frecuencia ni primer/último depósito.
- Los importes originales del proveedor se conservan donde existe ese detalle complementario.
- El primer depósito se atribuye al agente que lo recibió. La cartera actual y el riesgo usan el agente del movimiento más reciente.
- Los registros sin plataforma identificada siguen excluidos: no se asigna plataforma por el nombre de un agente.
- Los movimientos se identifican por las claves existentes de plataforma e ID del proveedor. Repetir una operación o reconstruir una cuenta no la suma dos veces.

Los totales se actualizan dentro de la misma transacción que inserta, modifica o elimina movimientos. También se actualizan cuando cambia el importe original complementario. Los bloqueos por cuenta evitan perder movimientos ante dos escrituras concurrentes. Los cambios de procedencia que no afectan valores ni fechas no requieren recalcular.

El dashboard consulta los totales preparados; los segmentos que dependen del paso del tiempo se calculan al leer. Así, el cambio de día no requiere otra importación ni recorrer todo el libro. La reconstrucción inicial se hace en lotes de 250 cuentas.

No se reescriben operaciones, `casino_players`, enlaces con contactos ni etiquetas de campañas. La corrección se aplica a los indicadores del dashboard que fueron objeto de la auditoría.

## Pruebas

- 208 pruebas de componentes, filtros, finanzas, CRM, WhatsApp y PostgreSQL: correctas.
- Pruebas específicas: mezcla de importaciones y sincronizaciones, bonos, cuentas homónimas entre plataformas, fechas argentinas, cambio de agente, corrección y eliminación de operaciones, precisión del proveedor, reintentos e idempotencia.
- Dos conexiones concurrentes a PostgreSQL: se comprobó la espera real del bloqueo de cuenta y que el resultado conserva ambos depósitos.
- Compilación aislada con la versión de Next.js y Node 20 de producción.
- 876 comprobaciones de rutas, valores, períodos, agentes y conciliación financiera: correctas.

## Publicación y verificación

Deployment `c1d5e974-fad8-46d9-8a85-0e445ca7d79f`, estado `SUCCESS`. La verificación HTTP y visual terminó el 01/10/2026 a las 19:29, hora de Argentina.

Las diez respuestas HTTP comprobadas fueron 200. El consolidado y cada plataforma coincidieron con la conciliación independiente. Para el período 25/09–01/10, el consolidado mostró 408 primeros depósitos y 6.018 cuentas con movimientos; la clasificación actual mostró 65.660 cuentas, 1.245 VIP y 514 VIP en riesgo. Los importes financieros coincidieron nuevamente entre resumen, depósitos y Caja.

Se revisaron las capturas de escritorio y móvil, sin errores de JavaScript ni desbordamiento horizontal. WhatsApp se comparó con la respuesta recibida por la propia pantalla: sus valores pueden cambiar entre comprobaciones por nuevas lecturas y por el desplazamiento de la ventana de 24 horas.

Durante esta verificación comenzó la publicación de Conversaciones `04aaa6ef-bf28-4bc2-8ab1-499d622806f9`. Su manifiesto parte de esta versión y conserva las huellas de los cuatro archivos de esta corrección; no fue necesario reemplazarla ni volver a desplegar el dashboard.

## Evidencia y recuperación

La conciliación independiente revisó las 65.660 cuentas con movimientos identificados. No encontró cuentas faltantes o sobrantes ni diferencias en primer/último depósito, importes, cantidades, meses activos, agente actual, agente del primer depósito, nivel de gasto o segmento de actividad.

| Plataforma | Cuentas con historial | Primer depósito en septiembre | Total VIP | VIP en riesgo |
| --- | ---: | ---: | ---: | ---: |
| Argenbet | 2.185 | 230 | 37 | 15 |
| Ganamos | 3.194 | 1.049 | 81 | 2 |
| Bet30 | 19.088 | 698 | 190 | 127 |
| Zeus | 41.193 | 1.072 | 937 | 370 |
| Total | 65.660 | 3.049 | 1.245 | 514 |

Valores al 01/10/2026, con los movimientos disponibles. Los VIP y el riesgo son estado actual; los primeros depósitos de la tabla corresponden a septiembre. «VIP en riesgo» incluye en riesgo, inactivos y perdidos, de acuerdo con la definición existente del dashboard.

La ampliación respecto de las 17.025 cuentas que antes clasificaba el dashboard es esperable: ahora se incluyen las cuentas sincronizadas omitidas por la vista anterior. Dentro del mismo grupo de Bet30 que ya estaba clasificado, los primeros depósitos de septiembre dan 691 y los VIP en riesgo dan 3, corrigiendo los 689 y 2 observados en la auditoría original. Las diferencias de Zeus también quedaron en cero al compararlas con su historial.

Se verificaron los índices de identidad, 42.328 IDs numéricos importados y 9.329 IDs etiquetados con procedencia API en Zeus/Bet30: todos coinciden con el ID nativo protegido contra duplicados, sin discrepancias. Las seis actualizaciones automáticas de la proyección están habilitadas.

Los scripts, manifiesto de fuentes, instalación, reconstrucción, conciliación, resultados de rutas y comprobación visual están en `.local-tools/dashboard-classification-20261001/`.

La fuente candidata parte del deployment `fc6e3972-f1c6-4087-a86d-217cf20173dd`, preservando las 17 mejoras de rendimiento publicadas durante la auditoría. Sobre esa versión incorpora solamente los cuatro archivos de esta corrección. El SQL de recuperación está en `rollback.sql`: primero se revierte la aplicación al deployment anterior, luego se retiran exclusivamente los objetos de la migración 139. No elimina movimientos originales.

Si hay publicaciones posteriores que dependen de ésta, la recuperación debe revertir solamente la ruta del dashboard sobre la versión vigente antes de retirar los objetos de la migración 139, para conservar los cambios ajenos.

La validación concilia el historial almacenado; la cobertura de los paneles externos y los bonos complementarios faltantes conservan los límites descritos en la auditoría anterior.
