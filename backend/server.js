/* =====================================================================
   IRON CORE - API REST (Node.js + Express + MySQL)
   Endpoints:
     GET  /api/salud              -> estado del servidor y la base de datos
     POST /api/login              -> { usuario, contrasena } => { token, sesion }
     GET  /api/datos              -> información visible para el rol (JWT)
     POST /api/op/:operacion      -> operaciones de negocio (JWT, transacción)
   Las reglas de negocio están en ../js/nucleo.js (compartidas con el frontend).
   ===================================================================== */
'use strict';
require('dotenv').config();
process.env.TZ = process.env.TZ || 'America/Mexico_City';

const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const N = require('../js/nucleo.js');
const { crearRepo } = require('./repo-mysql.js');

const PUERTO = Number(process.env.PORT) || 3000;
const SECRETO = process.env.JWT_SECRET;
if (!SECRETO || SECRETO.length < 16) {
  console.error('Defina JWT_SECRET (mínimo 16 caracteres) en el archivo .env');
  process.exit(1);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'ironcore_gym',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,       // fechas como 'AAAA-MM-DD' igual que en el frontend
  decimalNumbers: true,
  charset: 'utf8mb4'
});

const app = express();
app.disable('x-powered-by');
const origenes = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origenes.length ? origenes : true }));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Cache-Control', 'no-store'); next(); });

const asincrono = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/* ---------- Límite simple de intentos de inicio de sesión ---------- */
const intentos = new Map();
function limitarLogin(req, res, next) {
  const clave = req.ip;
  const ahora = Date.now();
  const r = (intentos.get(clave) || []).filter((t) => ahora - t < 5 * 60 * 1000);
  if (r.length >= 10) return res.status(429).json({ error: 'Demasiados intentos. Espere 5 minutos.' });
  r.push(ahora); intentos.set(clave, r);
  next();
}

/* ---------- Autenticación (RNF-02) ---------- */
const autenticar = asincrono(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Debe iniciar sesión.' });
  let datos;
  try { datos = jwt.verify(token, SECRETO); } catch (e) { return res.status(401).json({ error: 'La sesión expiró. Inicie sesión de nuevo.' }); }
  const [filas] = await pool.query('SELECT idUsuarioSistema, nombre, usuario, rol, estado FROM USUARIO_SISTEMA WHERE idUsuarioSistema = ?', [datos.id]);
  const u = filas[0];
  if (!u || u.estado !== 'Activo') return res.status(401).json({ error: 'Usuario inactivo.' });
  req.sesion = { idUsuarioSistema: u.idUsuarioSistema, nombre: u.nombre, usuario: u.usuario, rol: u.rol };
  next();
});

/* ---------- Rutas ---------- */
app.get('/', (req, res) => res.json({ sistema: 'IRON CORE API', estado: 'ok' }));

app.get('/api/salud', asincrono(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ estado: 'ok', baseDeDatos: 'conectada', hora: N.fechaHoraISO() });
}));

app.post('/api/login', limitarLogin, asincrono(async (req, res) => {
  const usuario = String(req.body.usuario || '').trim().toLowerCase();
  const contrasena = String(req.body.contrasena || '');
  if (!usuario || !contrasena) return res.status(400).json({ error: 'Escriba su usuario y contraseña.' });
  const [filas] = await pool.query('SELECT * FROM USUARIO_SISTEMA WHERE usuario = ?', [usuario]);
  const u = filas[0];
  if (!u || !(await bcrypt.compare(contrasena, u.contrasena))) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  if (u.estado !== 'Activo') return res.status(403).json({ error: 'Su usuario está inactivo. Consulte al encargado del gimnasio.' });
  intentos.delete(req.ip);
  const sesion = { idUsuarioSistema: u.idUsuarioSistema, nombre: u.nombre, usuario: u.usuario, rol: u.rol };
  const token = jwt.sign({ id: u.idUsuarioSistema, rol: u.rol }, SECRETO, { expiresIn: '10h' });
  res.json({ token, sesion });
}));

app.get('/api/datos', autenticar, asincrono(async (req, res) => {
  res.json(await N.cargarDatos(crearRepo(pool), req.sesion));
}));

app.post('/api/op/:op', autenticar, asincrono(async (req, res) => {
  const servicio = N.SERVICIOS[req.params.op];
  if (!servicio || !Object.prototype.hasOwnProperty.call(N.SERVICIOS, req.params.op)) return res.status(404).json({ error: 'Operación desconocida.' });
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();                       // todo o nada (RNF-03)
    const resultado = await servicio(crearRepo(conexion), req.sesion, req.body || {});
    await conexion.commit();
    res.json(resultado);
  } catch (e) {
    await conexion.rollback();
    throw e;
  } finally {
    conexion.release();
  }
}));

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

/* ---------- Manejo de errores ---------- */
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err instanceof N.ErrorNegocio || err.name === 'ErrorNegocio') return res.status(err.status || 400).json({ error: err.message, codigo: err.codigo });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Solicitud con formato inválido.' });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'El registro ya existe (dato duplicado).' });
  if (err.sqlState === '45000') return res.status(400).json({ error: err.sqlMessage });
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.errno === 3819 || err.errno === 4025) return res.status(400).json({ error: 'Un dato no cumple las reglas de la base de datos.' });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

/* ---------- Motor de alertas en segundo plano (AD-02) ---------- */
async function ejecutarMotor() {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const r = await N.mantenimiento(crearRepo(conexion));
    await conexion.commit();
    console.log('[motor] ' + N.fechaHoraISO() + ' alertas nuevas: ' + r.nuevas + ', membresías vencidas: ' + r.vencidas);
  } catch (e) {
    await conexion.rollback();
    console.error('[motor] error', e.message);
  } finally { conexion.release(); }
}

if (require.main === module) {
  app.listen(PUERTO, () => {
    console.log('IRON CORE API escuchando en el puerto ' + PUERTO);
    ejecutarMotor();
    setInterval(ejecutarMotor, 6 * 60 * 60 * 1000);
  });
}

module.exports = { app, pool };
