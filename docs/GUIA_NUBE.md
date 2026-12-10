# Guía: poner IRON CORE en la nube

Al terminar tendrá tres piezas funcionando sin depender de su computadora:

| Pieza | Dónde vive | Costo |
|---|---|---|
| Pantallas (HTML, CSS, JS) | GitHub Pages (ya publicada) | Gratis |
| Servidor (Node.js + Express) | Render | Gratis |
| Base de datos | TiDB Cloud (compatible con MySQL) | Gratis |

Tiempo estimado: 30 a 40 minutos. Tenga a la mano su cuenta de GitHub.

---

## Paso 1. Crear la base de datos (TiDB Cloud)

1. Entre a https://tidbcloud.com y cree una cuenta (puede usar GitHub o Google).
2. Cree una instancia **Starter** (la gratuita) compatible con **MySQL**. Elija la región más cercana a México (la de Estados Unidos).
3. Abra la instancia y pulse **Connect**. Genere una contraseña y **guárdela**: no se vuelve a mostrar. Anote estos cuatro datos:
   - `Host` (algo como `gateway01.us-east-1.prod.aws.tidbcloud.com`)
   - `Port` (normalmente `4000`)
   - `User` (lleva un prefijo, por ejemplo `4abc123.root`)
   - `Password`
4. Abra el editor SQL de la consola, pegue **todo** el contenido de `backend/db/schema-tidb.sql` y ejecútelo. Debe crear la base `ironcore_gym` con sus 10 tablas, índices y la vista.

## Paso 2. Cargar los datos iniciales

Esto se hace una sola vez, desde su computadora (necesita Node.js 18 o superior).

```bash
cd backend
npm install
copy .env.example .env        # en Mac/Linux: cp .env.example .env
```

Edite `.env` y escriba el Host, Port, User y Password del paso 1 (deje `DB_NAME=ironcore_gym` y `DB_SSL=true`). En `JWT_SECRET` ponga una cadena larga; puede generarla así:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Cargue los datos:

```bash
npm run seed          # usuarios de prueba + 180 miembros de demostración
# o bien: npm run seed:vacio   # solo el usuario encargado y los planes de membresía
```

Usuarios de prueba: `encargado / encargado123`, `recepcion / recepcion123`, `entrenador / entrenador123`. Cambie estas contraseñas desde **Administración** antes de usar el sistema con datos reales.

Compruebe que conectó: `npm start` y abra http://localhost:3000/api/salud. Debe decir `"baseDeDatos":"conectada"`. Detenga el servidor con Ctrl+C.

> El archivo `.env` contiene contraseñas. Está en `.gitignore`: **no lo suba a GitHub**.

## Paso 3. Publicar el servidor (Render)

1. Suba a GitHub los cambios del proyecto (incluye `render.yaml`).
2. Entre a https://render.com, cree una cuenta e inicie sesión con GitHub.
3. **New → Blueprint** y elija el repositorio `gimnasio-app`. Render lee `render.yaml`.
4. Render le pedirá los valores secretos: `DB_HOST`, `DB_USER` y `DB_PASSWORD` (los del paso 1). `JWT_SECRET` se genera solo.
5. Pulse **Apply** y espere a que termine el despliegue. Render le dará una dirección como `https://ironcore-api.onrender.com`.
6. Abra `https://ironcore-api.onrender.com/api/salud`: debe responder `"baseDeDatos":"conectada"`.

> En el plan gratuito, Render apaga el servidor tras 15 minutos sin uso y tarda cerca de un minuto en despertar. Si va a presentar el sistema, abra la dirección `/api/salud` unos minutos antes.

## Paso 4. Conectar las pantallas con el servidor

Edite `js/config.js`:

```js
window.IRONCORE_CONFIG = {
  MODO: 'api',
  API_URL: 'https://ironcore-api.onrender.com'   // la dirección que le dio Render
};
```

Suba el cambio a GitHub (`git add . && git commit -m "Conectar con el servidor" && git push`). En un par de minutos, https://brayanggx.github.io/gimnasio-app/ guardará todo en la base de datos de la nube, y cualquier computadora verá la misma información.

---

## Si algo falla

| Síntoma | Causa probable |
|---|---|
| `/api/salud` dice error de base de datos | Host, User o Password mal copiados en Render; revise las variables de entorno |
| La página dice "No se pudo conectar con el servidor" | `API_URL` mal escrita en `config.js`, o el servidor sigue despertando (espere un minuto) |
| Error de CORS en la consola del navegador | `CORS_ORIGIN` en Render debe ser exactamente `https://brayanggx.github.io` |
| `npm run seed` dice "ya tiene usuarios" | La base ya fue cargada. Use `npm run seed -- --forzar` solo si quiere borrar todo y recargar |
