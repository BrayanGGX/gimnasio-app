/* IRON CORE - Reportes (RF-04, CU06, CU10) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('reportes', { titulo: 'Reportes del gimnasio', subtitulo: 'Miembros en riesgo de baja, ingresos y asistencia' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const ORDEN_P = { Alta: 0, Media: 1, Baja: 2 };
  let d, ix, pestana = 'riesgo';
  const periodo = { desde: N.fechaISO().slice(0, 8) + '01', hasta: N.fechaISO() };


  function dibujar() {
    const activas = d.alertas.filter((a) => a.estado === 'Activa');
    const conSeg = activas.filter((a) => (ix.seguimientosDe.get(a.idAlerta) || []).length).length;
    vista.innerHTML = '<div class="solo-impresion"><h2 style="margin:0">IRON CORE — Reporte generado el ' + IC.fechaLarga(ix.hoy) + ' ' + N.horaISO().slice(0, 5) + ' por ' + esc(s.nombre) + '</h2></div>' +
      '<section class="estadisticas">' +
      '<div class="tarjeta"><h3>Miembros registrados</h3><div class="valor">' + d.miembros.length + '</div><span>' + d.miembros.filter((m) => m.estado === 'Activo').length + ' activos</span></div>' +
      '<div class="tarjeta alerta"><h3>Miembros en riesgo</h3><div class="valor">' + activas.length + '</div><span>Requieren seguimiento</span></div>' +
      '<div class="tarjeta aviso"><h3>Riesgo alto</h3><div class="valor">' + activas.filter((a) => a.prioridad === 'Alta').length + '</div><span>Atención prioritaria</span></div>' +
      '<div class="tarjeta ok"><h3>Contactados</h3><div class="valor">' + conSeg + '</div><span>Alertas activas con seguimiento</span></div></section>' +
      '<section class="panel"><div class="pestanas" role="tablist">' +
      [['riesgo', 'Miembros en riesgo'], ['ingresos', 'Ingresos'], ['asistencia', 'Asistencia']].map((p) => '<button type="button" role="tab" data-p="' + p[0] + '" aria-selected="' + (pestana === p[0]) + '">' + p[1] + '</button>').join('') +
      '</div><div id="contenidoPestana"></div></section>';
    vista.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { pestana = b.dataset.p; dibujar(); }));
    ({ riesgo: reporteRiesgo, ingresos: reporteIngresos, asistencia: reporteAsistencia })[pestana]();
  }

  const selectorPeriodo = () => '<div class="filtros"><label for="pDesde">Desde</label><input type="date" id="pDesde" value="' + periodo.desde + '" max="' + ix.hoy + '">' +
    '<label for="pHasta">Hasta</label><input type="date" id="pHasta" value="' + periodo.hasta + '" max="' + ix.hoy + '">' +
    '<button type="button" class="boton-claro boton-chico" data-rango="mes">Este mes</button><button type="button" class="boton-claro boton-chico" data-rango="30">Últimos 30 días</button><button type="button" class="boton-claro boton-chico" data-rango="90">Últimos 90 días</button>' +
    '<span style="flex:1"></span><button type="button" class="boton-claro" id="btnCsv">Exportar CSV</button><button type="button" onclick="window.print()">Imprimir reporte</button></div>';
  function activarPeriodo(redibujar) {
    document.getElementById('pDesde').addEventListener('change', (e) => { periodo.desde = e.target.value; redibujar(); });
    document.getElementById('pHasta').addEventListener('change', (e) => { periodo.hasta = e.target.value; redibujar(); });
    document.querySelectorAll('[data-rango]').forEach((b) => b.addEventListener('click', () => {
      periodo.hasta = ix.hoy;
      periodo.desde = b.dataset.rango === 'mes' ? ix.hoy.slice(0, 8) + '01' : N.sumarDias(ix.hoy, -Number(b.dataset.rango) + 1);
      redibujar();
    }));
  }
  const barrasH = (items, fmt) => { const mx = Math.max(1, ...items.map((x) => x.v)); return '<div class="barras-h">' + items.map((x) => '<div class="fila"><span>' + esc(x.t) + '</span><div class="pista"><div class="relleno" style="width:' + Math.round(x.v / mx * 100) + '%"></div></div><span class="numero">' + fmt(x.v) + '</span></div>').join('') + '</div>'; };

  /* RF-04: lista de miembros en riesgo ordenada por prioridad (vista V_MIEMBROS_EN_RIESGO) */
  function reporteRiesgo() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="panel-cabecera" style="margin-bottom:8px"><div><h2>Reporte de miembros en riesgo</h2><p class="subtitulo">Listado de miembros con disminución de asistencia, ordenado por prioridad y porcentaje de caída.</p></div></div>' +
      '<div class="filtros"><label class="sr-only" for="fNivel">Nivel</label><select id="fNivel">' + IC.opciones([{ valor: 'Alta', texto: 'Riesgo alto' }, { valor: 'Media', texto: 'Riesgo medio' }, { valor: 'Baja', texto: 'Riesgo bajo' }], '', 'Todos los niveles') + '</select>' +
      '<label class="sr-only" for="fSeg">Seguimiento</label><select id="fSeg">' + IC.opciones([{ valor: 'no', texto: 'Sin contactar' }, { valor: 'si', texto: 'Contactados' }], '', 'Todos') + '</select>' +
      '<span style="flex:1"></span><button type="button" class="boton-claro" id="btnCsv">Exportar CSV</button><button type="button" onclick="window.print()">Imprimir reporte</button></div><div id="tabla"></div>' +
      '<p class="texto-tenue">Los miembros con mayor disminución de asistencia aparecen primero para priorizar las acciones de seguimiento. La prioridad se calcula automáticamente con base en el porcentaje de caída.</p>';
    let filas = [];
    const filtrar = () => {
      const n = document.getElementById('fNivel').value, sg = document.getElementById('fSeg').value;
      filas = d.alertas.filter((a) => a.estado === 'Activa').map((a) => {
        const segs = (ix.seguimientosDe.get(a.idAlerta) || []).slice().sort((x, y) => (x.fechaContacto < y.fechaContacto ? 1 : -1));
        return { a, m: ix.miembro.get(a.idMiembro) || {}, ult: segs[0] || null, n: segs.length };
      }).filter((r) => (!n || r.a.prioridad === n) && (!sg || (sg === 'si') === !!r.ult))
        .sort((x, y) => ORDEN_P[x.a.prioridad] - ORDEN_P[y.a.prioridad] || y.a.porcentajeCaida - x.a.porcentajeCaida);
      filas.forEach((r, i) => { r.pos = i + 1; });
      return filas;
    };
    const t = IC.tabla({
      contenedor: '#tabla', porPagina: 100, filas: filtrar(), vacio: 'No hay miembros en riesgo con esos filtros.',
      columnas: [
        { titulo: 'Prioridad', clase: 'numero', orden: (r) => r.pos, html: (r) => String(r.pos) },
        { titulo: 'Miembro', valor: (r) => r.m.nombre },
        { titulo: 'Teléfono', valor: (r) => r.m.telefono },
        { titulo: 'Frec. habitual', clase: 'numero', orden: (r) => r.a.frecuenciaHabitual, html: (r) => IC.numero(r.a.frecuenciaHabitual, 1) + ' vis/sem' },
        { titulo: 'Frec. reciente', clase: 'numero', orden: (r) => r.a.frecuenciaActual, html: (r) => IC.numero(r.a.frecuenciaActual, 1) + ' vis/sem' },
        { titulo: 'Disminución', clase: 'numero', orden: (r) => r.a.porcentajeCaida, html: (r) => '−' + IC.numero(r.a.porcentajeCaida, 0) + '%' },
        { titulo: 'Nivel de riesgo', orden: (r) => ORDEN_P[r.a.prioridad], html: (r) => IC.etiquetaPrioridad(r.a.prioridad) },
        { titulo: 'Última asistencia', orden: (r) => ix.ultimaAsistencia(r.a.idMiembro) || '', html: (r) => IC.fecha(ix.ultimaAsistencia(r.a.idMiembro)) },
        { titulo: 'Seguimiento', orden: (r) => r.n, html: (r) => (r.ult ? esc(r.ult.resultado.split(' — ')[0]) + ' <span class="texto-tenue">(' + IC.fecha(r.ult.fechaContacto) + ')</span>' : IC.etiqueta('Sin contactar', 'gris')) }
      ]
    });
    ['fNivel', 'fSeg'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
    document.getElementById('btnCsv').addEventListener('click', () => IC.csv('reporte_riesgo_' + ix.hoy + '.csv',
      ['Prioridad', 'ID', 'Miembro', 'Teléfono', 'Frecuencia habitual', 'Frecuencia reciente', 'Disminución %', 'Nivel', 'Generada', 'Última asistencia', 'Último seguimiento', 'Resultado'],
      filas.map((r) => [r.pos, r.m.idMiembro, r.m.nombre, r.m.telefono, r.a.frecuenciaHabitual, r.a.frecuenciaActual, r.a.porcentajeCaida, r.a.prioridad, r.a.fechaGeneracion, ix.ultimaAsistencia(r.a.idMiembro) || '', r.ult ? r.ult.fechaContacto : '', r.ult ? r.ult.resultado : 'Sin contactar'])));
  }

  /* CU10: reporte de ingresos */
  function reporteIngresos() {
    const c = document.getElementById('contenidoPestana');
    const pagos = d.pagos.filter((p) => p.fechaPago.slice(0, 10) >= periodo.desde && p.fechaPago.slice(0, 10) <= periodo.hasta);
    const total = pagos.reduce((t, p) => t + Number(p.monto), 0);
    const tipoDe = (p) => (ix.tipo.get((ix.membresia.get(p.idMembresia) || {}).idTipoMembresia) || {}).nombre || '—';
    const porMetodo = N.CATALOGOS.metodosPago.map((m) => ({ t: m, v: pagos.filter((p) => p.metodoPago === m).reduce((t, p) => t + Number(p.monto), 0) }));
    const porTipo = d.tipos.map((t) => ({ t: t.nombre, v: pagos.filter((p) => tipoDe(p) === t.nombre).reduce((a, p) => a + Number(p.monto), 0) })).filter((x) => x.v > 0);
    const meses = [];
    for (let i = 5; i >= 0; i--) { const f = N.aFecha(ix.hoy.slice(0, 8) + '15'); f.setMonth(f.getMonth() - i); meses.push(N.fechaISO(f).slice(0, 7)); }
    const porMes = meses.map((m) => ({ m, v: d.pagos.filter((p) => p.fechaPago.slice(0, 7) === m).reduce((t, p) => t + Number(p.monto), 0) }));
    const mxMes = Math.max(1, ...porMes.map((x) => x.v));
    const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    c.innerHTML = selectorPeriodo() +
      (pagos.length ? '' : '<div class="mensaje-form info" style="margin-bottom:16px">Sin información disponible para el periodo seleccionado.</div>') +
      '<div class="rejilla-2" style="margin-bottom:24px"><div><h3 style="margin-top:0">Total del periodo</h3><div style="font-size:34px;font-weight:bold">' + IC.dinero(total) + '</div>' +
      '<p class="texto-tenue">' + pagos.length + ' pagos · ticket promedio ' + IC.dinero(pagos.length ? total / pagos.length : 0) + ' · del ' + IC.fecha(periodo.desde) + ' al ' + IC.fecha(periodo.hasta) + '</p>' +
      '<h3>Por método de pago</h3>' + barrasH(porMetodo, IC.dinero) + '<h3>Por tipo de membresía</h3>' + barrasH(porTipo, IC.dinero) + '</div>' +
      '<div><h3 style="margin-top:0">Ingresos de los últimos 6 meses</h3><div class="grafica" role="img" aria-label="Ingresos por mes">' +
      porMes.map((x) => '<div class="barra-col"><span class="barra-valor">' + (x.v / 1000).toFixed(1) + 'k</span><div class="barra" style="height:' + Math.round(x.v / mxMes * 100) + '%" title="' + IC.dinero(x.v) + '"></div></div>').join('') +
      '</div><div class="grafica-etiquetas" aria-hidden="true">' + porMes.map((x) => '<span>' + MES[Number(x.m.slice(5)) - 1] + '</span>').join('') + '</div></div></div>' +
      '<h3>Detalle de pagos</h3><div id="tabla"></div>';
    activarPeriodo(reporteIngresos);
    IC.tabla({
      contenedor: '#tabla', ordenInicial: 0, descInicial: true, filas: pagos, vacio: 'Sin pagos en el periodo.',
      columnas: [
        { titulo: 'Fecha', orden: (p) => p.fechaPago, html: (p) => IC.fechaHora(p.fechaPago) },
        { titulo: 'Folio', orden: (p) => p.idPago, html: (p) => String(p.idPago).padStart(5, '0') },
        { titulo: 'Miembro', valor: (p) => ix.nombreMiembro((ix.membresia.get(p.idMembresia) || {}).idMiembro) },
        { titulo: 'Tipo', valor: tipoDe },
        { titulo: 'Método', valor: (p) => p.metodoPago },
        { titulo: 'Monto', clase: 'numero', orden: (p) => Number(p.monto), html: (p) => IC.dinero(p.monto) }
      ]
    });
    document.getElementById('btnCsv').addEventListener('click', () => IC.csv('ingresos_' + periodo.desde + '_' + periodo.hasta + '.csv', ['Folio', 'Fecha', 'Miembro', 'Tipo', 'Método', 'Monto', 'Registró'],
      pagos.map((p) => [p.idPago, p.fechaPago, ix.nombreMiembro((ix.membresia.get(p.idMembresia) || {}).idMiembro), tipoDe(p), p.metodoPago, Number(p.monto).toFixed(2), ix.nombreUsuario(p.idUsuarioSistema)])));
  }

  /* CU10: reporte de asistencia */
  function reporteAsistencia() {
    const c = document.getElementById('contenidoPestana');
    const asis = d.asistencias.filter((a) => a.fecha >= periodo.desde && a.fecha <= periodo.hasta);
    const dias = Math.max(1, N.diasEntre(periodo.desde, periodo.hasta) + 1);
    const unicos = new Set(asis.map((a) => a.idMiembro)).size;
    const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const porDia = [1, 2, 3, 4, 5, 6, 0].map((k) => ({ t: DIAS[k], v: asis.filter((a) => N.aFecha(a.fecha).getDay() === k).length }));
    const franjas = [['6:00 – 9:59', 6, 10], ['10:00 – 13:59', 10, 14], ['14:00 – 16:59', 14, 17], ['17:00 – 19:59', 17, 20], ['20:00 – 22:59', 20, 23]];
    const porHora = franjas.map((f) => ({ t: f[0], v: asis.filter((a) => { const h = Number(a.horaEntrada.slice(0, 2)); return h >= f[1] && h < f[2]; }).length }));
    const conteo = new Map(); asis.forEach((a) => conteo.set(a.idMiembro, (conteo.get(a.idMiembro) || 0) + 1));
    const top = [...conteo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const ausentes = d.miembros.filter((m) => m.estado === 'Activo').map((m) => ({ m, u: ix.ultimaAsistencia(m.idMiembro) }))
      .filter((x) => !x.u || N.diasEntre(x.u, ix.hoy) >= 14).sort((a, b) => ((a.u || '') < (b.u || '') ? -1 : 1));
    c.innerHTML = selectorPeriodo() +
      (asis.length ? '' : '<div class="mensaje-form info" style="margin-bottom:16px">Sin información disponible para el periodo seleccionado.</div>') +
      '<div class="estadisticas" style="margin-bottom:20px">' +
      '<div class="tarjeta"><h3>Visitas en el periodo</h3><div class="valor">' + IC.numero(asis.length) + '</div><span>' + dias + ' días</span></div>' +
      '<div class="tarjeta"><h3>Promedio diario</h3><div class="valor">' + IC.numero(asis.length / dias, 1) + '</div><span>Visitas por día</span></div>' +
      '<div class="tarjeta ok"><h3>Miembros que asistieron</h3><div class="valor">' + unicos + '</div><span>Al menos una vez</span></div>' +
      '<div class="tarjeta alerta"><h3>Sin venir 14+ días</h3><div class="valor">' + ausentes.length + '</div><span>Miembros activos</span></div></div>' +
      '<div class="rejilla-2" style="margin-bottom:24px"><div><h3 style="margin-top:0">Por día de la semana</h3>' + barrasH(porDia, IC.numero) + '<h3>Por horario</h3>' + barrasH(porHora, IC.numero) + '</div>' +
      '<div><h3 style="margin-top:0">Miembros más constantes</h3><table><thead><tr><th>#</th><th>Miembro</th><th class="numero">Visitas</th></tr></thead><tbody>' +
      (top.length ? top.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(ix.nombreMiembro(x[0])) + '</td><td class="numero">' + x[1] + '</td></tr>').join('') : '<tr><td colspan="3" class="vacio">Sin datos</td></tr>') + '</tbody></table></div></div>' +
      '<h3>Miembros activos sin asistir en los últimos 14 días</h3><div id="tabla"></div>';
    activarPeriodo(reporteAsistencia);
    IC.tabla({
      contenedor: '#tabla', porPagina: 10, filas: ausentes, vacio: 'Todos los miembros activos han asistido recientemente.',
      columnas: [
        { titulo: 'Miembro', valor: (x) => x.m.nombre },
        { titulo: 'Teléfono', valor: (x) => x.m.telefono },
        { titulo: 'Última asistencia', orden: (x) => x.u || '', html: (x) => (x.u ? IC.fecha(x.u) + ' <span class="texto-tenue">(' + esc(IC.hace(x.u)) + ')</span>' : 'Nunca') },
        { titulo: 'Membresía', html: (x) => { const e = ix.estadoMembresia(x.m.idMiembro); return IC.etiqueta(e.texto, e.color); } },
        { titulo: 'Alerta', html: (x) => (ix.alertaActiva.has(x.m.idMiembro) ? IC.etiquetaPrioridad(ix.alertaActiva.get(x.m.idMiembro).prioridad) : '—') }
      ]
    });
    document.getElementById('btnCsv').addEventListener('click', () => IC.csv('asistencia_' + periodo.desde + '_' + periodo.hasta + '.csv', ['Fecha', 'Hora', 'ID', 'Miembro'],
      asis.map((a) => [a.fecha, a.horaEntrada, a.idMiembro, ix.nombreMiembro(a.idMiembro)])));
  }

  /* Carga inicial */
  try { d = await IC.cargar(true); ix = IC.indexar(d); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
})();
