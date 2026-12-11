# Conciliación del dashboard: royal / agosto 2026

## Hallazgo

La captura del usuario consulta Consolidado / royal / 01-08 a 01-09 de 2026,
extremos inclusivos. El dashboard sumaba sólo el 1 de septiembre para Zeus y
Bet30: los movimientos heredados de agosto tenían `platform IS NULL` y el
filtro explícito los excluía. No es una equivalencia de nombres faltante.

Consulta de sólo lectura de producción:

- Zeus/royal: 17.255 filas de agosto sin plataforma.
- Bet30/zeusroyal: 2.020 filas de agosto sin plataforma.
- Otros agentes también tienen histórico sin plataforma; este procedimiento
  queda limitado al operador royal y al mes de la captura.
- Argenbet/adminroyal de agosto: 1.715 movimientos, depósitos 22.898.554,00 y
  retiros 14.920.991,67, iguales a la validación de origen documentada previamente.
  La captura suma además el 1/9: 593.800,00 en depósitos y 67.000,00 en retiros.
- Ganamos/adminroyal de agosto en la base: 3.256 movimientos, depósitos
  50.245.593,00 y retiros 25.961.577,20. La captura añade 2.338.140,00 y
  1.939.000,00 respectivamente del 1/9. Estos datos proceden del archivo
  previamente importado; no se volvió a descargar Ganamos en esta revisión.

## Evidencia de origen nueva

Se consultaron las API autenticadas de Zeus y Bet30 por día ART y se comparó
cada día completo con sus dos mitades: 62 archivos verificados, sin truncamiento
observado. IDs originales y centavos leídos como texto, sin pérdida por Number.

- Zeus/royal: 18.661 movimientos; depósitos 261.593.220,52; retiros 165.364.027,97.
- Bet30/zeusroyal: 2.086 movimientos; depósitos 33.730.855,10; retiros 21.919.586,75.
- 19.275 filas existentes identificadas; 19.174 importes exactos y 101 que
  reproducen el redondeo entero histórico, único desvío monetario admitido.
- 1.472 movimientos fuente ausentes de la base.
- Cero IDs duplicados en la base, cero contradicciones de identidad/fecha/hora/
  detalles, cero filas heredadas del alcance sin origen corroborado.

La atribución usa origen API + ID + campos de identidad. No se infiere sólo
por agente. La reparación se limita a plataforma e importe exacto de existentes,
y alta de movimientos faltantes con identidad comprobada; no cambia etiquetas,
contactos, cursores ni credenciales. No modifica Ganamos ni Argenbet.

## Ejecución

Evidencia privada bajo `.local-tools/dashboard-royal-audit/` (fuera de Git):
`evidence.json`, `comparison.json`, `candidate-private.json`, `source/`.
SHA256 del plan: `9825e8cc10b40b6b9603aa05f5a25772efe7c53dafc5c46e240fa161e54086cd`.
Cuatro pruebas del cotejo aprobaron (redondeo, identidad, plataforma, precisión
hasta microsegundos y detalles). El writer bloquea otros escritores, revalida
el plan contra filas actuales, respalda todas las columnas y conserva las no
modificadas. Verifica conteos y cada fila contra origen antes de terminar.

Prueba con ROLLBACK aprobada; aplicación con COMMIT confirmada. Respaldo privado
`backup-apply-1790286921575.json`, SHA256
`b058aa44921053dd35c68a61d596f96b921220debe2f24a6557cf9120717fefc`.
Una conexión independiente de sólo lectura confirmó totales y conteos después
del COMMIT; los agregados de los demás agentes/plataformas y el 1/9 permanecen
idénticos al snapshot inicial. Los perfiles acumulados no fueron recalculados.

En Chrome, con el mismo filtro de la captura (royal, 01/08–01/09), se verificó:

| Plataforma | Depósitos | Retiros | Movimientos |
| --- | ---: | ---: | ---: |
| Zeus | 272.592.835,52 | 169.432.147,97 | 19.228 |
| Bet30 | 34.591.472,10 | 22.141.086,75 | 2.138 |
| Ganamos | 52.583.733,00 | 27.900.577,20 | 3.369 |
| Argenbet | 23.492.354,00 | 14.987.991,67 | 1.770 |

No hubo cambio de código ni despliegue: la corrección fue en los movimientos
de producción con procedencia acreditada. No certifica el resto del histórico
ni repara filas sin plataforma de otros operadores o meses.
