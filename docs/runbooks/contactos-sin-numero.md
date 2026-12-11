# Usuarios sin número

Implementación en el módulo Contactos, pestaña **Usuarios sin número**.

## Uso

1. El período inicial es **últimos 6 meses**, ajustable a 1, 3, 12, 24 meses o todo el historial. Se puede filtrar por agente canónico, plataforma y usuario.
2. **Descargar para agentes** exporta todos los resultados filtrados, no sólo la página visible, en Excel. Conserva Usuario, Plataforma y Agente; incluye Nombre opcional y Celular vacío como texto.
3. El agente completa Celular con código internacional, por ejemplo `+5491123456789`. Puede devolver XLSX, XLS o CSV con las mismas columnas.
4. **Cargar celulares** revisa el archivo y muestra cuentas válidas, vacías, repetidas y errores con el número de fila. Al confirmar, las cuentas válidas quedan vinculadas a Contactos y salen de pendientes. Las demás siguen pendientes.

La importación admite hasta 100.000 filas y 15 MB en la pantalla. La exportación no trunca resultados: si supera 100.000, pide acotar filtros. Varios usuarios o plataformas pueden compartir un celular; se crea un único contacto y se agregan sus cuentas explícitas. Reimportar una planilla no duplica contactos. Los conflictos de celular para una misma cuenta requieren revisión; no se reemplazan teléfonos existentes. Se conservan nombres, estados, preferencias, bloqueos y asignaciones de línea de los contactos existentes.

## Fuente y alcance

- La lista consulta los datos sincronizados de las cuatro plataformas mediante `casino_segmentation_players`, `casino_transactions` y los vínculos existentes de `casino_contact_account_links`.
- La identidad es plataforma + usuario. La coincidencia por nombre sólo se admite cuando la vista de vínculos ya la considera inequívoca.
- Los movimientos incluyen cargas y retiros. Los límites usan meses calendario y día de Argentina. Para perfiles históricos sin detalle se utiliza la última carga registrada en su resumen.
- **Incluir nuevos sin movimientos** incorpora perfiles insertados desde la activación cuyo primer registro local cae dentro del período. `first_seen_at` registra detección local, no fecha de alta en la plataforma. Los perfiles históricos quedan con fecha desconocida, no se presentan como recién creados.
- Un alta que la integración de la plataforma todavía no proporciona no puede aparecer. Los conectores actuales orientados a movimientos incorporan cuentas al detectar su actividad; este módulo no añade un nuevo recolector de altas sin actividad.
- La pestaña consulta al abrir, al recuperar el foco y cada minuto mientras está visible. No almacena otra lista de pendientes ni necesita un job adicional.
- La exportación conserva el permiso global y por usuario. Operadores necesitan agentes explícitamente asignados; los permisos limitados a contactos individuales no autorizan explorar cuentas nuevas sin contacto. El servidor aplica el alcance también a archivos importados.

## Activación

Aplicar `db/migrations/145_casino_players_first_seen.sql` con el ejecutor de releases antes de publicar el frontend. Es aditiva e idempotente: agrega una columna nullable y un default sólo para futuras inserciones, sin modificar perfiles históricos. Requiere las tablas y vistas de casino que ya consume la segmentación. El ejecutor administra la transacción.

Publicada el 08/10/2026 mediante el ejecutor de releases, desde una copia aislada del commit productivo. El directorio de trabajo principal contiene otros cambios previos que no se incorporaron a esta publicación.

La importación confirma todos los registros válidos en una transacción. Los errores de base revierten la operación; los errores de datos se informan por fila antes y después de confirmar. Un lock transaccional serializa importaciones de esta sección. El flujo no envía mensajes ni dispara campañas.

## Verificación

- Pruebas PostgreSQL con las vistas reales de la migración 126 vigente en producción y datos ficticios: movimientos, nuevas detecciones, límites del período, plataformas, aliases, permisos, vista previa sin escritura, importación idempotente, celulares compartidos, conflictos, concurrencia y rollback.
- Pruebas de rutas: autenticación, permisos de descarga, validación de importación y Excel de ida y vuelta.
- Pruebas de pantalla: seis meses por defecto, filtros, carga/revisión/confirmación y actualización de Contactos.
- Regresiones de carga de contactos, importador existente y filtros de actividad/plataforma.

Para ejecutar las pruebas PostgreSQL, usar `RUN_MISSING_CONTACTS_PG_TESTS=1` y `DATABASE_URL` apuntando exclusivamente a un PostgreSQL local de pruebas; la suite rechaza hosts remotos. Crea y elimina su propio esquema. Las pruebas restantes no requieren base.

Validación local del 08/10/2026: **40 pruebas aprobadas**, TypeScript sin errores y compilación Next.js 16.3.5 aprobada en una copia temporal aislada. Se revisó la pestaña en Chrome con datos ficticios a 1440 × 960 y 390 × 844: sin errores de página ni desborde horizontal del documento. Capturas y resultado del navegador en `.local-tools/missing-contacts-20261008/`; no contienen contactos reales.

## Preparación de producción — 08/10/2026

La pestaña queda entre Contactos y Base de Difusión. Se integró únicamente la función sobre el commit productivo `38f1bc5d1d44da5b17deefc2539768aced4e9edb`, conservando la barra de herramientas y los filtros recientes. Rama `codex/contacts-missing-phone-20261008`, candidato `4c9e85adf154eb14c738ebb1809beca4e7b08d47`, worktree administrado `contacts-missing-phone-production`. La migración se renumeró a 145 porque producción ya tiene 143 y 144; la transacción queda a cargo del ejecutor.

El ejecutor completo aprobó pruebas, tipos y build con Node 20.20.2 / Next.js 16.2.3. Las pruebas PostgreSQL nuevas forman parte del ejecutor, también en CI. Artefacto local inmutable preparado en `/tmp/contacts-missing-phone-release-20261008`, digest `f2e409dbafcc5f8f06174f21282f757dfcebcf56d8f4a089596fa881c34a8351`, sobre deployment `507c6cb2-0dee-46e9-9708-81836fc11487`.

Respaldo existente restaurado y verificado en PostgreSQL 17 local: 102 tablas, 5.683.040 filas. La migración preservó sin fecha los 58.032 perfiles históricos. La consulta completa devolvió 12.411 pendientes en 2,7 segundos sobre esa copia; no es un conteo actual de producción. Se comprobó importación con los triggers reales, plataforma persistida y reimportación idempotente; el contacto de prueba se retiró de la copia local.

El usuario autorizó explícitamente subir el código al repositorio público existente `nicolasbeguiristain1994-glitch/n8nprueba`. Se publicó la rama y GitHub Actions aprobó el commit exacto: [run 37834149199](https://github.com/nicolasbeguiristain1994-glitch/n8nprueba/actions/runs/37834149199), artefacto de validación `11574542967`.

El ejecutor aplicó únicamente la migración 145 y publicó el artefacto validado. Railway confirmó `SUCCESS` para el deployment `6f3e59da-c5e9-456b-9807-6432d8e66fff`; `/release.json` devuelve el commit `4c9e85adf154eb14c738ebb1809beca4e7b08d47`. El registro queda con 143 migraciones y ninguna pendiente.

Verificación sobre producción: acceso sin sesión rechazado con 401, período inválido rechazado con 400, listado por defecto de 12.682 pendientes (conteo al comprobar), filtro royal/zeus de 479 cuentas y Excel completo de 479 filas. Se comprobaron vistas previas de celular válido, vacío e inválido, sin crear contactos ni enviar mensajes de prueba. La importación efectiva y su idempotencia se verificaron en PostgreSQL local con los triggers reales, además de las pruebas obligatorias de CI.

Chrome sobre producción completó la comprobación a las 19:56:48 UTC: orden de pestañas, seis meses por defecto, filtros por agente/plataforma y carga de Excel con vista previa correcta. Escritorio a 1440 × 960 y celular a 390 × 844, sin errores de página ni desborde horizontal. Evidencia privada en `.local-tools/missing-contacts-20261008/production-verification.json` y capturas con las filas de usuarios ocultas. El primer intento de automatización requirió esperar la hidratación del panel y distinguir los dos controles «Cerrar» del diálogo; no fue necesario modificar el código publicado.

## Optimización publicada — 08/10/2026

El commit `05c3bd3fb6e723a1e81eac94d4b4d4b456de51d3` incorpora una lista completa preparada al iniciar el servidor y renovada cada 60 segundos. Agente, plataforma, período, búsqueda, paginación y exportación filtran ese conjunto sin recalcular el historial por solicitud. Cada solicitud sigue comprobando permisos actuales; la importación continúa validando contra la base y retira las cuentas de la lista sólo después de confirmar la transacción. Una renovación iniciada antes de importar no puede volver a incluir esas cuentas. Los fallos de renovación no permiten conservar resultados durante más de cinco minutos sin una consulta correcta.

Se conservó la versión visual productiva `eb0231f4ef60cdcc75668fb6e61d51b67c82ff17`. Se eliminaron los 250 ms de espera de los selectores, manteniéndolos sólo al escribir búsquedas, y las renovaciones automáticas ya no ocultan la tabla.

Validación completa: 1.814 pruebas de frontend, 37 pruebas PostgreSQL de conversaciones/stickers, 13 de usuarios sin número, 21 de segmentación y 18 operativas aprobadas, además de tipos y compilación. GitHub [run 37840966451](https://github.com/nicolasbeguiristain1994-glitch/n8nprueba/actions/runs/37840966451) aprobado, artefacto `11578081136`. Artefacto de despliegue con digest `b173092adb014800ca4c18d6c753f182502558a92a63a0a92de29ba54208aa89`. Railway confirmó `SUCCESS` para `515bf910-052f-40a9-b71f-4295dfc0c952`. No hubo migraciones ni cambios en datos.

Medición en producción desde Chrome: primera apertura 839 ms; agente 499 ms; plataforma 349 ms; período de un mes 466 ms; seis meses 516 ms; reapertura 591 ms. Siete consultas HTTP midieron entre 326 y 723 ms, con 57–66 ms de procesamiento del servidor. Sin errores de navegador ni desborde horizontal en celular. El SQL original tardaba aproximadamente 14.887 ms en el plan medido antes de la optimización. La comprobación final del SQL original sobre los datos actuales y la lista rápida coincidió en 12.467 pendientes a las 20:49:52 UTC.

Evidencia privada en `.local-tools/missing-contacts-speed-20261008/production-performance.json`, `production-parity.json` y `release-validation.log`. Código publicado en el worktree administrado `contacts-missing-phone-production`; no se incorporaron los cambios ajenos del directorio principal.
