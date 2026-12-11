# Conversaciones por campaña y nivel — 2026-10-01

## Comportamiento

La bandeja muestra el nivel exacto del contacto en la lista, la cabecera y la ficha lateral: Super VIP, VIP alto, VIP medio, VIP bajo, Medio y Bajo. También conserva las clasificaciones antiguas Casual, Regular y Whale cuando están guardadas en el contacto. Sin nivel se reserva para contactos sin clasificación; no se modifican sus datos ni se recalculan niveles.

Cada chat muestra su campaña más reciente y la cantidad de campañas adicionales. La ficha lateral incluye el historial. El filtro por campaña encuentra un contacto en cualquiera de sus campañas registradas, y muestra la campaña seleccionada en la lista y la cabecera. Solo los mensajes salientes enviados, entregados o leídos establecen esa relación; los pendientes y fallidos quedan fuera. Los mensajes manuales y las respuestas conservan el historial.

Los filtros de campaña y nivel se combinan y se aplican en SQL antes de paginar. Las opciones de campañas abarcan toda la bandeja visible. Se mantienen la visibilidad de líneas Cloud, la deduplicación de mensajes y la selección de la línea receptora para respuestas. La actualización periódica conserva las páginas cargadas e ignora respuestas de filtros anteriores.

## Paquetes y publicación

- Base previa a esta funcionalidad: `c1d5e974-fad8-46d9-8a85-0e445ca7d79f`, snapshot `/private/tmp/dashboard-classification-release-20261001`.
- Primera publicación: `04aaa6ef-bf28-4bc2-8ab1-499d622806f9`, con 16 archivos agregados o modificados y ninguna eliminación.
- Paquete final: `/private/tmp/conversations-classification-final-20261001`.
- Despliegue final: `e049259c-ab30-43ff-83fe-27925651cf40`.
- La revisión con datos reales detectó dos contactos con clasificación Casual. El paquete final incluye compatibilidad explícita con los valores anteriores del enum, sin reclasificarlos.
- Los 933 archivos del paquete se verifican mediante hashes. Se preservan las mejoras de rendimiento y del dashboard publicadas antes de esta funcionalidad. No se copia el directorio de trabajo completo.
- No requiere migraciones ni modificaciones de datos.

## Validación

- Compilación completa con Node 20 y Next.js 16.2.3, las dependencias del paquete de producción.
- 58 pruebas correctas de interfaz, hook, actualización en tiempo real, respuestas y consultas sobre PostgreSQL local.
- Preflight en producción dentro de una transacción de solo lectura y snapshot consistente: 113 chats, cuatro campañas, y cobertura de todos los chats mediante los filtros de nivel, incluidos dos Casual y 13 Sin nivel.
- Evidencia inicial: `.local-tools/conversations-classification-release/`.
- Evidencia final, manifiesto, compilación, pruebas, estado y verificación publicada: `.local-tools/conversations-classification-final/`.
- La revisión publicada usa solicitudes de lectura. Los envíos y demás escrituras se bloquean en el navegador de verificación.

Despliegue final confirmado en estado `SUCCESS`. La verificación publicada terminó a las 19:36:55 ART: 14 controles HTTP correctos, filtros combinados, etiquetas de niveles actuales y anteriores, escritorio y móvil sin desbordes horizontales y sin errores JavaScript. Evidencia en `status.json`, `verification.json`, `production-1440.png` y `production-390.png` del directorio final.

## Reversión

Para retirar completamente esta funcionalidad, restaurar el despliegue base `c1d5e974-fad8-46d9-8a85-0e445ca7d79f`. No se necesitan cambios en la base de datos. Para una publicación posterior, partir del manifiesto del paquete final y comprobar primero cuál es el despliegue activo.
