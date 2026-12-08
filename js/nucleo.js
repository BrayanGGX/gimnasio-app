/* =====================================================================
   IRON CORE - Núcleo del sistema (reglas de negocio + motor de alertas)
   ---------------------------------------------------------------------
   Este archivo se usa en DOS lugares:
     1) En el navegador (modo "local", GitHub Pages).
     2) En el backend Node.js + Express (modo "api", con MySQL).
   Así las reglas de negocio están escritas una sola vez.

   Cada servicio recibe:
     - repo   : objeto que sabe leer/escribir datos (localStorage o MySQL)
     - sesion : usuario del sistema que realiza la operación
     - p      : parámetros de la operación
   ===================================================================== */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Nucleo = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------
     1. Esquema (igual al modelo físico de la base de datos)
     ------------------------------------------------------------------ */
  const ESQUEMA = {
    USUARIO_SISTEMA: { pk: 'idUsuarioSistema', columnas: ['idUsuarioSistema', 'nombre', 'usuario', 'contrasena', 'rol', 'estado'] },
    MIEMBRO:         { pk: 'idMiembro', columnas: ['idMiembro', 'idEntrenador', 'nombre', 'telefono', 'correo', 'fechaRegistro', 'estado'] },
    TIPO_MEMBRESIA:  { pk: 'idTipoMembresia', columnas: ['idTipoMembresia', 'nombre', 'duracionDias', 'precio', 'descripcion', 'estado'] },
    MEMBRESIA:       { pk: 'idMembresia', columnas: ['idMembresia', 'idMiembro', 'idTipoMembresia', 'fechaInicio', 'fechaVencimiento', 'estado'] },
    PAGO:            { pk: 'idPago', columnas: ['idPago', 'idMembresia', 'idUsuarioSistema', 'monto', 'fechaPago', 'metodoPago'] },
    ASISTENCIA:      { pk: 'idAsistencia', columnas: ['idAsistencia', 'idMiembro', 'idUsuarioSistema', 'fecha', 'horaEntrada'] },
    RUTINA:          { pk: 'idRutina', columnas: ['idRutina', 'idMiembro', 'idEntrenador', 'nombre', 'descripcion', 'fechaAsignacion', 'estado'] },
    DETALLE_RUTINA:  { pk: 'idDetalleRutina', columnas: ['idDetalleRutina', 'idRutina', 'ejercicio', 'series', 'repeticiones', 'diaSemana', 'notas'] },
    ALERTA_RIESGO:   { pk: 'idAlerta', columnas: ['idAlerta', 'idMiembro', 'fechaGeneracion', 'frecuenciaHabitual', 'frecuenciaActual', 'porcentajeCaida', 'prioridad', 'estado'] },
    SEGUIMIENTO:     { pk: 'idSeguimiento', columnas: ['idSeguimiento', 'idAlerta', 'idUsuarioSistema', 'fechaContacto', 'medioContacto', 'resultado'] }
  };

  const CATALOGOS = {
    roles: ['Encargado', 'Recepcion', 'Entrenador'],
    metodosPago: ['Efectivo', 'Tarjeta', 'Transferencia'],
    mediosContacto: ['Llamada', 'WhatsApp', 'Presencial', 'Otro'],
    resultadosContacto: ['Volverá a asistir', 'Renovará su membresía', 'Sin respuesta', 'Requiere nuevo contacto', 'Canceló su membresía'],
    diasSemana: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
    estadosMiembro: ['Activo', 'Inactivo', 'Baja']
  };

  /* ------------------------------------------------------------------
     2. Permisos por rol (RNF-02)
     ------------------------------------------------------------------ */
  const PAGINAS = {
    Encargado:  ['dashboard', 'miembros', 'pagos', 'asistencias', 'rutinas', 'alertas', 'reportes', 'administracion'],
    Recepcion:  ['dashboard', 'miembros', 'pagos', 'asistencias', 'alertas'],
    Entrenador: ['dashboard', 'miembros', 'asistencias', 'rutinas']
  };

  const OPERACIONES = {
    recalcularAlertas:     ['Encargado', 'Recepcion', 'Entrenador'],
    registrarMiembro:      ['Encargado', 'Recepcion'],
    actualizarMiembro:     ['Encargado', 'Recepcion'],
    registrarPago:         ['Encargado', 'Recepcion'],
    registrarAsistencia:   ['Encargado', 'Recepcion'],
    guardarRutina:         ['Encargado', 'Entrenador'],
    cambiarEstadoRutina:   ['Encargado', 'Entrenador'],
    registrarSeguimiento:  ['Encargado', 'Recepcion'],
    guardarUsuario:        ['Encargado'],
    guardarTipoMembresia:  ['Encargado'],
    exportarRespaldo:      ['Encargado']
  };

  /* ------------------------------------------------------------------
     3. Configuración del motor de alertas (RF-03)
     ------------------------------------------------------------------ */
  const MOTOR = {
    semanasRecientes: 3,     // periodo reciente (el proyecto indica 2 a 4 semanas)
    semanasReferencia: 8,    // periodo previo usado como "frecuencia habitual"
    semanasMinimasHistorial: 4,
    frecuenciaMinima: 1,     // visitas/semana mínimas para considerar un hábito
    umbralCaida: 30,         // % de caída a partir del cual se genera alerta
    umbralMedia: 50,         // % para prioridad Media
    umbralAlta: 70,          // % para prioridad Alta
    diasEspera: 14,          // días sin volver a alertar tras atender/descartar
    diasPorVencer: 7         // membresías que vencen en los próximos N días
  };

  /* ------------------------------------------------------------------
     4. Utilidades de fecha (formato MySQL: AAAA-MM-DD)
     ------------------------------------------------------------------ */
  const dos = (n) => String(n).padStart(2, '0');
  function fechaISO(d) { d = d || new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function horaISO(d) { d = d || new Date(); return dos(d.getHours()) + ':' + dos(d.getMinutes()) + ':' + dos(d.getSeconds()); }
  function fechaHoraISO(d) { d = d || new Date(); return fechaISO(d) + ' ' + horaISO(d); }
  function aFecha(iso) { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); }
  function sumarDias(iso, n) { const d = aFecha(iso); d.setDate(d.getDate() + n); return fechaISO(d); }
  function diasEntre(desde, hasta) { return Math.round((aFecha(hasta) - aFecha(desde)) / 86400000); }
  function esFechaValida(iso) { return /^\d{4}-\d{2}-\d{2}$/.test(String(iso)) && fechaISO(aFecha(iso)) === iso; }
  const redondear = (n, dec = 2) => Math.round(n * Math.pow(10, dec)) / Math.pow(10, dec);

  /* ------------------------------------------------------------------
     5. Errores y validaciones
     ------------------------------------------------------------------ */
  class ErrorNegocio extends Error {
    constructor(mensaje, status, codigo) { super(mensaje); this.name = 'ErrorNegocio'; this.status = status || 400; this.codigo = codigo || null; }
  }
  const fallar = (msg, status, codigo) => { throw new ErrorNegocio(msg, status, codigo); };

  function autorizar(sesion, operacion) {
    if (!sesion || !sesion.idUsuarioSistema) fallar('Debe iniciar sesión.', 401);
    const roles = OPERACIONES[operacion];
    if (!roles || !roles.includes(sesion.rol)) fallar('Su rol (' + sesion.rol + ') no tiene permiso para esta acción.', 403);
  }

  function texto(valor, campo, max, opcional) {
    const v = (valor === undefined || valor === null) ? '' : String(valor).trim().replace(/\s+/g, ' ');
    if (!v) { if (opcional) return null; fallar('El campo "' + campo + '" es obligatorio.'); }
    if (max && v.length > max) fallar('El campo "' + campo + '" admite máximo ' + max + ' caracteres.');
    return v;
  }
  function entero(valor, campo, min, max) {
    const n = Number(valor);
    if (!Number.isInteger(n)) fallar('El campo "' + campo + '" debe ser un número entero.');
    if (min !== undefined && n < min) fallar('El campo "' + campo + '" debe ser al menos ' + min + '.');
    if (max !== undefined && n > max) fallar('El campo "' + campo + '" no puede ser mayor a ' + max + '.');
    return n;
  }
  function dinero(valor, campo, permitirCero) {
    const n = Number(valor);
    if (!isFinite(n) || (permitirCero ? n < 0 : n <= 0)) fallar('El campo "' + campo + '" debe ser ' + (permitirCero ? 'cero o mayor' : 'mayor a 0') + '.');
    if (n > 99999999) fallar('El campo "' + campo + '" es demasiado grande.');
    return redondear(n, 2);
  }
  function telefono(valor) {
    const t = texto(valor, 'Teléfono', 20).replace(/[\s()-]/g, '');
    if (!/^\+?\d{10,15}$/.test(t)) fallar('El teléfono debe tener entre 10 y 15 dígitos.');
    return t;
  }
  function correo(valor) {
    const c = texto(valor, 'Correo', 100, true);
    if (c && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) fallar('El correo electrónico no es válido.');
    return c ? c.toLowerCase() : null;
  }
  function opcion(valor, lista, campo) {
    if (!lista.includes(valor)) fallar('Seleccione un valor válido para "' + campo + '".');
    return valor;
  }
  const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

  async function requerir(repo, tabla, id, nombre) {
    const fila = await repo.obtener(tabla, Number(id));
    if (!fila) fallar(nombre + ' no encontrado.', 404);
    return fila;
  }

  /* ------------------------------------------------------------------
     6. Motor de análisis de asistencia (RF-03)
        Compara las visitas por semana del periodo reciente contra las
        del periodo de referencia (comportamiento habitual).
     ------------------------------------------------------------------ */
  function calcularFrecuencia(fechasAsistencia, fechaRegistro, hoy, cfg) {
    cfg = Object.assign({}, MOTOR, cfg || {});
    hoy = hoy || fechaISO();
    const diasRec = cfg.semanasRecientes * 7;
    const finRec = sumarDias(hoy, -1);                 // se analizan días completos
    const iniRec = sumarDias(hoy, -diasRec);
    const finRef = sumarDias(iniRec, -1);
    let iniRef = sumarDias(iniRec, -cfg.semanasReferencia * 7);
    if (fechaRegistro && fechaRegistro > iniRef) iniRef = fechaRegistro;

    const diasRef = diasEntre(iniRef, finRef) + 1;
    let visitasRec = 0, visitasRef = 0;
    for (const f of fechasAsistencia) {
      if (f >= iniRec && f <= finRec) visitasRec++;
      else if (f >= iniRef && f <= finRef) visitasRef++;
    }
    const actual = redondear(visitasRec / cfg.semanasRecientes);
    const suficiente = diasRef >= cfg.semanasMinimasHistorial * 7 && (!fechaRegistro || fechaRegistro <= iniRec);
    const habitual = suficiente ? redondear(visitasRef / (diasRef / 7)) : null;
    let caida = 0, prioridad = null;
    if (habitual !== null && habitual >= cfg.frecuenciaMinima) {
      caida = Math.min(100, Math.max(0, redondear((habitual - actual) / habitual * 100)));
      if (caida >= cfg.umbralAlta) prioridad = 'Alta';
      else if (caida >= cfg.umbralMedia) prioridad = 'Media';
      else if (caida >= cfg.umbralCaida) prioridad = 'Baja';
    }
    return { habitual, actual, caida, prioridad, suficiente, periodoReciente: [iniRec, finRec], periodoReferencia: [iniRef, finRef] };
  }

  /* Mantenimiento diario: vence membresías y genera alertas nuevas. */
  async function mantenimiento(repo, hoy) {
    hoy = hoy || fechaISO();
    let vencidas = 0, nuevas = 0, descartadas = 0;

    for (const m of await repo.listar('MEMBRESIA', { estado: 'Vigente' })) {
      if (m.fechaVencimiento < hoy) { await repo.actualizar('MEMBRESIA', m.idMembresia, { estado: 'Vencida' }); vencidas++; }
    }

    const miembros = await repo.listar('MIEMBRO');
    const alertas = await repo.listar('ALERTA_RIESGO');
    const asistencias = await repo.listar('ASISTENCIA');
    const porMiembro = new Map();
    for (const a of asistencias) {
      if (!porMiembro.has(a.idMiembro)) porMiembro.set(a.idMiembro, []);
      porMiembro.get(a.idMiembro).push(a.fecha);
    }

    for (const m of miembros) {
      const suyas = alertas.filter((a) => a.idMiembro === m.idMiembro);
      const activa = suyas.find((a) => a.estado === 'Activa');
      if (m.estado !== 'Activo') {
        if (activa) { await repo.actualizar('ALERTA_RIESGO', activa.idAlerta, { estado: 'Descartada' }); descartadas++; }
        continue;
      }
      if (activa) continue;                              // máximo una alerta activa por miembro
      const ultima = suyas.sort((a, b) => (a.fechaGeneracion < b.fechaGeneracion ? 1 : -1))[0];
      if (ultima && diasEntre(ultima.fechaGeneracion.slice(0, 10), hoy) < MOTOR.diasEspera) continue;

      const r = calcularFrecuencia(porMiembro.get(m.idMiembro) || [], m.fechaRegistro, hoy);
      if (!r.prioridad) continue;
      await repo.insertar('ALERTA_RIESGO', {
        idMiembro: m.idMiembro, fechaGeneracion: hoy === fechaISO() ? fechaHoraISO() : hoy + ' 08:00:00',
        frecuenciaHabitual: r.habitual, frecuenciaActual: r.actual, porcentajeCaida: r.caida,
        prioridad: r.prioridad, estado: 'Activa'
      });
      nuevas++;
    }
    return { vencidas, nuevas, descartadas };
  }

  /* ------------------------------------------------------------------
     7. Servicios (operaciones del sistema)
     ------------------------------------------------------------------ */
  const sinContrasena = (u) => ({ idUsuarioSistema: u.idUsuarioSistema, nombre: u.nombre, usuario: u.usuario, rol: u.rol, estado: u.estado });

  async function cargarDatos(repo, sesion) {
    if (!sesion) fallar('Debe iniciar sesión.', 401);
    const t = {};
    for (const tabla of Object.keys(ESQUEMA)) t[tabla] = await repo.listar(tabla);

    let miembros = t.MIEMBRO, membresias = t.MEMBRESIA, asistencias = t.ASISTENCIA,
      rutinas = t.RUTINA, alertas = t.ALERTA_RIESGO, pagos = t.PAGO, seguimientos = t.SEGUIMIENTO;

    if (sesion.rol === 'Entrenador') {          // un entrenador solo consulta a sus miembros
      const ids = new Set(miembros.filter((m) => m.idEntrenador === sesion.idUsuarioSistema).map((m) => m.idMiembro));
      miembros = miembros.filter((m) => ids.has(m.idMiembro));
      membresias = membresias.filter((x) => ids.has(x.idMiembro));
      asistencias = asistencias.filter((x) => ids.has(x.idMiembro));
      rutinas = rutinas.filter((x) => ids.has(x.idMiembro) || x.idEntrenador === sesion.idUsuarioSistema);
      alertas = alertas.filter((x) => ids.has(x.idMiembro));
      pagos = []; seguimientos = [];
    }
    const idsRutinas = new Set(rutinas.map((r) => r.idRutina));
    return {
      sesion, generado: fechaHoraISO(),
      usuarios: t.USUARIO_SISTEMA.map((u) => sesion.rol === 'Encargado' ? sinContrasena(u)
        : { idUsuarioSistema: u.idUsuarioSistema, nombre: u.nombre, rol: u.rol, estado: u.estado }),
      miembros, tipos: t.TIPO_MEMBRESIA, membresias, pagos, asistencias, rutinas,
      detalles: t.DETALLE_RUTINA.filter((d) => idsRutinas.has(d.idRutina)),
      alertas, seguimientos
    };
  }

  async function recalcularAlertas(repo, sesion) {
    autorizar(sesion, 'recalcularAlertas');
    return mantenimiento(repo);
  }

  async function validarEntrenador(repo, id) {
    if (id === null || id === undefined || id === '') return null;
    const u = await repo.obtener('USUARIO_SISTEMA', Number(id));
    if (!u || u.rol !== 'Entrenador' || u.estado !== 'Activo') fallar('El entrenador asignado debe ser un usuario activo con rol Entrenador.');
    return u.idUsuarioSistema;
  }

  async function verificarDuplicado(repo, nombre, tel, idExcluir) {
    const nom = normalizar(nombre);
    for (const m of await repo.listar('MIEMBRO')) {
      if (m.idMiembro === idExcluir || m.estado === 'Baja') continue;
      if (m.telefono === tel) fallar('Ya existe un miembro con ese teléfono (' + m.nombre + ', ID ' + m.idMiembro + '). Actualice el registro existente.', 409);
      if (normalizar(m.nombre) === nom) fallar('Ya existe un miembro llamado "' + m.nombre + '" (ID ' + m.idMiembro + '). Actualice el registro existente.', 409);
    }
  }

  async function membresiaVigente(repo, idMiembro) {
    return (await repo.listar('MEMBRESIA', { idMiembro, estado: 'Vigente' }))[0] || null;
  }

  /* Crea una membresía y su pago. Si hay una vigente, los días restantes se suman. */
  async function contratar(repo, sesion, idMiembro, idTipo, monto, metodo) {
    const tipo = await requerir(repo, 'TIPO_MEMBRESIA', idTipo, 'Tipo de membresía');
    if (tipo.estado !== 'Activo') fallar('El tipo de membresía "' + tipo.nombre + '" no está disponible.');
    const metodoPago = opcion(metodo || 'Efectivo', CATALOGOS.metodosPago, 'Método de pago');
    const importe = dinero(monto === undefined || monto === '' || monto === null ? tipo.precio : monto, 'Monto');
    const hoy = fechaISO();
    const actual = await membresiaVigente(repo, idMiembro);
    let vencimiento = sumarDias(hoy, tipo.duracionDias);
    if (actual && actual.fechaVencimiento >= hoy) {
      vencimiento = sumarDias(actual.fechaVencimiento, tipo.duracionDias);   // renovación anticipada
    }
    if (actual) await repo.actualizar('MEMBRESIA', actual.idMembresia, { estado: 'Vencida' });
    const mem = await repo.insertar('MEMBRESIA', { idMiembro, idTipoMembresia: tipo.idTipoMembresia, fechaInicio: hoy, fechaVencimiento: vencimiento, estado: 'Vigente' });
    const pago = await repo.insertar('PAGO', { idMembresia: mem.idMembresia, idUsuarioSistema: sesion.idUsuarioSistema, monto: importe, fechaPago: fechaHoraISO(), metodoPago });
    return { membresia: mem, pago, tipo };
  }

  async function registrarMiembro(repo, sesion, p) {
    autorizar(sesion, 'registrarMiembro');
    const nombre = texto(p.nombre, 'Nombre', 100);
    const tel = telefono(p.telefono);
    const mail = correo(p.correo);
    const idEntrenador = await validarEntrenador(repo, p.idEntrenador);
    if (!p.idTipoMembresia) fallar('Seleccione el tipo de membresía.');
    await verificarDuplicado(repo, nombre, tel, null);
    const m = await repo.insertar('MIEMBRO', { idEntrenador, nombre, telefono: tel, correo: mail, fechaRegistro: fechaISO(), estado: 'Activo' });
    const c = await contratar(repo, sesion, m.idMiembro, p.idTipoMembresia, p.monto, p.metodoPago);
    return { idMiembro: m.idMiembro, mensaje: 'Miembro registrado con membresía ' + c.tipo.nombre + ' vigente hasta ' + c.membresia.fechaVencimiento + '.' };
  }

  async function actualizarMiembro(repo, sesion, p) {
    autorizar(sesion, 'actualizarMiembro');
    const m = await requerir(repo, 'MIEMBRO', p.idMiembro, 'Miembro');
    const nombre = texto(p.nombre, 'Nombre', 100);
    const tel = telefono(p.telefono);
    const mail = correo(p.correo);
    const idEntrenador = await validarEntrenador(repo, p.idEntrenador);
    const estado = opcion(p.estado || m.estado, CATALOGOS.estadosMiembro, 'Estado');
    await verificarDuplicado(repo, nombre, tel, m.idMiembro);
    await repo.actualizar('MIEMBRO', m.idMiembro, { nombre, telefono: tel, correo: mail, idEntrenador, estado });
    if (estado === 'Baja') {
      const vig = await membresiaVigente(repo, m.idMiembro);
      if (vig) await repo.actualizar('MEMBRESIA', vig.idMembresia, { estado: 'Cancelada' });
    }
    if (estado !== 'Activo') {
      for (const a of await repo.listar('ALERTA_RIESGO', { idMiembro: m.idMiembro, estado: 'Activa' })) {
        await repo.actualizar('ALERTA_RIESGO', a.idAlerta, { estado: 'Descartada' });
      }
    }
    return { idMiembro: m.idMiembro, mensaje: 'Datos de ' + nombre + ' actualizados.' };
  }

  async function registrarPago(repo, sesion, p) {
    autorizar(sesion, 'registrarPago');
    const m = await requerir(repo, 'MIEMBRO', p.idMiembro, 'Miembro');
    if (m.estado === 'Baja') fallar('El miembro está dado de baja. Cambie su estado a Activo antes de registrar un pago.');
    if (!p.idTipoMembresia) fallar('Seleccione el tipo de membresía.');
    const c = await contratar(repo, sesion, m.idMiembro, p.idTipoMembresia, p.monto, p.metodoPago);
    if (m.estado === 'Inactivo') await repo.actualizar('MIEMBRO', m.idMiembro, { estado: 'Activo' });
    return { idPago: c.pago.idPago, mensaje: 'Pago de $' + c.pago.monto.toFixed(2) + ' registrado. Membresía vigente hasta ' + c.membresia.fechaVencimiento + '.' };
  }

  async function registrarAsistencia(repo, sesion, p) {
    autorizar(sesion, 'registrarAsistencia');
    const m = await requerir(repo, 'MIEMBRO', p.idMiembro, 'Miembro');
    if (m.estado !== 'Activo') fallar(m.nombre + ' tiene estado "' + m.estado + '". Reactívelo en Miembros para registrar su asistencia.');
    const hoy = fechaISO();
    const fecha = p.fecha ? String(p.fecha) : hoy;
    if (!esFechaValida(fecha)) fallar('La fecha no es válida.');
    if (fecha > hoy) fallar('No se puede registrar una asistencia en una fecha futura.');
    if (diasEntre(fecha, hoy) > 30) fallar('Solo se pueden capturar asistencias de los últimos 30 días.');
    let hora = p.hora ? String(p.hora) : horaISO();
    if (/^\d{2}:\d{2}$/.test(hora)) hora += ':00';
    if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(hora)) fallar('La hora no es válida.');
    if (fecha < m.fechaRegistro) fallar('La fecha es anterior al registro del miembro.');

    if ((await repo.listar('ASISTENCIA', { idMiembro: m.idMiembro, fecha })).length) {
      fallar(m.nombre + ' ya tiene una asistencia registrada el ' + fecha + '.', 409);
    }
    const membresias = await repo.listar('MEMBRESIA', { idMiembro: m.idMiembro });
    const cubre = membresias.some((x) => x.estado !== 'Cancelada' && x.fechaInicio <= fecha && x.fechaVencimiento >= fecha);
    if (!cubre && !p.permitirVencida) {
      fallar('La membresía de ' + m.nombre + ' no está vigente para esa fecha. ¿Desea registrar la asistencia de todos modos?', 409, 'MEMBRESIA_VENCIDA');
    }
    const a = await repo.insertar('ASISTENCIA', { idMiembro: m.idMiembro, idUsuarioSistema: sesion.idUsuarioSistema, fecha, horaEntrada: hora });
    return { idAsistencia: a.idAsistencia, mensaje: 'Asistencia de ' + m.nombre + ' registrada (' + fecha + ' ' + hora.slice(0, 5) + ').' + (cubre ? '' : ' Recuerde invitarlo a renovar.') };
  }

  async function guardarRutina(repo, sesion, p) {
    autorizar(sesion, 'guardarRutina');
    const m = await requerir(repo, 'MIEMBRO', p.idMiembro, 'Miembro');
    let idEntrenador;
    if (sesion.rol === 'Entrenador') {
      if (m.idEntrenador !== sesion.idUsuarioSistema) fallar('Solo puede asignar rutinas a los miembros a su cargo.', 403);
      idEntrenador = sesion.idUsuarioSistema;
    } else {
      idEntrenador = await validarEntrenador(repo, p.idEntrenador || m.idEntrenador);
      if (!idEntrenador) fallar('Seleccione el entrenador que elabora la rutina.');
    }
    const nombre = texto(p.nombre, 'Nombre de la rutina', 100);
    const descripcion = texto(p.descripcion, 'Objetivo / indicaciones', 2000, true);
    const detalles = Array.isArray(p.detalles) ? p.detalles : [];
    if (!detalles.length) fallar('Agregue al menos un ejercicio a la rutina.');
    if (detalles.length > 40) fallar('La rutina admite máximo 40 ejercicios.');
    const limpios = detalles.map((d, i) => ({
      ejercicio: texto(d.ejercicio, 'Ejercicio ' + (i + 1), 100),
      series: entero(d.series, 'Series (ejercicio ' + (i + 1) + ')', 1, 50),
      repeticiones: entero(d.repeticiones, 'Repeticiones (ejercicio ' + (i + 1) + ')', 1, 500),
      diaSemana: d.diaSemana ? opcion(d.diaSemana, CATALOGOS.diasSemana, 'Día') : null,
      notas: texto(d.notas, 'Notas', 255, true)
    }));

    let idRutina;
    if (p.idRutina) {
      const r = await requerir(repo, 'RUTINA', p.idRutina, 'Rutina');
      if (sesion.rol === 'Entrenador' && r.idEntrenador !== sesion.idUsuarioSistema) fallar('Solo puede editar sus propias rutinas.', 403);
      await repo.actualizar('RUTINA', r.idRutina, { idMiembro: m.idMiembro, idEntrenador, nombre, descripcion });
      await repo.eliminarDonde('DETALLE_RUTINA', { idRutina: r.idRutina });
      idRutina = r.idRutina;
    } else {
      idRutina = (await repo.insertar('RUTINA', { idMiembro: m.idMiembro, idEntrenador, nombre, descripcion, fechaAsignacion: fechaISO(), estado: 'Activa' })).idRutina;
    }
    for (const d of limpios) await repo.insertar('DETALLE_RUTINA', Object.assign({ idRutina }, d));
    return { idRutina, mensaje: 'Rutina "' + nombre + '" guardada para ' + m.nombre + '.' };
  }

  async function cambiarEstadoRutina(repo, sesion, p) {
    autorizar(sesion, 'cambiarEstadoRutina');
    const r = await requerir(repo, 'RUTINA', p.idRutina, 'Rutina');
    if (sesion.rol === 'Entrenador' && r.idEntrenador !== sesion.idUsuarioSistema) fallar('Solo puede modificar sus propias rutinas.', 403);
    const estado = opcion(p.estado, ['Activa', 'Finalizada'], 'Estado');
    await repo.actualizar('RUTINA', r.idRutina, { estado });
    return { mensaje: 'Rutina marcada como ' + estado + '.' };
  }

  async function registrarSeguimiento(repo, sesion, p) {
    autorizar(sesion, 'registrarSeguimiento');
    const a = await requerir(repo, 'ALERTA_RIESGO', p.idAlerta, 'Alerta');
    if (a.estado !== 'Activa') fallar('Esta alerta ya fue ' + a.estado.toLowerCase() + ' y no requiere seguimiento adicional.', 409);
    const medio = opcion(p.medioContacto, CATALOGOS.mediosContacto, 'Medio de contacto');
    const res = texto(p.resultado, 'Resultado', 100);
    const obs = texto(p.observaciones, 'Observaciones', 255, true);
    let resultado = obs ? res + ' — ' + obs : res;
    if (resultado.length > 255) resultado = resultado.slice(0, 252) + '...';
    let fechaContacto = fechaHoraISO();
    if (p.fechaContacto) {
      const f = String(p.fechaContacto).replace('T', ' ');
      if (!esFechaValida(f.slice(0, 10)) || f.slice(0, 10) > fechaISO()) fallar('La fecha de contacto no es válida.');
      fechaContacto = f.length === 16 ? f + ':00' : f.slice(0, 19);
    }
    const accion = p.accion || 'Activa';
    opcion(accion, ['Activa', 'Atendida', 'Descartada'], 'Estado de la alerta');
    const s = await repo.insertar('SEGUIMIENTO', { idAlerta: a.idAlerta, idUsuarioSistema: sesion.idUsuarioSistema, fechaContacto, medioContacto: medio, resultado });
    if (accion !== 'Activa') await repo.actualizar('ALERTA_RIESGO', a.idAlerta, { estado: accion });
    return { idSeguimiento: s.idSeguimiento, mensaje: 'Seguimiento registrado' + (accion !== 'Activa' ? ' y alerta marcada como ' + accion + '.' : '. La alerta sigue activa.') };
  }

  async function guardarUsuario(repo, sesion, p) {
    autorizar(sesion, 'guardarUsuario');
    const nombre = texto(p.nombre, 'Nombre', 100);
    const usuario = texto(p.usuario, 'Usuario', 50).toLowerCase();
    if (!/^[a-z0-9._-]{3,50}$/.test(usuario)) fallar('El usuario debe tener de 3 a 50 caracteres: letras, números, punto, guion o guion bajo.');
    const rol = opcion(p.rol, CATALOGOS.roles, 'Rol');
    const estado = opcion(p.estado || 'Activo', ['Activo', 'Inactivo'], 'Estado');
    const todos = await repo.listar('USUARIO_SISTEMA');
    if (todos.some((u) => u.usuario.toLowerCase() === usuario && u.idUsuarioSistema !== Number(p.idUsuarioSistema || 0))) fallar('El nombre de usuario "' + usuario + '" ya está en uso.', 409);
    const datos = { nombre, usuario, rol, estado };
    if (p.contrasena) {
      if (String(p.contrasena).length < 6) fallar('La contraseña debe tener al menos 6 caracteres.');
      datos.contrasena = await repo.hashContrasena(String(p.contrasena));
    }
    if (p.idUsuarioSistema) {
      const u = await requerir(repo, 'USUARIO_SISTEMA', p.idUsuarioSistema, 'Usuario');
      if (u.idUsuarioSistema === sesion.idUsuarioSistema && (estado !== 'Activo' || rol !== 'Encargado')) fallar('No puede desactivarse ni quitarse el rol de Encargado a sí mismo.');
      if (u.rol === 'Entrenador' && rol !== 'Entrenador') {
        const asignados = (await repo.listar('MIEMBRO', { idEntrenador: u.idUsuarioSistema })).length;
        if (asignados) fallar('Este entrenador tiene ' + asignados + ' miembro(s) a cargo. Reasígnelos antes de cambiar su rol.');
      }
      await repo.actualizar('USUARIO_SISTEMA', u.idUsuarioSistema, datos);
      return { mensaje: 'Usuario "' + usuario + '" actualizado.' };
    }
    if (!datos.contrasena) fallar('La contraseña es obligatoria para un usuario nuevo.');
    await repo.insertar('USUARIO_SISTEMA', datos);
    return { mensaje: 'Usuario "' + usuario + '" creado con rol ' + rol + '.' };
  }

  async function guardarTipoMembresia(repo, sesion, p) {
    autorizar(sesion, 'guardarTipoMembresia');
    const nombre = texto(p.nombre, 'Nombre del plan', 50);
    const duracionDias = entero(p.duracionDias, 'Duración (días)', 1, 3650);
    const precio = dinero(p.precio, 'Precio', true);
    const descripcion = texto(p.descripcion, 'Descripción', 255, true);
    const estado = opcion(p.estado || 'Activo', ['Activo', 'Inactivo'], 'Estado');
    const todos = await repo.listar('TIPO_MEMBRESIA');
    if (todos.some((t) => normalizar(t.nombre) === normalizar(nombre) && t.idTipoMembresia !== Number(p.idTipoMembresia || 0))) fallar('Ya existe un plan llamado "' + nombre + '".', 409);
    const datos = { nombre, duracionDias, precio, descripcion, estado };
    if (p.idTipoMembresia) {
      await requerir(repo, 'TIPO_MEMBRESIA', p.idTipoMembresia, 'Tipo de membresía');
      await repo.actualizar('TIPO_MEMBRESIA', Number(p.idTipoMembresia), datos);
      return { mensaje: 'Plan "' + nombre + '" actualizado. Las membresías ya contratadas conservan su vigencia.' };
    }
    await repo.insertar('TIPO_MEMBRESIA', datos);
    return { mensaje: 'Plan "' + nombre + '" creado.' };
  }

  async function exportarRespaldo(repo, sesion) {
    autorizar(sesion, 'exportarRespaldo');
    const tablas = {};
    for (const t of Object.keys(ESQUEMA)) tablas[t] = await repo.listar(t);
    return { sistema: 'IRON CORE', version: 1, fecha: fechaHoraISO(), tablas };
  }

  const SERVICIOS = {
    recalcularAlertas, registrarMiembro, actualizarMiembro, registrarPago, registrarAsistencia,
    guardarRutina, cambiarEstadoRutina, registrarSeguimiento, guardarUsuario, guardarTipoMembresia, exportarRespaldo
  };

  return {
    ESQUEMA, CATALOGOS, PAGINAS, OPERACIONES, MOTOR, SERVICIOS, ErrorNegocio,
    fechaISO, horaISO, fechaHoraISO, sumarDias, diasEntre, aFecha, esFechaValida, redondear, normalizar,
    calcularFrecuencia, mantenimiento, cargarDatos
  };
});
