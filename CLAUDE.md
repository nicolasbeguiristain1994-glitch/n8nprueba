# Estado retomado — 21 de septiembre de 2026

Proyecto: /Users/trabajo/Developer/whatsapp-automation-platform. Rama wip/traspaso. Sin commits ni push.

- PostgreSQL local en 127.0.0.1:55432, base whatsapp_platform_dev. Bootstrap de esquema completado y segunda ejecución verificada sin volver a aplicar migraciones. Supabase de producción no se utilizó.
- Tests raíz: 82 aprobados (registro de la sesión previa). Frontend: 38 suites, 797 tests aprobados en esta sesión, con integración PostgreSQL habilitada y sin errores no manejados.
- TypeScript: correcto. Build de producción completado en la sesión previa; esta sesión corrigió sólo tests y configuración local.
- Pruebas aisladas de REDIS_URL y credenciales Evolution del entorno. REDIS_URL vacío en ambos .env para usar el limitador en memoria durante desarrollo.
- Login local: HTTP 200 con administrador bootstrap. Las credenciales locales están en frontend/.env (AUTH_USERNAME y AUTH_PASSWORD) y .local-tools/secrets/local.json; no se incluyen en este informe.
- Inicio de desarrollo adaptado al límite de observadores de archivos de esta Mac: WATCHPACK_POLLING=true npm run dev -- --webpack --hostname 127.0.0.1, desde frontend tras activar .local-tools/activate.sh.
- Auditoría actual: una vulnerabilidad alta en xlsx en cada árbol de dependencias; cero críticas. Su reemplazo/actualización requiere una revisión específica del importador y exportaciones.
- Importador Excel: dry-run previo con fixture de dos transacciones correcto; no se importaron archivos reales del usuario.

Pendientes: credenciales de integraciones externas, pruebas con Excel reales y revisión de xlsx. El acceso bootstrap permite preparar el primer usuario; no equivale a una cuenta persistida.

---

## Registro histórico inicial (las referencias a main y fallas anteriores fueron superadas por el estado de arriba)

# CLAUDE.md

Contexto revisado el 2026-09-21. Creado directamente tras revisar el repositorio; no se ejecutó `/init` porque Claude Code no está disponible en esta computadora.

## Alcance y Git
- No hacer commits ni push sin pedido explícito del usuario.
- Checkout: `main`, commit `8a218b8bcc0575fe47fd56e3707b532931d0e199`, igual a `origin/main` al preparar este entorno.
- `origin/wip/traspaso` (`9466ceb`) contiene un commit adicional, 51 archivos: encuestas, importador Excel, documentación y migraciones 120, 121, 124 y 126. No está integrado en main. Para continuar ese trabajo, seleccionar esa rama expresamente; no confundir su documentación con código ya presente en main.
- `origin/fix/audit-hardening-round-2`: 2 commits exclusivos frente a 432 exclusivos de main; rama divergente antigua.

## Arquitectura real
Plataforma de automatización de WhatsApp para operaciones de casino. Next.js 16.2.3 / React 19.2.4 / TypeScript / Tailwind 4 / shadcn en `frontend/`. Las API routes en `frontend/app/api/` son el backend web; no hay servidor Node independiente en src. `src/` contiene conectores y utilidades; `scripts/` contiene procesos operativos.
- PostgreSQL/Supabase mediante `pg` y SQL directo, sin ORM. `frontend/lib/db.ts` configura el pool; DATABASE_URL tiene precedencia sobre DB_*.
- Auth HMAC-SHA256, RBAC admin/operator/viewer y ownership. Bootstrap AUTH_USERNAME/AUTH_PASSWORD sólo mientras no existan usuarios.
- Evolution API, Meta Cloud API, Redis/BullMQ, n8n y Chatwoot son integraciones externas.
- `frontend/index.js` inicia Next en producción y cron de warmup; `npm start` puede disparar envíos de warmup. Para desarrollo usar `npm run dev`.

## Comandos
Desde la raíz:
```sh
export PATH="$PWD/.local-tools/bin:$PATH"
npm install
npm test -- --runInBand
cd frontend
npm install
npm test
npx tsc --noEmit --incremental false
npm run build
npm run dev
```
Herramientas locales preparadas: Node 24.19.0, npm 12.0.2 y Git incluido en Codex. `.local-tools/` está excluido vía `.git/info/exclude`; los enlaces a Node/Git dependen del runtime local de Codex. La guía histórica pide Node 20/npm 10+: la validación actual fue con Node 24, no certifica Node 20. Git de macOS requiere Command Line Tools y gh no está instalado.

## Entorno
- `.env` y `frontend/.env` se copiaron de `.env.example` raíz. No hay frontend/.env.example. No se inventaron credenciales; los placeholders todavía deben reemplazarse.
- Next lee frontend/.env; docs antiguas proponen frontend/.env.local o Doppler. No duplicar valores contradictorios.
- El sync exige DATABASE_URL, ausente en la plantilla. Para scripts que no cargan dotenv: `node --env-file=.env scripts/…`.
- Zeus/Bet30 requieren API_KEY y PLAYER_TOKEN o ADMIN_USER + ADMIN_PASSWORD para auto-login. Los pares ADMIN_* faltan en la plantilla.
- WARMUP_PROCESS_SECRET y ANTHROPIC_API_KEY tampoco están en la plantilla y se requieren para sus funciones específicas.
- Mantener secretos fuera de Git y de NEXT_PUBLIC_*. No cambiar TOKEN_ENCRYPTION_KEY de una base existente sin rotación.

## Estado funcional reciente
Los últimos 15 commits de main incluyen correcciones de filtros múltiples de nivel/actividad/antigüedad, validación por elemento CSV, exclusión de contactos borrados, segmentación consistente por promedio mensual, matching tokenizado y multi-cuenta, y eliminación de segmentos sin respaldo. Cuando faltan transacciones se estima el período con fechas de actividad. `--skip-actividad` evita reclasificar actividad con sync atrasado.
El arreglo de casino-sync incorpora carga perezosa de conectores, migración 123 para casino_players.platform, override explícito de agentes, manejo de errores del pool y reconstrucción agrupada por username. Zeus y Bet30 están implementados; Ganamos y Argenbet se declaran pero sus conectores no existen.
También hay reportes con export Excel, plantillas de envío y linea_sub (a/b/c) con Las Vegas. El refactor antiguo de contactos no se restauró por incompatibilidades de esquema de producción.

## Trabajo en wip/traspaso (revisado con git show)
- FUNCIONALIDADES.md y docs/PLAN-METRICAS-4-PLATAFORMAS.md viven en esta rama. El plan se declara propuesta, no implementación completa.
- Encuestas: gestión privada, formulario público, respuestas, dashboard y export; migraciones 120/121.
- Import Excel: `scripts/import-casino-excel.js`, `src/casino-import/excel.js`, runbook `docs/runbooks/import-casino-excel.md`. Acepta Movimientos con nombres plataforma_AGENTE_YYYY-MM.xlsx. Dry run predeterminado; --apply escribe y --migrate instala 126.
- Migración 126 conserva centavos en pesos (numeric(20,2)), IDs originales, deduplicación por plataforma, trazabilidad SHA-256 y vistas para vincular cuentas importadas sin romper casino_players legacy. No modifica consentimiento ni envía campañas. Prioridades se recalculan aparte.
- Plan de cuatro plataformas: evitar acumulación duplicada de upsertPlayers, corregir identidad por plataforma, filtros del dashboard, precisión monetaria, renovación de tokens y sync incremental con lock. El import Excel cubre parte de la ingesta; no equivale al plan completo.
- Ganamos: según las investigaciones documentadas, requiere sesión por agente y consultas diarias; detalle disponible aproximadamente 60 días y agregados históricos separados. No inferir segmentación histórica por jugador desde totales por agente.

## Migraciones y operación
- Fuente de esquema: db/migrations; db/schema/init.sql y los documentos antiguos pueden estar desactualizados.
- Últimas en main: 116/117 LTV, dos archivos 118 asignación/backfill de warmup, 119 conversaciones, 122 linea_sub, 123 platform nullable. Hay numeración duplicada y huecos: usar nombres completos.
- En WIP además: 120/121 encuestas, 124 endurecimiento RLS/vistas, 126 import Excel.
- El runner `scripts/ops/run-migrations.mjs` mantiene una lista manual que termina en 098. NO asumir que ejecutar el runner aplica las migraciones recientes.
- No se conectó una base real ni se aplicaron migraciones durante este onboarding.
- Revisar docs/runbooks antes de operaciones. Staging antes de producción; respetar locks, deduplicación, exclusiones y controles de frecuencia. SQL parametrizado; no registrar tokens ni teléfonos completos.

## Validación inicial en main (2026-09-21)
- npm install raíz/frontend: exit 0. npm 12 bloqueó scripts de instalación por su política predeterminada; navegadores Puppeteer no instalados/verificados.
- Jest raíz: 3 suites, 76 tests OK.
- Vitest frontend: 31 archivos pasan, 6 fallan; 739 tests pasan, 19 fallan, 6 omitidos; 9 errores no manejados.
- Fallas: cloud-api.test.ts tiene 5 awaits fuera de async; qr-routes mockea permissions sin checkPermissionWithUser; cloud-api.integration espera 3 llamadas y recibe 4; scoring espera 45 > 50; UserPrioritizationService tiene expectativas incompatibles y 3 timeouts; upsertScores.integration necesita Postgres y su cleanup falla cuando no conecta.
- Typecheck: exit 2, cinco TS1308 en cloud-api.test.ts (líneas 7, 8, 66, 102, 143).
- Build Next: exit 0. Esto no vuelve verde el typecheck independiente ni certifica integraciones reales.
- npm reportó 6 vulnerabilidades en raíz y 23 en frontend (incluye 1 crítica). No se ejecutó audit fix.
- npm install actualizó package-lock.json raíz: nombre del checkout y clasificación de p-limit como dependencia directa. Sin cambios de código funcional.
