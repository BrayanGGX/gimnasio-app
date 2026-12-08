/* IRON CORE - Panel principal (CU05) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('dashboard', { titulo: 'Panel principal', subtitulo: 'Resumen general del gimnasio IRON CORE' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const puede = (p) => N.PAGINAS[s.rol].includes(p);

  let d, ix;
  try { d = await IC.cargar(true); ix = IC.indexar(d); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; }

  function dibujar() {
    const hoy = ix.hoy;
    const activos = d.miembros.filter((m) => m.estado === 'Activo');
    const asistHoy = d.asistencias.filter((a) => a.fecha === hoy);
    const estados = activos.map((m) => ix.estadoMembresia(m.idMiembro));
    const porVencer = estados.filter((e) => e.color === 'amarilla').length;
    const vencidas = estados.filter((e) => e.texto === 'Vencida').length;
    const alertas = d.alertas.filter((a) => a.estado === 'Activa');
    const altas = alertas.filter((a) => a.prioridad === 'Alta').length;
    const esEntrenador = s.rol === 'Entrenador';

    const tarjeta = (titulo, valor, texto, clase, enlace) =>
      (enlace ? '<a class="tarjeta ' + (clase || '') + '" href="' + enlace + '">' : '<div class="tarjeta ' + (clase || '') + '">') +
      '<h3>' + esc(titulo) + '</h3><div class="valor">' + valor + '</div><span>' + texto + '</span>' + (enlace ? '</a>' : '</div>');

    let h = '<section class="estadisticas" aria-label="Indicadores">';
    if (esEntrenador) {
      const rutAct = d.rutinas.filter((r) => r.estado === 'Activa' && r.idEntrenador === s.idUsuarioSistema).length;
      const sinRutina = activos.filter((m) => !d.rutinas.some((r) => r.idMiembro === m.idMiembro && r.estado === 'Activa')).length;
      h += tarjeta('Mis miembros activos', IC.numero(activos.length), 'Asignados a usted', '', 'miembros.html') +
        tarjeta('Asistencias de hoy', IC.numero(asistHoy.length), 'De sus miembros', 'ok', 'asistencias.html') +
        tarjeta('Rutinas activas', IC.numero(rutAct), sinRutina + ' miembro(s) sin rutina', 'aviso', 'rutinas.html') +
        tarjeta('Miembros en riesgo', IC.numero(alertas.length), altas + ' con riesgo alto', 'alerta', null);
    } else {
      h += tarjeta('Miembros activos', IC.numero(activos.length), IC.numero(d.miembros.length) + ' registrados en total', '', 'miembros.html') +
        tarjeta('Asistencias de hoy', IC.numero(asistHoy.length), 'Entradas registradas', 'ok', 'asistencias.html') +
        tarjeta('Membresías por vencer', IC.numero(porVencer), 'Próximos ' + N.MOTOR.diasPorVencer + ' días · ' + vencidas + ' vencidas', 'aviso', 'pagos.html') +
        tarjeta('Miembros en riesgo', IC.numero(alertas.length), altas + ' con riesgo alto · requieren seguimiento', 'alerta', 'alertas.html');
    }
    h += '</section>';

    // Gráfica de asistencias de los últimos 14 días
    const dias = [];
    for (let i = 13; i >= 0; i--) dias.push(N.sumarDias(hoy, -i));
    const conteo = new Map(dias.map((f) => [f, 0]));
    d.asistencias.forEach((a) => { if (conteo.has(a.fecha)) conteo.set(a.fecha, conteo.get(a.fecha) + 1); });
    const max = Math.max(1, ...conteo.values());
    const DS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    const grafica = '<div class="grafica" role="img" aria-label="Asistencias por día en las últimas dos semanas">' +
      dias.map((f) => '<div class="barra-col"><span class="barra-valor">' + conteo.get(f) + '</span><div class="barra' + (f === hoy ? ' hoy' : '') + '" style="height:' + Math.round(conteo.get(f) / max * 100) + '%" title="' + IC.fecha(f) + ': ' + conteo.get(f) + '"></div></div>').join('') +
      '</div><div class="grafica-etiquetas" aria-hidden="true">' + dias.map((f) => '<span>' + DS[N.aFecha(f).getDay()] + '<br>' + f.slice(8) + '</span>').join('') + '</div>';

    h += '<div class="rejilla-2" style="margin-bottom:26px">' +
      '<section class="panel"><div class="panel-cabecera"><div><h2>Asistencia diaria</h2><p class="subtitulo">Últimos 14 días' + (esEntrenador ? ' (sus miembros)' : '') + '</p></div></div>' + grafica + '</section>';

    if (s.rol === 'Encargado') {
      const mes = hoy.slice(0, 7);
      const pagosMes = d.pagos.filter((p) => p.fechaPago.slice(0, 7) === mes);
      const total = pagosMes.reduce((t, p) => t + Number(p.monto), 0);
      const porMetodo = N.CATALOGOS.metodosPago.map((mt) => ({ mt, v: pagosMes.filter((p) => p.metodoPago === mt).reduce((t, p) => t + Number(p.monto), 0) }));
      const mx = Math.max(1, ...porMetodo.map((x) => x.v));
      h += '<section class="panel"><div class="panel-cabecera"><div><h2>Ingresos del mes</h2><p class="subtitulo">' + pagosMes.length + ' pagos registrados en ' + IC.fechaLarga(hoy).split(' ').slice(1).join(' ') + '</p></div><a class="boton boton-claro boton-chico" href="reportes.html">Ver reportes</a></div>' +
        '<div class="valor" style="font-size:34px;font-weight:bold;margin-bottom:18px">' + IC.dinero(total) + '</div><div class="barras-h">' +
        porMetodo.map((x) => '<div class="fila"><span>' + x.mt + '</span><div class="pista"><div class="relleno" style="width:' + Math.round(x.v / mx * 100) + '%"></div></div><span class="numero">' + IC.dinero(x.v).replace('.00', '') + '</span></div>').join('') + '</div></section>';
    } else if (esEntrenador) {
      const sinRutina = activos.filter((m) => !d.rutinas.some((r) => r.idMiembro === m.idMiembro && r.estado === 'Activa'));
      h += '<section class="panel"><div class="panel-cabecera"><div><h2>Miembros sin rutina activa</h2><p class="subtitulo">Asígneles un entrenamiento</p></div><a class="boton boton-chico" href="rutinas.html?nueva=1">+ Nueva rutina</a></div>' +
        (sinRutina.length ? '<ul style="margin:0;padding-left:18px;line-height:1.9">' + sinRutina.slice(0, 8).map((m) => '<li><a href="rutinas.html?nueva=1&miembro=' + m.idMiembro + '">' + esc(m.nombre) + '</a> <span class="texto-tenue">· ' + IC.hace(ix.ultimaAsistencia(m.idMiembro)) + '</span></li>').join('') + '</ul>' + (sinRutina.length > 8 ? '<p class="texto-tenue">y ' + (sinRutina.length - 8) + ' más…</p>' : '') : '<p class="texto-tenue">Todos sus miembros tienen una rutina activa.</p>') + '</section>';
    } else {
      const ultimas = asistHoy.slice().sort((a, b) => (a.horaEntrada < b.horaEntrada ? 1 : -1)).slice(0, 7);
      h += '<section class="panel"><div class="panel-cabecera"><div><h2>Últimas entradas de hoy</h2><p class="subtitulo">' + asistHoy.length + ' asistencias registradas</p></div><a class="boton boton-chico" href="asistencias.html">+ Registrar asistencia</a></div>' +
        (ultimas.length ? '<table><tbody>' + ultimas.map((a) => '<tr><td>' + esc(a.horaEntrada.slice(0, 5)) + '</td><td>' + esc(ix.nombreMiembro(a.idMiembro)) + '</td></tr>').join('') + '</tbody></table>' : '<p class="texto-tenue">Aún no hay asistencias hoy.</p>') + '</section>';
    }
    h += '</div>';

    // Alertas de asistencia
    h += '<section class="panel"><div class="panel-cabecera"><div><h2>Alertas de asistencia</h2><p class="subtitulo">Miembros con una disminución significativa en su frecuencia de visitas</p></div>' +
      (puede('alertas') ? '<a class="boton boton-claro boton-chico" href="alertas.html">Ver todas (' + alertas.length + ')</a>' : '') + '</div><div id="tablaAlertas"></div></section>';

    if (!esEntrenador) {
      h += '<section class="panel"><div class="panel-cabecera"><div><h2>Membresías vencidas o por vencer</h2><p class="subtitulo">Miembros activos a contactar para su renovación</p></div><a class="boton boton-claro boton-chico" href="pagos.html">Ir a pagos</a></div><div id="tablaVencer"></div></section>';
    }
    vista.innerHTML = h;

    const ORDEN_P = { Alta: 0, Media: 1, Baja: 2 };
    IC.tabla({
      contenedor: '#tablaAlertas', porPagina: 6, vacio: 'No hay miembros en riesgo. ¡Buen trabajo!',
      filas: alertas.slice().sort((a, b) => ORDEN_P[a.prioridad] - ORDEN_P[b.prioridad] || b.porcentajeCaida - a.porcentajeCaida),
      columnas: [
        { titulo: 'Miembro', valor: (a) => ix.nombreMiembro(a.idMiembro) },
        { titulo: 'Última asistencia', orden: (a) => ix.ultimaAsistencia(a.idMiembro) || '', html: (a) => esc(IC.hace(ix.ultimaAsistencia(a.idMiembro))) },
        { titulo: 'Disminución', clase: 'numero', orden: (a) => a.porcentajeCaida, html: (a) => '−' + IC.numero(a.porcentajeCaida, 0) + '%' },
        { titulo: 'Estado', orden: (a) => ORDEN_P[a.prioridad], html: (a) => IC.etiquetaPrioridad(a.prioridad) },
        { titulo: 'Acción', html: (a) => '<button type="button" class="boton-chico" data-ver="' + a.idMiembro + '">Ver detalle</button>' }
      ],
      alDibujar: (c) => c.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => verMiembro(Number(b.dataset.ver))))
    });

    if (!esEntrenador) {
      const filas = activos.map((m) => ({ m, e: ix.estadoMembresia(m.idMiembro) }))
        .filter((x) => x.e.color === 'amarilla' || (x.e.texto === 'Vencida' && x.e.dias >= -30))
        .sort((a, b) => a.e.dias - b.e.dias);
      IC.tabla({
        contenedor: '#tablaVencer', porPagina: 6, vacio: 'Sin resultados: no hay membresías por vencer.',
        filas,
        columnas: [
          { titulo: 'Miembro', valor: (x) => x.m.nombre },
          { titulo: 'Teléfono', valor: (x) => x.m.telefono },
          { titulo: 'Plan', valor: (x) => (ix.tipo.get(x.e.membresia.idTipoMembresia) || {}).nombre },
          { titulo: 'Vencimiento', orden: (x) => x.e.membresia.fechaVencimiento, html: (x) => IC.fecha(x.e.membresia.fechaVencimiento) },
          { titulo: 'Estado', orden: (x) => x.e.dias, html: (x) => IC.etiqueta(x.e.dias < 0 ? 'Vencida hace ' + (-x.e.dias) + ' d' : x.e.texto, x.e.color) },
          { titulo: 'Acción', html: (x) => '<a class="boton boton-chico" href="pagos.html?miembro=' + x.m.idMiembro + '">Renovar</a>' }
        ]
      });
    }
  }

  function verMiembro(id) {
    const acciones = [];
    if (puede('alertas') && ix.alertaActiva.get(id)) acciones.push({ texto: 'Dar seguimiento', accion: () => { location.href = 'alertas.html?alerta=' + ix.alertaActiva.get(id).idAlerta; } });
    if (puede('pagos')) acciones.push({ texto: 'Registrar pago', clase: 'boton-secundario', accion: () => { location.href = 'pagos.html?miembro=' + id; } });
    IC.fichaMiembro(id, d, ix, acciones);
  }
})();
