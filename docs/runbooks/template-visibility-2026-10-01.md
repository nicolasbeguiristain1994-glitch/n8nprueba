# Recuperación de visibilidad de plantillas — 2026-10-01

## Causa

La cuenta administradora afectada no tenía ninguna línea accesible. Las ocho
plantillas existentes y aprobadas pertenecían a la WABA de Solbatt, cuya línea
activa pertenecía a otra cuenta administradora. El filtro de `/api/templates`
devolvía correctamente una lista vacía para ese alcance.

Además, `get_accessible_line_ids` ignoraba los permisos compartidos directamente
con un administrador: su rama solo consideraba permisos de sus usuarios
gestionados, aunque la API permite al superadministrador compartir con cualquier
usuario activo.

## Corrección aplicada

- Migración `137_admin_direct_line_grants.sql`: incluye los permisos directos en
  la rama de administradores. Conserva propiedad, jerarquía, líneas de sistema,
  permisos heredados y denegación para usuarios inactivos o inexistentes.
- Asignación explícita de la única línea Cloud activa de Solbatt a la cuenta
  afectada, mediante `line_grants`, registrada en `rbac_audit_log`.
- La cuenta conserva su rol y no se convierte en superadministradora. El permiso
  compartido permite ver y usar esa línea conforme a las reglas existentes.
- No se editaron plantillas, usuarios, propietarios ni campañas. Ningún otro
  usuario ganó acceso a líneas. No fue necesario desplegar la aplicación.

## Validación

- 39 pruebas aprobadas: permisos directos, revocación, usuarios inactivos,
  aislamiento entre administradores, catálogo de WABA, permisos heredados,
  repetición de la migración y rutas de gestión de permisos.
- Ensayo transaccional real con reversión antes de aplicar. Resultado esperado:
  0 → 1 línea accesible y 0 → 8 plantillas para la cuenta afectada.
- Aplicación confirmada y consulta posterior fuera de la transacción: ocho
  plantillas visibles. Se compararon los permisos de todas las demás cuentas y
  huellas de usuarios/plantillas para verificar que se conservaran.
- Login real de la cuenta afectada: HTTP 200. `GET /api/templates` con esa sesión:
  HTTP 200 y las ocho plantillas aprobadas, incluidas `agenda_regalo`,
  `regalo5000`, `regalo3000`, `30extra_royal`, `clientes_inactivos`,
  `campa_prueba`, `20extra_royal` y `solbatt_prueba_integracion`.
- Pantalla de producción comprobada con la sesión real de esa cuenta: ocho filas
  visibles, sin estado vacío ni errores JavaScript. Captura `templates-restored.png`.
  La comprobación visual obtuvo la sesión mediante el login normal por API.
- Evidencia privada: `.local-tools/template-visibility-20261001/`, incluidos
  ensayo, aplicación, definición anterior de la función y verificación de interfaz.

## Reversión

Identificar el permiso agregado en `applied.json` y eliminar exclusivamente ese
registro de `line_grants`, dejando constancia en auditoría. Su revocación es
inmediata. Si fuera necesario revertir la función, revisar primero si se crearon
nuevos permisos directos para administradores y restaurar la definición exacta
de `function-before.sql` en una transacción. No eliminar plantillas.
