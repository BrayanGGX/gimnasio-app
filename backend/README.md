# IRON CORE — Backend (Node.js + Express + MySQL)

API REST que guarda la información en MySQL. Usa las mismas reglas de negocio que el frontend (`../js/nucleo.js`).

## Requisitos

- Node.js 18 o superior
- MySQL 8.4 LTS (o 8.0.16 en adelante), MariaDB 10.6+ o **TiDB Cloud** (compatible con MySQL, gratis en la nube)

## Instalación local

```bash
# 1. Crear la base de datos, tablas, índices, triggers y la vista V_MIEMBROS_EN_RIESGO
mysql -u root -p < db/schema.sql

# 2. (Recomendado) crear un usuario propio para la aplicación
mysql -u root -p -e "CREATE USER 'ironcore'@'localhost' IDENTIFIED BY 'una_contrasena_segura'; GRANT SELECT, INSERT, UPDATE, DELETE ON ironcore_gym.* TO 'ironcore'@'localhost';"

# 3. Configurar
cp .env.example .env      # en Windows: copy .env.example .env
#    edite .env: DB_USER, DB_PASSWORD, JWT_SECRET y CORS_ORIGIN

# 4. Instalar dependencias y cargar datos
npm install
npm run seed              # usuarios de prueba + 180 miembros de demostración
# o: npm run seed:vacio   # solo el usuario encargado/encargado123 y los planes

# 5. Iniciar
npm start                 # http://localhost:3000/api/salud
```

Después, en el frontend, edite `js/config.js`:

```js
window.IRONCORE_CONFIG = { MODO: 'api', API_URL: 'http://localhost:3000' };
```

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Verifica servidor y base de datos |
| POST | `/api/login` | `{ usuario, contrasena }` → `{ token, sesion }` |
| GET | `/api/datos` | Información visible para el rol (requiere `Authorization: Bearer <token>`) |
| POST | `/api/op/:operacion` | `registrarMiembro`, `actualizarMiembro`, `registrarPago`, `registrarAsistencia`, `guardarRutina`, `cambiarEstadoRutina`, `registrarSeguimiento`, `guardarUsuario`, `guardarTipoMembresia`, `recalcularAlertas`, `exportarRespaldo` |

Cada operación se ejecuta dentro de una **transacción**: si algo falla no se guarda nada (RNF-03).

## Seguridad (RNF-02)

- Contraseñas cifradas con **bcrypt**; sesiones con **JWT** (10 horas).
- Permisos por rol revisados en el servidor en cada operación.
- Consultas parametrizadas; los nombres de tablas y columnas salen de una lista blanca.
- Límite de intentos de inicio de sesión.
- CORS restringido a las direcciones de `CORS_ORIGIN`.
- **Nunca suba el archivo `.env` a GitHub** (ya está en `.gitignore`).

## Motor de alertas (AD-02)

Se ejecuta al iniciar el servidor y cada 6 horas en segundo plano, además de cuando el personal abre el panel, las alertas o los reportes.

## Respaldo (RNF-07)

```bash
mysqldump -u usuario_respaldo -p --single-transaction --routines --triggers ironcore_gym > respaldo_ironcore_AAAA-MM-DD.sql
# Restaurar:
mysql -u usuario_respaldo -p ironcore_gym < respaldo_ironcore_AAAA-MM-DD.sql
```

El Encargado también puede descargar un respaldo en JSON desde **Administración → Respaldo de información**.

## Publicar en la nube (base de datos + backend)

La guía paso a paso, con TiDB Cloud (base de datos gratuita) y Render (servidor Node.js), está en **[../docs/GUIA_NUBE.md](../docs/GUIA_NUBE.md)**.

- Con TiDB Cloud use `db/schema-tidb.sql` (TiDB no soporta triggers; la regla del entrenador la valida el backend).
- Con un MySQL propio use `db/schema.sql` (incluye los triggers).
