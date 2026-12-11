# Reparto de campañas y línea persistente — 2026-10-01

## Comportamiento

Las campañas nuevas usan automáticamente el distribuidor de varias líneas. Los
destinatarios nuevos se asignan por turnos a las líneas elegibles: activas,
conectadas, habilitadas, con cupo y accesibles al propietario de la campaña.
Las plantillas conservan la restricción de proveedor Cloud y WABA correspondiente.

La asignación se guarda por propietario de campaña y teléfono normalizado. Antes
de asignar un número nuevo, se recupera la línea del último envío exitoso de sus
campañas o de la bandeja Cloud accesible. También se conserva la preferencia
legacy de `phone_line_assignments` cuando la línea es accesible.

La afinidad tiene prioridad sobre el reparto: una audiencia con clientes previos
puede quedar despareja. Se reserva la asignación antes del envío y se conserva en
reintentos, reinicios y campañas siguientes; no se cambia automáticamente aunque
el primer intento falle. Dos campañas concurrentes no pueden asignar diferentes
líneas al mismo destino dentro del mismo propietario.

Si la línea habitual está desconectada, deshabilitada, sin cupo, fuera de horario,
sin permisos o no corresponde a la WABA, ese destinatario sigue pendiente sin
consumir intentos ni frecuencia. Se procesan los demás destinatarios elegibles;
si solo quedan destinatarios sin su línea disponible, la campaña se pausa con
`assigned_line_unavailable`. Se reanuda desde la interfaz cuando la línea se
recupera. Una línea eliminada conserva una asignación nula y requiere intervención;
nunca provoca un cambio automático de remitente.

El procesador anterior también respeta el reparto y la afinidad para campañas
existentes. Las pruebas de campañas y la selección explícita de remitente en la
bandeja mantienen su funcionamiento. La lógica nueva corresponde a campañas.

## Persistencia y publicación

- Migración aditiva: `138_campaign_sender_affinity.sql`, con RLS y sin acceso
  directo para roles `anon`/`authenticated`.
- Tablas: `campaign_line_assignments` y `campaign_line_rotation`.
- Base: deployment `0ad91581-06c7-41af-86db-28f6df8d1161`.
- Candidato: `/private/tmp/campaign-routing-release-20261001`, preparado sobre
  los 920 archivos verificados del snapshot publicado. El workspace completo
  contiene otros cambios y no equivale a producción.
- Deployment activo: `bc5b2773-332b-4e58-afcb-9a28940c49fc`, `SUCCESS`
  confirmado el 2026-10-01 a las 13:52 ART.
- Evidencia operativa: `.local-tools/campaign-routing-20261001/`.

La migración se ensayó con rollback y luego se aplicó, con cero campañas en
ejecución. No altera estados de campañas existentes ni inicia envíos. Las dos
líneas Difusion 1 y Difusion 2 estaban habilitadas con 50/hora y 500/día.

## Validación

- Build completo con las dependencias publicadas (Next.js 16.2.3, Node 20),
  incluida comprobación de TypeScript.
- 198 pruebas de procesadores, rutas, planificación, plantillas e interfaz.
- 23 pruebas con PostgreSQL local: reparto 250/250 de 500 destinos, historial,
  normalización, afinidad entre campañas, concurrencia, aislamiento de propietarios,
  línea eliminada, espera sin consumir intentos, creación y reintentos.
- Proveedores simulados; no se envían mensajes reales para verificar el cambio.
- Producción: comprobaciones HTTP y esquema correctas; ambas líneas siguen
  visibles y habilitadas para el usuario Difusion. Los conteos de destinatarios
  (26), mensajes Cloud (6) y campañas en ejecución (0) permanecen iguales.
- Interfaz verificada mediante la sesión real de Chrome: «Nueva campaña» muestra
  «Reparto automático entre líneas activas» y explica la conservación de remitente.
  Se cerró el formulario sin guardar ni iniciar campañas.

## Reversión

Volver al deployment base si fuera necesario. Conservar las tablas y asignaciones;
la versión anterior las ignora. No borrar historial ni restablecer destinatarios
como parte de una reversión.
