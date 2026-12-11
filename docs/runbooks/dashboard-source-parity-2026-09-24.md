# Conciliación del dashboard con los paneles de origen

Alcance comprobado: agente consolidado `royal` (`royal`, `zeusroyal`, `adminroyal` por plataforma), desde 2026-08-01 00:00 inclusive hasta 2026-09-01 00:00 exclusive, Argentina.

## Causas y correcciones

- El rango personalizado incluía todo el día final. Ahora se muestra el límite de medianoche y las consultas de todos los widgets usan el mismo rango. Los períodos predefinidos siguen incluyendo días completos.
- Zeus tenía 973 bonos por 2.947.170,20 guardados como cargas. Se distinguen en el modelo de lectura; no suman depósitos de efectivo ni inflan los gráficos.
- El importador de Bet30 había excluido 123 bonos por 304.180,00. Se recuperaron de las 31 respuestas diarias originales, con verificación previa de particiones y claves únicas. Se guardan separados de los movimientos de caja y de la segmentación.
- Argenbet conserva importes con fracciones de centavo. Se consultaron nuevamente las 1.715 operaciones de agosto; las identidades, tipos y montos redondeados coinciden. Tres originales precisos se conservaron como evidencia suplementaria. El reporte original suma 14.920.991,66717 en retiros y muestra 14.920.991,66: su función pública de formato recorta la fracción con `slice(0, decimalScale)`. El saldo preciso es 7.977.562,33283. No se ajustó ninguna operación artificialmente.

`casino_financial_source_records` conserva claves de fuente, plataforma, importe original, fecha y hash del archivo comprobado. La migración 129 habilita RLS y revoca acceso público. No altera el libro de caja. La prueba en producción fue revertida; luego se insertaron 126 registros, con respaldo y comprobación independiente. Los importadores operativos y sus automatizaciones no se modificaron.

## Importes comprobados

| Plataforma | Depósitos sin bonos | Bonos | Retiros mostrados | Saldo con bonos |
|---|---:|---:|---:|---:|
| Zeus | 258.646.050,32 | 2.947.170,20 | 165.364.027,97 | 96.229.192,55 |
| Bet30 | 33.730.855,10 | 304.180,00 | 21.919.586,75 | 12.115.448,35 |
| Argenbet | 22.898.554,00 | 0 registrados | 14.920.991,66 | 7.977.562,33 |
| Ganamos | 50.245.593,00 | Pendiente | 25.961.577,20 | 24.284.015,80 sin bonos |

Ganamos no está conciliado por completo: la captura con Bonus seleccionado muestra depósitos 50.664.288,00 y saldo 24.702.710,80. La diferencia de 418.695,00 todavía no tiene detalle de operaciones verificado. El Excel original de agosto muestra exactamente las 3.256 operaciones y los importes importados sin bonos; no contiene operaciones de tipo bono. La API de historial devuelve una página de verificación y la pestaña controlable está sin sesión. Se solicitó abrir la sesión en Chrome normal para recuperar el detalle. La diferencia no se convirtió en un ajuste ni se dedujo como bono sin comprobarlo.

## Validación

- 57 pruebas enfocadas: rango exclusivo, presets, formularios sin bucles, uniformidad entre widgets, agente/plataforma, bonos, precisión y casos de PostgreSQL temporal.
- Compilación Next.js 16 / Node 20 correcta.
- Ensayo con ROLLBACK y validación de las consultas reales contra originales; posterior comprobación de producción sólo lectura.
- Resumen en 1.355 ms y gráficos en 554 ms en una medición desde esta Mac. No constituye una garantía de latencia de todas las consultas.
- CTE financiero sin materialización obligatoria en la consulta de cuentas, para permitir filtrar antes de agregar.
- Publicación aislada basada en el manifiesto del despliegue exitoso 9456f3d2-d938-44b1-a32b-cf862181efaa; preserva monitoreo, prioridades y cambios anteriores. Sin commit ni push.

Evidencia privada y respaldos locales: `.local-tools/dashboard-source-parity/`. Fuentes diarias originales: `.local-tools/dashboard-royal-audit/source/`. No publicar esos archivos.

La cobertura de bonos suplementarios verificada aquí corresponde a royal en agosto. No se afirma cobertura de otros agentes/períodos ni se habilitó la descarga diaria de bonos con este cambio.

Comprobación visual de la primera publicación en producción: las cuatro tarjetas y gráficos cargan; Zeus, Bet30 y Argenbet muestran exactamente los importes de la tabla. La política del navegador rechazó la apertura de un archivo local temporal de acceso enmascarado para Ganamos; se eliminó inmediatamente y no se intentó eludir el bloqueo. Sigue siendo necesaria una sesión iniciada por el usuario en la pestaña normal de Ganamos.

Publicación final: `aa44dac9-1d17-4066-991c-0463123906e5`, estado `SUCCESS`, servicio whatsapp-panel, production, proyecto b415f700-4a7f-44c5-9ae9-f8c97a2c0521. Se probó cambiar Hasta a 31/08, aplicar y volver a 01/09: el borrador no disparó consultas y ambos filtros completaron sin bloqueo. La vista quedó restaurada a royal, Consolidado, 01/08 00:00 → 01/09 00:00.
