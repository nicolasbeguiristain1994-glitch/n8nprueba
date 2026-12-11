# Conciliación de los 77 contactos de Ganamos / Royal — 29/09/2026

Auditoría de solo lectura, finalizada 29/09/2026 13:01:48 UTC. No se hicieron nuevas modificaciones productivas.

- El filtro Ganamos + royal sin niveles devuelve 77 contactos.
- Se revisaron agente principal, `panels_assigned` y panel de las cuentas declaradas: no hay contactos marcados Ganamos excluidos del resultado que tengan una asignación secundaria de royal.
- Los movimientos almacenados de Ganamos/adminroyal contienen 676 nombres de cuenta diferentes. Esto es un universo de cuentas con movimientos, no un padrón de contactos con teléfono.
- La conciliación contra toda la agenda —nombres, apellidos y nombres alternativos de `casino_accounts`, tokenizados y sin distinción de mayúsculas— encontró cuatro cuentas y cuatro contactos. Las restantes 672 no tienen coincidencia exacta en esos campos. Tampoco coinciden con contactos eliminados.
- Los 7.370 movimientos guardados para Ganamos/adminroyal no contienen campos de teléfono en `raw_detalles`. No se puede deducir a qué número corresponden las cuentas ausentes.
- Los otros contactos incluidos entre los 77 se detectan por convenciones de nombres; la marca de plataforma no equivale a un vínculo financiero confirmado.

La corrección anterior amplió la detección de plataforma, pero no completa la asociación entre el padrón de jugadores y la agenda de WhatsApp. No se reemplazan sufijos ni se asocian cuentas por parecido para aumentar el contador. Se solicitó al usuario dos o tres ejemplos faltantes o el total de referencia para localizar la importación/asociación concreta; puede ser necesario un padrón que relacione usuario con teléfono.

Evidencias privadas: `.local-tools/contacts-integration-20260928/royal-complete-reconciliation.json`, `royal-audience-diagnostic.private.json`, `royal-data-coverage.private.json` y `royal-name-coverage.private.json`.
