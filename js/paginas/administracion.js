/* IRON CORE - Administración: usuarios del sistema, planes y respaldo (RNF-02, RNF-07) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('administracion', { titulo: 'Administración', subtitulo: 'Usuarios del sistema, tipos de membresía y respaldo de información' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  let d, ix, pestana = 'usuarios';

  async function recargar() { d = await IC.cargar(false); ix = IC.indexar(d); }

  function dibujar() {
    vista.innerHTML = '<section class="panel"><div class="pestanas" role="tablist">' +
      [['usuarios', 'Usuarios del sistema'], ['planes', 'Tipos de membresía'], ['respaldo', 'Respaldo de información']].map((p) =>
        '<button type="button" role="tab" data-p="' + p[0] + '" aria-selected="' + (pestana === p[0]) + '">' + p[1] + '</button>').join('') +
      '</div><div id="contenidoPestana"></div></section>';
    vista.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { pestana = b.dataset.p; dibujar(); }));
    ({ usuarios, planes, respaldo })[pestana]();
  }

  function usuarios() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="panel-cabecera"><div><h2>Usuarios del sistema</h2><p class="subtitulo">Personal que inicia sesión. Solo el Encargado da de alta y baja usuarios. Las contraseñas se guardan cifradas.</p></div>' +
      '<button type="button" id="btnNuevo">+ Nuevo usuario</button></div><div id="tabla"></div>';
    const COLOR_ROL = { Encargado: 'azul', Recepcion: 'amarilla', Entrenador: 'verde' };
    IC.tabla({
      contenedor: '#tabla', ordenInicial: 2, filas: d.usuarios,
      columnas: [
        { titulo: 'Nombre', valor: (u) => u.nombre },
        { titulo: 'Usuario', valor: (u) => u.usuario },
        { titulo: 'Rol', valor: (u) => u.rol, html: (u) => IC.etiqueta(IC.NOMBRE_ROL[u.rol], COLOR_ROL[u.rol]) },
        { titulo: 'Miembros a cargo', clase: 'numero', orden: (u) => d.miembros.filter((m) => m.idEntrenador === u.idUsuarioSistema).length, html: (u) => (u.rol === 'Entrenador' ? String(d.miembros.filter((m) => m.idEntrenador === u.idUsuarioSistema && m.estado === 'Activo').length) : '—') },
        { titulo: 'Estado', valor: (u) => u.estado, html: (u) => IC.etiqueta(u.estado, u.estado === 'Activo' ? 'verde' : 'gris') + (u.idUsuarioSistema === s.idUsuarioSistema ? ' ' + IC.etiqueta('Usted', 'azul') : '') },
        { titulo: 'Acción', html: (u) => '<button type="button" class="boton-chico boton-secundario" data-editar="' + u.idUsuarioSistema + '">Editar</button>' }
      ],
      alDibujar: (cont) => cont.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formUsuario(ix.usuario.get(Number(b.dataset.editar)))))
    });
    document.getElementById('btnNuevo').addEventListener('click', () => formUsuario(null));
  }


  const PERMISOS_ROL = {
    Encargado: 'Encargado — acceso a todos los módulos.',
    Recepcion: 'Recepción — miembros, pagos, asistencias y alertas.',
    Entrenador: 'Entrenador — sus miembros, rutinas e historial de asistencia.'
  };
  const PERMISOS_TODOS = 'Encargado — todos los módulos. Recepción — miembros, pagos, asistencias y alertas. Entrenador — sus miembros, rutinas e historial de asistencia.';

  function formUsuario(u) {
    const nuevo = !u;
    const v = IC.modal({
      titulo: nuevo ? 'Nuevo usuario del sistema' : 'Editar usuario: ' + u.usuario,
      html: '<form class="formulario" novalidate autocomplete="off">' +
        '<div class="campo ancho-completo"><label for="uNombre">Nombre completo</label><input id="uNombre" name="nombre" required minlength="3" maxlength="100" value="' + esc(u ? u.nombre : '') + '"></div>' +
        '<div class="campo"><label for="uUsuario">Usuario</label><input id="uUsuario" name="usuario" required maxlength="50" pattern="[A-Za-z0-9._\\-]{3,50}" autocapitalize="none" value="' + esc(u ? u.usuario : '') + '"><span class="ayuda">3 a 50 caracteres: letras, números, punto, guion o guion bajo (sin espacios).</span></div>' +
        '<div class="campo"><label for="uRol">Rol</label><select id="uRol" name="rol" required>' + IC.opciones(N.CATALOGOS.roles.map((r) => ({ valor: r, texto: IC.NOMBRE_ROL[r] })), u ? u.rol : '', 'Seleccione un rol') + '</select></div>' +
        '<div class="campo"><label for="uPass">Contraseña' + (nuevo ? '' : ' <span class="opcional">(dejar vacío para conservar)</span>') + '</label><input id="uPass" name="contrasena" type="password" minlength="6" maxlength="72" autocomplete="new-password"' + (nuevo ? ' required' : '') + '><span class="ayuda">Mínimo 6 caracteres.</span></div>' +
        '<div class="campo"><label for="uConfirmar">Confirmar contraseña</label><input id="uConfirmar" name="confirmar" type="password" maxlength="72" autocomplete="new-password"' + (nuevo ? ' required' : '') + '><span class="ayuda" id="uConfirmarMsg">Escríbala de nuevo.</span></div>' +
        '<div class="campo"><label for="uEstado">Estado</label><select id="uEstado" name="estado" required>' + IC.opciones(['Activo', 'Inactivo'], u ? u.estado : 'Activo') + '</select></div>' +
        '<div class="caja-info ancho-completo"><strong>Permisos:</strong> ' + esc(u && PERMISOS_ROL[u.rol] ? PERMISOS_ROL[u.rol] : PERMISOS_TODOS) + '</div>' +
        '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">' + (nuevo ? 'Crear usuario' : 'Guardar cambios') + '</button></div></form>'
    });

    const form = v.el.querySelector('form');

    
    const pass = form.querySelector('#uPass');
    const conf = form.querySelector('#uConfirmar');
    const msg = form.querySelector('#uConfirmarMsg');
    function revisarCoincidencia() {
      const coincide = pass.value === conf.value;
      if (conf.value === '') {
        msg.textContent = 'Escríbala de nuevo.';
        msg.style.color = '';
      } else if (!coincide) {
        msg.textContent = 'Las contraseñas no coinciden.';
        msg.style.color = '#c0392b';
      } else {
        msg.textContent = 'Las contraseñas coinciden ✓';
        msg.style.color = '#27ae60';
      }
      conf.setCustomValidity(coincide ? '' : 'Las contraseñas no coinciden.');
    }
    pass.addEventListener('input', revisarCoincidencia);
    conf.addEventListener('input', revisarCoincidencia);

   
    const selRol = form.querySelector('#uRol');
    const cajaPermisos = form.querySelector('.caja-info');
    selRol.addEventListener('change', () => {
      cajaPermisos.innerHTML = '<strong>Permisos:</strong> ' + esc(PERMISOS_ROL[selRol.value] || PERMISOS_TODOS);
    });

    IC.enviarForm(form, async (datos) => {
      if (datos.contrasena !== datos.confirmar) {
        IC.error(new Error('Las contraseñas no coinciden.'));
        return;
      }
      delete datos.confirmar; // el backend no necesita la confirmación
      if (u) datos.idUsuarioSistema = u.idUsuarioSistema;
      const r = await Api.ejecutar('guardarUsuario', datos);
      v.cerrar(); IC.aviso(r.mensaje); await recargar(); dibujar();
    });
  }

  function planes() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="panel-cabecera"><div><h2>Tipos de membresía</h2><p class="subtitulo">Catálogo de planes. Un plan inactivo deja de ofrecerse, pero las membresías contratadas conservan su vigencia y precio.</p></div>' +
      '<button type="button" id="btnNuevo">+ Nuevo plan</button></div><div id="tabla"></div>';
    IC.tabla({
      contenedor: '#tabla', filas: d.tipos,
      columnas: [
        { titulo: 'Plan', valor: (t) => t.nombre },
        { titulo: 'Duración', clase: 'numero', orden: (t) => t.duracionDias, html: (t) => t.duracionDias + ' días' },
        { titulo: 'Precio', clase: 'numero', orden: (t) => Number(t.precio), html: (t) => IC.dinero(t.precio) },
        { titulo: 'Descripción', valor: (t) => t.descripcion || '' },
        { titulo: 'Vigentes', clase: 'numero', orden: (t) => d.membresias.filter((m) => m.idTipoMembresia === t.idTipoMembresia && m.estado === 'Vigente').length, html: (t) => String(d.membresias.filter((m) => m.idTipoMembresia === t.idTipoMembresia && m.estado === 'Vigente').length) },
        { titulo: 'Estado', valor: (t) => t.estado, html: (t) => IC.etiqueta(t.estado, t.estado === 'Activo' ? 'verde' : 'gris') },
        { titulo: 'Acción', html: (t) => '<button type="button" class="boton-chico boton-secundario" data-editar="' + t.idTipoMembresia + '">Editar</button>' }
      ],
      alDibujar: (cont) => cont.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formPlan(ix.tipo.get(Number(b.dataset.editar)))))
    });
    document.getElementById('btnNuevo').addEventListener('click', () => formPlan(null));
  }

  function formPlan(t) {
    const v = IC.modal({
      titulo: t ? 'Editar plan: ' + t.nombre : 'Nuevo tipo de membresía', tamano: '',
      html: '<form class="formulario" novalidate>' +
        '<div class="campo"><label for="tNombre">Nombre del plan</label><input id="tNombre" name="nombre" required maxlength="50" value="' + esc(t ? t.nombre : '') + '"></div>' +
        '<div class="campo"><label for="tEstado">Estado</label><select id="tEstado" name="estado">' + IC.opciones(['Activo', 'Inactivo'], t ? t.estado : 'Activo') + '</select></div>' +
        '<div class="campo"><label for="tDur">Duración (días)</label><input id="tDur" name="duracionDias" type="number" min="1" max="3650" step="1" required value="' + esc(t ? t.duracionDias : 30) + '"></div>' +
        '<div class="campo"><label for="tPrecio">Precio (MXN)</label><input id="tPrecio" name="precio" type="number" min="0" step="0.01" required value="' + esc(t ? Number(t.precio).toFixed(2) : '') + '"></div>' +
        '<div class="campo ancho-completo"><label for="tDesc">Descripción <span class="opcional">(opcional)</span></label><input id="tDesc" name="descripcion" maxlength="255" value="' + esc(t && t.descripcion ? t.descripcion : '') + '"></div>' +
        '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">Guardar plan</button></div></form>'
    });
    IC.enviarForm(v.el.querySelector('form'), async (datos) => {
      if (t) datos.idTipoMembresia = t.idTipoMembresia;
      const r = await Api.ejecutar('guardarTipoMembresia', datos);
      v.cerrar(); IC.aviso(r.mensaje); await recargar(); dibujar();
    });
  }

  function respaldo() {
    const c = document.getElementById('contenidoPestana');
    const local = Api.modo === 'local';
    let tamano = '';
    if (local) { const raw = localStorage.getItem('ironcore_bd_v1') || ''; tamano = (raw.length / 1024 / 1024).toFixed(2) + ' MB de ~5 MB disponibles en el navegador'; }
    c.innerHTML = '<h2 style="margin-top:0">Respaldo de información (RNF-07)</h2>' +
      '<p class="subtitulo">Genere copias periódicas para no perder los registros de asistencia, pagos y rutinas, de los que depende el módulo de alertas.</p>' +
      '<div class="caja-info" style="margin:16px 0"><strong>Modo de almacenamiento:</strong> ' + (local
        ? 'Demostración — los datos se guardan en este navegador (' + esc(tamano) + '). Si se borran los datos del navegador se pierde la información: descargue respaldos con frecuencia.'
        : 'Servidor — los datos se guardan en MySQL. El respaldo oficial se genera en el servidor con <code>mysqldump</code> (ver backend/README.md).') + '</div>' +
      '<div class="rejilla-2"><div class="panel" style="box-shadow:none;border:1px solid var(--gris-borde)"><h3 style="margin-top:0">Descargar respaldo</h3><p class="texto-tenue">Archivo JSON con todas las tablas: miembros, membresías, pagos, asistencias, rutinas, alertas y seguimientos.</p><button type="button" id="btnDescargar">Descargar respaldo</button></div>' +
      (local ? '<div class="panel" style="box-shadow:none;border:1px solid var(--gris-borde)"><h3 style="margin-top:0">Restaurar respaldo</h3><p class="texto-tenue">Reemplaza toda la información actual por la del archivo. Se cerrará la sesión.</p>' +
        '<label class="boton boton-secundario" for="archivo" style="cursor:pointer">Seleccionar archivo…</label><input type="file" id="archivo" accept="application/json,.json" class="sr-only"></div>' : '') + '</div>' +
      (local ? '<div class="panel" style="box-shadow:none;border:1px solid #f3c4c4;margin-top:20px"><h3 style="margin-top:0">Reiniciar datos de demostración</h3><p class="texto-tenue">Borra todo lo capturado en este navegador y vuelve a generar los 180 miembros de ejemplo.</p><button type="button" class="boton-peligro" id="btnReiniciar">Reiniciar datos</button></div>' : '');

    document.getElementById('btnDescargar').addEventListener('click', async () => {
      try {
        const r = await Api.ejecutar('exportarRespaldo', {});
        IC.descargar('respaldo_ironcore_' + N.fechaISO() + '.json', JSON.stringify(r), 'application/json');
        IC.aviso('Respaldo descargado.');
      } catch (e) { IC.error(e); }
    });
    if (!local) return;
    document.getElementById('archivo').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const json = JSON.parse(await f.text());
        const ok = await IC.confirmar('Se reemplazará toda la información por la del respaldo del ' + (json.fecha || 'archivo seleccionado') + '. ¿Continuar?', { titulo: 'Restaurar respaldo', aceptar: 'Restaurar', peligro: true });
        if (!ok) { e.target.value = ''; return; }
        await Api.restaurarRespaldo(json);
        alertaYSalir('Respaldo restaurado. Inicie sesión nuevamente.');
      } catch (err) { e.target.value = ''; IC.error(err.name === 'SyntaxError' ? new Error('El archivo no es un JSON válido.') : err); }
    });
    document.getElementById('btnReiniciar').addEventListener('click', async () => {
      const ok = await IC.confirmar('Se borrará toda la información capturada en este navegador y se generarán de nuevo los datos de demostración. Esta acción no se puede deshacer.', { titulo: 'Reiniciar datos', aceptar: 'Sí, reiniciar', peligro: true });
      if (!ok) return;
      Api.reiniciarDemo();
      alertaYSalir('Datos reiniciados. Inicie sesión nuevamente.');
    });
  }

  function alertaYSalir(msg) { IC.aviso(msg); setTimeout(() => { location.href = 'index.html'; }, 1200); }

  
  try { await recargar(); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
})();
