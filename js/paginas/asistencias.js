/* IRON CORE - Registro de asistencias (RF-02, CU03, CU09) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('asistencias', { titulo: 'Registro de asistencias', subtitulo: 'Control de entradas de los miembros. Base del análisis de frecuencia.' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const puedeRegistrar = N.OPERACIONES.registrarAsistencia.includes(s.rol);
  let d, ix, pestana = 'historial';

  async function recargar() { d = await IC.cargar(false); ix = IC.indexar(d); }

  function dibujar() {
    const hoy = ix.hoy, semana = N.sumarDias(hoy, -6), mes = N.sumarDias(hoy, -29);
    const deHoy = d.asistencias.filter((a) => a.fecha === hoy).length;
    const deSemana = d.asistencias.filter((a) => a.fecha >= semana).length;
    const deMes = d.asistencias.filter((a) => a.fecha >= mes && a.fecha < hoy).length;
    let h = '<section class="estadisticas">' +
      '<div class="tarjeta ok"><h3>Asistencias de hoy</h3><div class="valor">' + deHoy + '</div><span>Entradas registradas</span></div>' +
      '<div class="tarjeta"><h3>Asistencias de la semana</h3><div class="valor">' + IC.numero(deSemana) + '</div><span>Últimos 7 días</span></div>' +
      '<div class="tarjeta"><h3>Promedio diario</h3><div class="valor">' + IC.numero(deMes / 29, 1) + '</div><span>Últimos 30 días</span></div>' +
      '<div class="tarjeta alerta"><h3>Miembros en riesgo</h3><div class="valor">' + d.alertas.filter((a) => a.estado === 'Activa').length + '</div><span>Disminución de asistencia</span></div></section>';

    if (puedeRegistrar) {
      h += '<section class="panel"><div class="panel-cabecera"><div><h2>Registrar nueva asistencia</h2><p class="subtitulo">Escriba el nombre o el ID del miembro y presione Enter. Solo se registra una asistencia por miembro por día.</p></div></div>' +
        '<form id="formAsistencia" class="formulario tres" novalidate>' +
        IC.selectorMiembro('Miembro', null, d.miembros.filter((m) => m.estado === 'Activo')) +
        '<div class="campo"><label for="aFecha">Fecha</label><input type="date" id="aFecha" name="fecha" required max="' + hoy + '" min="' + N.sumarDias(hoy, -30) + '" value="' + hoy + '"></div>' +
        '<div class="campo"><label for="aHora">Hora de entrada</label><input type="time" id="aHora" name="hora" required value="' + N.horaISO().slice(0, 5) + '"></div>' +
        '<div class="caja-info ancho-completo" id="aEstado" aria-live="polite">Seleccione un miembro para validar su membresía.</div>' +
        '<div class="acciones-form"><button type="submit">+ Registrar asistencia</button></div></form></section>';
    }

    h += '<section class="panel"><div class="pestanas" role="tablist">' +
      '<button type="button" role="tab" data-p="historial" aria-selected="' + (pestana === 'historial') + '">Historial de asistencias</button>' +
      '<button type="button" role="tab" data-p="frecuencia" aria-selected="' + (pestana === 'frecuencia') + '">Frecuencia por miembro</button></div><div id="contenidoPestana"></div></section>';
    vista.innerHTML = h;
    vista.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { pestana = b.dataset.p; dibujar(); }));
    if (puedeRegistrar) activarRegistro();
    if (pestana === 'historial') dibujarHistorial(); else dibujarFrecuencia();
  }

  function activarRegistro() {
    const form = document.getElementById('formAsistencia');
    const caja = form.querySelector('#aEstado');
    const activos = d.miembros.filter((m) => m.estado === 'Activo');
    const limpiar = IC.activarSelectorMiembro(form, activos, (m) => {
      if (!m) { caja.className = 'caja-info ancho-completo'; caja.textContent = 'Seleccione un miembro para validar su membresía.'; return; }
      const e = ix.estadoMembresia(m.idMiembro);
      const ya = d.asistencias.some((a) => a.idMiembro === m.idMiembro && a.fecha === form.fecha.value);
      caja.className = 'caja-info ancho-completo';
      caja.innerHTML = '<strong>' + esc(m.nombre) + '</strong> · Membresía ' + IC.etiqueta(e.texto, e.color) +
        (e.membresia ? ' vence ' + IC.fecha(e.membresia.fechaVencimiento) : '') + ' · Última asistencia: ' + esc(IC.hace(ix.ultimaAsistencia(m.idMiembro))) +
        (ix.alertaActiva.has(m.idMiembro) ? ' · ' + IC.etiquetaPrioridad(ix.alertaActiva.get(m.idMiembro).prioridad) : '') +
        (ya ? '<br><strong style="color:var(--rojo-texto)">Ya tiene asistencia registrada en esa fecha.</strong>' : '');
    });
    const enviar = async (datos, permitir) => {
      try {
        const r = await Api.ejecutar('registrarAsistencia', Object.assign({}, datos, { permitirVencida: !!permitir }));
        IC.aviso(r.mensaje);
        await recargar(); dibujar();
        const sel = document.querySelector('#formAsistencia .selector-miembro');
        if (sel) sel.focus();
      } catch (err) {
        if (err.codigo === 'MEMBRESIA_VENCIDA' && !permitir) {
          const ok = await IC.confirmar(err.message + ' Se sugiere remitirlo a recepción para renovar.', { titulo: 'Membresía no vigente', aceptar: 'Registrar de todos modos' });
          if (ok) return enviar(datos, true);
          return;
        }
        throw err;
      }
    };
    IC.enviarForm(form, (datos) => enviar(datos, false));
    form.fecha.addEventListener('change', () => limpiar());
  }

  function dibujarHistorial() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro…">' +
      '<label for="fDesde">Desde</label><input type="date" id="fDesde" value="' + N.sumarDias(ix.hoy, -6) + '"><label for="fHasta">Hasta</label><input type="date" id="fHasta" value="' + ix.hoy + '">' +
      '<button type="button" class="boton-claro" id="btnCsv">Exportar CSV</button></div><div id="tabla"></div>';
    let filas = [];
    const filtrar = () => {
      const q = N.normalizar(document.getElementById('fBuscar').value), de = document.getElementById('fDesde').value, ha = document.getElementById('fHasta').value;
      filas = d.asistencias.filter((a) => (!de || a.fecha >= de) && (!ha || a.fecha <= ha) && (!q || N.normalizar(ix.nombreMiembro(a.idMiembro)).includes(q) || String(a.idMiembro) === q));
      return filas;
    };
    const t = IC.tabla({
      contenedor: '#tabla', porPagina: 20, ordenInicial: 0, descInicial: true, filas: filtrar(), vacio: 'No hay asistencias en el periodo seleccionado.',
      columnas: [
        { titulo: 'Fecha', orden: (a) => a.fecha + a.horaEntrada, html: (a) => IC.fecha(a.fecha) },
        { titulo: 'Hora de entrada', valor: (a) => a.horaEntrada.slice(0, 5) },
        { titulo: 'Miembro', valor: (a) => ix.nombreMiembro(a.idMiembro), html: (a) => '<a href="#" data-ver="' + a.idMiembro + '">' + esc(ix.nombreMiembro(a.idMiembro)) + '</a>' },
        { titulo: 'Registró', valor: (a) => ix.nombreUsuario(a.idUsuarioSistema) },
        { titulo: 'Estado', html: () => IC.etiqueta('Registrada', 'verde') }
      ],
      alDibujar: (cont) => cont.querySelectorAll('[data-ver]').forEach((x) => x.addEventListener('click', (e) => { e.preventDefault(); IC.fichaMiembro(Number(x.dataset.ver), d, ix); }))
    });
    ['fBuscar', 'fDesde', 'fHasta'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
    document.getElementById('btnCsv').addEventListener('click', () => IC.csv('asistencias_' + ix.hoy + '.csv', ['Fecha', 'Hora', 'ID miembro', 'Miembro', 'Registró'],
      filas.map((a) => [a.fecha, a.horaEntrada, a.idMiembro, ix.nombreMiembro(a.idMiembro), ix.nombreUsuario(a.idUsuarioSistema)])));
  }

  function dibujarFrecuencia() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<p class="texto-tenue" style="margin-top:0">Frecuencia habitual: promedio de visitas por semana en las ' + N.MOTOR.semanasReferencia + ' semanas previas. Reciente: últimas ' + N.MOTOR.semanasRecientes + ' semanas completas.</p>' +
      '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro…"></div><div id="tabla"></div>';
    const base = d.miembros.filter((m) => m.estado === 'Activo').map((m) => ({ m, f: ix.frecuencia(m.idMiembro) }));
    const filtrar = () => { const q = N.normalizar(document.getElementById('fBuscar').value); return base.filter((x) => !q || N.normalizar(x.m.nombre).includes(q)); };
    const t = IC.tabla({
      contenedor: '#tabla', ordenInicial: 4, descInicial: true, filas: filtrar(),
      columnas: [
        { titulo: 'Miembro', valor: (x) => x.m.nombre },
        { titulo: 'Habitual (vis/sem)', clase: 'numero', orden: (x) => x.f.habitual, html: (x) => (x.f.habitual === null ? '<span class="texto-tenue">Sin historial</span>' : IC.numero(x.f.habitual, 1)) },
        { titulo: 'Reciente (vis/sem)', clase: 'numero', orden: (x) => x.f.actual, html: (x) => IC.numero(x.f.actual, 1) },
        { titulo: 'Última asistencia', orden: (x) => ix.ultimaAsistencia(x.m.idMiembro) || '', html: (x) => esc(IC.hace(ix.ultimaAsistencia(x.m.idMiembro))) },
        { titulo: 'Variación', clase: 'numero', orden: (x) => x.f.caida, html: (x) => (x.f.habitual === null ? '—' : x.f.caida > 0 ? '−' + IC.numero(x.f.caida, 0) + '%' : 'Estable') },
        { titulo: 'Riesgo', orden: (x) => (x.f.prioridad ? { Alta: 3, Media: 2, Baja: 1 }[x.f.prioridad] : 0), html: (x) => (x.f.prioridad ? IC.etiquetaPrioridad(x.f.prioridad) : IC.etiqueta('Sin riesgo', 'gris')) },
        { titulo: 'Acción', html: (x) => '<button type="button" class="boton-chico boton-claro" data-ver="' + x.m.idMiembro + '">Ver historial</button>' }
      ],
      alDibujar: (cont) => cont.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => IC.fichaMiembro(Number(b.dataset.ver), d, ix)))
    });
    document.getElementById('fBuscar').addEventListener('input', () => t.actualizar(filtrar()));
  }

  /* Carga inicial */
  try { await recargar(); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
})();
