/* =====================================================================
   IRON CORE - Repositorio MySQL
   Implementa la misma interfaz que el repositorio local del navegador,
   para que las reglas de negocio de js/nucleo.js funcionen igual.
   Los nombres de tablas y columnas salen del ESQUEMA (lista blanca),
   y todos los valores viajan como parámetros (?), sin concatenar.
   ===================================================================== */
'use strict';
const bcrypt = require('bcryptjs');
const N = require('../js/nucleo.js');

function crearRepo(conexion) {
  const def = (t) => { const d = N.ESQUEMA[t]; if (!d) throw new Error('Tabla no permitida: ' + t); return d; };
  const cols = (t) => def(t).columnas.map((c) => '`' + c + '`').join(', ');
  function filtro(t, donde) {
    if (!donde || !Object.keys(donde).length) return { sql: '', valores: [] };
    const partes = [], valores = [];
    for (const [k, v] of Object.entries(donde)) {
      if (!def(t).columnas.includes(k)) throw new Error('Columna no permitida: ' + k);
      if (v === null) partes.push('`' + k + '` IS NULL');
      else { partes.push('`' + k + '` = ?'); valores.push(v); }
    }
    return { sql: ' WHERE ' + partes.join(' AND '), valores };
  }

  /* Equivale a los triggers trg_miembro_entrenador_* y trg_rutina_entrenador_*:
     el entrenador asignado debe existir y tener rol Entrenador. Así la regla
     se cumple también en bases de datos sin triggers (TiDB Cloud). */
  async function validarEntrenadorBD(t, obj, esInsercion) {
    if (t !== 'MIEMBRO' && t !== 'RUTINA') return;
    if (obj.idEntrenador === undefined) { if (esInsercion && t === 'RUTINA') throw errorRegla('El usuario que elabora la rutina debe tener rol Entrenador'); return; }
    if (obj.idEntrenador === null) { if (t === 'RUTINA') throw errorRegla('El usuario que elabora la rutina debe tener rol Entrenador'); return; }
    const [f] = await conexion.query('SELECT rol FROM `USUARIO_SISTEMA` WHERE `idUsuarioSistema` = ?', [Number(obj.idEntrenador)]);
    if (!f[0] || f[0].rol !== 'Entrenador') {
      throw errorRegla(t === 'MIEMBRO' ? 'El entrenador asignado al miembro debe tener rol Entrenador' : 'El usuario que elabora la rutina debe tener rol Entrenador');
    }
  }
  function errorRegla(msg) { const e = new Error(msg); e.sqlState = '45000'; e.sqlMessage = msg; return e; }

  return {
    async listar(t, donde) {
      const f = filtro(t, donde);
      const [filas] = await conexion.query('SELECT ' + cols(t) + ' FROM `' + t + '`' + f.sql + ' ORDER BY `' + def(t).pk + '`', f.valores);
      return filas;
    },
    async obtener(t, id) {
      const [filas] = await conexion.query('SELECT ' + cols(t) + ' FROM `' + t + '` WHERE `' + def(t).pk + '` = ?', [Number(id)]);
      return filas[0] || null;
    },
    async insertar(t, obj) {
      await validarEntrenadorBD(t, obj, true);
      const c = def(t).columnas.filter((x) => x !== def(t).pk && obj[x] !== undefined);
      const [r] = await conexion.query('INSERT INTO `' + t + '` (' + c.map((x) => '`' + x + '`').join(', ') + ') VALUES (' + c.map(() => '?').join(', ') + ')', c.map((x) => obj[x]));
      return Object.assign({}, obj, { [def(t).pk]: r.insertId });
    },
    async actualizar(t, id, cambios) {
      const c = Object.keys(cambios).filter((x) => x !== def(t).pk && def(t).columnas.includes(x));
      if (!c.length) return this.obtener(t, id);
      await validarEntrenadorBD(t, cambios, false);
      await conexion.query('UPDATE `' + t + '` SET ' + c.map((x) => '`' + x + '` = ?').join(', ') + ' WHERE `' + def(t).pk + '` = ?', c.map((x) => cambios[x]).concat([Number(id)]));
      return this.obtener(t, id);
    },
    async eliminarDonde(t, donde) {
      if (t !== 'DETALLE_RUTINA') throw new Error('Los registros no se borran: se cambia su estado.');
      const f = filtro(t, donde);
      if (!f.sql) throw new Error('Se requiere un filtro para eliminar.');
      await conexion.query('DELETE FROM `' + t + '`' + f.sql, f.valores);
    },
    async hashContrasena(p) { return bcrypt.hash(p, 10); }
  };
}

module.exports = { crearRepo };
