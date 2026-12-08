/* IRON CORE - Membresías y pagos (RF-04, CU01, CU04) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('pagos', { titulo: 'Membresías y pagos', subtitulo: 'Control de mensualidades y vencimientos. Los pagos se reciben en el gimnasio y aquí solo se registran.' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const params = new URLSearchParams(location.search);
  let d, ix, pestana = 'estado';

  async function recargar() { d = await IC.cargar(false); ix = IC.indexar(d); }

  function dibujar() {
    const activos = d.miembros.filter((m) => m.estado === 'Activo');
    const est = activos.map((m) => ix.estadoMembresia(m.idMiembro));
    const mes = ix.hoy.slice(0, 7);
    const pagosMes = d.pagos.filter((p) => p.fechaPago.slice(0, 7) === mes);
    vista.innerHTML =
      '<section class="estadisticas">' +
      '<div class="tarjeta ok"><h3>Membresías vigentes</h3><div class="valor">' + est.filter((e) => e.color === 'verde' || e.color === 'amarilla').length + '</div><span>Miembros activos al corriente</span></div>' +
      '<div class="tarjeta"><h3>Pagos del mes</h3><div class="valor">' + pagosMes.length + '</div><span>' + IC.dinero(pagosMes.reduce((t, p) => t + Number(p.monto), 0)) + ' recibidos</span></div>' +
      '<div class="tarjeta aviso"><h3>Por vencer</h3><div class="valor">' + est.filter((e) => e.color === 'amarilla').length + '</div><span>En los próximos ' + N.MOTOR.diasPorVencer + ' días</span></div>' +
      '<div class="tarjeta alerta"><h3>Membresías vencidas</h3><div class="valor">' + est.filter((e) => e.texto === 'Vencida').length + '</div><span>Requieren renovación</span></div>' +
      '</section>' +
      '<section class="panel"><div class="panel-cabecera"><div><h2>Registro de membresías y pagos</h2><p class="subtitulo">Al renovar antes del vencimiento, los días restantes se suman a la nueva membresía.</p></div>' +
      '<div class="grupo-botones"><button type="button" class="boton-claro" id="btnCsv">Exportar CSV</button><button type="button" id="btnPago">+ Registrar pago</button></div></div>' +
      '<div class="pestanas" role="tablist">' +
      '<button type="button" role="tab" data-p="estado" aria-selected="' + (pestana === 'estado') + '">Estado de membresías</button>' +
      '<button type="button" role="tab" data-p="historial" aria-selected="' + (pestana === 'historial') + '">Historial de pagos</button></div>' +
      '<div id="contenidoPestana"></div></section>';
    vista.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { pestana = b.dataset.p; dibujar(); }));
    document.getElementById('btnPago').addEventListener('click', () => formularioPago(null));
    if (pestana === 'estado') dibujarEstado(); else dibujarHistorial();
  }

  let filasActuales = [], csvActual = null;
  function dibujarEstado() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro…">' +
      '<label class="sr-only" for="fEst">Estado</label><select id="fEst">' + IC.opciones(['Al corriente', 'Por vencer', 'Vencida', 'Cancelada', 'Sin membresía'], '', 'Todos los estados') + '</select>' +
      '<label class="sr-only" for="fMiembro">Miembros</label><select id="fMiembro">' + IC.opciones([{ valor: 'Activo', texto: 'Solo miembros activos' }, { valor: '', texto: 'Todos los miembros' }], 'Activo') + '</select></div><div id="tabla"></div>';
    const filtrar = () => {
      const q = N.normalizar(document.getElementById('fBuscar').value), fe = document.getElementById('fEst').value, fm = document.getElementById('fMiembro').value;
      filasActuales = d.miembros.filter((m) => (!fm || m.estado === fm) && (!q || N.normalizar(m.nombre).includes(q) || String(m.idMiembro) === q))
        .map((m) => ({ m, e: ix.estadoMembresia(m.idMiembro), ultimo: (ix.pagosDe.get(m.idMiembro) || []).reduce((mx, p) => (p.fechaPago > mx ? p.fechaPago : mx), '') }))
        .filter((x) => !fe || (fe === 'Por vencer' ? x.e.color === 'amarilla' : x.e.texto === fe));
      return filasActuales;
    };
    const t = IC.tabla({
      contenedor: '#tabla', ordenInicial: 4, filas: filtrar(), vacio: 'Sin resultados.',
      columnas: [
        { titulo: 'ID', orden: (x) => x.m.idMiembro, html: (x) => String(x.m.idMiembro).padStart(3, '0') },
        { titulo: 'Miembro', valor: (x) => x.m.nombre },
        { titulo: 'Tipo', valor: (x) => (x.e.membresia ? (ix.tipo.get(x.e.membresia.idTipoMembresia) || {}).nombre : '—') },
        { titulo: 'Último pago', orden: (x) => x.ultimo, html: (x) => (x.ultimo ? IC.fecha(x.ultimo) : '—') },
        { titulo: 'Vencimiento', orden: (x) => (x.e.membresia ? x.e.membresia.fechaVencimiento : '9999'), html: (x) => (x.e.membresia ? IC.fecha(x.e.membresia.fechaVencimiento) : '—') },
        { titulo: 'Estado', orden: (x) => x.e.orden, html: (x) => IC.etiqueta(x.e.texto, x.e.color) },
        { titulo: 'Acción', html: (x) => '<div class="grupo-botones">' + (x.m.estado !== 'Baja' ? '<button type="button" class="boton-chico" data-pagar="' + x.m.idMiembro + '">Registrar pago</button>' : '') +
          '<button type="button" class="boton-chico boton-claro" data-ver="' + x.m.idMiembro + '">Ver detalle</button></div>' }
      ],
      alDibujar: (cont) => {
        cont.querySelectorAll('[data-pagar]').forEach((b) => b.addEventListener('click', () => formularioPago(Number(b.dataset.pagar))));
        cont.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => IC.fichaMiembro(Number(b.dataset.ver), d, ix, [{ texto: 'Registrar pago', accion: () => formularioPago(Number(b.dataset.ver)) }])));
      }
    });
    ['fBuscar', 'fEst', 'fMiembro'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
    csvActual = () => IC.csv('membresias_' + ix.hoy + '.csv', ['ID', 'Miembro', 'Teléfono', 'Tipo', 'Inicio', 'Vencimiento', 'Estado', 'Último pago'],
      filasActuales.map((x) => [x.m.idMiembro, x.m.nombre, x.m.telefono, x.e.membresia ? (ix.tipo.get(x.e.membresia.idTipoMembresia) || {}).nombre : '', x.e.membresia ? x.e.membresia.fechaInicio : '', x.e.membresia ? x.e.membresia.fechaVencimiento : '', x.e.texto, x.ultimo.slice(0, 10)]));
    document.getElementById('btnCsv').onclick = () => csvActual();
  }

  function dibujarHistorial() {
    const c = document.getElementById('contenidoPestana');
    const inicioMes = ix.hoy.slice(0, 8) + '01';
    c.innerHTML = '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro…">' +
      '<label for="fDesde">Desde</label><input type="date" id="fDesde" value="' + inicioMes + '"><label for="fHasta">Hasta</label><input type="date" id="fHasta" value="' + ix.hoy + '">' +
      '<label class="sr-only" for="fMetodo">Método</label><select id="fMetodo">' + IC.opciones(N.CATALOGOS.metodosPago, '', 'Todos los métodos') + '</select></div>' +
      '<div id="totalPagos" class="caja-info" style="margin-bottom:14px"></div><div id="tabla"></div>';
    const datosPago = (p) => { const mm = ix.membresia.get(p.idMembresia) || {}; return { p, mm, miembro: ix.nombreMiembro(mm.idMiembro), tipo: (ix.tipo.get(mm.idTipoMembresia) || {}).nombre }; };
    const filtrar = () => {
      const q = N.normalizar(document.getElementById('fBuscar').value), de = document.getElementById('fDesde').value, ha = document.getElementById('fHasta').value, me = document.getElementById('fMetodo').value;
      filasActuales = d.pagos.map(datosPago).filter((x) => (!de || x.p.fechaPago.slice(0, 10) >= de) && (!ha || x.p.fechaPago.slice(0, 10) <= ha) && (!me || x.p.metodoPago === me) && (!q || N.normalizar(x.miembro).includes(q)));
      const total = filasActuales.reduce((t, x) => t + Number(x.p.monto), 0);
      document.getElementById('totalPagos').innerHTML = '<strong>' + filasActuales.length + '</strong> pagos en el periodo · Total: <strong>' + IC.dinero(total) + '</strong>';
      return filasActuales;
    };
    const t = IC.tabla({
      contenedor: '#tabla', ordenInicial: 0, descInicial: true, filas: filtrar(), vacio: 'No hay pagos en el periodo seleccionado.',
      columnas: [
        { titulo: 'Fecha', orden: (x) => x.p.fechaPago, html: (x) => IC.fechaHora(x.p.fechaPago) },
        { titulo: 'Miembro', valor: (x) => x.miembro },
        { titulo: 'Tipo', valor: (x) => x.tipo || '—' },
        { titulo: 'Vigencia', orden: (x) => x.mm.fechaInicio, html: (x) => IC.fecha(x.mm.fechaInicio) + ' – ' + IC.fecha(x.mm.fechaVencimiento) },
        { titulo: 'Monto', clase: 'numero', orden: (x) => Number(x.p.monto), html: (x) => IC.dinero(x.p.monto) },
        { titulo: 'Método', valor: (x) => x.p.metodoPago },
        { titulo: 'Registró', valor: (x) => ix.nombreUsuario(x.p.idUsuarioSistema) }
      ]
    });
    ['fBuscar', 'fDesde', 'fHasta', 'fMetodo'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
    document.getElementById('btnCsv').onclick = () => IC.csv('pagos_' + ix.hoy + '.csv', ['Folio', 'Fecha', 'Miembro', 'Tipo', 'Inicio', 'Vencimiento', 'Monto', 'Método', 'Registró'],
      filasActuales.map((x) => [x.p.idPago, x.p.fechaPago, x.miembro, x.tipo, x.mm.fechaInicio, x.mm.fechaVencimiento, Number(x.p.monto).toFixed(2), x.p.metodoPago, ix.nombreUsuario(x.p.idUsuarioSistema)]));
  }

  /* Registrar pago o renovación (CU01) */
  function formularioPago(idMiembro) {
    const candidatos = d.miembros.filter((m) => m.estado !== 'Baja').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const tiposActivos = d.tipos.filter((t) => t.estado === 'Activo');
    const v = IC.modal({
      titulo: 'Registrar pago o renovación',
      html: '<form class="formulario" novalidate>' +
        '<div class="ancho-completo">' + IC.selectorMiembro('Miembro', idMiembro, candidatos) + '</div>' +
        '<div class="caja-info ancho-completo" id="pEstado">Busque al miembro para ver el estado de su membresía.</div>' +
        '<div class="campo"><label for="pTipo">Tipo de membresía</label><select id="pTipo" name="idTipoMembresia" required>' +
        IC.opciones(tiposActivos.map((t) => ({ valor: t.idTipoMembresia, texto: t.nombre + ' — ' + IC.dinero(t.precio) + ' (' + t.duracionDias + ' días)' })), '', 'Seleccione un plan') + '</select></div>' +
        '<div class="campo"><label for="pMonto">Monto recibido (MXN)</label><input id="pMonto" name="monto" type="number" min="0.01" step="0.01" required></div>' +
        '<div class="campo"><label for="pMetodo">Método de pago</label><select id="pMetodo" name="metodoPago" required>' + IC.opciones(N.CATALOGOS.metodosPago, 'Efectivo') + '</select></div>' +
        '<div class="campo"><label>Nueva vigencia</label><div class="caja-info" id="pVigencia">—</div></div>' +
        '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">Registrar pago</button></div></form>'
    });
    const form = v.el.querySelector('form');
    const tipo = form.querySelector('#pTipo'), monto = form.querySelector('#pMonto');
    let actual = null;
    const vigencia = () => {
      const t = ix.tipo.get(Number(tipo.value));
      if (!t) { form.querySelector('#pVigencia').textContent = '—'; return; }
      let ini = ix.hoy, fin = N.sumarDias(ix.hoy, t.duracionDias), extra = '';
      if (actual && actual.estado === 'Vigente' && actual.fechaVencimiento >= ix.hoy) {
        fin = N.sumarDias(actual.fechaVencimiento, t.duracionDias);
        extra = ' (incluye ' + N.diasEntre(ix.hoy, actual.fechaVencimiento) + ' días restantes)';
      }
      form.querySelector('#pVigencia').innerHTML = IC.fecha(ini) + ' al <strong>' + IC.fecha(fin) + '</strong>' + esc(extra);
    };
    tipo.addEventListener('change', () => { const t = ix.tipo.get(Number(tipo.value)); if (t) monto.value = Number(t.precio).toFixed(2); vigencia(); });
    IC.activarSelectorMiembro(form, candidatos, (m) => {
      const caja = form.querySelector('#pEstado');
      if (!m) { actual = null; caja.textContent = 'Busque al miembro para ver el estado de su membresía.'; vigencia(); return; }
      const e = ix.estadoMembresia(m.idMiembro);
      actual = e.membresia;
      const t = actual ? ix.tipo.get(actual.idTipoMembresia) : null;
      caja.innerHTML = '<strong>' + esc(m.nombre) + '</strong> · ' + (t ? esc(t.nombre) + ' · vence ' + IC.fecha(actual.fechaVencimiento) + ' ' : 'Sin membresía previa ') + IC.etiqueta(e.texto, e.color) +
        (m.estado === 'Inactivo' ? ' ' + IC.etiqueta('Inactivo: se reactivará al pagar', 'gris') : '');
      if (t && t.estado === 'Activo') { tipo.value = t.idTipoMembresia; monto.value = Number(t.precio).toFixed(2); }
      vigencia();
    });
    IC.enviarForm(form, async (datos) => {
      const r = await Api.ejecutar('registrarPago', datos);
      v.cerrar();
      IC.aviso(r.mensaje);
      if (params.get('miembro')) history.replaceState(null, '', 'pagos.html');
      await recargar(); dibujar();
    });
  }

  /* Carga inicial */
  try { await recargar(); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
  if (params.get('miembro')) formularioPago(Number(params.get('miembro')));
})();
