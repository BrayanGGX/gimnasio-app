/* =====================================================================
   IRON CORE - Generador de datos de demostración
   Genera ~180 miembros con membresías, pagos, asistencias de los
   últimos 4 meses, rutinas, alertas y seguimientos. Las fechas se
   calculan respecto al día de hoy para que la demo siempre esté al día.
   Se usa en el navegador (modo local) y en backend/seed.js (MySQL).
   ===================================================================== */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./nucleo.js'));
  else raiz.DatosDemo = fabrica(raiz.Nucleo);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';

    const USUARIOS_DEMO = [
    { nombre: 'Brayan González García', usuario: 'encargado', contrasena: 'encargado123', rol: 'Encargado' },
    { nombre: 'Fabiola Bernal Sánchez', usuario: 'recepcion', contrasena: 'recepcion123', rol: 'Recepcion' },
    { nombre: 'Brian Colín Hernández', usuario: 'entrenador', contrasena: 'entrenador123', rol: 'Entrenador' },
    { nombre: 'Elías Josué Montes Valdez', usuario: 'entrenador2', contrasena: 'entrenador123', rol: 'Entrenador' },
    { nombre: 'Raúl Castillo Vega', usuario: 'entrenador3', contrasena: 'entrenador123', rol: 'Entrenador' }
  ];

  const TIPOS = [
    { nombre: 'Mensual', duracionDias: 30, precio: 450, descripcion: 'Acceso ilimitado durante 30 días.' },
    { nombre: 'Trimestral', duracionDias: 90, precio: 1200, descripcion: 'Acceso ilimitado durante 3 meses.' },
    { nombre: 'Semestral', duracionDias: 180, precio: 2200, descripcion: 'Acceso ilimitado durante 6 meses.' },
    { nombre: 'Anual', duracionDias: 365, precio: 4000, descripcion: 'Acceso ilimitado durante 12 meses.' },
    { nombre: 'Estudiante', duracionDias: 30, precio: 350, descripcion: 'Mensual con credencial de estudiante vigente.' }
  ];

  const NOMBRES = ['José', 'María', 'Juan', 'Guadalupe', 'Luis', 'Ana', 'Carlos', 'Fernanda', 'Jorge', 'Daniela', 'Miguel', 'Alejandra',
    'Ricardo', 'Sofía', 'Francisco', 'Valeria', 'Eduardo', 'Mariana', 'Alberto', 'Gabriela', 'Óscar', 'Patricia', 'Arturo', 'Karla',
    'Sergio', 'Andrea', 'Héctor', 'Lucía', 'Javier', 'Ximena', 'Manuel', 'Paulina', 'Roberto', 'Diana', 'Emilio', 'Rocío',
    'Fernando', 'Itzel', 'Gerardo', 'Claudia', 'Raúl', 'Brenda', 'Pablo', 'Natalia', 'Adrián', 'Mónica', 'Rodrigo', 'Elena'];
  const APELLIDOS = ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez', 'Ramírez', 'Cruz',
    'Flores', 'Gómez', 'Morales', 'Vázquez', 'Reyes', 'Jiménez', 'Torres', 'Díaz', 'Gutiérrez', 'Ruiz', 'Mendoza', 'Aguilar',
    'Ortiz', 'Moreno', 'Castillo', 'Romero', 'Álvarez', 'Méndez', 'Chávez', 'Rivera', 'Juárez', 'Ramos', 'Domínguez', 'Herrera',
    'Medina', 'Castro', 'Vargas', 'Guzmán', 'Velázquez', 'Salazar', 'Colín', 'Bernal', 'Montes', 'Valdez', 'Rangel', 'Espinoza'];

  const PLANTILLAS = [
    { nombre: 'Fuerza tren superior', descripcion: 'Ganar fuerza en pecho, espalda y brazos. Descanso de 90 s entre series.', dias: ['Lunes', 'Miércoles', 'Viernes'],
      ej: [['Press de banca', 4, 10], ['Remo con barra', 4, 10], ['Press militar con mancuernas', 3, 12], ['Dominadas asistidas', 3, 8], ['Curl de bíceps', 3, 12], ['Extensión de tríceps en polea', 3, 12]] },
    { nombre: 'Fuerza tren inferior', descripcion: 'Fortalecer piernas y glúteos. Calentar 10 min en bicicleta.', dias: ['Martes', 'Jueves', 'Sábado'],
      ej: [['Sentadilla con barra', 4, 10], ['Peso muerto rumano', 4, 10], ['Prensa de piernas', 3, 12], ['Zancadas caminando', 3, 12], ['Elevación de talones', 4, 15]] },
    { nombre: 'Hipertrofia cuerpo completo', descripcion: 'Aumentar masa muscular. Controlar la fase excéntrica.', dias: ['Lunes', 'Miércoles', 'Viernes'],
      ej: [['Sentadilla goblet', 4, 12], ['Press inclinado con mancuernas', 4, 10], ['Jalón al pecho', 4, 12], ['Hip thrust', 4, 12], ['Elevaciones laterales', 3, 15], ['Plancha (segundos)', 3, 45]] },
    { nombre: 'Cardio y resistencia', descripcion: 'Mejorar la condición cardiovascular. Mantener frecuencia cardiaca moderada.', dias: ['Lunes', 'Martes', 'Jueves', 'Viernes'],
      ej: [['Caminadora inclinada (minutos)', 1, 25], ['Bicicleta estática (minutos)', 1, 20], ['Remo ergómetro (minutos)', 1, 10], ['Saltos de cuerda', 4, 50]] },
    { nombre: 'Funcional y pérdida de peso', descripcion: 'Circuito con descansos cortos para reducir grasa corporal.', dias: ['Lunes', 'Miércoles', 'Viernes', 'Sábado'],
      ej: [['Burpees', 4, 12], ['Kettlebell swing', 4, 15], ['Saltos al cajón', 3, 10], ['Remo en TRX', 3, 12], ['Mountain climbers', 3, 30]] },
    { nombre: 'Adaptación principiante', descripcion: 'Aprender la técnica básica en máquinas guiadas.', dias: ['Martes', 'Jueves'],
      ej: [['Prensa de piernas', 3, 12], ['Pecho en máquina', 3, 12], ['Jalón al pecho', 3, 12], ['Abdominales en máquina', 3, 15]] }
  ];

  function rng(semilla) {           // generador pseudoaleatorio con semilla (mulberry32)
    let a = semilla >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generar(opciones) {
    const hoy = (opciones && opciones.hoy) || N.fechaISO();
    const hash = (opciones && opciones.hash) || ((p) => p);
    const ahora = new Date();
    const horaAhora = ahora.getHours() * 60 + ahora.getMinutes();
    const r = rng(20261207);
    const ent = (a, b) => a + Math.floor(r() * (b - a + 1));
    const elegir = (arr) => arr[Math.floor(r() * arr.length)];
    const db = {}; const sec = {};
    for (const t of Object.keys(N.ESQUEMA)) { db[t] = []; sec[t] = 0; }
    const ins = (t, obj) => { const fila = Object.assign({ [N.ESQUEMA[t].pk]: ++sec[t] }, obj); db[t].push(fila); return fila; };
    const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0') + ':00';

    USUARIOS_DEMO.forEach((u) => ins('USUARIO_SISTEMA', { nombre: u.nombre, usuario: u.usuario, contrasena: hash(u.contrasena), rol: u.rol, estado: 'Activo' }));
    TIPOS.forEach((t) => ins('TIPO_MEMBRESIA', Object.assign({ estado: 'Activo' }, t)));
    const ENCARGADO = 1, RECEPCION = 2, ENTRENADORES = [3, 4, 5];

    const usados = new Set();
    const DIAS_HISTORIAL = 120;

    for (let i = 0; i < 180; i++) {
      let nombre;
      do { nombre = elegir(NOMBRES) + ' ' + elegir(APELLIDOS) + ' ' + elegir(APELLIDOS); } while (usados.has(nombre));
      usados.add(nombre);
      const x = r();
      const perfil = x < 0.66 ? 'regular' : x < 0.74 ? 'declinando' : x < 0.80 ? 'esporadico' : x < 0.90 ? 'inactivo' : x < 0.95 ? 'baja' : 'nuevo';
      const fechaRegistro = perfil === 'nuevo' ? N.sumarDias(hoy, -ent(3, 24)) : N.sumarDias(hoy, -ent(60, 420));
      const y = r();
      const tipo = y < 0.58 ? 1 : y < 0.73 ? 2 : y < 0.81 ? 3 : y < 0.86 ? 4 : 5;
      const idEntrenador = r() < 0.72 ? elegir(ENTRENADORES) : null;
      const correo = r() < 0.75 ? N.normalizar(nombre).split(' ').slice(0, 2).join('.') + ent(1, 99) + '@' + elegir(['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com.mx']) : null;
      // Fecha en que dejó de venir (para inactivos y bajas)
      let finAsistencia = N.sumarDias(hoy, -1);
      if (perfil === 'inactivo') finAsistencia = N.sumarDias(hoy, -ent(20, 80));
      if (perfil === 'baja') finAsistencia = N.sumarDias(hoy, -ent(60, 150));
      const estadoMiembro = perfil === 'baja' ? 'Baja' : (perfil === 'inactivo' && finAsistencia < N.sumarDias(hoy, -40)) ? 'Inactivo' : 'Activo';
      const miembro = ins('MIEMBRO', {
        idEntrenador, nombre, telefono: '715' + String(ent(1000000, 9999999)), correo, fechaRegistro, estado: estadoMiembro
      });

      // Cadena de membresías y pagos desde el registro
      const dur = TIPOS[tipo - 1].duracionDias;
      let inicio = fechaRegistro;
      while (true) {
        const venc = N.sumarDias(inicio, dur);
        const ultima = venc >= hoy || (perfil !== 'regular' && perfil !== 'declinando' && perfil !== 'esporadico' && perfil !== 'nuevo' && venc >= finAsistencia);
        let estado = venc >= hoy ? 'Vigente' : 'Vencida';
        if (perfil === 'baja' && ultima) estado = 'Cancelada';
        const mem = ins('MEMBRESIA', { idMiembro: miembro.idMiembro, idTipoMembresia: tipo, fechaInicio: inicio, fechaVencimiento: venc, estado });
        const minutoPago = ent(7 * 60, 20 * 60);
        ins('PAGO', {
          idMembresia: mem.idMembresia, idUsuarioSistema: r() < 0.8 ? RECEPCION : ENCARGADO,
          monto: TIPOS[tipo - 1].precio, fechaPago: inicio + ' ' + (inicio === hoy && minutoPago > horaAhora ? hhmm(Math.max(0, horaAhora - 5)) : hhmm(minutoPago)),
          metodoPago: elegir(['Efectivo', 'Efectivo', 'Efectivo', 'Tarjeta', 'Transferencia'])
        });
        if (ultima) break;
        inicio = venc;
      }

      // Asistencias
      const ritmo = perfil === 'esporadico' ? 0.4 + r() * 0.8 : 2.5 + r() * 2.5;
      const factorReciente = perfil === 'declinando' ? r() * 0.55 : (perfil === 'regular' ? 1 + r() * 0.2 : 1);
      const inicioRec = N.sumarDias(hoy, -21);
      const turno = r();
      let d = fechaRegistro > N.sumarDias(hoy, -DIAS_HISTORIAL) ? fechaRegistro : N.sumarDias(hoy, -DIAS_HISTORIAL);
      while (d <= hoy && d <= (perfil === 'inactivo' || perfil === 'baja' ? finAsistencia : hoy)) {
        const dow = N.aFecha(d).getDay();
        let p = (dow === 0 ? ritmo / 13 : ritmo / 6.5) * (d >= inicioRec ? factorReciente : 1);
        if (r() < Math.min(0.95, p)) {
          let min = turno < 0.45 ? ent(6 * 60, 9 * 60 + 30) : turno < 0.9 ? ent(17 * 60, 21 * 60) : ent(10 * 60, 16 * 60);
          if (dow === 0) min = ent(8 * 60, 13 * 60);
          if (d !== hoy || min <= horaAhora) {
            ins('ASISTENCIA', { idMiembro: miembro.idMiembro, idUsuarioSistema: r() < 0.85 ? RECEPCION : ENCARGADO, fecha: d, horaEntrada: hhmm(min) });
          }
        }
        d = N.sumarDias(d, 1);
      }

      // Rutinas
      if (idEntrenador && perfil !== 'baja' && r() < 0.62) {
        const crear = (plantilla, fecha, estado) => {
          const rut = ins('RUTINA', { idMiembro: miembro.idMiembro, idEntrenador, nombre: plantilla.nombre, descripcion: plantilla.descripcion, fechaAsignacion: fecha, estado });
          plantilla.ej.forEach((e, k) => ins('DETALLE_RUTINA', {
            idRutina: rut.idRutina, ejercicio: e[0], series: e[1], repeticiones: e[2],
            diaSemana: plantilla.dias[k % plantilla.dias.length], notas: k === 0 ? 'Calentar con una serie ligera.' : null
          }));
        };
        if (r() < 0.3 && fechaRegistro < N.sumarDias(hoy, -90)) {
          const fVieja = N.sumarDias(hoy, -ent(90, 150));
          crear(elegir(PLANTILLAS), fVieja < fechaRegistro ? fechaRegistro : fVieja, 'Finalizada');
        }
        const fechaRut = N.sumarDias(hoy, -ent(2, 60));
        crear(elegir(PLANTILLAS), fechaRut < fechaRegistro ? fechaRegistro : fechaRut, 'Activa');
      }
    }

    // Ordena asistencias por fecha (como quedarían en la base de datos)
    db.ASISTENCIA.sort((a, b) => (a.fecha + a.horaEntrada < b.fecha + b.horaEntrada ? -1 : 1)).forEach((a, i) => { a.idAsistencia = i + 1; });
    db.RUTINA.sort((a, b) => (a.fechaAsignacion < b.fechaAsignacion ? -1 : 1));

    // Alertas actuales (mismo motor que usa el sistema)
    const porMiembro = new Map();
    db.ASISTENCIA.forEach((a) => { if (!porMiembro.has(a.idMiembro)) porMiembro.set(a.idMiembro, []); porMiembro.get(a.idMiembro).push(a.fecha); });
    const activas = [];
    for (const m of db.MIEMBRO) {
      if (m.estado !== 'Activo') continue;
      const c = N.calcularFrecuencia(porMiembro.get(m.idMiembro) || [], m.fechaRegistro, hoy);
      if (!c.prioridad) continue;
      // Algunas tuvieron una alerta anterior que ya fue atendida
      if (r() < 0.25 && m.fechaRegistro < N.sumarDias(hoy, -100)) {
        const f = N.sumarDias(hoy, -ent(30, 60));
        const vieja = ins('ALERTA_RIESGO', { idMiembro: m.idMiembro, fechaGeneracion: f + ' 08:00:00', frecuenciaHabitual: c.habitual,
          frecuenciaActual: N.redondear(c.habitual * 0.5), porcentajeCaida: 50, prioridad: 'Media', estado: 'Atendida' });
        ins('SEGUIMIENTO', { idAlerta: vieja.idAlerta, idUsuarioSistema: RECEPCION, fechaContacto: N.sumarDias(f, 1) + ' 11:30:00',
          medioContacto: 'Llamada', resultado: 'Volverá a asistir — Estaba de vacaciones, retoma la próxima semana.' });
      }
      const fechaGen = N.sumarDias(hoy, -ent(0, 4));
      activas.push(ins('ALERTA_RIESGO', { idMiembro: m.idMiembro, fechaGeneracion: fechaGen + ' 08:00:00', frecuenciaHabitual: c.habitual,
        frecuenciaActual: c.actual, porcentajeCaida: c.caida, prioridad: c.prioridad, estado: 'Activa' }));
    }
    db.ALERTA_RIESGO.sort((a, b) => (a.fechaGeneracion < b.fechaGeneracion ? -1 : 1));
    activas.slice(0, 4).forEach((a, k) => {
      ins('SEGUIMIENTO', { idAlerta: a.idAlerta, idUsuarioSistema: k % 2 ? ENCARGADO : RECEPCION,
        fechaContacto: a.fechaGeneracion.slice(0, 10) + ' 12:' + String(10 + k * 7) + ':00',
        medioContacto: ['WhatsApp', 'Llamada', 'WhatsApp', 'Presencial'][k],
        resultado: ['Sin respuesta', 'Requiere nuevo contacto — Comenta que tuvo carga de trabajo.', 'Sin respuesta', 'Volverá a asistir — Se le ofreció cambio de horario.'][k] });
    });

    return db;
  }

  return { generar, USUARIOS_DEMO, TIPOS, PLANTILLAS };
});
