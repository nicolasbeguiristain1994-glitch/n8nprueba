# Publicación del dashboard — 23 de septiembre de 2026

## Fuente de la entrega

El usuario trajo `royalpulse-fuentes-produccion.zip` desde su otra Mac. Se verificaron las 755 entradas del manifiesto de transferencia. La fuente recuperada corresponde al snapshot del despliegue `6069d9ce-6b08-4b41-8f35-5cb355328c2a` del 17 de septiembre, basado en `7c72ff10bf2a7529b1ccd10a9127631dc928edf3` más los cambios documentados del importador Excel.

La fuente recuperada está en `.local-tools/dashboard-production/recovered/whatsapp-automation-platform`. El candidato integrado está en `.local-tools/dashboard-production/release`; **no equivale al árbol de trabajo principal**. No publicar este último suponiendo que contiene Monitoreo: todavía conserva otros trabajos locales separados.

Se integraron los 19 archivos del dashboard y el helper de plataformas/agentes. Se mantuvo la acción de sincronización del dashboard publicado, sin añadir la barra local que exige la migración 128. Se conservaron las rutas de Monitoreo, autenticación, backend de sincronización, Dockerfile y ambos lockfiles del snapshot.

El JSON de configuración de plataformas fue restaurado desde la copia del runtime de producción ya recuperada, verificando su SHA-256 contra el manifiesto original. **El candidato contiene configuración privada: no compartirlo ni subirlo a un repositorio público.** El ZIP de transferencia original conserva su saneamiento.

## Validación del candidato integrado

- Instalación limpia de dependencias frontend desde el lockfile.
- Node 20.20.2, Next.js 16.2.3: compilación y TypeScript aprobados.
- 10 pruebas de dashboard y 68 de Monitoreo/sincronización aprobadas.
- 3 pruebas contra PostgreSQL de producción aprobadas, dentro de una transacción `REPEATABLE READ READ ONLY` con rollback. Comprueban resumen/Caja para las cuatro plataformas, cuentas/segmentos y consultas de CRM; no modifican datos.
- Confirmado `CASINO_SYNC_PAUSED=1` antes de publicar. Sin migraciones, reactivación de tareas ni despliegue del worker.

## Despliegue

- Proyecto: `b415f700-4a7f-44c5-9ae9-f8c97a2c0521`.
- Servicio: `5ed7c2b8-9348-4269-b291-4043a0dce5b4` (`whatsapp-panel`).
- Entorno: `17914f22-09e8-4969-ab1e-1ae6db094baa` (producción).
- Deployment definitivo: `2222cf19-c2b7-4440-96ac-1d6ecc79d0de` (SUCCESS). Primera publicación de estas mejoras: `b95834a5-c291-447d-8ade-c4a35e5ba703`; el definitivo ajusta únicamente el texto de ayuda del botón de sincronización.
- Anterior, disponible para recuperación: `6069d9ce-6b08-4b41-8f35-5cb355328c2a` (`canRollback` y `canRedeploy` verificados).
- Estado final: SUCCESS. Revisión autenticada en Chrome: resumen de las cuatro plataformas, filtro Ganamos/adminbtc y Caja correctos; Monitoreo carga datos y muestra la importación pausada. La recarga final confirma la etiqueta corregida.
- Comprobaciones sin sesión: `/login` 200, páginas privadas redirigen al login, API de resumen y Monitoreo devuelven 401.
- Worker sin cambios: deployment `102fffd3-de07-4d71-a40b-79b9694add11`.
- Acceso verificado: https://whatsapp-panel-production-f768.up.railway.app/. `royalpulse.tech` resuelve a `198.54.117.242` y rechaza HTTPS desde esta Mac; no se modificó DNS.

El directorio de subida se preparó sólo con fuentes, sin `node_modules`, `.next`, `.env` privados, historial Git ni archivos operativos ajenos al despliegue. El manifiesto y los registros de validación están en `.local-tools/dashboard-production/`.
