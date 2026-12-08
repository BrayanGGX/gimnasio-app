/* =====================================================================
   IRON CORE - Carga inicial de la base de datos
     npm run seed          -> usuarios de prueba + 180 miembros de demostración
     npm run seed:vacio    -> solo crea el usuario Encargado (para uso real)
   Requiere que ya exista la base de datos (db/schema.sql).
   ===================================================================== */
'use strict';
require('dotenv').config();
process.env.TZ = process.env.TZ || 'America/Mexico_City';
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const N = require('../js/nucleo.js');
const DatosDemo = require('../js/datos-demo.js');

const ORDEN = ['USUARIO_SISTEMA', 'TIPO_MEMBRESIA', 'MIEMBRO', 'MEMBRESIA', 'PAGO', 'ASISTENCIA', 'RUTINA', 'DETALLE_RUTINA', 'ALERTA_RIESGO', 'SEGUIMIENTO'];

(async () => {
  const sinDemo = process.argv.includes('--sin-demo');
  const cx = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME || 'ironcore_gym',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined, dateStrings: true
  });
  const [[{ n }]] = await cx.query('SELECT COUNT(*) AS n FROM USUARIO_SISTEMA');
  if (n > 0 && !process.argv.includes('--forzar')) {
    console.log('La base de datos ya tiene usuarios. Use --forzar para borrar todo y volver a cargar.');
    await cx.end(); return;
  }
  await cx.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of ORDEN.slice().reverse()) await cx.query('DELETE FROM `' + t + '`');
  for (const t of ORDEN) { try { await cx.query('ALTER TABLE `' + t + '` AUTO_INCREMENT = 1'); } catch (e) { /* sin permiso ALTER: se ignora */ } }
  await cx.query('SET FOREIGN_KEY_CHECKS = 1');

  let datos;
  if (sinDemo) {
    datos = {};
    ORDEN.forEach((t) => { datos[t] = []; });
    datos.USUARIO_SISTEMA.push({ idUsuarioSistema: 1, nombre: 'Encargado IRON CORE', usuario: 'encargado', contrasena: bcrypt.hashSync('encargado123', 10), rol: 'Encargado', estado: 'Activo' });
    DatosDemo.TIPOS.forEach((t, i) => datos.TIPO_MEMBRESIA.push(Object.assign({ idTipoMembresia: i + 1, estado: 'Activo' }, t)));
  } else {
    const cache = {};
    datos = DatosDemo.generar({ hash: (p) => (cache[p] = cache[p] || bcrypt.hashSync(p, 10)) });
  }

  await cx.beginTransaction();
  try {
    for (const t of ORDEN) {
      const filas = datos[t];
      if (!filas.length) continue;
      const cols = N.ESQUEMA[t].columnas;
      for (let i = 0; i < filas.length; i += 500) {
        const lote = filas.slice(i, i + 500);
        await cx.query('INSERT INTO `' + t + '` (' + cols.map((c) => '`' + c + '`').join(',') + ') VALUES ?', [lote.map((f) => cols.map((c) => (f[c] === undefined ? null : f[c])))]);
      }
      console.log(t.padEnd(16), filas.length);
    }
    await cx.commit();
  } catch (e) { await cx.rollback(); throw e; }
  await cx.end();
  console.log('\nListo. Usuario Encargado: encargado / encargado123  (cámbiele la contraseña desde Administración)');
  if (!sinDemo) console.log('Otros usuarios de prueba: recepcion / recepcion123, entrenador / entrenador123');
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
