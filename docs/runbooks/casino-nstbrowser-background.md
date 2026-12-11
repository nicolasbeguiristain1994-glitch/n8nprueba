# Carga de Ganamos y Argenbet con Nstbrowser en segundo plano

## Recuperación manual del 20/11/2026 — continuar con agentes completos

El titular pidió actualizar también Zeus y Bet30 y dejar pendientes los agentes que no pudieran descargarse. Esta ejecución extraordinaria tuvo objetivo **19/11 inclusive**. Se añadió un recibo manual de un solo uso, vinculado al manifiesto y objetivo, con vencimiento y lista exacta de agentes publicados/pendientes. Cada agente publicado conserva todos los días exigidos por su cursor, páginas, día completo y mitades independientes, validación, preview e idempotencia. No cambia el runner programado ni su horario. Pasaron **35 pruebas en siete suites**, incluyendo rechazo de días omitidos, recibos vencidos o reutilizados y conservación del cursor pendiente. No se repitieron las pruebas históricas de pantalla bloqueada.

Ganamos: **5 agentes publicados hasta el 19/11**, 685 movimientos nuevos, contactos y prioridades verificados. Royal incluye 201 movimientos nuevos del 19/11. El Duende conserva el 18/11 por rechazo HTTP 403 del reporte; no se insistió ni se cambió de perfil. Betcoin conserva el 01/11 por la suspensión de credenciales ya solicitada. Se preservó el manifiesto completo y se creó uno derivado para los cinco agentes íntegros, sin alterar hashes ni fechas de originales.

Argenbet: estado **published**, 4 agentes publicados, 236 movimientos nuevos. Consultar los cursores y recálculos en la evidencia final. Zeus y Bet30: sus catorce agentes conservan el **09/11**; una comprobación normal de autenticación por plataforma confirmó HTTP 400 con OAuth invalid_grant. No se descargaron movimientos ni se publicaron lotes de esas dos fuentes; no hubo reintentos del mismo acceso rechazado. El cron Railway sí se ejecuta, por lo que este bloqueo actual no se atribuye al horario.

Evidencia agregada de los 25 cursores: `.local-tools/all-platforms-20261120/summary.json` y `verification-final.json`. Se verificaron los hashes, la organización de descargas, la salida del caffeinate propio y la liberación del lock local. La cobertura total sigue incompleta; contrastar siempre producción antes de retomar.

## Publicación verificada del 19/11/2026 — Royal primero y continuación completa

Por la instrucción expresa del titular, **Royal se publicó primero hasta el 18/11 inclusive**: 2.905 movimientos nuevos, 323 existentes reconocidos, 19 días completos con sus mitades y 57 archivos verificados. Corrida financiera `d70c3280-36b1-4229-b4ed-d49e67a0225e`. El fallo histórico de segmentación se conserva: contactos se recuperaron con commit y prioridades finalizaron correctamente en `ff780934-98f5-4ae1-93b6-7d79ff5dd211`, sin replay financiero. El recibo posterior acredita esa recuperación; no reinterpretar el fallo histórico como movimientos pendientes.

La continuación terminó con **Zeus, Royal, Bigwin, Farabet, Imperio y El Duende hasta el 18/11**, con contactos y prioridades verificados. Corrida `f31891bd-f3f6-4fd0-8a7b-0488f979e492`: 13.888 movimientos nuevos y 1.699 existentes reconocidos, 97 días por agente conciliados y 291 archivos aceptados con hashes válidos. Se reutilizaron originales compatibles y se descargaron 171 archivos nuevos de Farabet, Imperio y El Duende, sin reintentos. Royal no agregó nuevos movimientos en esta continuación. Total nuevo de ambas publicaciones: **16.793**.

**Ganamos/adminbtc continúa hasta el 01/11**, diferido por el titular hasta disponer de la contraseña vigente. No reintentar sus credenciales ni anunciar cobertura de los siete agentes. **Argenbet conserva los cuatro agentes hasta el 18/11**, con las mismas corridas y cursores previos: no se volvió a descargar ni importar. El resultado `complete_with_deferred` acredita los diez agentes activos, no los once.

Al cierre se verificaron los once cursores reales, recálculos, ausencia de trabajo activo, salida del caffeinate propio y liberación del lock local. Los originales nuevos están organizados; no quedaron archivos identificados de esta tarea sueltos en la raíz de Descargas. El LaunchAgent sigue habilitado exclusivamente a las **00:00 Argentina**, sin recuperaciones diurnas automáticas. La reparación de DNS y la exclusión temporal de Betcoin conservan sus autorizaciones anteriores. Contrastar esta evidencia con producción antes de cualquier nueva carga.

Evidencia: `.local-tools/nstbrowser-background/verification-final-2026-11-19T17-44-04-363Z.json`, `manual-20261119-after-royal/result.json` y `royal-priority-20261119/royal-publication-verified.json`.

## Royal primero — autorización extraordinaria del 19/11/2026

El titular pidió publicar Royal cuanto antes y continuar después con el resto. Esta excepción permite aplicar el lote completo de Ganamos/adminroyal hasta el 18/11 antes del lote de los otros agentes, con identidad actual, originales íntegros, todas las páginas, día y mitades, preview y recálculos. Se usa un recibo específico vinculado al ID del manifiesto, con vencimiento y consumo por corrida; no habilita lotes arbitrarios ni cambia el alcance programado. La continuación reutiliza originales compatibles y verifica cursores reales; adminbtc permanece diferido. Un fallo BROWSER_CONTROL_FAILED durante la identidad permite una única recuperación espaciada de control mediante navegación nueva en la sesión autorizada; nunca se aplica a rechazo del proveedor, credenciales inválidas o verificaciones. No atribuir ese fallo de control a bloqueo del proveedor.


## Alcance autorizado vigente — 19/11/2026

El titular informó que no tiene la contraseña vigente de Ganamos/adminbtc y pidió continuar con los otros agentes hasta avisar que dispone de la clave. Se difiere **únicamente Ganamos/adminbtc (Betcoin)** mediante `.local-tools/nstbrowser-background/agent-deferrals.json`. El lote diario autorizado de Ganamos incluye íntegros adminzeus, adminroyal, admbigwin, adminfara, adminimperio y duendeverde; Argenbet conserva los cuatro agentes, incluido adminbtc. Esta decisión reemplaza las prohibiciones históricas de excluir Betcoin. No reintentar su acceso hasta nueva instrucción/clave. Conservar intactos su histórico y cursor. Verificar siempre los once cursores y distinguir el éxito del alcance activo de la cobertura total. `complete_with_deferred` no significa siete agentes actualizados. Plan, validación, preview y apply siguen exigiendo el lote completo del alcance autorizado. Al recibir la clave, retirar la suspensión y crear un plan nuevo compatible con el alcance completo; nunca editar cursores. El horario sigue a las 00:00 Argentina, sin recuperaciones diurnas automáticas. La continuación extraordinaria de hoy está autorizada por el pedido del titular.

El titular autorizó completar esta integración el 04/11/2026 y bloqueó personalmente la pantalla para probarla. La lectura de la entrada individual del Llavero ya estaba autorizada. La configuración se limita a descargar Ganamos y Argenbet y publicar mediante los importadores existentes, con sus once agentes y destino habituales.

## Apertura reparada y cuentas verificadas — 19/11/2026

El titular autorizó expresamente cambiar sólo el proveedor de DNS seguro del perfil existente `Ana Martinez (baneada)` a **Cloudflare (1.1.1.1)** y confirmó que no hay un filtro de red que deba respetarse. Antes se usaba el predeterminado del sistema. Las consultas DNS UDP devolvían NXDOMAIN, mientras TCP y HTTPS resolvían el dominio. No se atribuyó el fallo a un componente concreto ni a antibot. Se realizó el cambio desde Nstchrome 149 y se verificó que el panel volvió a mostrar el formulario de acceso. No se modificaron DNS de macOS, proxy, huella, protecciones ni horario. Conservar este cambio autorizado; no revertirlo por la restricción histórica general de configuración.

Se verificó ingreso normal con usuario e ID visibles de **adminzeus, adminroyal, admbigwin, adminfara, adminimperio y duendeverde**. El Duende requirió un único reintento por un fallo transitorio de control anterior al envío del acceso. **adminbtc** respondió HTTP 400 y mostró expresamente `Invalid password or username`; se solicitó al titular actualizar sus entradas del archivo local autorizado, sin enviar contraseñas al chat. No presumir CAPTCHA ni reintentar esa cuenta sin nueva evidencia durante la reparación manual.

No se consultaron reportes ni se importaron movimientos. La última cobertura verificada sigue siendo Ganamos 01/11 y Argenbet 18/11. Mantener el lote completo de Ganamos; no excluir Betcoin ni publicar parcialmente. La comprobación de ingreso de las otras cuentas no acredita el funcionamiento de sus reportes. Locks y prevención temporal propios liberados. Evidencia: `.local-tools/nstbrowser-background/ganamos-dns-repair-result-20261119.json`.

## Diagnóstico del acceso del 15/11/2026

Por pedido expreso de reparar Ganamos, se realizó una observación actual en el perfil autorizado y un único intento normal de ingreso de `adminbtc`. El dominio respondió HTTP 200; `/api/user/login` respondió HTTP 400. El formulario quedó visible, sin CAPTCHA, bloqueo temporal ni 2FA visibles. No se conoce la causa específica del 400; no atribuirlo a contraseña incorrecta ni a verificación sin evidencia. No se hicieron nuevas consultas de movimientos ni importaciones. Ganamos conserva cobertura hasta el 01/11; Argenbet hasta el 14/11 con recálculos verificados en la última carga.

Se corrigió la clasificación del colector: ahora distingue `PROVIDER_LOGIN_HTTP_400` (y los demás HTTP de error) del timeout de controles. La observación usa sólo URL, método, frame y estado HTTP del login iniciado por la propia página; no lee cuerpos, tokens ni cabeceras, y no agrega reintentos. Pasaron 48 pruebas en ocho suites. Se conservan los hashes y fechas de las pruebas históricas de pantalla bloqueada, que no se volvieron a ejecutar. El horario sigue a las 00:00 Argentina. La corrección del diagnóstico no acredita acceso restablecido ni publicación financiera.

Se pidió al titular contrastar el ingreso manual de Betcoin en el perfil configurado y dejar la sesión abierta si funciona. Conservar los originales y no rotar perfiles para eludir un rechazo. Evidencia: `.local-tools/nstbrowser-background/ganamos-repair-result-20261115.json`; respaldo y recibo del cambio en `login-diagnosis-repair-20261115/`.

## Resultado de la ejecución programada del 11/11/2026

Se verificó el inicio real a las **00:00:25 de Argentina**. El servicio quedó esperando el permiso de macOS para acceder al Escritorio desde las 00:00:40; el titular autorizó personalmente ese aviso y confirmó su decisión. La misma ejecución continuó alrededor de las 09:30, sin un arranque adicional ni cambios de permisos realizados por el supervisor. La autorización del Escritorio es distinta de la entrada del Llavero y no requirió acceso total al disco.

**Argenbet quedó publicado hasta el 10/11 inclusive en sus cuatro agentes**, con 227 movimientos nuevos y 449 existentes reconocidos sin duplicación. Corrida `8c720054-2ca6-4127-a5fc-f6ed488d714a`: financiera y segmentación correctas, contactos confirmados, prioridades posteriores exitosas y ranking actualizado. Se verificaron los 114 archivos aceptados del lote y los 38 originales nuevos, con hashes válidos y ubicación organizada.

**Ganamos continúa hasta el 01/11 en sus siete agentes.** La identificación de `adminbtc` terminó con `BROWSER_CONTROLS_UNAVAILABLE` en la espera posterior al envío del formulario de acceso; no llegó a descargar movimientos. No se presume CAPTCHA ni una causa concreta sin el mensaje del panel. Sigue pendiente aclarar el acceso a Betcoin; no se repiten intentos desde la supervisión.

La ejecución finalizó a las **09:48:11 ART**. Se verificó la salida del caffeinate propio, liberación del lock y ausencia de trabajo financiero o recálculos activos. El horario permanece exclusivamente a medianoche. Evidencia: `.local-tools/nstbrowser-background/supervision-final-2026-11-11T12-48-41-189Z.json` y `run-2026-11-11T03-00-25-607Z.json`. Los campos de cobertura heredados de `recovery-active.json` no se usaron para acreditar publicación: se contrastaron los once cursores reales.

## Diagnóstico posterior del 10/11/2026 (20:48 ART)

Ante el nuevo pedido del titular de solucionar Ganamos, el dominio volvió a resolver y la identidad de `adminbtc` se verificó en el mismo perfil configurado, sin cambiar red, DNS, proxy ni seguridad. La continuación `manual-20261110T2346Z-ganamos` omitió Argenbet porque sus cuatro cursores y recálculos ya estaban completos hasta el 09/11.

El primer reporte pendiente de Ganamos (Betcoin, 02/11 completo) respondió con un cuerpo que no pasó el contrato (`BROWSER_RESPONSE_INVALID`); no se publicó ningún movimiento y ese cuerpo no quedó capturado. Una comprobación diagnóstica posterior se detuvo durante el reingreso con `PROVIDER_VERIFICATION_REQUIRED`, antes de consultar el reporte. No se capturó el texto exacto de ese control; una observación posterior de sólo lectura mostró el formulario de acceso, sin elementos de verificación visibles. No concluir CAPTCHA, bloqueo permanente ni fallo de contraseña a partir de esto.

Se solicitó al titular ingresar a `adminbtc` en el perfil autorizado e informar el mensaje exacto, completando cualquier verificación dentro del proveedor. No continuar intentos de acceso ni cambiar perfiles para eludir el control. El estado actual reemplaza el diagnóstico DNS anterior como causa pendiente. Ganamos sigue hasta 01/11; Argenbet hasta 09/11 con recálculos completos. Locks y prevención temporal de reposo propios liberados.

Evidencia: `.local-tools/nstbrowser-background/ganamos-recovery-diagnosis-2026-11-10T23-48-34-888Z.json`. El horario de las 00:00 Argentina permanece sin cambios.

## Estado verificado al cierre del 10/11/2026 (19:41 ART)

**Argenbet está publicado hasta el 09/11 inclusive para sus cuatro agentes.** La corrida `d703c02d-f78b-4e7b-bc0c-4f2e141cdcb6` incorporó 2.003 movimientos nuevos y reconoció 447 existentes sin duplicarlos. Los 40 días por agente pasaron la conciliación completa. Contactos confirmados y prioridades actualizadas, con corrida posterior `c99e0377-840a-46fb-a280-ee366bbd54eb`; no queda trabajo activo. Se observaron ocho renovaciones normales de sesión durante la descarga, sin intervención personal.

**Ganamos sigue publicado hasta el 01/11 para sus siete agentes.** Al comenzar la identificación de Betcoin, el navegador falló con `NST_BROWSER_DNS_FAILURE`; fallaron el único reintento espaciado y una comprobación en el otro perfil existente autorizado. El sistema también devolvió `ENOTFOUND` para `agents.ganamosnet.org`, mientras resolvía Argenbet. No se atribuye este fallo a CAPTCHA ni al HTTP400 histórico, ni se afirma una caída global del proveedor. No se cambiaron DNS, proxy ni ajustes. Se conservan los seis archivos aceptados del lote de Ganamos (dos días completos) y todos los originales anteriores. No se publicó un lote parcial.

El horario corregido permanece habilitado a las **00:00 de Argentina**, sin más recuperaciones diurnas; la primera ejecución real de medianoche tras la reparación aún debe verificarse. Se liberaron el lock y el caffeinate propios, se comprobó su salida y no hay descargas identificadas de esta tarea sueltas en la raíz. Los hashes de los 399 archivos aceptados de ambos lotes y los 308 originales creados en esta ejecución fueron verificados.

Evidencia final: `.local-tools/nstbrowser-background/verification-final-2026-11-10T22-41-00-648Z.json`, `manual-20261110T2042Z-refresh/result.json` y `ganamos-dns-alternative-check-20261110.json`. `supervision-last-notice.json` y `source-availability.json` reflejan este resultado; no repetir los avisos históricos de HTTP400/401 como si fueran actuales.

## Reparación del horario y antecedentes del 10/11

**Horario reparado el 10/11/2026 por pedido expreso del titular.** Las cinco ejecuciones anteriores del LaunchAgent se dispararon a las 05:00 ART y el control interno las descartó como `OUTSIDE_MIDNIGHT`; por eso no publicaron datos. La zona del sistema se observó como Argentina; no se cambió la configuración del equipo.

El servicio usa ahora un comprobador de reloj cada 30 segundos, con zona explícita `America/Argentina/Buenos_Aires`. Fuera del minuto 00:00 termina sin leer credenciales, consultar producción ni controlar el navegador. En ese minuto crea una marca exclusiva por fecha antes de iniciar el único colector: dos comprobaciones, un error o una interrupción no provocan una segunda carga del mismo día. No recupera una medianoche perdida por reposo. Se verificaron los límites de horario, independencia de la zona del proceso, exclusión diaria, fallo sin replay y servicio desactivado. El LaunchAgent cargado confirma `run interval = 30 seconds` y el nuevo punto de entrada. La ejecución real de la próxima medianoche debe verificarse con sus recibos; las pruebas del reloj no acreditan publicación.

Se corrigió además el caso real de la API local de Nstbrowser que devuelve `data=null` cuando no hay navegadores activos: sólo se trata como lista vacía y se permite iniciar el ID existente autorizado, sin opciones de configuración. Se conservó el archivo anterior y el vínculo entre ambos hashes en la evidencia de reparación. Las pruebas históricas con pantalla bloqueada del 04/11 conservan sus fechas y hashes; no se presentan como nuevas pruebas del código corregido. Pasaron 27 pruebas locales. La comprobación actual de Argenbet/Zeus completó ocho páginas del 31/10; Ganamos/Imperio devolvió JSON válido, estado 0 y 95 movimientos. Son comprobaciones sin importación.

La recuperación extraordinaria autorizada del 10/11 se detuvo a las 13:44 ART sin publicar movimientos. Los once cursores reales siguen cubriendo el **01/11**, con recálculos correctos; el objetivo solicitado es el **09/11 inclusive**. Ganamos/Betcoin devolvió HTTP 400 para el 31/10, segunda mitad; el titular confirmó en el panel «error al procesar la solicitud». No se presume CAPTCHA. Argenbet/Betcoin devolvió HTTP 401 en el 05/11, día completo, pendiente offset 60; se solicitó renovar la sesión en el panel oficial. No volver a pedir autorización del Llavero.

Los lotes diarios conservan 2 archivos aceptados de Ganamos y 47 de Argenbet; también permanecen los originales de comprobación compatibles. No aplicar lotes parciales ni recortar trabajos. Se verificó la salida del caffeinate propio, liberación del lock y ausencia de descargas de esta tarea sueltas en la raíz. Evidencia: `manual-20261110T1630Z-resume/result.json`, `repair-verification-20261110.json` y `provider-owner-observation-20261110.json`. Contrastar siempre con los cursores reales antes de anunciar cobertura nueva.

## Corrección de renovación de sesión del 10/11

El titular autorizó usar otro perfil existente y confirmó que la palabra «baneada» de su nombre corresponde a un servicio ajeno a Ganamos y Argenbet. El perfil configurado pasa a ser el que dejó abierto: `00899ab3-a86b-46f5-a159-860c9d5fdb2e` (`Ana Martinez (baneada)`). Se utilizan únicamente pestañas nuevas propias de las dos plataformas; no se modificaron proxy, huella ni seguridad, ni se leyeron pestañas ajenas. La configuración anterior está respaldada y enlazada en `auth-refresh-activation-20261110.json`.

El código público actual del panel Argenbet y una observación real confirmaron su renovación normal de sesión: `exchange-token` respondió HTTP 200 sin volver a iniciar sesión. El colector anterior trataba el primer 401 como definitivo y cerraba la captura antes del único reintento que realiza el propio panel. El control de solicitudes tampoco permitía ese reintento.

La corrección espera hasta 45 segundos únicamente cuando el propio panel inicia y completa exitosamente su intercambio normal tras ese 401. Permite una sola repetición de la URL, agente, rango y página exactos, con el mismo intervalo de 15 segundos. No lee ni copia tokens, no inicia una renovación propia y no convierte el 401 en 200: sólo acepta el cuerpo original de una respuesta 200 nueva. Una renovación fallida, segundo 401, 403, 304 o verificación siguen deteniendo la fuente. Las descargas registran `sessionRefreshed` cuando se observó ese flujo. Pasaron 39 pruebas en siete suites, incluida la interceptación de solicitudes; los hashes y fechas de pruebas históricas con pantalla bloqueada se conservan, sin presentarlas como nuevas pruebas de esta modificación.

La página pendiente del 7/11 de Argenbet/Betcoin (segunda mitad, offset 30) quedó aceptada. La recuperación completa se retomó con `manual-20261110T2042Z-refresh/run.cjs`, sin recortar agentes ni días y reutilizando originales válidos. Consultar su `result.json` y los cursores reales: una prueba de acceso no acredita publicación financiera.

## Funcionamiento

El LaunchAgent `com.whatsapp-automation.casino-nstbrowser-daily` comprueba el reloj cada 30 segundos y sólo inicia la carga a las **00:00 de Argentina**. El programa verifica también el horario antes de leer credenciales, conectarse a la base o abrir el navegador. No se ejecuta al instalarlo, iniciar sesión ni recuperar el equipo del reposo fuera del minuto de medianoche. No tiene recuperaciones diurnas. Una ejecución iniciada a tiempo puede terminar después de las 00:00.

La automatización de esta conversación queda como supervisión; no descarga, importa ni inicia un segundo colector. Su fallo no modifica el horario del servicio. Codex no necesita estar abierto para que el LaunchAgent ejecute la carga; sí para esa supervisión conversacional.

La Mac debe estar **encendida, despierta a medianoche, con la sesión de trabajo iniciada, conexión y Nstbrowser abierto**. La pantalla puede estar bloqueada. El servicio puede iniciar el perfil existente autorizado si está cerrado; no inicia el administrador Nstbrowser si éste no está disponible. Apagar, cerrar sesión o suspender el equipo impide ejecutar el trabajo. No se configuró un despertar automático ni se modificaron opciones de energía o seguridad.

Durante el trabajo se usa `caffeinate -i -t 3600`, renovado por períodos acotados sólo mientras continúa la ejecución. Esto permite bloquear la pantalla. Se libera únicamente el proceso propio al terminar o interrumpirse; la evidencia registra su salida. Nunca se desbloquea la Mac automáticamente.

## Alcance y credencial

La clave se lee en memoria de `com.whatsapp-automation.nstbrowser-local-api`, cuenta `casino-local-daily`. No se escribe en configuración, argumentos, logs ni reportes. El permiso del Llavero corresponde sólo a esa entrada. La clave de Nstbrowser conserva sus capacidades originales; las restricciones de uso se implementan en este descargador.

Se permite la API local `127.0.0.1:8848`: listado, debugger y arranque del único perfil existente seleccionado en `config.json`, sin opciones de configuración. El cambio de perfil del 10/11 fue autorizado expresamente; no hay rotación automática de perfiles. No se crean perfiles ni se cambian proxy, huella, permisos o ajustes. El debugger debe ser local.

Cada pestaña de trabajo es propia y se crea en segundo plano. Sólo se cierran esas pestañas. No se leen contenidos de otras pestañas ni se cierra el navegador. Las fuentes son `agents.ganamosnet.org` y `admin.argenbet.net`; se admiten únicamente dependencias estáticas normales de `servicepipe.tech` y `3hop.to/fe-static/`. Las operaciones de escritura del proveedor están bloqueadas salvo los formularios normales de sesión.

Cada reporte requiere permiso para un agente, día cerrado, mitad o día completo y página exactos. Se respetan 15 segundos entre solicitudes y un minuto al cambiar de día. Un redireccionamiento 307/308 sólo se admite una vez, a la misma URL exacta; la respuesta final debe ser 200. No se reinterpretan 304 como 200.

Ganamos confirma usuario e ID del agente en el panel antes de consultar su reporte. Argenbet confirma usuario e ID en el selector oficial. Para una paginación interrumpida, usa el cliente público de lectura del propio panel dentro de la sesión del navegador, limitado al mismo endpoint y rango; no extrae ni copia tokens, cookies o cabeceras. Un cambio en ese contrato detiene la fuente. No se usan solicitudes HTTP externas a la sesión para descargar movimientos.

CAPTCHA, verificación personal, acceso rechazado o permisos insuficientes detienen la fuente. Argenbet exige una sesión válida; si requiere iniciar sesión, conserva el progreso y registra `PROVIDER_LOGIN_REQUIRED`. No resuelve verificaciones automáticamente. Ante timeout de Argenbet se admite un único reintento espaciado; no hay bucles de recuperación.

## Integridad, coordinación y publicación

Antes de descargar, se comprueban los once cursores y recálculos en producción por separado. Una plataforma completa se omite. Si falta sólo un recálculo, se usan las funciones existentes, sin repetir movimientos. Un recibo de recuperación debe corresponder a la misma corrida y cobertura; un ranking antiguo no acredita datos nuevos.

Se respetan la coordinación de recuperaciones manuales, el lock local con propietario y los advisory locks compartidos con Railway y Excel. Una ejecución activa no se fuerza. Los archivos de menos de 36 horas sólo se reutilizan si coinciden identidad actual, rango, procedencia y SHA-256. Se conservan siempre los originales anteriores.

Cada agente/día requiere todas las páginas del día completo y sus dos mitades independientes. Se valida y ejecuta preview sobre el lote completo de cada plataforma antes de `apply`. No hay publicación parcial. Los importadores, contactos y prioridades existentes conservan sus reglas e idempotencia.

Los JSON y HAR se guardan directamente en `Downloads/Datos de plataformas/<agente>/<JSON|HAR>/<fecha>/`, con permisos privados y verificación de hash. Los HAR de este mecanismo contienen el cuerpo original de respuestas observadas, URL, estado y procedencia explícita; no contienen cookies ni cabeceras de sesión. Esta procedencia difiere del Export HAR manual de DevTools. No se fabrican respuestas ni mitades a partir de otras ventanas.

## Operación y evidencia

Usar siempre `.local-tools/node20-validation/runtime/bin/node` desde la raíz del repositorio:

```sh
# Sólo diagnóstico de conexión local; sin descargar reportes
.local-tools/node20-validation/runtime/bin/node scripts/casino-nstbrowser-daily.cjs doctor
# Entrada programada: reloj de Argentina y una sola marca por día
.local-tools/node20-validation/runtime/bin/node scripts/casino-nstbrowser-clock.cjs
```

`verify-locked <plataforma> all <fecha ya publicada>` es exclusivamente una prueba expresamente solicitada: exige la pantalla bloqueada, no publica movimientos, no avanza cursores ni ejecuta recálculos. No es una recuperación diurna.

Configuración y evidencia: `.local-tools/nstbrowser-background/`. `service-enabled.json` identifica el horario, las dos pruebas completas con pantalla bloqueada y el hash de los archivos ejecutables. `latest-run.json` y `run-*.json` registran resultados agregados; `keep-awake.json` acredita limpieza. `resume-verification-result.json` documenta la reanudación desde una página pendiente. Los manifiestos originales permanecen en `.local-tools/casino-local-daily/`.

La disponibilidad actual se registra en `source-availability.json`, sección `background`, separando las pruebas sin publicación del trabajo diario. Un archivo guardado o una prueba correcta no acreditan cobertura nueva en producción. Ante fallo se conserva progreso para la siguiente medianoche salvo instrucción expresa del titular.

El procedimiento visual histórico de `casino-local-daily.md` queda como referencia para intervención personal expresa, no como colector concurrente.
