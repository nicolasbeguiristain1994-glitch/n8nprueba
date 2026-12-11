# Quinta columna de movimientos por plataforma

Agrega Total a la derecha de las cuatro tarjetas en la vista Consolidado. Suma exclusivamente filas de resumen por plataforma (agente nulo), nunca el detalle de agentes. Reutiliza la respuesta filtrada: no añade consultas ni modifica datos o sincronización. Incluye depósitos sin bonos, retiros, bonos, saldo, movimientos y cuentas; las cuentas se suman por plataforma y no representan personas únicas. Las limitaciones de detalle importado siguen vigentes.

Los importes se suman como centavos enteros con BigInt, respetando el redondeo de Zeus/Bet30/Ganamos y el truncado de Argenbet. Total equivale a sumar cada importe visible, incluyendo el saldo visible; por ello puede diferir un centavo de recalcular saldo con las otras filas. Sin respuesta válida o durante la carga no se muestra un total cero. En una plataforma individual no se muestra una quinta tarjeta.

Validación: 40 pruebas correctas en la copia de trabajo y en el paquete candidato; compilación Next con Node20 correcta. Prueba con la captura de Royal de agosto: depósitos 365.521.052,42; retiros 228.166.183,58; bonos 3.251.350,20; saldo 140.606.219,03. Incluye comprobación de exclusión de filas duplicadas por agente y precisión fraccionaria Argenbet.

Base de producción comprobada: d997ed23-f039-4878-be2a-1015441e08ab. Paquete de 787 archivos validado contra esa versión; cambios en PlatformOverview, dashboard-format y prueba de componente. Next generó adicionalmente la referencia de tipos root-params en next-env.d.ts durante la compilación. Manifest: .local-tools/dashboard-all-agents/private/total-deployment-manifest.json. Despliegue solicitado: 0577075c-6ed3-4f0f-aac0-a238197068be.

Railway confirmó SUCCESS el 25/09/2026 a las 11:19:37 UTC.

Comprobación en producción: Consolidado/royal del 01/08/2026 al 01/09/2026 exclusivo mostró los cuatro importes previstos, 25.841 movimientos y 2.162 cuentas. Las cinco tarjetas quedaron en la misma fila, con anchos iguales y sin desbordamiento horizontal. Se dejó abierto el dashboard verificado.
