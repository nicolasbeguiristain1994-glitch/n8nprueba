# Guardado de plantillas — 28/09/2026

## Diagnóstico confirmado

El guardado en producción falló porque `whatsapp_templates.domain` es `NOT NULL` y la inserción no le daba un valor. La tabla histórica también exige `body` sin valor predeterminado y limita `name` a `VARCHAR(100)`. El código asumía la variante moderna, que no tiene `domain` ni `body`, y admitía nombres de hasta 255 caracteres. La misma incompatibilidad afectaba a «Sincronizar desde Meta».

## Corrección

- `template-storage.ts` detecta las columnas históricas mediante el catálogo de PostgreSQL. Crear un borrador completa `domain=general` y copia el texto de BODY a `body` sólo cuando esas columnas existen. Usa fragmentos SQL fijos y parámetros; no requiere migraciones ni cambios de esquema.
- Editar mantiene `body` y BODY coherentes en la misma escritura y conserva el `domain` existente. La sincronización completa ambas columnas al insertar; al actualizar conserva el dominio anterior y refleja el cuerpo de Meta. Mantiene las transacciones, el aislamiento por WABA y el bloqueo de edición local de plantillas importadas.
- La interfaz y las rutas comparten validaciones: nombre normalizado de hasta 100 caracteres, BODY obligatorio, límites de componentes, variables consecutivas con ejemplos explícitos y errores por campo. Se rechazan llaves extra junto a variables, URL ajenas a HTTP/HTTPS y teléfonos de más de 15 dígitos. Las llaves literales separadas y las variables válidas consecutivas se conservan.
- El editor incorpora `es_AR`. El modal usa el ancho correcto en escritorio y una columna en pantallas pequeñas.

La plantilla neutral `solbatt_prueba_integracion` ya estaba aprobada e incorporada antes de este cambio; ver [registro previo](solbatt-test-template-2026-09-28.md). Su dominio existente `support`, su cuerpo y sus componentes deben conservarse. Esta corrección no presenta plantillas a Meta ni envía mensajes; guardar crea o modifica un borrador local, y sincronizar sólo actualiza el catálogo local.

## Validación

- Compilación de producción aprobada.
- PostgreSQL real: 14 pruebas independientes y 10 pruebas de la implementación de Claude aprobadas. Cubren tablas históricas y modernas, columnas opcionales, preservación de dominio/cuerpo, conflictos y rollback por WABA.
- Validación compartida: 32 pruebas aprobadas. Página de plantillas: 7 pruebas aprobadas.
- 39 pruebas existentes: se corrigieron mocks obsoletos. Las 10 fallas originales de esos fixtures se reprodujeron contra la base anterior, antes de atribuirlas al cambio.
- Suite final consolidada: **223 pruebas aprobadas en 14 suites**, incluidas 24 contra PostgreSQL real con tablas temporales y reversión. Compilación Next.js 16.2.3 y comprobación TypeScript aprobadas.

## Despliegue y comprobación de producción

- Despliegue `fd550d54-fdfd-4dd6-8225-6b9380564306`, iniciado el 28/09/2026 a las 14:10:37 de Argentina: **SUCCESS**. Proyecto `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`, servicio `whatsapp-panel`, entorno `production`. Se conservó la versión del despliegue anterior `ddb6e245-ae5b-4a0d-b026-ba69b809bf07`; se modificaron sólo los archivos de esta corrección. `/login` respondió 200 y `/api/templates` sin sesión respondió 401.
- Interfaz autenticada: se comprobó el error por nombre con `%`, variable sin ejemplo y botón vacío. Tras completar datos válidos, se creó y editó `solbatt_prueba_guardado_20260928`, idioma `es_AR`, con variable `{{1}}`, ejemplo explícito y respuesta rápida. El editor conservó los componentes al reabrir. Se verificó visualmente el ancho del modal en escritorio.
- El borrador neutral quedó guardado con ID `7ddd7429-6095-4997-a95a-8ec97d60024c`, estado `BORRADOR` y uso 0; no se presentó a Meta. Lectura posterior de PostgreSQL confirmó que `body` refleja el texto final de BODY.
- «Sincronizar desde Meta» informó **1 plantilla de 1 cuenta WABA**. Se cerró el formulario sin crear una campaña.
- Preservación de `solbatt_prueba_integracion`: comparación de sólo lectura antes/después idéntica para ID, nombre, idioma, estado aprobado, dominio `support`, cuerpo, componentes, identificadores Meta/WABA y uso 0.
- Evidencia local sin credenciales: `.local-tools/templates-save-20260928/` contiene `release-manifest.json` (841 hashes), `final-tests.log`, `build.log`, `deployment-status.json`, `production-smoke.json` y `records-before.json`/`records-after.json`. La carpeta candidata utilizada es `/private/tmp/royalpulse-template-save-_1ngtggt`.

La prueba de producción cubre guardado, edición e importación del catálogo existente. No prueba una nueva presentación o aprobación de Meta, que es un proceso distinto. No se verificó visualmente un dispositivo móvil; el cambio de disposición responsive cuenta con la prueba del componente.

En esta operación no se presentan nuevas plantillas, no se envían mensajes y no se habilitan campañas. Una aprobación o un envío de Meta pertenece a una operación distinta de este arreglo de guardado.
