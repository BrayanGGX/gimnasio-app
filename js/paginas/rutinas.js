/* IRON CORE - Gestión de rutinas (RF-05, CU08) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('rutinas', { titulo: 'Gestión de rutinas', subtitulo: 'Rutinas de entrenamiento asignadas a los miembros' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const esEntrenador = s.rol === 'Entrenador';
  const params = new URLSearchParams(location.search);
  const PLANTILLAS = (window.DatosDemo && DatosDemo.PLANTILLAS) || [];
  let d, ix, tabla;

  async function recargar() { d = await IC.cargar(false); ix = IC.indexar(d); }

  const propias = () => d.rutinas.filter((r) => !esEntrenador || r.idEntrenador === s.idUsuarioSistema || (ix.miembro.get(r.idMiembro) || {}).idEntrenador === s.idUsuarioSistema);
  const asignables = () => d.miembros.filter((m) => m.estado === 'Activo' && (!esEntrenador || m.idEntrenador === s.idUsuarioSistema));

  function dibujar() {
    const rs = propias();
    const activos = asignables();
    const sinRutina = activos.filter((m) => !d.rutinas.some((r) => r.idMiembro === m.idMiembro && r.estado === 'Activa')).length;
    vista.innerHTML = '<section class="estadisticas">' +
      '<div class="tarjeta"><h3>Rutinas registradas</h3><div class="valor">' + rs.length + '</div><span>Total de rutinas</span></div>' +
      '<div class="tarjeta ok"><h3>Rutinas activas</h3><div class="valor">' + rs.filter((r) => r.estado === 'Activa').length + '</div><span>Actualmente asignadas</span></div>' +
      '<div class="tarjeta"><h3>Rutinas finalizadas</h3><div class="valor">' + rs.filter((r) => r.estado === 'Finalizada').length + '</div><span>Entrenamientos concluidos</span></div>' +
      '<div class="tarjeta aviso"><h3>Miembros sin rutina</h3><div class="valor">' + sinRutina + '</div><span>De ' + activos.length + ' miembros activos' + (esEntrenador ? ' a su cargo' : '') + '</span></div></section>' +
      '<section class="panel"><div class="panel-cabecera"><div><h2>Rutinas asignadas</h2><p class="subtitulo">Consulta, edición y seguimiento de los entrenamientos.</p></div>' +
      '<button type="button" id="btnNueva">+ Asignar nueva rutina</button></div>' +
      '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro o rutina…">' +
      '<label class="sr-only" for="fEstado">Estado</label><select id="fEstado">' + IC.opciones(['Activa', 'Finalizada'], 'Activa', 'Todos los estados') + '</select>' +
      (!esEntrenador ? '<label class="sr-only" for="fEnt">Entrenador</label><select id="fEnt">' + IC.opciones(ix.entrenadores.map((u) => ({ valor: u.idUsuarioSistema, texto: u.nombre })), '', 'Todos los entrenadores') + '</select>' : '') +
      '</div><div id="tabla"></div></section>';

    tabla = IC.tabla({
      contenedor: '#tabla', ordenInicial: 4, descInicial: true, filas: filtrar(), vacio: 'No hay rutinas con esos filtros.',
      columnas: [
        { titulo: 'ID', orden: (r) => r.idRutina, html: (r) => String(r.idRutina).padStart(3, '0') },
        { titulo: 'Miembro', valor: (r) => ix.nombreMiembro(r.idMiembro) },
        { titulo: 'Rutina', valor: (r) => r.nombre },
        { titulo: 'Entrenador', valor: (r) => ix.nombreUsuario(r.idEntrenador) },
        { titulo: 'Asignación', orden: (r) => r.fechaAsignacion, html: (r) => IC.fecha(r.fechaAsignacion) },
        { titulo: 'Días', clase: 'numero', orden: (r) => diasDe(r).length, html: (r) => String(diasDe(r).length || '—') },
        { titulo: 'Estado', valor: (r) => r.estado, html: (r) => IC.etiqueta(r.estado, r.estado === 'Activa' ? 'verde' : 'gris') },
        { titulo: 'Acción', html: (r) => '<div class="grupo-botones"><button type="button" class="boton-chico" data-ver="' + r.idRutina + '">Ver detalle</button>' +
          (puedeEditar(r) ? '<button type="button" class="boton-chico boton-secundario" data-editar="' + r.idRutina + '">Editar</button>' : '') + '</div>' }
      ],
      alDibujar: (c) => {
        c.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => detalle(ix.rutina.get(Number(b.dataset.ver)))));
        c.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formulario(ix.rutina.get(Number(b.dataset.editar)))));
      }
    });
    ['fBuscar', 'fEstado', 'fEnt'].forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener('input', () => tabla.actualizar(filtrar())); });
    document.getElementById('btnNueva').addEventListener('click', () => formulario(null));
  }

  const diasDe = (r) => [...new Set((ix.detallesDe.get(r.idRutina) || []).map((x) => x.diaSemana).filter(Boolean))];
  const puedeEditar = (r) => !esEntrenador || r.idEntrenador === s.idUsuarioSistema;

  function filtrar() {
    const v = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    const q = N.normalizar(v('fBuscar')), est = v('fEstado'), ent = v('fEnt');
    return propias().filter((r) => (!est || r.estado === est) && (!ent || r.idEntrenador === Number(ent)) &&
      (!q || N.normalizar(ix.nombreMiembro(r.idMiembro)).includes(q) || N.normalizar(r.nombre).includes(q)));
  }

  function detalle(r) {
    const det = (ix.detallesDe.get(r.idRutina) || []).slice();
    const orden = (x) => { const i = N.CATALOGOS.diasSemana.indexOf(x.diaSemana); return i < 0 ? 9 : i; };
    det.sort((a, b) => orden(a) - orden(b) || a.idDetalleRutina - b.idDetalleRutina);
    const html = '<div class="ficha"><div><small>Miembro</small>' + esc(ix.nombreMiembro(r.idMiembro)) + '</div><div><small>Entrenador</small>' + esc(ix.nombreUsuario(r.idEntrenador)) + '</div>' +
      '<div><small>Estado</small>' + IC.etiqueta(r.estado, r.estado === 'Activa' ? 'verde' : 'gris') + '</div><div><small>Asignada</small>' + IC.fecha(r.fechaAsignacion) + '</div>' +
      '<div><small>Días de entrenamiento</small>' + (esc(diasDe(r).join(', ')) || '—') + '</div><div><small>Ejercicios</small>' + det.length + '</div></div>' +
      (r.descripcion ? '<div class="caja-info"><strong>Objetivo / indicaciones:</strong> ' + esc(r.descripcion) + '</div>' : '') +
      '<div class="seccion-detalle tabla-scroll"><table><thead><tr><th>Día</th><th>Ejercicio</th><th class="numero">Series</th><th class="numero">Repeticiones</th><th>Notas</th></tr></thead><tbody>' +
      det.map((x) => '<tr><td>' + esc(x.diaSemana || 'Cualquier día') + '</td><td>' + esc(x.ejercicio) + '</td><td class="numero">' + x.series + '</td><td class="numero">' + x.repeticiones + '</td><td>' + esc(x.notas || '') + '</td></tr>').join('') +
      '</tbody></table></div><div class="acciones-form no-imprimir" style="margin-top:18px">' +
      '<button type="button" class="boton-claro" id="rImprimir">Imprimir</button>' +
      (puedeEditar(r) ? '<button type="button" class="boton-secundario" id="rEstado">' + (r.estado === 'Activa' ? 'Marcar como finalizada' : 'Reactivar rutina') + '</button><button type="button" id="rEditar">Editar</button>' : '') + '</div>';
    const v = IC.modal({ titulo: r.nombre, html, tamano: 'ancho' });
    v.el.querySelector('#rImprimir').addEventListener('click', () => imprimirRutina(r, det));
    if (puedeEditar(r)) {
      v.el.querySelector('#rEditar').addEventListener('click', () => { v.cerrar(); formulario(r); });
      v.el.querySelector('#rEstado').addEventListener('click', async () => {
        try {
          const res = await Api.ejecutar('cambiarEstadoRutina', { idRutina: r.idRutina, estado: r.estado === 'Activa' ? 'Finalizada' : 'Activa' });
          v.cerrar(); IC.aviso(res.mensaje); await recargar(); dibujar();
        } catch (e) { IC.error(e); }
      });
    }
  }

  function imprimirRutina(r, det) {
    const w = window.open('', '_blank');
    if (!w) return IC.aviso('Permita las ventanas emergentes para imprimir.', 'error');
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Rutina - ' + esc(r.nombre) + '</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#17191d}h1{margin:0}h1 span{color:#c4500f}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ccc;padding:8px;text-align:left;font-size:13px}th{background:#f4f5f7}</style></head><body>' +
      '<h1>IRON <span>CORE</span></h1><h2>' + esc(r.nombre) + '</h2><p><strong>Miembro:</strong> ' + esc(ix.nombreMiembro(r.idMiembro)) + ' &nbsp; <strong>Entrenador:</strong> ' + esc(ix.nombreUsuario(r.idEntrenador)) + ' &nbsp; <strong>Fecha:</strong> ' + IC.fecha(r.fechaAsignacion) + '</p>' +
      (r.descripcion ? '<p>' + esc(r.descripcion) + '</p>' : '') + '<table><thead><tr><th>Día</th><th>Ejercicio</th><th>Series</th><th>Repeticiones</th><th>Notas</th></tr></thead><tbody>' +
      det.map((x) => '<tr><td>' + esc(x.diaSemana || '') + '</td><td>' + esc(x.ejercicio) + '</td><td>' + x.series + '</td><td>' + x.repeticiones + '</td><td>' + esc(x.notas || '') + '</td></tr>').join('') + '</tbody></table></body></html>');
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  }

  function filaEjercicio(x) {
    x = x || {};
    return '<div class="ejercicio-fila">' +
      '<div class="ej-nombre"><label>Ejercicio</label><input data-c="ejercicio" maxlength="100" required value="' + esc(x.ejercicio || '') + '" placeholder="Ej. Sentadilla"></div>' +
      '<div><label>Series</label><input data-c="series" type="number" min="1" max="50" required value="' + esc(x.series || 3) + '"></div>' +
      '<div><label>Repeticiones</label><input data-c="repeticiones" type="number" min="1" max="500" required value="' + esc(x.repeticiones || 12) + '"></div>' +
      '<div><label>Día</label><select data-c="diaSemana">' + IC.opciones(N.CATALOGOS.diasSemana, x.diaSemana || '', 'Cualquiera') + '</select></div>' +
      '<div class="ej-notas"><label>Notas</label><input data-c="notas" maxlength="255" value="' + esc(x.notas || '') + '" placeholder="Opcional"></div>' +
      '<div><button type="button" class="boton-claro boton-chico" data-quitar aria-label="Quitar ejercicio">✕</button></div></div>';
  }

  function formulario(r, idMiembroInicial) {
    const nueva = !r;
    const miembros = asignables();
    if (r && !miembros.some((m) => m.idMiembro === r.idMiembro) && ix.miembro.get(r.idMiembro)) miembros.push(ix.miembro.get(r.idMiembro));
    const idIni = r ? r.idMiembro : idMiembroInicial;
    const detalles = r ? (ix.detallesDe.get(r.idRutina) || []) : [{}];
    const h = '<form class="formulario" novalidate>' +
      IC.selectorMiembro('Miembro', idIni, miembros) +
      (esEntrenador ? '<div class="campo"><label>Entrenador</label><div class="caja-info">' + esc(s.nombre) + '</div></div>'
        : '<div class="campo"><label for="rEnt">Entrenador que la elabora</label><select id="rEnt" name="idEntrenador" required>' +
          IC.opciones(ix.entrenadores.filter((u) => u.estado === 'Activo').map((u) => ({ valor: u.idUsuarioSistema, texto: u.nombre })), r ? r.idEntrenador : '', 'Seleccione un entrenador') + '</select></div>') +
      '<div class="campo"><label for="rNombre">Nombre / tipo de rutina</label><input id="rNombre" name="nombre" list="rTipos" maxlength="100" required value="' + esc(r ? r.nombre : '') + '" placeholder="Ej. Fuerza tren superior">' +
      '<datalist id="rTipos">' + ['Fuerza', 'Cardio', 'Hipertrofia', 'Funcional'].concat(PLANTILLAS.map((p) => p.nombre)).map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist></div>' +
      (nueva ? '<div class="campo"><label for="rPlantilla">Usar plantilla <span class="opcional">(opcional)</span></label><select id="rPlantilla">' + IC.opciones(PLANTILLAS.map((p, i) => ({ valor: i, texto: p.nombre })), '', 'Sin plantilla') + '</select></div>' : '<div></div>') +
      '<div class="campo ancho-completo"><label for="rDesc">Objetivo e indicaciones <span class="opcional">(opcional)</span></label><textarea id="rDesc" name="descripcion" maxlength="2000">' + esc(r && r.descripcion ? r.descripcion : '') + '</textarea></div>' +
      '<div class="ejercicios"><h3 style="margin:4px 0 10px;font-size:16px">Ejercicios</h3><div id="listaEj">' + detalles.map(filaEjercicio).join('') + '</div>' +
      '<button type="button" class="boton-claro boton-chico" id="btnAgregarEj">+ Agregar ejercicio</button></div>' +
      '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">Guardar rutina</button></div></form>';
    const v = IC.modal({ titulo: nueva ? 'Asignar nueva rutina' : 'Editar rutina', html: h, tamano: 'ancho' });
    const form = v.el.querySelector('form');
    const lista = form.querySelector('#listaEj');
    const conectarQuitar = () => lista.querySelectorAll('[data-quitar]').forEach((b) => { b.onclick = () => { if (lista.children.length > 1) b.closest('.ejercicio-fila').remove(); else IC.aviso('La rutina necesita al menos un ejercicio.', 'error'); }; });
    conectarQuitar();
    form.querySelector('#btnAgregarEj').addEventListener('click', () => { lista.insertAdjacentHTML('beforeend', filaEjercicio()); conectarQuitar(); lista.lastElementChild.querySelector('input').focus(); });
    const plant = form.querySelector('#rPlantilla');
    if (plant) plant.addEventListener('change', () => {
      const p = PLANTILLAS[Number(plant.value)];
      if (!p) return;
      form.nombre.value = p.nombre; form.descripcion.value = p.descripcion;
      lista.innerHTML = p.ej.map((e, k) => filaEjercicio({ ejercicio: e[0], series: e[1], repeticiones: e[2], diaSemana: p.dias[k % p.dias.length] })).join('');
      conectarQuitar();
    });
    const entSel = form.querySelector('#rEnt');
    IC.activarSelectorMiembro(form, miembros, (m) => { if (m && entSel && m.idEntrenador && !entSel.value) entSel.value = m.idEntrenador; });

    IC.enviarForm(form, async (datos) => {
      datos.detalles = [...lista.querySelectorAll('.ejercicio-fila')].map((f) => {
        const o = {}; f.querySelectorAll('[data-c]').forEach((el) => { o[el.dataset.c] = el.value.trim(); }); return o;
      });
      if (r) datos.idRutina = r.idRutina;
      const res = await Api.ejecutar('guardarRutina', datos);
      v.cerrar(); IC.aviso(res.mensaje);
      if (params.get('nueva')) history.replaceState(null, '', 'rutinas.html');
      await recargar(); dibujar();
    });
  }

  /* Carga inicial */
  try { await recargar(); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
  if (params.get('nueva')) formulario(null, Number(params.get('miembro')) || null);
})();
