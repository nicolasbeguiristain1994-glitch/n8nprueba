# Respuesta con línea asignada — Ofizeus

Base de producción: `a788b2e594fd9e8330b3a769d94a2afb51c84932`. Solicitud del 06/10: responder al botón «Más info» con la línea de atención del contacto. El usuario confirmó alcance exclusivo al agente `ofizeus`, línea principal sin variante, OFI con variante `a`, y aviso de asesor cuando no hay correspondencia activa.

El directorio en `frontend/lib/contact-line-directory.ts` contiene las 16 correspondencias provistas. Se responde por la línea donde llegó el mensaje, enviando el nombre y número en el formato confirmado por el usuario, por ejemplo `ZEUS 3 549 | 1154 | 726043`, sin enlace ni número completo adicional. El cambio de formato no garantiza evitar restricciones del proveedor. No se envía desde ese número ni se crean credenciales.

Modo optativo en una regla reply: `action_config.contact_line_directory="ofizeus"`. Conserva el modo al editar la introducción en Automatizaciones. La regla nueva usa coincidencia exacta normalizada «Más info» y prioridad 1, con preferencia sobre la genérica de igual prioridad. La regla anterior EXTRA/Más info permanece intacta, incluida su restricción de una respuesta por chat, y continúa como antes para otros agentes. La nueva respuesta permite solicitudes posteriores; el mismo webhook se deduplica y clics repetidos en diez segundos se limitan. Una respuesta EXTRA anterior no bloquea inmediatamente la consulta de línea.

Sólo usa contactos no eliminados y el agente primario. Dos registros con el mismo teléfono, un contacto desconocido, asignaciones faltantes, variantes B o líneas fuera del directorio reciben: «Gracias por escribirnos. Un asesor te atenderá para indicarte tu línea correspondiente.» Se marca la conversación para atención humana. Se mantienen bajas, conversaciones ya atendidas, reglas pausadas, creador activo, ventana de respuesta y línea emisora habilitada.

Los pasos se persisten antes del envío y se conserva el control de resultados inciertos. Las pruebas simulan al proveedor: no disparan mensajes a clientes reales. No requiere cambios de esquema. Antes de activar: respaldar automatizaciones, publicar por el ejecutor y CI, verificar identidad, crear únicamente la regla revisada y revalidar configuración. No reproducir clics históricos ni reactivar trabajos anteriores.

Recuperación: pausar exclusivamente la nueva regla. Conservar logs y trabajos; la automatización anterior no se modifica. Revertir aplicación requiere un commit nuevo por el ejecutor verificado.

## Publicación y activación

Commit `a99699ca1cef006b45c6eac2df85b392f585c343`, deployment `7ceefe95-725c-42fb-8d83-e0b6aa5930fa` SUCCESS; identidad pública verificada antes de crear la regla. CI `37498858534` aprobado; ejecutor local completo y staging aprobados. PR: https://github.com/nicolasbeguiristain1994-glitch/n8nprueba/pull/14.

Regla activa `b7256d85-4d33-45e4-abe2-db5633d15cd2`, creada por la API con auditoría y verificada por lectura posterior el 2026-10-06T16:59:03.918Z. Las tres reglas existentes coinciden exactamente con su estado previo. Se conservaron texto y condición de EXTRA. No se ejecutaron mensajes de prueba ni se reprodujeron eventos anteriores. Dos líneas Cloud emisoras estaban habilitadas.

Evidencias privadas: `.local-tools/ofizeus-routing-20261006/production-rules-before.private.json`, `production-activation.private.json`, `stage-activation.private.json`, `format-verification.json` y `production-readiness.json`. Las 16 cadenas formateadas se cotejaron literalmente con el pedido. No hubo cambios de esquema ni de contactos.


## Variable editable publicada — 2026-10-06

- Commit `d3988c7edf82182587cb58f215ad85e475177bff`; PR https://github.com/nicolasbeguiristain1994-glitch/n8nprueba/pull/15.
- Railway `f5f2f167-69fd-49c3-93be-8953f59db89c` SUCCESS, identidad pública verificada antes de modificar la configuración.
- CI `37502167578` aprobado; 50 pruebas enfocadas, 1738 generales y 32 Cloud/PostgreSQL aprobadas; validación completa de release, tipos y build. Staging local con envíos deshabilitados y vista previa inspeccionada.
- Se actualizó únicamente action_config.message de la regla activa `b7256d85-4d33-45e4-abe2-db5633d15cd2`. Se conservaron modo Ofizeus, trigger, prioridad y todas las demás reglas. Respaldos privados en `.local-tools/ofizeus-placeholder-20261006/`.
- `{{2}}` inserta sólo el número agrupado según línea y variante. Mensajes anteriores sin variable conservan comportamiento compatible. Se mantiene derivación a asesor cuando no hay asignación activa.
- Texto configurado:

```text
Hola! Envia la palabra EXTRA a tu linea designada para habilitar el regalo 🎁
Suerte! 🍀
Lines designada: {{2}}
```

Para Ofizeus línea 3A, la variable se reemplaza por `549 | 1124 | 915455`. No se enviaron mensajes de prueba a clientes reales.
