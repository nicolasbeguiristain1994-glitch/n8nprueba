# Rediseño del CRM y publicación — 1 de octubre de 2026

## Alcance

Sistema visual neutro con acento índigo, navegación agrupada, tablas compactas,
formularios y modales consistentes, estados de carga/error/vacío, modo oscuro,
navegación por teclado y adaptación a escritorio y celular.

El frontend se integró sobre el paquete exacto del despliegue de producción
`090ab8af-d0f3-470a-b9f1-1738b59b596a`, conservado en
`/private/tmp/panel-completion-20260930`. Se verificaron los hashes del manifiesto
de esa publicación antes de la integración.

El candidato está en `/private/tmp/crm-premium-release-20261001`. El workspace
principal contiene otros trabajos y no equivale a este paquete. No publicarlo
completo suponiendo que coincide con producción.

Se conservaron las correcciones de producción en selección masiva e historial
de contactos, acceso administrativo a Monitoreo y sincronización del dashboard.
El paquete no incorpora la barra local de sincronización cuyo contrato API es
distinto del publicado. No se modificaron APIs, permisos, base de datos,
dependencias, variables del servicio, worker ni programación de procesos.

## Validación antes del despliegue

- Revisión local de 20 pantallas en 1440, 768 y 390 px; contactos y dashboard
  también en 320 px.
- Candidato: build completo y TypeScript aprobados, usando Next.js 16.2.3 y las
  dependencias de producción. Se corrigió una opción inválida en una prueba de
  Reportes sin cambiar su comportamiento.
- Pruebas de interfaz: 124 aprobadas en 16 suites.
- Comprobación adicional de navegación, audiencias/historial de contactos,
  selectores y retiro de Calentamiento: 33 aprobadas en 5 suites. La suite de
  navegación se repite respecto del grupo anterior; no son 157 casos únicos.
- Comparación de fuentes: 94 archivos cambiados, sin eliminaciones ni cambios
  de backend o dependencias.

## Despliegue

- Proyecto Railway: `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`.
- Servicio: `5ed7c2b8-9348-4269-b291-4043a0dce5b4` (`whatsapp-panel`).
- Entorno: `17914f22-09e8-4969-ab1e-1ae6db094baa` (producción).
- Despliegue: `0dc24377-2f35-4a90-b6d3-d740cfa144cb`, `SUCCESS` confirmado
  a las 08:32:48 ART. El healthcheck de Railway sobre `/login` pasó.
- URL: https://whatsapp-panel-production-f768.up.railway.app/.
- Versión anterior para recuperación: `090ab8af-d0f3-470a-b9f1-1738b59b596a`.

## Evidencia

En `.local-tools/ui-review/`: `production-release-manifest.json` registra los
hashes de todas las fuentes y los archivos cambiados; `production-upload.json`
identifica el despliegue. `verify-production.cjs` comprueba el estado SUCCESS,
accesos públicos/privados y pantallas con datos reales, usando consultas de
solo lectura y bloqueando escrituras desde el navegador de revisión. Las
credenciales se usan en memoria, sin incluirlas en el informe.

La confirmación posterior al despliegue se registra en
`production-verification.json`, con capturas `production-*.png`.

## Revisión con datos de producción

La primera publicación pasó 13 comprobaciones HTTP de sesión, permisos y APIs.
El recorrido de escritorio/celular verificó Dashboard, Contactos, Campañas,
Conversaciones, Líneas, Ajustes, Reportes y Monitoreo, sin errores JavaScript.
Detectó un desborde móvil de las etiquetas en contactos con varias plataformas.
Se corrigió permitiendo que esas etiquetas ocupen varias líneas y que la
paginación se ajuste al ancho disponible. La prueba local posterior incluyó
cuatro plataformas, nombres largos y 225.339 resultados simulados: sin desbordes
en 1440, 768, 390 y 320 px; formulario de contacto también contenido en 320 px.
Esos datos simulados existieron sólo en las respuestas interceptadas del
navegador de pruebas.

El build final volvió a pasar. **La publicación definitiva es
`f6bff03c-e3c4-44ca-b9de-eb6491ae8a75`, SUCCESS confirmado a las 08:38:04 ART.**
Su healthcheck y las 13 comprobaciones HTTP pasaron nuevamente. La primera
comprobación se conserva en `production-verification-initial.json`; no se
ocultó el hallazgo.

La verificación final sobre esta versión terminó con **13/13 comprobaciones
HTTP aprobadas y 16/16 vistas sin desbordes** (8 pantallas, escritorio y celular),
sin errores JavaScript. Se verificaron además la apertura/cierre del formulario
de Contactos y el foco/tecla Escape del menú móvil. No se enviaron mensajes ni se
guardaron cambios de datos durante la revisión.
