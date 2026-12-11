# Efectividad de campañas — 2 de octubre de 2026

Publicado en Railway: deployment `8d180dde-da8e-41d8-ad8a-a3469eb984d0`, estado
`SUCCESS`, commit `41606a758ddd33d634f24ab795a1fb9088575a3c`.
La versión parte del commit productivo `2266c8f` y conserva sus cambios de
migraciones y visibilidad. Rama local: `codex/campaign-effectiveness`, en
`.local-tools/campaign-effectiveness-worktree`. No se publicó el árbol principal.

## Definición

Cada destinatario con envío exitoso cuenta como efectivo si una carga positiva
de su cuenta ocurre después del envío y hasta 24 horas inclusive. La tasa divide
efectivos por enviados; las cargas sin hora exacta, bonos, retiros y envíos fallidos
no generan conversiones. Se preserva el resultado vigente del último intento de
envío y se usa su hora real antes de recurrir a registros históricos.

El cruce de cuentas conserva las cuatro reglas de la vista productiva
`casino_contact_account_links`, restringiendo primero los contactos a los
destinatarios. La ambigüedad entre plataformas se calcula con todas las cuentas
del mismo nombre. Las campañas se evalúan independientemente; una carga puede
coincidir con ventanas de varias campañas. Cada transacción se suma una vez por
campaña, incluso si una cuenta corresponde a varios contactos.

La pantalla incluye cantidad y tasa, montos cargados, destinatarios efectivos,
ventanas abiertas y cobertura faltante. El CSV comparte las métricas. El monto
apostado figura como no disponible: las integraciones actuales registran cargas
y retiros, no apuestas.

## Validación y publicación

- Comparación de sólo lectura en un mismo snapshot: igualdad completa de los
  resultados de seis campañas, incluidos los detalles por destinatario. La
  consulta bajó de 6.409 ms a 1.463 ms en esa comparación.
- 26 pruebas específicas de PostgreSQL e interfaz aprobadas.
- Validación de publicación: 12 pruebas operativas, 1.591 pruebas frontend y
  32 pruebas adicionales de conversaciones Cloud aprobadas; TypeScript y
  compilación con Node 20 y Next.js 16.2.3 correctas. Las suites optativas de
  PostgreSQL que no corresponden al alcance conservan sus condiciones de omisión.
- Migración 142 aplicada mediante el ejecutor verificado: dos índices concurrentes,
  ambos válidos y listos. Registro de migraciones sin pendientes. La postcondición
  comprueba tabla, columnas, predicados y estado de los dos índices.
- `/release.json` confirma el commit exacto. Listado de campañas, detalle, CSV,
  página de estadísticas y login respondieron 200. Sin sesión, la API respondió 401.
- Se comprobó que el JavaScript servido contiene la nueva vista. La comprobación
  visual adicional no pudo completarse por un timeout del control de navegador.

En la verificación del 02/10, aproximadamente a las 11:13 ART, `Vip Bigwin`
mostró 22 efectivos (28,9 %), 52 cargas y $ 1.302.730. Las 76 ventanas de envío
seguían abiertas: son resultados provisionales sobre movimientos sincronizados.

Evidencia sin credenciales en `.local-tools/campaign-effectiveness-20261002/`:
`validation.log`, `parity.json`, `deploy.log`, `live-verification.json`.
Artefacto publicado: `/private/tmp/campaign-effectiveness-release-20261002`.

Para revertir, preparar un nuevo commit sobre la versión activa que retire esta
funcionalidad y usar el mismo publicador verificado. Los índices son compatibles
con la versión previa y pueden conservarse. No modificar el registro de migraciones
ni volver a desplegar una versión anterior que suprima cambios ajenos posteriores.
