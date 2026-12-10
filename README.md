# IRON CORE — Sistema de Gestión y Retención de Miembros

Sistema web para el gimnasio **IRON CORE** (~180 miembros). Además del control tradicional de miembros, membresías y pagos, analiza la **asistencia** de cada miembro y genera **alertas tempranas de riesgo de baja** para que el personal intervenga a tiempo.

Proyecto de la asignatura *Ingeniería de Software y Programación Web* — Instituto Tecnológico de Zitácuaro, 7° semestre, grupo N2.
Equipo: Fabiola Bernal Sánchez, Brian Colín Hernández, Brayan González García, Elías Josué Montes Valdez. Profesor: Mauricio Delgado Pichardo.

---

## Módulos y requisitos cubiertos

| Módulo | Archivo | Requisitos / casos de uso |
|---|---|---|
| Inicio de sesión con roles | `index.html` | RNF-02 |
| Panel principal | `dashboard.html` | CU05, CU04 |
| Miembros (alta, edición, detalle, baja lógica) | `miembros.html` | RF-01, CU02 |
| Membresías y pagos (renovación, historial) | `pagos.html` | RF-04, CU01, CU04 |
| Asistencias (registro diario, historial, frecuencia) | `asistencias.html` | RF-02, CU03, CU09 |
| Rutinas (con ejercicios por día) | `rutinas.html` | RF-05, CU08 |
| Alertas y seguimiento | `alertas.html` | RF-03, CU06, CU07 |
| Reportes (riesgo, ingresos, asistencia, imprimir/CSV) | `reportes.html` | RF-04, CU10 |
| Administración (usuarios, planes, respaldo) | `administracion.html` | RNF-02, RNF-07 |

### Permisos por rol

| Rol | Puede |
|---|---|
| **Encargado** | Todo: incluye reportes, usuarios del sistema, tipos de membresía y respaldos |
| **Recepción** | Panel, miembros, pagos, asistencias, alertas y seguimiento |
| **Entrenador** | Solo **sus** miembros: consulta, historial de asistencia y rutinas |

### Motor de alertas (RF-03)

Para cada miembro activo se compara:

- **Frecuencia habitual**: visitas por semana en las 8 semanas anteriores.
- **Frecuencia reciente**: visitas por semana en las últimas 3 semanas completas.

Si la caída es de **30 % o más** se genera una alerta: **baja** (30–49 %), **media** (50–69 %) o **alta** (70 % o más). Solo puede haber una alerta activa por miembro, y tras atenderla se esperan 14 días antes de volver a alertar. Los parámetros están en `js/nucleo.js` (`MOTOR`).

---

## Dos modos de funcionamiento

El archivo `js/config.js` decide dónde se guardan los datos:

| `MODO` | Dónde se guardan los datos | Para qué sirve |
|---|---|---|
| `'local'` (predeterminado) | En el navegador (`localStorage`) | Publicar en **GitHub Pages** sin servidor. Trae 180 miembros de demostración. |
| `'api'` | En **MySQL**, a través del backend **Node.js + Express** (`/backend`) | Uso real con varias computadoras compartiendo la misma información. |

Las reglas de negocio están escritas **una sola vez** en `js/nucleo.js` y las usan ambos modos.

> En modo local cada navegador tiene su propia copia de los datos. Sirve para demostrar y evaluar el sistema; para operar el gimnasio con varias computadoras use el modo `api`.

### Usuarios de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `encargado` | `encargado123` | Encargado |
| `recepcion` | `recepcion123` | Recepción |
| `entrenador` | `entrenador123` | Entrenador (también `entrenador2`, `entrenador3`) |

---

## Publicar en GitHub Pages

1. Copie el contenido de esta carpeta en su repositorio (`gimnasio-app`), reemplazando los archivos anteriores.
2. Borre los archivos del prototipo que ya no se usan y suba los cambios:
   ```bash
   git rm style.css dashboard.css app.js diagrama.html prueba-faby.txt
   git add .
   git commit -m "Sistema IRON CORE completo"
   git push origin main
   ```
3. En GitHub abra el repositorio → **Settings** → **Pages**.
4. En **Source** elija **Deploy from a branch**, rama **main** y carpeta **/ (root)**. Guarde.
5. Espere uno o dos minutos. La página quedará en:
   `https://<su-usuario>.github.io/gimnasio-app/`

El archivo `.nojekyll` evita que GitHub procese los archivos con Jekyll.

## Probar en su computadora

Abra la carpeta en VS Code y use la extensión **Live Server** (clic derecho en `index.html` → *Open with Live Server*), o ejecute:

```bash
python -m http.server 5500
```

y abra `http://localhost:5500`.

## Conectar con el servidor (modo `api`)

Vea **[backend/README.md](backend/README.md)**. En resumen: crear la base con `backend/db/schema.sql`, configurar `backend/.env`, ejecutar `npm install`, `npm run seed` y `npm start`, publicar el backend en un servicio que ejecute Node.js y cambiar `js/config.js`:

```js
window.IRONCORE_CONFIG = { MODO: 'api', API_URL: 'https://su-backend.ejemplo.com' };
```

---

## Estructura

```
index.html, dashboard.html, miembros.html, pagos.html, asistencias.html,
rutinas.html, alertas.html, reportes.html, administracion.html
css/estilos.css           Estilos (negro, naranja, gris, blanco; Arial)
js/config.js              Modo local / api
js/nucleo.js              Reglas de negocio, permisos y motor de alertas (compartido)
js/datos-demo.js          Generador de datos de demostración (compartido)
js/api.js                 Capa de datos del navegador (localStorage o API)
js/comun.js               Menú, tablas, ventanas, formatos, ficha del miembro
js/paginas/*.js           Lógica de cada pantalla
backend/                  API Node.js + Express + MySQL / TiDB Cloud
render.yaml               Despliegue del backend en Render
docs/GUIA_NUBE.md         Guía paso a paso para poner todo en la nube
docs/                     Diagrama de navegación
```

## Accesibilidad (WCAG 2.2)

Contraste de botones ≥ 4.5:1, foco visible, navegación por teclado (tablas ordenables, ventanas con Esc), etiquetas en todos los campos, estados con texto además de color, enlace "Saltar al contenido" y menú adaptable a celular.
