# Dashboard: distribución de depósitos y filtros — 24/09/2026

## Base de publicación

Railway confirmó antes de editar y antes de publicar que el último despliegue era
`eeca3a10-dcf1-4b32-9217-03c62ed6043b` (SUCCESS). Se verificaron los 766 hashes
del snapshot `.local-tools/priorities-audit/release`. Se creó una copia aislada,
sin incorporar la copia desactualizada de otra Mac ni depender de GitHub.
Prioridades, Monitoreo, Movimientos por plataforma y las dependencias de
producción se conservan. No se hicieron commits ni push.

## Causa comprobada de las plataformas aparentemente vacías

`dashboard:platform`, `dashboard:agent` y `dashboard:dateRange` persisten en
localStorage por navegador. Se reprodujo en producción Consolidado + royal +
Últimos 30 días (26/08–24/09): Zeus mostraba $219.240.477,81 y las otras tres
plataformas mostraban cero. Las consultas usaban `agente = 'royal'` literalmente.

Una consulta de sólo lectura confirmó depósitos existentes para el mismo
operador en Bet30/zeusroyal ($21.901.882,15), Ganamos/adminroyal
($57.733.354,00) y Argenbet/adminroyal ($24.118.540,00). No fue necesario importar.
No se accedió al localStorage físico de la otra Mac: se comprobó el mecanismo y
se reprodujo la combinación reportada en este navegador.

Las equivalencias se aplican según la plataforma explícita del movimiento.
Consolidado presenta operadores canónicos; una plataforma individual conserva
sus agentes propios. No se asigna plataforma por nombre de agente. Se recuperan
filtros guardados inválidos, se normalizan aliases antiguos y los períodos
relativos se recalculan desde la fecha actual de Argentina. Se agregó el filtro
activo con fechas, las equivalencias y el botón «Ver todos los agentes», que
también limpia el valor persistido. Se incorporó Imperio a Zeus y Bet30, donde
la consulta de producción confirmó movimientos con ese agente.

## Métricas

- Porcentaje de volumen: suma exacta de importes de cargas de cada plataforma /
  suma de cargas del ámbito filtrado. No usa cantidades, retiros ni flujo neto.
- Gráficos horarios (0–23), día del mes (1–31) y semana (lunes–domingo), con
  cantidad por defecto, selector Importe, tooltip con ambos valores y tabla
  accesible. Los días del mes/semana se acumulan dentro del período, no promedian.
- Fecha efectiva: timestamp convertido a America/Argentina/Buenos_Aires;
  si no existe timestamp, fecha registrada. La misma regla se aplica a Caja y
  Movimientos por plataforma para mantener la conciliación.
- Sin hora: cantidad e importe separados; incluidos en total y gráficos diarios,
  excluidos del horario. Un depósito real a medianoche sí pertenece a 00:00.
- SQL numeric conserva centavos; Number sólo se utiliza para escala geométrica
  del gráfico. Porcentajes redondeados a dos decimales.
- El endpoint nuevo devuelve 500 al fallar la consulta; la interfaz distingue
  fallo, carga en curso y período vacío. Todos los datos usan filtros compartidos.
- Registros con plataforma NULL/ambigua se excluyen, sin deducirla por agente.

## Validación

- 17 pruebas unitarias/interfaz: filtros persistidos, alias, restauración de
  valores inválidos, propagación de período/agente/plataforma, respuestas viejas,
  errores parciales, cantidad/importe y permisos del nuevo endpoint.
- 11 pruebas PostgreSQL local: conciliación, centavos, plataforma explícita,
  agentes homónimos, cambios de agente, fechas límite Argentina, medianoche real,
  hora desconocida, días repetidos de varios meses y períodos vacíos. Fixtures
  temporales revertidas al terminar.
- 2 pruebas productivas SELECT-only en transacción REPEATABLE READ READ ONLY:
  todos los agentes y royal, período 26/08–24/09. Conciliación de importes y
  cantidades entre cada agrupación, Caja, overview y consulta independiente del
  ledger; consultas del dashboard de cuentas también correctas. Duración total
  de la validación 23,7 segundos. Ningún movimiento se importó ni modificó.
- Compilación Next 16.2.3 con Node 20.20.2 y TypeScript aprobada.

## Despliegue

Proyecto `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`, servicio
`5ed7c2b8-9348-4269-b291-4043a0dce5b4`, entorno production.
Despliegue enviado: `ed03f051-d5a1-4d9f-898a-059a1a8f9219`.
Railway confirmó SUCCESS y healthcheck aprobado.

Comprobación del panel publicado:

- Consolidado + royal + Últimos 30 días: 22.606 depósitos por
  $322.994.253,96; las cuatro plataformas ahora muestran los importes comprobados.
  Participaciones: Zeus 67,88 %, Bet30 6,78 %, Ganamos 17,87 %, Argenbet 7,47 %.
- «Ver todos los agentes» limpió la selección y mostró 126.921 depósitos por
  $1.619.654.308,10. El filtro activo y sus fechas son visibles.
- Bet30 + todos los agentes + 30 días: 12.821 depósitos, $152.645.442,01,
  participación 100 %. Al cambiar a 7 días (18/09–24/09): 3.223 depósitos,
  $38.206.906,14; coinciden gráfico y Movimientos por plataforma. Se restauró
  Consolidado + todos los agentes + 30 días al terminar.
- Gráficos con barras y etiquetas verificados visualmente; cambio Cantidad →
  Importe y tabla horaria verificados. Ejemplo royal a 00:00: 1.681 depósitos
  con hora real por $24.241.091,00; sin hora registrada: cero en este período.
- Durante el primer arranque hubo timeouts al obtener conexiones del pool para
  CRM y otras consultas; se mostraron como errores separados. La consulta
  posterior con todos los agentes terminó sin aviso y mostró todos los bloques.
  No se aumentaron límites ni se cambiaron credenciales para ocultar errores.

Snapshot `.local-tools/dashboard-deposits/release`, manifiesto SHA256 y lista
de cambios en `.local-tools/dashboard-deposits/`. Paquete de 774 archivos:
`/private/tmp/royalpulse-dashboard-deposits-sfwweawe`. Veinte archivos cambiados
respecto de la base. Se aplicaron los cambios al checkout conservando otras
ediciones locales; ese checkout completo no se usó como paquete de publicación.

## Límites

Los resultados describen los movimientos actualmente registrados y los filtros
activos, no certifican que toda la historia de cada fuente esté importada.
Para el período validado no se encontraron cargas sin hora en las cuatro
plataformas; la separación se verificó con fixtures que sí las contienen.
La futura selección de una sola plataforma hace que su participación sea 100 %
del ámbito elegido. Los porcentajes pueden diferir de 100 % por redondeo.
