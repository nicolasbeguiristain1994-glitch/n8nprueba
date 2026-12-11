# Rango configurable de inactividad — 24/09/2026

## Corrección posterior: último movimiento

La aclaración posterior del usuario reemplaza el criterio de última carga por
último movimiento financiero (carga o retiro). El filtro compara la antigüedad
del máximo de toda la historia vinculada: **más de 15 y hasta 180** incluye
16–180; excluye 15, 181 y 190. Un movimiento reciente impide que otro antiguo
dentro de la ventana haga aparecer al contacto. La fecha no se filtra antes del MAX.

El control se llama **Días sin movimientos** y explica ambas operaciones. Listado,
selección, conteo y CSV mantienen el mismo criterio. Sin historial identificable
el contacto queda fuera; los días se cuentan en calendario de Argentina.

Validación: nueve pruebas de contrato/interacción y cinco pruebas con PostgreSQL
local, tablas temporales y rollback aprobadas. Cubren límites 15/16/180/181/190,
retiro reciente con carga antigua, última actividad en otra plataforma, visibilidad,
selección y exportación. Build aislado Node 20/Next 16 y TypeScript aprobados.
Sondeo de sólo lectura en producción: Zeus 332 (5,2 s), Todos 427 (5,3 s).
Son resultados de ese momento, no cantidades fijas.

Fuente candidata: `.local-tools/inactivity-movements/release`, basada en el
snapshot publicado `ece3e131-968a-48f1-89ec-71209d2c2785`. Cinco archivos de
runtime modificados; paquete de 765 archivos sin env, dependencias ni symlinks.
Despliegue solicitado: `e599eb66-e729-4447-b51a-33f043e44478`.
Railway confirmó estado SUCCESS para este despliegue.
Imagen: `sha256:bd147899d07549052be79ba795e868ee696c2e5b66951119c53eee69db8ccffb`.
Comprobación autenticada en Chrome: **Más de 15 y hasta 180 días sin movimientos**,
**427 contactos** en Todos, coincidente con el sondeo SQL. Pestaña de entrega
con el ejemplo aplicado. Fuente vigente: `.local-tools/inactivity-movements/release`;
el snapshot `inactivity-filter/release` de la sección histórica ya quedó superado.
No se modificaron datos, esquema, cron ni reglas de asociación.

## Registro histórico anterior (criterio reemplazado)

El usuario pidió límites desde/hasta y confirmó expresamente que los días se
cuentan desde la última carga o depósito. El control es **Días sin cargar** en
Contactos y Segmentación. `Más de 15` y `Hasta 180` incluyen los días 16 a 180.
Los límites se pueden dejar vacíos; se admiten enteros 0–36500 y se rechazan
rangos invertidos o vacíos. Se cuentan días calendario de Argentina.

## Datos y consultas

- Se usa la última `casino_transactions.fecha` con `tipo='carga'`, enlazada
  mediante `casino_contact_account_links` por plataforma y nombre de cuenta.
- No se usa `contacts.last_activity_at` ni su `last_deposit_at` cacheado: el
  escritor legacy puede guardar allí una fecha de retiro y la carga diaria
  exacta actualiza ledger/perfiles, no esa caché de contactos.
- Con plataforma elegida se consulta sólo esa plataforma. En Todos, se toma
  la última carga de cualquiera de las cuentas vinculadas del contacto.
- Sin carga identificable no hay una antigüedad deducible: esos contactos se
  excluyen de un rango. No se adivinan asociaciones ambiguas ni se atribuyen
  movimientos `platform=NULL`. Las reglas existentes de bonos se conservan.
- El resultado depende de la historia efectivamente importada. No se afirma
  completitud de fuentes con cargas atrasadas o sin historia disponible.
- La resolución de cuentas se ejecuta una vez por petición, reutilizando IDs
  para página y total, sin caché temporal de datos financieros. Visibilidad,
  agentes permitidos, plataforma y otros filtros siguen aplicándose al resultado.
- La selección, descarga y creación de lista por filtros reciben el mismo rango.
  Se corrigió que select_all omitiera lista/etiqueta y que la descarga omitiera
  etiqueta. El export segmentado excluye contactos borrados y muestra días desde
  carga cuando se solicita un rango. No se genera una antigüedad ficticia sin rango.
- Respuestas tardías del listado no sustituyen resultados de filtros más nuevos.

## Validación

- Ocho pruebas de contrato y una prueba de interacción del control aprobadas.
- Cuatro pruebas con tablas temporales en PostgreSQL local y rollback aprobadas:
  cortes 15/16/180/181; retiro reciente que no reinicia el contador; otra plataforma;
  cuentas sin carga; contactos borrados; conteo/listado/selección/CSV consistentes;
  restricciones por operador, agente, etiqueta y lista; rechazo de rangos inválidos.
- TypeScript raíz correcto. Build aislado sobre la fuente vigente de producción
  aprobado con Node 20.20.2 y Next 16.2.3 (Webpack).
- Sondeo de sólo lectura en producción: rango 15–180, Zeus 328 contactos (8,6 s),
  consolidado 423 (5,5 s), antes de la optimización para no repetir ese cálculo
  en el conteo de la misma petición. Estos números son evidencia del sondeo,
  no valores constantes ni garantía de cobertura histórica.

## Publicación

Fuente base: `.local-tools/dashboard-production/release`, coincidente con el
despliegue `2222cf19-c2b7-4440-96ac-1d6ecc79d0de` que seguía en producción.
Se preparó `.local-tools/inactivity-filter/release` con siete archivos cambiados.
El paquete de subida contiene 765 archivos, sin `.env`, node_modules, `.next`
ni enlaces simbólicos; el manifiesto verificó que sólo difieren esos siete.

Servicio: `5ed7c2b8-9348-4269-b291-4043a0dce5b4` (`whatsapp-panel`).
Despliegue solicitado: `ece3e131-968a-48f1-89ec-71209d2c2785`.
No se aplicaron migraciones ni se modificaron los cron de casino. No hubo commits
ni push. Build e imagen publicados; healthcheck `/login` aprobado. Imagen:
`sha256:587b52c6e2479db088cd8394f6f4080a3bef5536e06e55d510bd5b1c58c871d2`.

Comprobación autenticada en Chrome: control **Días sin cargar** visible, ingreso
de 15/180 y aplicación correctos. Etiqueta final **Más de 15 y hasta 180 días sin
cargar**, **423 contactos** en Todos, coincidente con el sondeo SQL independiente.
Se dejó una pestaña de entrega con el ejemplo aplicado. No se crearon listas,
descargaron archivos con datos, eliminaron contactos ni enviaron comunicaciones.

La fuente publicada más reciente queda en `.local-tools/inactivity-filter/release`.
Para cambios posteriores, no volver a subir el snapshot del dashboard anterior
sin integrar estos siete archivos: se perdería este filtro.

Ideas propuestas, aún no implementadas: guardar rangos frecuentes y mostrar
columnas de última carga y días sin cargar. El rango ya se combina con los
filtros existentes de nivel, agente y plataforma.
