# Contactos con movimientos en un período — 24/09/2026

Pedido: además del rango de inactividad, buscar contactos con al menos un
movimiento dentro de una ventana de días transcurridos. Más de 15 y hasta 180
incluye eventos de hace 16–180 días; también incluye al contacto si tuvo otro
movimiento ayer. Cargas y retiros, días calendario de Argentina.

Dos controles en Contactos y Segmentación: Días sin movimientos y Con movimientos
en el período. Aplicar uno sustituye al otro para evitar sumar criterios con
significados distintos de forma inadvertida. Se conservan los otros filtros.
La consulta mantiene asociaciones existentes por cuenta/plataforma, visibilidad,
exclusiones de borrados y permisos. Sin movimientos identificables no se incluye.
La cobertura depende de los movimientos efectivamente importados.

El modo anterior toma MAX de toda la historia y aplica los límites después.
El modo nuevo filtra movimientos antes del MAX. El CSV identifica explícitamente
los días desde el último movimiento DENTRO del período. La API reutiliza los
parámetros de límites y agrega movimiento_modo=periodo; rechaza modos desconocidos.
Lista, conteo, selección total, listas por filtros y descargas transmiten ese modo.

Validación: 11 pruebas de contrato/interfaz y 7 pruebas con PostgreSQL local,
tablas temporales y rollback. Casos 15/16/180/181/190, movimiento más reciente,
retiros sin cargas, varias operaciones sin duplicados, filtro por plataforma,
restricciones de operador/agente/etiqueta/lista y exportación consistente.
Build aislado Node 20.20.2 y Next 16.2.3, incluido TypeScript, aprobado.
Sondeo SQL de sólo lectura: Zeus 2814 (6,4 s), Todas 3110 (5,3 s).
Los conteos son evidencia del momento y no cantidades fijas.

Fuente: .local-tools/movement-period/release, sobre el snapshot vigente
.local-tools/inactivity-movements/release (e599eb66-e729-4447-b51a-33f043e44478).
Siete archivos modificados; paquete de 765 archivos sin env, dependencias,
artefactos de compilación ni enlaces simbólicos. Manifiesto SHA256 guardado en
.local-tools/movement-period/manifest.json. No se subió el checkout completo.

Railway confirmó SUCCESS: `623568c9-ef9e-4957-92da-5346cc102d23`.
Imagen: `sha256:5d4c9c8ff4154be89d89e07bafa6de1b75c4580e244ee7ff6e0c2be947557d7b`.
Verificado en Chrome autenticado: control Con movimientos hace más de 15 y hasta
180 días, 3.110 contactos en Todos, coincidente con el sondeo SQL. Se dejó la
pestaña de entrega con el ejemplo aplicado. No se crearon listas ni enviaron mensajes.
La fuente vigente es .local-tools/movement-period/release; reemplaza los snapshots
anteriores del filtro para futuras publicaciones.
No se modificaron datos, esquema, sincronizaciones ni permisos. Sin commit/push.
