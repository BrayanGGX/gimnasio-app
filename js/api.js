/* =====================================================================
   IRON CORE - Capa de datos del frontend
   ---------------------------------------------------------------------
   Todas las pantallas usan únicamente este objeto (window.Api):
     Api.login(usuario, contrasena)
     Api.sesion() / Api.cerrarSesion()
     Api.datos()                -> información visible para el rol
     Api.ejecutar(op, params)   -> operaciones (registrar pago, etc.)
   Según config.js trabaja con localStorage o con el backend (MySQL).
   ===================================================================== */
(function () {
  'use strict';
  const CFG = window.IRONCORE_CONFIG || { MODO: 'local' };
  const N = window.Nucleo;
  const CLAVE_BD = 'ironcore_bd_v1';
  const CLAVE_SESION = 'ironcore_sesion';

  /* ---------------- SHA-256 (para guardar contraseñas cifradas en modo local) ---------------- */
  function sha256(texto) {
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const bytes = Array.from(new TextEncoder().encode(texto));
    const largoBits = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (largoBits >>> (i * 8)) & 0xff);
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    for (let j = 0; j < bytes.length; j += 64) {
      const W = new Array(64);
      for (let i = 0; i < 16; i++) W[i] = (bytes[j + i * 4] << 24) | (bytes[j + i * 4 + 1] << 16) | (bytes[j + i * 4 + 2] << 8) | bytes[j + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rot(W[i - 15], 7) ^ rot(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rot(W[i - 2], 17) ^ rot(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  function cifrar(contrasena) {
    const sal = Math.random().toString(36).slice(2, 10);
    return 'sha256$' + sal + '$' + sha256(sal + contrasena);
  }
  function verificar(contrasena, guardada) {
    const [, sal, h] = String(guardada).split('$');
    return !!h && sha256(sal + contrasena) === h;
  }

  /* ---------------- Repositorio sobre localStorage ---------------- */
  function leerBD() {
    let bd = null;
    try { bd = JSON.parse(localStorage.getItem(CLAVE_BD)); } catch (e) { bd = null; }
    if (!bd || !bd.tablas) {
      bd = { version: 1, creado: N.fechaHoraISO(), tablas: DatosDemo.generar({ hash: cifrar }) };
      bd.seq = {};
      for (const t of Object.keys(N.ESQUEMA)) bd.seq[t] = bd.tablas[t].reduce((mx, f) => Math.max(mx, f[N.ESQUEMA[t].pk]), 0);
      guardarBD(bd);
    }
    return bd;
  }
  function guardarBD(bd) {
    try { localStorage.setItem(CLAVE_BD, JSON.stringify(bd)); }
    catch (e) { throw new N.ErrorNegocio('No hay espacio en el almacenamiento del navegador. Descargue un respaldo y reinicie los datos.'); }
  }

  class RepoLocal {
    constructor(bd) { this.bd = bd; }
    _filas(t) { if (!this.bd.tablas[t]) throw new Error('Tabla desconocida: ' + t); return this.bd.tablas[t]; }
    async listar(t, donde) {
      let filas = this._filas(t);
      if (donde) filas = filas.filter((f) => Object.keys(donde).every((k) => f[k] === donde[k]));
      return filas.map((f) => Object.assign({}, f));
    }
    async obtener(t, id) {
      const pk = N.ESQUEMA[t].pk;
      const f = this._filas(t).find((x) => x[pk] === Number(id));
      return f ? Object.assign({}, f) : null;
    }
    async insertar(t, obj) {
      const pk = N.ESQUEMA[t].pk;
      const fila = {};
      for (const c of N.ESQUEMA[t].columnas) fila[c] = obj[c] === undefined ? null : obj[c];
      fila[pk] = ++this.bd.seq[t];
      this._filas(t).push(fila);
      return Object.assign({}, fila);
    }
    async actualizar(t, id, cambios) {
      const pk = N.ESQUEMA[t].pk;
      const f = this._filas(t).find((x) => x[pk] === Number(id));
      if (!f) throw new N.ErrorNegocio('Registro no encontrado.', 404);
      for (const c of Object.keys(cambios)) if (c !== pk && N.ESQUEMA[t].columnas.includes(c)) f[c] = cambios[c];
      return Object.assign({}, f);
    }
    async eliminarDonde(t, donde) {
      this.bd.tablas[t] = this._filas(t).filter((f) => !Object.keys(donde).every((k) => f[k] === donde[k]));
    }
    async hashContrasena(p) { return cifrar(p); }
  }

  /* ---------------- Sesión ---------------- */
  function sesion() {
    try { return JSON.parse(sessionStorage.getItem(CLAVE_SESION)); } catch (e) { return null; }
  }
  function guardarSesion(s) { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s)); }
  function cerrarSesion() { sessionStorage.removeItem(CLAVE_SESION); sessionStorage.removeItem('ironcore_motor'); }

  /* ---------------- Cliente HTTP (modo api) ---------------- */
  async function http(metodo, ruta, cuerpo) {
    const s = sesion();
    let resp;
    try {
      resp = await fetch(CFG.API_URL.replace(/\/$/, '') + ruta, {
        method: metodo,
        headers: Object.assign({ 'Content-Type': 'application/json' }, s && s.token ? { Authorization: 'Bearer ' + s.token } : {}),
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
      });
    } catch (e) {
      throw new N.ErrorNegocio('No se pudo conectar con el servidor (' + CFG.API_URL + '). Verifique su conexión a internet.', 0);
    }
    const datos = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      if (resp.status === 401 && ruta !== '/api/login') { cerrarSesion(); location.href = 'index.html'; }
      throw new N.ErrorNegocio(datos.error || ('Error del servidor (' + resp.status + ')'), resp.status, datos.codigo);
    }
    return datos;
  }

  /* ---------------- API pública ---------------- */
  const Api = {
    modo: CFG.MODO === 'api' ? 'api' : 'local',
    sesion,
    cerrarSesion,

    async login(usuario, contrasena) {
      usuario = String(usuario || '').trim().toLowerCase();
      if (!usuario || !contrasena) throw new N.ErrorNegocio('Escriba su usuario y contraseña.');
      if (this.modo === 'api') {
        const r = await http('POST', '/api/login', { usuario, contrasena });
        guardarSesion(Object.assign({}, r.sesion, { token: r.token }));
        return r.sesion;
      }
      const bd = leerBD();
      const u = bd.tablas.USUARIO_SISTEMA.find((x) => x.usuario.toLowerCase() === usuario);
      if (!u || !verificar(contrasena, u.contrasena)) throw new N.ErrorNegocio('Usuario o contraseña incorrectos.', 401);
      if (u.estado !== 'Activo') throw new N.ErrorNegocio('Su usuario está inactivo. Consulte al encargado del gimnasio.', 403);
      const s = { idUsuarioSistema: u.idUsuarioSistema, nombre: u.nombre, usuario: u.usuario, rol: u.rol };
      guardarSesion(s);
      return s;
    },

    async datos() {
      const s = sesion();
      if (!s) throw new N.ErrorNegocio('Debe iniciar sesión.', 401);
      if (this.modo === 'api') return http('GET', '/api/datos');
      const bd = leerBD();
      const u = bd.tablas.USUARIO_SISTEMA.find((x) => x.idUsuarioSistema === s.idUsuarioSistema);
      if (!u || u.estado !== 'Activo' || u.rol !== s.rol) { cerrarSesion(); location.href = 'index.html'; throw new N.ErrorNegocio('Sesión no válida.', 401); }
      return N.cargarDatos(new RepoLocal(bd), s);
    },

    async ejecutar(op, params) {
      const s = sesion();
      if (!s) throw new N.ErrorNegocio('Debe iniciar sesión.', 401);
      if (!N.SERVICIOS[op]) throw new N.ErrorNegocio('Operación desconocida: ' + op);
      if (this.modo === 'api') return http('POST', '/api/op/' + op, params || {});
      const bd = leerBD();                         // copia de trabajo: si algo falla no se guarda nada
      const resultado = await N.SERVICIOS[op](new RepoLocal(bd), s, params || {});
      guardarBD(bd);
      return resultado;
    },

    /* Ejecuta el motor de alertas una vez por día y por sesión */
    async mantenimientoDiario() {
      const marca = N.fechaISO();
      if (sessionStorage.getItem('ironcore_motor') === marca) return null;
      const r = await this.ejecutar('recalcularAlertas', {});
      sessionStorage.setItem('ironcore_motor', marca);
      return r;
    },

    async restaurarRespaldo(json) {
      if (this.modo === 'api') throw new N.ErrorNegocio('En modo servidor la restauración se hace con mysql (ver README del backend).');
      const s = sesion();
      if (!s || s.rol !== 'Encargado') throw new N.ErrorNegocio('Solo el Encargado puede restaurar respaldos.', 403);
      if (!json || json.sistema !== 'IRON CORE' || !json.tablas) throw new N.ErrorNegocio('El archivo no es un respaldo válido de IRON CORE.');
      const bd = { version: 1, creado: json.fecha, tablas: {}, seq: {} };
      for (const t of Object.keys(N.ESQUEMA)) {
        if (!Array.isArray(json.tablas[t])) throw new N.ErrorNegocio('Falta la tabla ' + t + ' en el respaldo.');
        bd.tablas[t] = json.tablas[t];
        bd.seq[t] = json.tablas[t].reduce((mx, f) => Math.max(mx, Number(f[N.ESQUEMA[t].pk]) || 0), 0);
      }
      if (!bd.tablas.USUARIO_SISTEMA.some((u) => u.rol === 'Encargado' && u.estado === 'Activo' && String(u.contrasena).startsWith('sha256$'))) {
        throw new N.ErrorNegocio('El respaldo no contiene un Encargado activo compatible con este modo.');
      }
      guardarBD(bd);
      cerrarSesion();
    },

    reiniciarDemo() {
      if (this.modo === 'api') throw new N.ErrorNegocio('No disponible en modo servidor.');
      localStorage.removeItem(CLAVE_BD);
      cerrarSesion();
    }
  };

  window.Api = Api;
})();
