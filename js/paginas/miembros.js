/* IRON CORE - Gestión de miembros (RF-01, CU02) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('miembros', { titulo: 'Gestión de miembros', subtitulo: 'Administración de clientes del gimnasio IRON CORE' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const editable = N.OPERACIONES.registrarMiembro.includes(s.rol);
  const esEntrenador = s.rol === 'Entrenador';
  const params = new URLSearchParams(location.search);
  let d, ix, tabla;

  async function recargar() { d = await IC.cargar(false); ix = IC.indexar(d); }


  function dibujar() {
    const activos = d.miembros.filter((m) => m.estado === 'Activo');
    const nuevosMes = d.miembros.filter((m) => m.fechaRegistro.slice(0, 7) === ix.hoy.slice(0, 7)).length;
    const conRiesgo = activos.filter((m) => ix.alertaActiva.has(m.idMiembro)).length;
    const vencidas = activos.filter((m) => ix.estadoMembresia(m.idMiembro).texto === 'Vencida').length;

    vista.innerHTML =
      '<section class="estadisticas">' +
      '<div class="tarjeta"><h3>' + (esEntrenador ? 'Mis miembros' : 'Miembros registrados') + '</h3><div class="valor">' + IC.numero(d.miembros.length) + '</div><span>' + IC.numero(activos.length) + ' activos</span></div>' +
      '<div class="tarjeta ok"><h3>Nuevos este mes</h3><div class="valor">' + nuevosMes + '</div><span>Inscripciones recientes</span></div>' +
      '<div class="tarjeta aviso"><h3>Membresía vencida</h3><div class="valor">' + vencidas + '</div><span>Miembros activos sin pago al día</span></div>' +
      '<div class="tarjeta alerta"><h3>En riesgo de baja</h3><div class="valor">' + conRiesgo + '</div><span>Con alerta de asistencia activa</span></div>' +
      '</section>' +
      '<section class="panel"><div class="panel-cabecera"><div><h2>' + (esEntrenador ? 'Miembros a mi cargo' : 'Listado de miembros') + '</h2>' +
      '<p class="subtitulo">' + (esEntrenador ? 'Consulta de los miembros que tiene asignados.' : 'Busque, consulte y actualice la información de cada miembro.') + '</p></div>' +
      '<div class="grupo-botones"><button type="button" class="boton-claro" id="btnCsv">Exportar CSV</button>' +
      (editable ? '<button type="button" id="btnNuevo">+ Registrar miembro</button>' : '') + '</div></div>' +
      '<div class="filtros" role="search">' +
      '<label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar por nombre, teléfono o ID…">' +
      '<label class="sr-only" for="fEstado">Estado del miembro</label><select id="fEstado">' + IC.opciones(['Activo', 'Inactivo', 'Baja'], 'Activo', 'Todos los estados') + '</select>' +
      '<label class="sr-only" for="fMem">Membresía</label><select id="fMem">' + IC.opciones(['Al corriente', 'Por vencer', 'Vencida', 'Cancelada'], '', 'Cualquier membresía') + '</select>' +
      (!esEntrenador ? '<label class="sr-only" for="fEnt">Entrenador</label><select id="fEnt">' + IC.opciones([{ valor: '0', texto: 'Sin entrenador' }].concat(ix.entrenadores.map((u) => ({ valor: u.idUsuarioSistema, texto: u.nombre }))), '', 'Todos los entrenadores') + '</select>' : '') +
      '</div><div id="tabla"></div></section>';

    tabla = IC.tabla({
      contenedor: '#tabla', porPagina: 15, ordenInicial: 1, vacio: 'No se encontraron miembros con esos filtros.',
      filas: filtrar(),
      columnas: [
        { titulo: 'ID', orden: (m) => m.idMiembro, html: (m) => String(m.idMiembro).padStart(3, '0') },
        { titulo: 'Nombre', valor: (m) => m.nombre, orden: (m) => N.normalizar(m.nombre) },
        { titulo: 'Teléfono', valor: (m) => m.telefono },
        { titulo: 'Membresía', orden: (m) => ix.estadoMembresia(m.idMiembro).orden, html: (m) => { const e = ix.estadoMembresia(m.idMiembro); return (e.membresia ? esc((ix.tipo.get(e.membresia.idTipoMembresia) || {}).nombre) + ' ' : '') + IC.etiqueta(e.texto, e.color); } },
        { titulo: 'Estado', valor: (m) => m.estado, html: (m) => IC.etiquetaEstadoMiembro(m.estado) + (ix.alertaActiva.has(m.idMiembro) ? ' ' + IC.etiqueta('En riesgo', 'roja') : '') },
        { titulo: 'Última asistencia', orden: (m) => ix.ultimaAsistencia(m.idMiembro) || '', html: (m) => esc(IC.hace(ix.ultimaAsistencia(m.idMiembro))) },
        { titulo: 'Acción', html: (m) => '<div class="grupo-botones"><button type="button" class="boton-chico" data-ver="' + m.idMiembro + '">Ver detalle</button>' +
          (editable ? '<button type="button" class="boton-chico boton-secundario" data-editar="' + m.idMiembro + '">Editar</button>' : '') + '</div>' }
      ],
      alDibujar: (c) => {
        c.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => verDetalle(Number(b.dataset.ver))));
        c.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formulario(ix.miembro.get(Number(b.dataset.editar)))));
      }
    });
    ['fBuscar', 'fEstado', 'fMem', 'fEnt'].forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener('input', () => tabla.actualizar(filtrar())); });
    document.getElementById('btnCsv').addEventListener('click', exportar);
    if (editable) document.getElementById('btnNuevo').addEventListener('click', () => formulario(null));
  }

  function filtrar() {
    const v = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    const q = N.normalizar(v('fBuscar'));
    const est = v('fEstado'), mem = v('fMem'), ent = v('fEnt');
    return d.miembros.filter((m) => {
      if (q && !(N.normalizar(m.nombre).includes(q) || m.telefono.includes(q) || String(m.idMiembro) === q.replace(/^0+/, ''))) return false;
      if (est && m.estado !== est) return false;
      if (mem) { const e = ix.estadoMembresia(m.idMiembro); const t = e.color === 'amarilla' ? 'Por vencer' : e.texto; if (t !== mem) return false; }
      if (ent === '0' && m.idEntrenador) return false;
      if (ent && ent !== '0' && m.idEntrenador !== Number(ent)) return false;
      return true;
    });
  }

  function exportar() {
    IC.csv('miembros_ironcore_' + ix.hoy + '.csv',
      ['ID', 'Nombre', 'Teléfono', 'Correo', 'Entrenador', 'Fecha de registro', 'Estado', 'Plan', 'Vencimiento', 'Estado membresía', 'Última asistencia', 'En riesgo'],
      filtrar().map((m) => { const e = ix.estadoMembresia(m.idMiembro); return [m.idMiembro, m.nombre, m.telefono, m.correo || '', m.idEntrenador ? ix.nombreUsuario(m.idEntrenador) : '', m.fechaRegistro, m.estado,
        e.membresia ? (ix.tipo.get(e.membresia.idTipoMembresia) || {}).nombre : '', e.membresia ? e.membresia.fechaVencimiento : '', e.texto, ix.ultimaAsistencia(m.idMiembro) || '', ix.alertaActiva.has(m.idMiembro) ? 'Sí' : 'No']; }));
  }

  function verDetalle(id) {
    const acciones = [];
    if (editable) acciones.push({ texto: 'Editar datos', clase: 'boton-secundario', accion: () => formulario(ix.miembro.get(id)) });
    if (N.PAGINAS[s.rol].includes('pagos')) acciones.push({ texto: 'Registrar pago', accion: () => { location.href = 'pagos.html?miembro=' + id; } });
    if (N.PAGINAS[s.rol].includes('rutinas')) acciones.push({ texto: 'Asignar rutina', accion: () => { location.href = 'rutinas.html?nueva=1&miembro=' + id; } });
    IC.fichaMiembro(id, d, ix, acciones);
  }

  function formulario(m) {
    const nuevo = !m;
    const tiposActivos = d.tipos.filter((t) => t.estado === 'Activo');
    const ents = ix.entrenadores.filter((u) => u.estado === 'Activo' || (m && u.idUsuarioSistema === m.idEntrenador));
    let h = '<form class="formulario" novalidate>' +
      '<div class="campo ancho-completo"><label for="mNombre">Nombre completo</label><input id="mNombre" name="nombre" maxlength="100" required value="' + esc(m ? m.nombre : '') + '"></div>' +
      '<div class="campo"><label for="mTel">Teléfono</label><input id="mTel" name="telefono" type="tel" inputmode="tel" maxlength="20" required minlength="10" placeholder="10 dígitos" value="' + esc(m ? m.telefono : '') + '"></div>' +
      '<div class="campo"><label for="mCorreo">Correo <span class="opcional">(opcional)</span></label><input id="mCorreo" name="correo" type="email" maxlength="100" value="' + esc(m && m.correo ? m.correo : '') + '"></div>' +
      '<div class="campo"><label for="mEnt">Entrenador asignado <span class="opcional">(opcional)</span></label><select id="mEnt" name="idEntrenador">' +
      IC.opciones(ents.map((u) => ({ valor: u.idUsuarioSistema, texto: u.nombre + (u.estado !== 'Activo' ? ' (inactivo)' : '') })), m ? m.idEntrenador : '', 'Sin entrenador') + '</select></div>';
    if (nuevo) {
      h += '<div class="campo"><label for="mTipo">Tipo de membresía</label><select id="mTipo" name="idTipoMembresia" required>' +
        IC.opciones(tiposActivos.map((t) => ({ valor: t.idTipoMembresia, texto: t.nombre + ' — ' + IC.dinero(t.precio) + ' (' + t.duracionDias + ' días)' })), '', 'Seleccione un plan') + '</select></div>' +
        '<div class="campo"><label for="mMonto">Monto pagado (MXN)</label><input id="mMonto" name="monto" type="number" min="0.01" step="0.01" required></div>' +
        '<div class="campo"><label for="mMetodo">Método de pago</label><select id="mMetodo" name="metodoPago" required>' + IC.opciones(N.CATALOGOS.metodosPago, 'Efectivo') + '</select></div>' +
        '<div class="caja-info ancho-completo" id="mResumen">Seleccione un plan para ver la vigencia.</div>';
    } else {
      h += '<div class="campo"><label for="mEstado">Estado</label><select id="mEstado" name="estado" required>' + IC.opciones(N.CATALOGOS.estadosMiembro, m.estado) + '</select>' +
        '<span class="ayuda">“Baja” cancela la membresía vigente. Los registros no se borran: se conserva el historial.</span></div>';
    }
    h += '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">' + (nuevo ? 'Registrar miembro' : 'Guardar cambios') + '</button></div></form>';

    const v = IC.modal({ titulo: nuevo ? 'Registrar miembro' : 'Editar miembro: ' + m.nombre, html: h });
    const form = v.el.querySelector('form');
    if (nuevo) {
      const tipo = form.querySelector('#mTipo'), monto = form.querySelector('#mMonto');
      tipo.addEventListener('change', () => {
        const t = ix.tipo.get(Number(tipo.value));
        if (!t) return;
        monto.value = Number(t.precio).toFixed(2);
        form.querySelector('#mResumen').innerHTML = 'Membresía <strong>' + esc(t.nombre) + '</strong> vigente del <strong>' + IC.fecha(ix.hoy) + '</strong> al <strong>' + IC.fecha(N.sumarDias(ix.hoy, t.duracionDias)) + '</strong>.';
      });
    }
    IC.enviarForm(form, async (datos) => {
      const r = nuevo ? await Api.ejecutar('registrarMiembro', datos)
        : await Api.ejecutar('actualizarMiembro', Object.assign({ idMiembro: m.idMiembro }, datos));
      v.cerrar();
      IC.aviso(r.mensaje);
      await recargar(); dibujar();
    });
  }

  /* Carga inicial */
  try { await recargar(); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
  if (params.get('nuevo') && editable) formulario(null);
  if (params.get('ver')) verDetalle(Number(params.get('ver')));
})();
