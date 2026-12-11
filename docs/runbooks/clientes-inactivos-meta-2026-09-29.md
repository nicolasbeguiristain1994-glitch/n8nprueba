# clientes_inactivos — presentación a Meta, 29/09/2026

Presentación autorizada por el titular, realizada desde la sesión existente de Nstbrowser en WhatsApp Manager.

- Registro local: `9f527fa9-b3de-4665-a2c7-56cb6c6c1f4e`.
- WABA Solbatt: `1124300660047709`.
- ID Meta: `1562776165175275`.
- Idioma: `es_AR`; categoría: `MARKETING`.
- Estado confirmado en listado y detalles de Meta: **En revisión**, todavía sin aprobación.

Se conservó el contenido original, ejemplo `Nombre cliente` y respuesta rápida `Mas info`:

> Hola {{1}} 😊
> Hace un rato que no te vemos por aca.
> Tenemos novedades y beneficios listos para vos.
> Respondé este mensaje y te contamos lo vigente. ✨

Se actualiza únicamente el registro original a `EN_REVISION` y se vinculan WABA e ID Meta, con condición de coincidencia del borrador, idioma, categoría, cuerpo y componentes. Evidencia local sin secretos: `.local-tools/whatsapp-api-audit/clientes-inactivos-ui-sync.json`.

Durante esta operación, el catálogo de Meta también mostró `campa_prueba` como «Activa: calidad pendiente»; la aprobación es distinta de la calificación de calidad. No se enviaron mensajes ni se iniciaron campañas.

## Aprobación confirmada — 01/10/2026, 09:21 Argentina

Graph API confirmó `APPROVED` para el mismo ID Meta `1562776165175275`, idioma `es_AR`, categoría y contenido originales. El panel conservaba `EN_REVISION`.

Se actualizó exclusivamente el registro existente a `APROBADA`, con condiciones de coincidencia de ID local, nombre, idioma, categoría, cuerpo, componentes, WABA, ID Meta y estado anterior. Una lectura posterior al commit confirmó el estado persistido. No se modificó el contenido ni se iniciaron campañas o mensajes.

Durante esa consulta, las cuatro plantillas nuevas (`regalo5000`, `regalo3000`, `30extra_royal` y `20extra_royal`) permanecieron en borrador y no se presentaron a Meta. Esta operación no repara ni valida la sincronización automática general.

Evidencia local sin credenciales: `.local-tools/whatsapp-api-audit/templates-20261001-clientes_inactivos-2026-10-01T12-21-22-190Z.json`.

## Cuatro promociones de ropa presentadas — 01/10/2026, 09:34–09:35 Argentina

El titular aclaró que las promociones corresponden a ropa y reiteró la presentación. Se consultaron nuevamente los borradores actualizados con la palabra y respuesta rápida `EXTRA`, sus ejemplos originales y el segundo botón `Mas info`. Se mantuvieron sus nombres, textos, idiomas y categoría `MARKETING`.

Se verificó la cuenta y la ausencia de duplicados por nombre e idioma antes de cada creación. Meta recibió las cuatro solicitudes y devolvió `PENDING`; una consulta individual posterior confirmó contenido e identidad. Cada registro original se vinculó a su ID Meta y WABA mediante actualización condicionada al contenido y estado previamente leídos. La lectura posterior al commit confirmó `EN_REVISION`.

| Plantilla | Idioma | ID Meta | Estado confirmado tras presentar |
| --- | --- | --- | --- |
| `regalo5000` | `es` | `1610728550455429` | `PENDING` / `EN_REVISION` |
| `regalo3000` | `es_AR` | `2273739623418282` | `PENDING` / `EN_REVISION` |
| `30extra_royal` | `es_AR` | `1053045197555701` | `PENDING` / `EN_REVISION` |
| `20extra_royal` | `es_AR` | `1953795725580742` | `PENDING` / `EN_REVISION` |

`clientes_inactivos` seguía `APPROVED` en la consulta previa de las 09:33 Argentina. No se enviaron mensajes ni se iniciaron campañas. La aprobación de las cuatro nuevas continúa pendiente de Meta.

Recibos y lecturas verificadas sin credenciales: `.local-tools/whatsapp-api-audit/templates-20261001-*-receipt.json` y los reportes fechados por plantilla del mismo directorio. El auxiliar conserva una intención exclusiva por presentación para evitar reintentos automáticos de resultados inciertos.

## Emojis en `20extra_royal` y nueva `agenda_regalo` — 01/10/2026, 09:46–09:47 Argentina

La consulta de las 09:45 confirmó las cuatro promociones anteriores aprobadas tanto en Meta como en el panel. Por solicitud del titular, se editó exclusivamente el BODY de `20extra_royal` sobre su ID Meta existente `1953795725580742`:

> Hola {{1}} 👋 ¿Sabías que podés llevarte un 20% extra en tu próxima compra? 🎁 Respondé EXTRA y te enviamos la info ✅

Se conservaron nombre, idioma `es_AR`, categoría `MARKETING`, ejemplo `Nombre cliente` y los botones `EXTRA` / `Mas info`. El POST de edición devolvió `success: true`; la lectura posterior confirmó el texto exacto y `PENDING`. Se actualizaron BODY, copia histórica body y estado `EN_REVISION` del registro local, con coincidencia de identidad y contenido previo. Lectura posterior al commit correcta. Evidencia: `templates-20261001-20extra_royal-emoji-edit-receipt.json` y `templates-20261001-20extra_royal-2026-10-01T12-46-44-336Z.json`.

Después, el titular solicitó agregar el borrador existente `agenda_regalo`. Se presentó conservando contenido, ejemplos y botones guardados:

> Hola {{1}} 👋 Agendá nuestro nuevo número y te regalamos $3.000 en tu próxima compra 🎁 ¡No te lo pierdas!

- Registro local: `cd0eccc1-8663-4a4d-b39d-c4d93f87b32b`.
- ID Meta: `2017764002274755`; idioma `es_AR`; categoría `MARKETING`.
- Botones: `Quiero mi regalo` y `Enviame el nuevo numero`.
- Meta confirmó `PENDING`; el registro original quedó vinculado a la WABA y al ID Meta, con `EN_REVISION` verificado después del commit.

Evidencia: `templates-20261001-agenda_regalo-receipt.json` y `templates-20261001-agenda_regalo-2026-10-01T12-47-27-601Z.json`, en `.local-tools/whatsapp-api-audit/`. No se enviaron mensajes ni se iniciaron campañas.

## Emojis en las plantillas restantes — 01/10/2026, 10:10–10:12 Argentina

El titular pidió mejorar las demás plantillas que no tuvieran emojis. Se revisó el catálogo completo del panel y sus versiones en Meta: de ocho plantillas, cuatro no contenían emojis. `20extra_royal` con su texto actualizado y `agenda_regalo` ya figuraban aprobadas en ambos sistemas a las 10:08 Argentina.

Se editaron las cuatro identificadas sobre sus IDs Meta existentes, conservando ofertas, idiomas, categorías, variables, ejemplos, botones y pies de página. Meta confirmó `success: true` en cada edición; las consultas posteriores confirmaron los cuerpos nuevos y `PENDING`. Los registros originales del panel quedaron actualizados y verificados mediante lectura posterior al commit.

| Plantilla | Cuerpo actualizado |
| --- | --- |
| `30extra_royal` | Hola {{1}} 👋 ¿Sabías que podés llevarte un 30% extra en tu próxima compra? 🎁 Respondé EXTRA y te enviamos la info ✅ |
| `regalo3000` | Hola {{1}} 👋 ¡Tenés $3.000 de regalo para tu próxima compra! 🎁 Respondé EXTRA y te lo acreditamos en tu cuenta al instante ✅ |
| `regalo5000` | Hola {{1}} 👋 ¡Tenés $5.000 de regalo para tu próxima compra! 🎁 Respondé EXTRA y te lo acreditamos en tu cuenta al instante ✅ |
| `solbatt_prueba_integracion` | Hola 👋 Somos Solbatt. Este mensaje es una prueba de nuestra integración con WhatsApp. |

La edición de prueba mantuvo su pie de baja. Se respetaron las plantillas que ya tenían emojis. No se enviaron mensajes, iniciaron campañas ni desplegó código de la aplicación. Los estados `PENDING` documentan las lecturas inmediatamente posteriores a cada edición, no una aprobación definitiva.

Evidencia privada sin secretos: `templates-20261001-all-preflight.json`, los cuatro archivos `templates-20261001-<nombre>-emoji-edit-receipt.json` y los reportes fechados entre `2026-10-01T13-09-34-835Z` y `2026-10-01T13-11-33-491Z`, bajo `.local-tools/whatsapp-api-audit/`.
