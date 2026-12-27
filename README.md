# POS Restaurante

Backend y frontend para un sistema POS de restaurante con control de ventas, turnos de caja, inventario, gastos, reportes y exportaciones.

## Stack
- Backend: Java 17, Spring Boot 3.5, Spring Security (JWT), Spring Data JPA
- Base de datos: MySQL (runtime), H2 (tests)
- Frontend: React 18, TypeScript, Vite, React Query, Zustand
- Build: Maven Wrapper + npm

## Estructura del proyecto
- `src/main/java`: API backend (controladores, servicios, seguridad, repositorios)
- `src/main/resources`: configuraciones (`application*.yaml`)
- `src/test`: pruebas de integracion y contexto
- `frontend`: aplicacion web React
- `.github/workflows/ci.yml`: pipeline CI (backend + frontend en paralelo)

## Roles
- `ADMIN`: catálogo, usuarios, reportes, configuración.
- `CAJA`: ventas en caja, turnos, gastos, fiados, despacho de domicilios y confirmación de las ventas de meseros.
- `DOMI`: registra domicilios desde el celular.
- `MESERO`: registra ventas en salón o para llevar desde el celular, de contado (efectivo, transferencia o mixto), sin fiado ni descuento. Puede ser **fijo** (usuario y contraseña creados por el ADMIN) o **temporal**: la caja lo agrega durante el turno con solo su nombre, el sistema le da un PIN de 4 dígitos y entra con «Soy mesero» en el login. Los temporales se desactivan al cerrar el turno; 5 PIN incorrectos bloquean el acceso 5 minutos (la caja puede generar un PIN nuevo). Cada venta queda **por confirmar** hasta que la caja confirma que recibió el efectivo y/o verificó la transferencia (página *Meseros*). El turno no se puede cerrar con ventas de mesero sin confirmar; si una transferencia no llegó, la caja anula la venta.

## API y seguridad
- Prefijo global API: `/api/v1` (ver `WebApiConfig`)
- Login publico: `POST /api/v1/auth/login`
- Login de meseros temporales (públicos): `GET /api/v1/auth/meseros-turno` y `POST /api/v1/auth/login-mesero`
- Resto de endpoints: autenticados con token Bearer JWT (sin sesión válida → 401; sin permiso → 403)
- Swagger/OpenAPI:
  - No prod: habilitado
  - Prod: bloqueado y deshabilitado
- CORS configurable por `app.cors.allowed-origins`

## Requisitos
- Java 17
- Node.js 20+ (recomendado)
- npm 10+ (recomendado)
- MySQL 8+ para desarrollo/produccion

## Configuracion por perfil

### `application.yaml` (base)
Variables requeridas:
- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`
- `JWT_SECRET` (Base64, longitud segura)

Variables opcionales:
- `JPA_DDL_AUTO` (default: `validate`)
- `JPA_SHOW_SQL` (default: `false`)
- `JWT_EXPIRATION_MS` (default: `36000000`)
- `CORS_ALLOWED_ORIGINS` (default: `http://localhost:5173`)

### `application-local.yaml`
Los `application*.yaml` no se versionan. Para un entorno nuevo:
```bash
cp src/main/resources/application-local.yaml.example src/main/resources/application-local.yaml
```
Configuracion local de ejemplo:
- MySQL en `localhost:3309/restaurante_db`
- `ddl-auto: update`
- `show-sql: true`

### `application-prod.yaml`
- `ddl-auto: validate`
- `show-sql: false`
- `open-in-view: false`
- `springdoc` deshabilitado
- `CORS_ALLOWED_ORIGINS` obligatorio

### Base de datos nueva
```bash
mysql -u <usuario> -p -e "CREATE DATABASE restaurante_db CHARACTER SET utf8mb4"
mysql -u <usuario> -p restaurante_db < src/main/resources/db/schema/schema-base.sql
```
La aplicación arranca con `ddl-auto: validate` y crea los roles, categorías y tipos de gasto. Para el primer
administrador, define solo en el primer arranque `APP_BOOTSTRAP_DEFAULT_ADMIN_ENABLED=true`,
`APP_BOOTSTRAP_DEFAULT_ADMIN_USERNAME` y `APP_BOOTSTRAP_DEFAULT_ADMIN_PASSWORD`.

### Actualizar una base existente
Haz un backup y ejecuta, en orden de fecha, los scripts de `src/main/resources/db/migrations/` que falten **antes**
de desplegar la versión nueva, de preferencia con el turno cerrado.

## Ejecucion local

### 1) Backend
```bash
# PowerShell / Bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

Backend por defecto en `http://localhost:8080`.

### 2) Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend por defecto en `http://localhost:5173` con proxy de `/api` hacia `http://localhost:8080`.

## Prueba offline en LAN (PC + celular)
Requisito: ambos dispositivos en el mismo WiFi local.

### Opcion rapida (Windows)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-lan-dev.ps1
```

Esto levanta:
- Backend con perfil `local`
- Frontend en LAN (`vite --host 0.0.0.0`)

Luego abre en el celular:
- `http://IP_DE_TU_PC:5173`

Notas:
- Si el firewall bloquea, permite puertos `8080` y `5173` en red privada.
- El login admin inicial se crea automaticamente en `local` si no existe ningun admin:
  - usuario: `admin1`
  - password: `admin1`

## Build para produccion

### Backend
```bash
./mvnw -DskipTests package
```

Artefacto generado en `target/`.

### Frontend
```bash
cd frontend
npm ci
npm run build
```

Salida en `frontend/dist/`.

## Pruebas
```bash
./mvnw clean test
```

Pruebas actuales (`src/test/java/com/pos/integration`):
- `AuthFlowIntegrationTest`
- `ProductionSecurityIntegrationTest`
- `VentaDomicilioFlowIntegrationTest`
- `VentaLocalPaymentIntegrationTest`
- `VentaFiadoIntegrationTest`
- `VentaAnulacionIntegrationTest`
- `VentaMeseroIntegrationTest`
- `MeseroTemporalIntegrationTest`
- `VentaImpresionDespuesDelCommitIntegrationTest`
- `TurnoCatalogoInventarioIntegrationTest`
- `GastoSerializationIntegrationTest`
- `PosBackendApplicationTests`

## CI (GitHub Actions)
Workflow: `.github/workflows/ci.yml`

Se ejecuta en `push` y `pull_request` con dos jobs paralelos:
- `backend`: `mvn -B clean test` + `mvn -B -DskipTests package`
- `frontend`: `npm ci --prefix frontend` + `npm --prefix frontend run build`

Incluye cache de Maven y npm.

## Notas de operacion
- `open-in-view` esta deshabilitado en base/prod/test para evitar consultas fuera de capa de servicio.
- Si cambias variables sensibles (`JWT_SECRET`, DB credentials), actualiza secretos del entorno de despliegue.
- No subir logs de ejecucion (`spring-run*.log`) ni secretos al repositorio.

## Troubleshooting rapido
- Error de DB al iniciar backend: valida `DB_URL`, usuario, contrasena y puerto MySQL.
- Error 403/401 en endpoints: revisa token Bearer y rol del usuario.
- CORS bloqueado: revisa `CORS_ALLOWED_ORIGINS`.
- Frontend no conecta al backend: verifica proxy de Vite o URL base de API.
