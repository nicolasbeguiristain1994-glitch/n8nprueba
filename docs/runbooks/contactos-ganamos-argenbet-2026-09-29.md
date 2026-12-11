# Detección de Ganamos y Argenbet — 29/09/2026

Corrección aplicada en producción a las 11:29:14 UTC (08:29 Argentina), commit `3229ad7`, rama local `integration/contactos-production-20260928`, migración `132_contacts_ganamos_argenbet_detection.sql`. Es una corrección de función/trigger y datos PostgreSQL; el panel sigue en el despliegue `984426e4-5ec8-4a94-b58f-2ae368030af7`. No requiere reemplazar la imagen ni modificar el worker.

## Causa y alcance

El detector `compute_contact_platforms()` sólo reconocía Zeus y Bet30. Ganamos y Argenbet quedaban visibles únicamente cuando había un vínculo explícito con plataforma, dejando fuera de los filtros contactos cuyos nombres identificaban esas plataformas, incluso con niveles existentes. El usuario confirmó que faltaban usuarios/niveles en resultados, no que el problema fueran las casillas de selección.

Se amplió `preserve_explicit_casino_platforms()` con un detector conservador por tokens de nombre y cuentas declaradas, conforme a los sufijos observados en las fuentes conocidas. Exige un nombre alfanumérico con dígitos antes del sufijo; ignora nombres comunes y correos. Una plataforma explícita de la misma cuenta tiene prioridad sobre el sufijo. Soporta varias cuentas/plataformas en un contacto y preserva Zeus/Bet30 existentes.

**La marca de plataforma sirve para descubrimiento y filtrado; no prueba una asociación financiera.** No se crean vínculos por parecido, no se asignan niveles a partir del sufijo y no se mezclan saldos de homónimos. La segmentación financiera continúa usando cuentas respaldadas por sus fuentes. Hay contactos sin historial disponible que seguirán sin nivel y quedarán fuera si se seleccionan niveles concretos. Las fuentes de Ganamos/Argenbet consultadas llegan al 22/23 de septiembre; esta corrección no afirma actualizarlas.

## Resultado

Se modificó `platforms` de 1.627 contactos, sin cambiar campos adicionales salvo los timestamps que eventualmente mantenga un trigger. Comparación completa de registros: cero diferencias fuera de `platforms`/`updated_at`; niveles, cuentas, teléfonos, consentimiento y métricas preservados.

| Filtro | Antes | Después |
| --- | ---: | ---: |
| Ganamos, sin otros filtros | 165 | 1.578 |
| Argenbet, sin otros filtros | 25 | 242 |
| Ganamos + royal + medio/vip/vip_medio/vip_alto/super_vip | 2 | 7 |
| Argenbet + royal + esos cinco niveles | 0 | 1 |

La actualización es idempotente y el trigger conserva la detección en nuevas importaciones, cambios de nombre y enriquecimiento diario de cuentas. No se modificaron niveles ni se disparó un recálculo financiero innecesario.

## Verificaciones y respaldo

- 14 pruebas PostgreSQL locales aprobadas: ambas plataformas, variantes de sufijos, varias cuentas, exclusión de nombres/correos, prioridad explícita, preservación de niveles y timestamps, registros eliminados, nuevas inserciones, enriquecimiento diario e idempotencia.
- Migración aplicada primero en staging aislado; contacto ficticio con Ganamos/Argenbet y nivel medio validado mediante listado, selección y CSV con agente royal y niveles.
- Ensayo productivo completo con rollback: mismo impacto de 1.627 contactos, cero cambios en otros campos y cero marcas pendientes conforme a las reglas.
- Aplicación productiva transaccional con respaldo leído nuevamente y SHA-256 verificado antes de confirmar.
- Smoke HTTP productivo final a las 11:29:56 UTC: los cuatro filtros de la tabla devolvieron HTTP 200; paridad de conteo/listado, selección y CSV aprobada.
- Código conservado en rama aislada; archivos locales del usuario sin reemplazar. PostgreSQL temporal detenido tras las pruebas.

Evidencia privada: `.local-tools/contacts-integration-20260928/platform-detection-production-apply-backup.private.json` (función anterior y registros afectados), `platform-detection-production-apply-after.private.json`, `platform-detection-production-apply-report.json`, `platform-detection-production-http.json` y archivos equivalentes de ensayo/staging. SHA-256 del respaldo aplicado: `b7f78ec8a65ceed7835d1789393c5f322b4007dd4d1232cb1348bb6850dba32b`.

Para rollback, restaurar en una transacción la definición anterior de `preserve_explicit_casino_platforms()` y las plataformas respaldadas sólo donde coincidan con el estado posterior guardado. Abortarlo si cambió alguna plataforma desde la aplicación; no sobrescribir asociaciones nuevas. La imagen anterior por sí sola no revierte esta migración.
