# Preparación de WhatsApp API para campañas — 27/09/2026

## Uso

En **Campañas → Estado de WhatsApp API → Revisar WhatsApp API**, consultar las líneas Cloud accesibles al usuario. La consulta es manual y no se repite con el sondeo de campañas. El bloque se puede ocultar.

Muestra estado de línea y número, conexión registrada, habilitación para campañas, usos permitidos, presencia del token, vencimiento, plantillas aprobadas sincronizadas de su cuenta y última recepción de webhook. Las fechas se muestran en horario de Argentina, con formato de 24 horas.

Un resultado sin bloqueos significa sólo que estas comprobaciones locales pasaron. El diagnóstico no consulta Meta en vivo, no descifra tokens, no renueva credenciales, no habilita líneas ni envía mensajes. No certifica facturación, consentimiento, cuotas disponibles o condiciones específicas del destinatario.

## Estado comprobado de Solbatt

Consulta de producción de sólo lectura del 27/09/2026 22:16 Argentina:

- Línea y número activos, conexión registrada y uso de campañas permitido.
- Envíos de campañas deshabilitados.
- Token almacenado; vencimiento registrado: **26/11/2026 18:55:28 Argentina**.
- **0 plantillas aprobadas sincronizadas**.
- Existe recepción de webhook registrada. Su antigüedad no se interpreta como una falla.

Para una campaña con plantilla: crear y obtener aprobación de la plantilla en Meta, sincronizarla desde Nueva campaña y completar la prueba controlada antes de habilitar envíos. La preparación de campañas no modifica el estado de la línea.

## Implementación y controles

- `GET /api/campaigns/cloud-readiness` requiere `campaigns:read` y filtra por `getAccessibleLineIds`. Sólo superadministrador tiene alcance global; lista de permisos vacía no devuelve líneas.
- Consulta única `SELECT`: parte de las líneas Cloud y conserva mediante `LEFT JOIN` las que aún no tienen un número vinculado. Las plantillas cuentan sólo con la misma WABA, estado APROBADA e identificador de Meta no vacío.
- El token se consulta únicamente como booleano de presencia. No se devuelve su valor ni el cifrado. Un token sin fecha de vencimiento se informa como desconocido; no se supone perpetuo. Se advierte cuando falta una semana o menos.
- Errores de permisos y consultas se muestran como errores, nunca como un catálogo vacío. Respuesta sin caché; la interfaz cancela consultas al desmontarse y descarta respuestas obsoletas.

## Verificación

- 51 pruebas de backend y componentes aprobadas, incluyendo regresión del formulario de Campañas.
- Compilación Next de producción con Node 20 y verificación TypeScript correctas.
- Consulta SQL final ejecutada en transacción de sólo lectura en producción: 743 ms. Alcance sin líneas y alcance con identificador inexistente devolvieron cero filas; no se seleccionaron secretos.
- Fuente de publicación reconstruida desde el despliegue anterior `deb0001b-d12a-4ea4-8760-03d97b713954`; sólo seis archivos de esta mejora superpuestos. Manifiesto de 831 archivos comprobado por SHA-256.
- Implementación delegada a Claude Code, con revisión independiente. Evidencias locales: `.local-tools/cloud-preflight-20260927/`.

## Publicación

Despliegue `0bbfac7b-9997-4abe-98af-7f75ea110a24`, **SUCCESS** en Railway, iniciado el 27/09/2026 a las 22:17 Argentina.

Comprobación visual autenticada a las 22:22 Argentina: el botón Revisar WhatsApp API mostró Solbatt con línea/número activos, conexión registrada, uso de campañas permitido, token almacenado y vencimiento 26/11/2026 18:55:28; dos bloqueos: envíos deshabilitados y 0 plantillas aprobadas sincronizadas. Mostró correctamente el último webhook, sin tratarlo como falla. Campañas existentes conservaron sus estados.

La ruta publicada devuelve 401 sin sesión. No se activaron envíos, no se ejecutó el cron manualmente ni se enviaron mensajes a contactos.
