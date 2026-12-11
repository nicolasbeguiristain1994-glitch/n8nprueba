# Diagnóstico de preparación de carga diaria

`scripts/ops/casino-daily-preflight.cjs` inspecciona el código indicado y, de
forma opcional, el catálogo PostgreSQL. No ejecuta conectores, consulta
proveedores, carga `.env`, toma locks ni modifica datos, cursores o esquema.
La salida contiene solo flags, nombres técnicos y conteos de bookkeeping.

Inspección offline, sin leer credenciales del proceso:

```sh
node scripts/ops/casino-daily-preflight.cjs --offline --runtime-root .
```

En el servidor, con `DATABASE_URL` ya inyectada en el entorno, indicar de
forma explícita el destino esperado. El destino de la URL y el interpretado
por `pg` deben coincidir. El script no imprime la URL ni las credenciales:

```sh
node /app/casino-daily-preflight.cjs --database --runtime-root / \
  --expected-host aws-1-us-east-2.pooler.supabase.com \
  --expected-database postgres --expected-port 5432
```

La raíz `/` corresponde al runtime observado con `/src` y `/scripts`; el
archivo de diagnóstico puede vivir en `/app`, donde se resuelve `pg` desde
`/app/node_modules`. Ajustar raíz y destino al despliegue real. No se
presupone que el directorio de trabajo coincida con la raíz del runtime.

La consulta abre una transacción `REPEATABLE READ READ ONLY`, verifica ese
modo y la base efectiva, usa timeout de sentencia de 30 segundos y termina
con `ROLLBACK`. Inspecciona columnas e índices de `casino_transactions`,
`casino_players` y ambos modelos de bookkeeping: corridas/cursores/rangos
del runtime anterior e intentos por agente del nuevo. Los conteos se limitan
a 100.001 filas por tabla de bookkeeping; `exact: false` indica un límite
inferior y `runningObserved` corresponde solamente a la muestra. La
visibilidad depende del rol y sus políticas. No cuenta jugadores ni consulta
filas de transacciones.

El diagnóstico distingue conectores declarados de módulos presentes y de
plataformas incluidas estáticamente en el pipeline. También compara el
writer de jugadores con índices únicos válidos e inmediatos, distingue
índices parciales y comprueba que los importes admitan centavos. No ejecuta
el código de aplicación ni sus dependencias para comprobarlo.

La comprobación de credenciales evalúa solo presencia. Zeus/Bet30 pueden
usar constantes OAuth incluidas en la configuración del runtime anterior o
variables OAuth en el nuevo: ambos casos se distinguen sin mostrar valores.
Los tokens/cookies estáticos no se consideran renovación automática. Se
reporta `CASINO_CRON_SECRET` por separado; su ausencia no sustituye el
contrato conocido basado en `CRON_SECRET`.

Los códigos de salida son 0 para diagnóstico sin bloqueos conocidos, 2
para bloqueos detectados y 1 para fallo del diagnóstico. **Ninguno autoriza
activar el cron**: `readyForActivation` permanece en `false`. Aun con
esquema y presencia de configuración compatibles, faltan comprobar login,
conectividad, recuperación diaria dentro del presupuesto de tiempo,
transporte compatible con locks de sesión, dependencias de la aplicación y
el disparador efectivo sin duplicados. La inspección estática no demuestra
que el código desplegado se ejecute correctamente.
