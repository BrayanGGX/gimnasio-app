/* =====================================================================
   IRON CORE - Funciones comunes de la interfaz
   Menú lateral por rol, ventanas modales, avisos, tablas con orden y
   paginación, formatos de fecha/dinero y ficha de detalle del miembro.
   ===================================================================== */
(function () {
  'use strict';
  const N = window.Nucleo;

  const MENU = [
    { clave: 'dashboard', archivo: 'dashboard.html', texto: 'Panel principal', icono: '📊' },
    { clave: 'miembros', archivo: 'miembros.html', texto: 'Miembros', icono: '👥' },
    { clave: 'pagos', archivo: 'pagos.html', texto: 'Membresías y pagos', icono: '💳' },
    { clave: 'asistencias', archivo: 'asistencias.html', texto: 'Asistencias', icono: '✅' },
    { clave: 'rutinas', archivo: 'rutinas.html', texto: 'Rutinas', icono: '🏋️' },
    { clave: 'alertas', archivo: 'alertas.html', texto: 'Alertas', icono: '⚠️' },
    { clave: 'reportes', archivo: 'reportes.html', texto: 'Reportes', icono: '📄' },
    { clave: 'administracion', archivo: 'administracion.html', texto: 'Administración', icono: '⚙️' }
  ];
  const NOMBRE_ROL = { Encargado: 'Encargado', Recepcion: 'Recepción', Entrenador: 'Entrenador' };

  /* ---------------- Formatos ---------------- */
  const esc = (v) => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fecha(iso) { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-'); return d + '/' + m + '/' + y; }
  function fechaLarga(iso) { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-'); return Number(d) + ' ' + MESES[Number(m) - 1] + ' ' + y; }
  function fechaHora(iso) { if (!iso) return '—'; return fecha(iso) + ' ' + String(iso).slice(11, 16); }
  const fmtDinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
  const dinero = (n) => fmtDinero.format(Number(n) || 0);
  const numero = (n, dec) => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  function hace(iso) {
    if (!iso) return 'Sin asistencias';
    const d = N.diasEntre(String(iso).slice(0, 10), N.fechaISO());
    if (d <= 0) return 'Hoy';
    if (d === 1) return 'Ayer';
    return 'Hace ' + d + ' días';
  }
  const etiqueta = (texto, color) => '<span class="etiqueta ' + color + '">' + esc(texto) + '</span>';
  const COLOR_PRIORIDAD = { Alta: 'roja', Media: 'amarilla', Baja: 'verde' };
  const TEXTO_PRIORIDAD = { Alta: 'Riesgo alto', Media: 'Riesgo medio', Baja: 'Riesgo bajo' };
  const etiquetaPrioridad = (p) => etiqueta(TEXTO_PRIORIDAD[p] || p, COLOR_PRIORIDAD[p] || 'gris');
  const COLOR_ESTADO_MIEMBRO = { Activo: 'verde', Inactivo: 'gris', Baja: 'roja' };
  const etiquetaEstadoMiembro = (e) => etiqueta(e, COLOR_ESTADO_MIEMBRO[e] || 'gris');

  /* ---------------- Índices sobre los datos ---------------- */
  function indexar(d) {
    const hoy = N.fechaISO();
    const porId = (arr, pk) => new Map(arr.map((x) => [x[pk], x]));
    const ix = {
      hoy,
      miembro: porId(d.miembros, 'idMiembro'),
      tipo: porId(d.tipos, 'idTipoMembresia'),
      usuario: porId(d.usuarios, 'idUsuarioSistema'),
      membresia: porId(d.membresias, 'idMembresia'),
      rutina: porId(d.rutinas, 'idRutina'),
      alerta: porId(d.alertas, 'idAlerta'),
      membresiasDe: new Map(), asistenciasDe: new Map(), pagosDe: new Map(), alertaActiva: new Map(),
      seguimientosDe: new Map(), detallesDe: new Map()
    };
    const push = (mapa, k, v) => { if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(v); };
    d.membresias.forEach((m) => push(ix.membresiasDe, m.idMiembro, m));
    d.asistencias.forEach((a) => push(ix.asistenciasDe, a.idMiembro, a));
    d.pagos.forEach((p) => { const m = ix.membresia.get(p.idMembresia); if (m) push(ix.pagosDe, m.idMiembro, p); });
    d.alertas.forEach((a) => { if (a.estado === 'Activa') ix.alertaActiva.set(a.idMiembro, a); });
    d.seguimientos.forEach((s) => push(ix.seguimientosDe, s.idAlerta, s));
    d.detalles.forEach((x) => push(ix.detallesDe, x.idRutina, x));
    ix.asistenciasDe.forEach((arr) => arr.sort((a, b) => (a.fecha + a.horaEntrada < b.fecha + b.horaEntrada ? 1 : -1)));
    ix.membresiasDe.forEach((arr) => arr.sort((a, b) => (a.fechaVencimiento < b.fechaVencimiento ? 1 : -1)));

    ix.nombreMiembro = (id) => (ix.miembro.get(id) || {}).nombre || ('Miembro #' + id);
    ix.nombreUsuario = (id) => (ix.usuario.get(id) || {}).nombre || '—';
    ix.ultimaAsistencia = (id) => { const a = ix.asistenciasDe.get(id); return a && a.length ? a[0].fecha : null; };
    ix.membresiaActual = (id) => {
      const arr = ix.membresiasDe.get(id) || [];
      return arr.find((m) => m.estado === 'Vigente') || arr[0] || null;
    };
    /* Estado de la membresía para mostrar: Al corriente / Por vencer / Vencida / Cancelada */
    ix.estadoMembresia = (id) => {
      const m = ix.membresiaActual(id);
      if (!m) return { texto: 'Sin membresía', color: 'gris', orden: 4, membresia: null, dias: null };
      const dias = N.diasEntre(hoy, m.fechaVencimiento);
      if (m.estado === 'Cancelada') return { texto: 'Cancelada', color: 'gris', orden: 3, membresia: m, dias };
      if (m.estado === 'Vencida' || dias < 0) return { texto: 'Vencida', color: 'roja', orden: 0, membresia: m, dias };
      if (dias <= N.MOTOR.diasPorVencer) return { texto: dias === 0 ? 'Vence hoy' : 'Vence en ' + dias + ' d', color: 'amarilla', orden: 1, membresia: m, dias };
      return { texto: 'Al corriente', color: 'verde', orden: 2, membresia: m, dias };
    };
    ix.frecuencia = (id) => {
      const m = ix.miembro.get(id);
      return N.calcularFrecuencia((ix.asistenciasDe.get(id) || []).map((a) => a.fecha), m ? m.fechaRegistro : null, hoy);
    };
    ix.entrenadores = d.usuarios.filter((u) => u.rol === 'Entrenador');
    return ix;
  }

  /* ---------------- Avisos flotantes ---------------- */
  function contenedorAvisos() {
    let c = document.querySelector('.avisos');
    if (!c) { c = document.createElement('div'); c.className = 'avisos'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite'); document.body.appendChild(c); }
    return c;
  }
  function aviso(mensaje, tipo) {
    const el = document.createElement('div');
    el.className = 'aviso-flotante' + (tipo === 'error' ? ' error' : '');
    el.textContent = mensaje;
    contenedorAvisos().appendChild(el);
    setTimeout(() => el.remove(), tipo === 'error' ? 7000 : 4500);
  }
  function error(e) { console.error(e); aviso(e && e.message ? e.message : 'Ocurrió un error inesperado.', 'error'); }

  /* ---------------- Ventanas modales ---------------- */
  function modal(opciones) {
    const previo = document.activeElement;
    const fondo = document.createElement('div');
    fondo.className = 'modal-fondo';
    fondo.innerHTML = '<div class="modal ' + (opciones.tamano || '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">' +
      '<div class="modal-cabecera"><h2 id="modal-titulo">' + esc(opciones.titulo) + '</h2>' +
      '<button type="button" class="modal-cerrar" aria-label="Cerrar">×</button></div>' +
      '<div class="modal-cuerpo">' + (opciones.html || '') + '</div></div>';
    document.body.appendChild(fondo);
    document.body.style.overflow = 'hidden';
    const cerrar = () => {
      fondo.remove();
      if (!document.querySelector('.modal-fondo')) document.body.style.overflow = '';
      document.removeEventListener('keydown', teclado);
      if (previo && previo.focus) previo.focus();
      if (opciones.alCerrar) opciones.alCerrar();
    };
    const teclado = (e) => {
      if (e.key === 'Escape' && fondo === [...document.querySelectorAll('.modal-fondo')].pop()) cerrar();
      if (e.key === 'Tab') {                       // mantiene el foco dentro de la ventana
        const f = [...fondo.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', teclado);
    fondo.querySelector('.modal-cerrar').addEventListener('click', cerrar);
    fondo.addEventListener('mousedown', (e) => { if (e.target === fondo) cerrar(); });
    fondo.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
    setTimeout(() => { const p = fondo.querySelector('[autofocus], input:not([type=hidden]), select, textarea, button:not(.modal-cerrar)'); (p || fondo.querySelector('.modal-cerrar')).focus(); }, 30);
    return { el: fondo.querySelector('.modal-cuerpo'), cerrar };
  }

  function confirmar(mensaje, opciones) {
    opciones = opciones || {};
    return new Promise((resolver) => {
      let respuesta = false;
      const m = modal({
        titulo: opciones.titulo || 'Confirmar', tamano: 'chico',
        html: '<p style="margin-top:0">' + esc(mensaje) + '</p><div class="acciones-form">' +
          '<button type="button" class="boton-claro" data-cerrar>Cancelar</button>' +
          '<button type="button" class="' + (opciones.peligro ? 'boton-peligro' : '') + '" id="btn-confirmar">' + esc(opciones.aceptar || 'Aceptar') + '</button></div>',
        alCerrar: () => resolver(respuesta)
      });
      m.el.querySelector('#btn-confirmar').addEventListener('click', () => { respuesta = true; m.cerrar(); });
    });
  }

  /* ---------------- Formularios ---------------- */
  function leerForm(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; });
    return o;
  }
  function mensajeForm(form, texto, tipo) {
    let caja = form.querySelector('.mensaje-form');
    if (!texto) { if (caja) caja.remove(); return; }
    if (!caja) { caja = document.createElement('div'); caja.setAttribute('role', 'alert'); form.prepend(caja); }
    caja.className = 'mensaje-form ' + (tipo || 'error');
    caja.textContent = texto;
  }
  /* Envía un formulario con validación del navegador + reglas del núcleo */
  function enviarForm(form, accion) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
      if (!form.checkValidity()) {
        const inv = form.querySelector(':invalid');
        if (inv) { inv.setAttribute('aria-invalid', 'true'); inv.focus(); }
        mensajeForm(form, 'Revise los campos marcados: ' + (inv && inv.validationMessage ? inv.validationMessage : 'faltan datos obligatorios.'));
        return;
      }
      const boton = form.querySelector('[type=submit]');
      if (boton) boton.disabled = true;
      mensajeForm(form, null);
      try { await accion(leerForm(form)); }
      catch (err) { if (err.name !== 'ErrorNegocio') console.error(err); mensajeForm(form, err.message || 'No se pudo guardar.'); }
      finally { if (boton) boton.disabled = false; }
    });
  }
  const opciones = (lista, valor, vacio) => (vacio ? '<option value="">' + esc(vacio) + '</option>' : '') +
    lista.map((o) => { const v = typeof o === 'object' ? o.valor : o; const t = typeof o === 'object' ? o.texto : o; return '<option value="' + esc(v) + '"' + (String(v) === String(valor) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');

  /* ---------------- Buscador de miembros (campo con sugerencias) ----------------
     Devuelve el HTML; después llamar a activarSelectorMiembro(form, miembros, alCambiar). */
  let contadorSel = 0;
  function selectorMiembro(etiquetaTxt, idInicial, miembros) {
    const n = ++contadorSel;
    const ini = idInicial ? miembros.find((m) => m.idMiembro === Number(idInicial)) : null;
    return '<div class="campo"><label for="selM' + n + '">' + esc(etiquetaTxt) + '</label>' +
      '<input id="selM' + n + '" class="selector-miembro" list="listaM' + n + '" autocomplete="off" required placeholder="Escriba nombre o ID…" value="' + (ini ? esc(ini.nombre + ' · ID ' + ini.idMiembro) : '') + '">' +
      '<datalist id="listaM' + n + '">' + miembros.map((m) => '<option value="' + esc(m.nombre + ' · ID ' + m.idMiembro) + '"></option>').join('') + '</datalist>' +
      '<input type="hidden" name="idMiembro" value="' + (ini ? ini.idMiembro : '') + '"></div>';
  }
  function activarSelectorMiembro(form, miembros, alCambiar) {
    const vis = form.querySelector('.selector-miembro');
    const oculto = form.querySelector('input[name=idMiembro]');
    const resolver = () => {
      const txt = vis.value.trim();
      let m = null;
      const id = (txt.match(/ID (\d+)$/) || [])[1];
      if (id) m = miembros.find((x) => x.idMiembro === Number(id));
      if (!m && /^\d+$/.test(txt)) m = miembros.find((x) => x.idMiembro === Number(txt));
      if (!m && txt) { const q = N.normalizar(txt); const c = miembros.filter((x) => N.normalizar(x.nombre) === q); if (c.length === 1) m = c[0]; }
      oculto.value = m ? m.idMiembro : '';
      vis.setCustomValidity(txt && !m ? 'Seleccione un miembro de la lista.' : '');
      if (m && vis.value !== m.nombre + ' · ID ' + m.idMiembro) vis.value = m.nombre + ' · ID ' + m.idMiembro;
      if (alCambiar) alCambiar(m);
    };
    vis.addEventListener('change', resolver);
    vis.addEventListener('keydown', (e) => { if (e.key === 'Enter') resolver(); });
    vis.addEventListener('input', () => { if (/ID \d+$/.test(vis.value)) resolver(); else { oculto.value = ''; vis.setCustomValidity(vis.value ? 'Seleccione un miembro de la lista.' : ''); if (alCambiar) alCambiar(null); } });
    if (vis.value) resolver();
    return resolver;
  }

  /* ---------------- Tabla con orden y paginación ---------------- */
  function tabla(cfg) {
    const est = { filas: cfg.filas || [], pagina: 1, orden: (cfg.ordenInicial === undefined ? null : cfg.ordenInicial), desc: !!cfg.descInicial };
    const porPagina = cfg.porPagina || 15;
    const cont = typeof cfg.contenedor === 'string' ? document.querySelector(cfg.contenedor) : cfg.contenedor;
    function dibujar() {
      let filas = est.filas.slice();
      if (est.orden !== null) {
        const col = cfg.columnas[est.orden];
        const val = col.orden || col.valor || ((f) => f);
        filas.sort((a, b) => { const x = val(a), y = val(b); const r = x === y ? 0 : (x === null || x === undefined) ? 1 : (y === null || y === undefined) ? -1 : x < y ? -1 : 1; return est.desc ? -r : r; });
      }
      const total = filas.length;
      const paginas = Math.max(1, Math.ceil(total / porPagina));
      if (est.pagina > paginas) est.pagina = paginas;
      const vista = filas.slice((est.pagina - 1) * porPagina, est.pagina * porPagina);
      let h = '<div class="tabla-scroll"><table><thead><tr>';
      cfg.columnas.forEach((c, i) => {
        const ordenable = c.ordenable !== false && (c.valor || c.orden);
        const flecha = est.orden === i ? (est.desc ? ' ▼' : ' ▲') : '';
        h += '<th scope="col" class="' + (c.clase || '') + (ordenable ? ' ordenable' : '') + '"' + (ordenable ? ' data-col="' + i + '" tabindex="0" aria-sort="' + (est.orden === i ? (est.desc ? 'descending' : 'ascending') : 'none') + '"' : '') + '>' + esc(c.titulo) + flecha + '</th>';
      });
      h += '</tr></thead><tbody>';
      if (!vista.length) h += '<tr><td class="vacio" colspan="' + cfg.columnas.length + '">' + esc(cfg.vacio || 'Sin registros.') + '</td></tr>';
      vista.forEach((f) => {
        h += '<tr>' + cfg.columnas.map((c) => '<td class="' + (c.clase || '') + '">' + (c.html ? c.html(f) : esc(c.valor(f))) + '</td>').join('') + '</tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="pie-tabla"><span>' + numero(total) + ' registro' + (total === 1 ? '' : 's') + '</span>';
      if (paginas > 1) {
        h += '<div class="paginacion"><button type="button" class="boton-claro boton-chico" data-pag="-1"' + (est.pagina === 1 ? ' disabled' : '') + '>‹ Anterior</button>' +
          '<span>Página ' + est.pagina + ' de ' + paginas + '</span>' +
          '<button type="button" class="boton-claro boton-chico" data-pag="1"' + (est.pagina === paginas ? ' disabled' : '') + '>Siguiente ›</button></div>';
      }
      h += '</div>';
      cont.innerHTML = h;
      cont.querySelectorAll('th[data-col]').forEach((th) => {
        const ordenar = () => { const i = Number(th.dataset.col); if (est.orden === i) est.desc = !est.desc; else { est.orden = i; est.desc = false; } dibujar(); };
        th.addEventListener('click', ordenar);
        th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordenar(); } });
      });
      cont.querySelectorAll('[data-pag]').forEach((b) => b.addEventListener('click', () => { est.pagina += Number(b.dataset.pag); dibujar(); }));
      if (cfg.alDibujar) cfg.alDibujar(cont);
    }
    dibujar();
    return { actualizar(filas) { est.filas = filas; est.pagina = 1; dibujar(); }, redibujar: dibujar };
  }

  /* ---------------- Descargas ---------------- */
  function descargar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo || 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function csv(nombre, encabezados, filas) {
    const celda = (v) => { const s = String(v === null || v === undefined ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const contenido = '﻿' + [encabezados.map(celda).join(','), ...filas.map((f) => f.map(celda).join(','))].join('\r\n');
    descargar(nombre, contenido, 'text/csv;charset=utf-8');
  }

  /* ---------------- Página: sesión, permisos y menú ---------------- */
  async function iniciarPagina(clave, info) {
    const s = Api.sesion();
    if (!s) { location.replace('index.html'); throw new Error('Sin sesión'); }
    const permitidas = N.PAGINAS[s.rol] || [];
    if (!permitidas.includes(clave)) {
      location.replace((MENU.find((m) => permitidas.includes(m.clave)) || MENU[0]).archivo);
      throw new Error('Sin permiso');
    }
    const aside = document.getElementById('menu');
    aside.innerHTML = '<div class="marca"><strong>IRON <span>CORE</span></strong></div><nav aria-label="Menú principal">' +
      MENU.filter((m) => permitidas.includes(m.clave)).map((m) =>
        '<a href="' + m.archivo + '"' + (m.clave === clave ? ' class="activo" aria-current="page"' : '') + '><span class="icono" aria-hidden="true">' + m.icono + '</span>' + esc(m.texto) + '</a>').join('') +
      '</nav><div class="usuario-menu"><strong>' + esc(s.nombre) + '</strong>' + esc(NOMBRE_ROL[s.rol]) +
      '<br><span class="modo" title="' + (Api.modo === 'api' ? 'Datos en servidor MySQL' : 'Datos guardados en este navegador') + '">' + (Api.modo === 'api' ? '● Conectado al servidor' : '● Modo demostración') + '</span>' +
      '<button type="button" class="btn-salir" id="btn-salir">Cerrar sesión</button></div>';
    aside.querySelector('#btn-salir').addEventListener('click', () => { Api.cerrarSesion(); location.href = 'index.html'; });

    const boton = document.createElement('button');
    boton.type = 'button'; boton.className = 'boton-menu'; boton.setAttribute('aria-expanded', 'false'); boton.setAttribute('aria-controls', 'menu');
    boton.innerHTML = '☰ <strong>IRON <span style="color:var(--naranja)">CORE</span></strong>';
    boton.addEventListener('click', () => { const ab = aside.classList.toggle('abierto'); boton.setAttribute('aria-expanded', ab); });
    document.querySelector('.contenedor').prepend(boton);
    document.addEventListener('click', (e) => { if (aside.classList.contains('abierto') && !aside.contains(e.target) && e.target !== boton && !boton.contains(e.target)) { aside.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); } });

    const enc = document.getElementById('encabezado');
    if (enc) {
      enc.className = 'encabezado';
      enc.innerHTML = '<div><h1>' + esc(info.titulo) + '</h1><p>' + esc(info.subtitulo || '') + '</p></div>' +
        '<div class="chip-usuario">' + esc(s.nombre) + '<small>' + esc(NOMBRE_ROL[s.rol]) + ' · ' + esc(fechaLarga(N.fechaISO())) + '</small></div>';
    }
    document.title = 'IRON CORE - ' + info.titulo;
    return s;
  }

  /* Carga los datos mostrando un indicador; ejecuta el motor de alertas 1 vez al día */
  async function cargar(conMotor) {
    if (conMotor) {
      try { const r = await Api.mantenimientoDiario(); if (r && r.nuevas) aviso('Motor de alertas: ' + r.nuevas + ' alerta(s) nueva(s) generada(s).'); }
      catch (e) { console.warn('Motor de alertas', e); }
    }
    return Api.datos();
  }

  /* ---------------- Ficha de detalle del miembro ---------------- */
  function fichaMiembro(idMiembro, d, ix, acciones) {
    const m = ix.miembro.get(idMiembro);
    if (!m) return aviso('Miembro no encontrado.', 'error');
    const em = ix.estadoMembresia(idMiembro);
    const fr = ix.frecuencia(idMiembro);
    const asist = ix.asistenciasDe.get(idMiembro) || [];
    const pagos = (ix.pagosDe.get(idMiembro) || []).slice().sort((a, b) => (a.fechaPago < b.fechaPago ? 1 : -1));
    const rutinas = d.rutinas.filter((r) => r.idMiembro === idMiembro).sort((a, b) => (a.fechaAsignacion < b.fechaAsignacion ? 1 : -1));
    const alertas = d.alertas.filter((a) => a.idMiembro === idMiembro).sort((a, b) => (a.fechaGeneracion < b.fechaGeneracion ? 1 : -1));
    const tipo = em.membresia ? ix.tipo.get(em.membresia.idTipoMembresia) : null;
    const activa = ix.alertaActiva.get(idMiembro);

    let h = '<div class="ficha">' +
      '<div><small>ID</small>' + String(m.idMiembro).padStart(3, '0') + '</div>' +
      '<div><small>Estado</small>' + etiquetaEstadoMiembro(m.estado) + (activa ? ' ' + etiquetaPrioridad(activa.prioridad) : '') + '</div>' +
      '<div><small>Teléfono</small><a href="tel:' + esc(m.telefono) + '">' + esc(m.telefono) + '</a> · <a href="https://wa.me/52' + esc(m.telefono.replace(/^\+?52/, '')) + '" target="_blank" rel="noopener">WhatsApp</a></div>' +
      '<div><small>Correo</small>' + (m.correo ? '<a href="mailto:' + esc(m.correo) + '">' + esc(m.correo) + '</a>' : '—') + '</div>' +
      '<div><small>Entrenador</small>' + esc(m.idEntrenador ? ix.nombreUsuario(m.idEntrenador) : 'Sin asignar') + '</div>' +
      '<div><small>Registro</small>' + fecha(m.fechaRegistro) + '</div>' +
      '<div><small>Membresía</small>' + (tipo ? esc(tipo.nombre) + ' ' : '') + etiqueta(em.texto, em.color) + '</div>' +
      '<div><small>Vigencia</small>' + (em.membresia ? fecha(em.membresia.fechaInicio) + ' al ' + fecha(em.membresia.fechaVencimiento) : '—') + '</div>' +
      '<div><small>Última asistencia</small>' + hace(ix.ultimaAsistencia(idMiembro)) + '</div>' +
      '</div>';

    h += '<div class="caja-info"><strong>Frecuencia de visitas:</strong> ' +
      (fr.habitual === null ? 'historial insuficiente para calcular la frecuencia habitual' : 'habitual ' + numero(fr.habitual, 1) + ' visitas/semana') +
      ' · reciente (últimas ' + N.MOTOR.semanasRecientes + ' semanas) ' + numero(fr.actual, 1) + ' visitas/semana' +
      (fr.habitual !== null && fr.habitual >= N.MOTOR.frecuenciaMinima ? ' · variación ' + (fr.caida > 0 ? '−' + numero(fr.caida, 0) + '%' : 'sin caída') : '') + '</div>';

    // Mini calendario de las últimas 6 semanas
    const set = new Set(asist.map((a) => a.fecha));
    h += '<div class="seccion-detalle"><h3>Asistencia de las últimas 6 semanas</h3><div style="display:grid;grid-template-columns:repeat(21,1fr);gap:3px;max-width:520px" aria-label="Calendario de asistencia">';
    for (let i = 41; i >= 0; i--) {
      const f = N.sumarDias(ix.hoy, -i);
      h += '<div title="' + fecha(f) + (set.has(f) ? ' — asistió' : '') + '" style="aspect-ratio:1;border-radius:3px;background:' + (set.has(f) ? 'var(--naranja)' : '#e6e8eb') + '"></div>';
    }
    h += '</div><p class="texto-tenue">Cada cuadro es un día; en naranja los días con asistencia. Total histórico: ' + asist.length + ' visitas.</p></div>';

    if (pagos.length) {
      h += '<div class="seccion-detalle"><h3>Pagos</h3><div class="tabla-scroll"><table><thead><tr><th>Fecha</th><th>Plan</th><th>Vigencia</th><th class="numero">Monto</th><th>Método</th></tr></thead><tbody>' +
        pagos.slice(0, 8).map((p) => { const mm = ix.membresia.get(p.idMembresia) || {}; return '<tr><td>' + fechaHora(p.fechaPago) + '</td><td>' + esc((ix.tipo.get(mm.idTipoMembresia) || {}).nombre) + '</td><td>' + fecha(mm.fechaInicio) + ' – ' + fecha(mm.fechaVencimiento) + '</td><td class="numero">' + dinero(p.monto) + '</td><td>' + esc(p.metodoPago) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (pagos.length > 8 ? '<p class="texto-tenue">Mostrando los 8 pagos más recientes de ' + pagos.length + '.</p>' : '') + '</div>';
    }
    if (rutinas.length) {
      h += '<div class="seccion-detalle"><h3>Rutinas</h3>' + rutinas.map((r) => '<p style="margin:4px 0">' + etiqueta(r.estado, r.estado === 'Activa' ? 'verde' : 'gris') + ' <strong>' + esc(r.nombre) + '</strong> — ' + fecha(r.fechaAsignacion) + ' · ' + esc(ix.nombreUsuario(r.idEntrenador)) + ' · ' + (ix.detallesDe.get(r.idRutina) || []).length + ' ejercicios</p>').join('') + '</div>';
    }
    if (alertas.length) {
      h += '<div class="seccion-detalle"><h3>Alertas y seguimiento</h3>' + alertas.map((a) => {
        const segs = ix.seguimientosDe.get(a.idAlerta) || [];
        return '<div class="caja-info" style="margin-bottom:8px">' + etiquetaPrioridad(a.prioridad) + ' ' + etiqueta(a.estado, a.estado === 'Activa' ? 'azul' : 'gris') +
          ' <span class="texto-tenue">' + fechaHora(a.fechaGeneracion) + ' · de ' + numero(a.frecuenciaHabitual, 1) + ' a ' + numero(a.frecuenciaActual, 1) + ' visitas/sem (−' + numero(a.porcentajeCaida, 0) + '%)</span>' +
          segs.map((s) => '<div style="margin-top:6px;font-size:13px">• ' + fechaHora(s.fechaContacto) + ' — ' + esc(s.medioContacto) + ': ' + esc(s.resultado) + ' <span class="texto-tenue">(' + esc(ix.nombreUsuario(s.idUsuarioSistema)) + ')</span></div>').join('') + '</div>';
      }).join('') + '</div>';
    }
    if (acciones && acciones.length) {
      h += '<div class="acciones-form" style="margin-top:20px">' + acciones.map((a, i) => '<button type="button" class="' + (a.clase || '') + '" data-accion="' + i + '">' + esc(a.texto) + '</button>').join('') + '</div>';
    }
    const v = modal({ titulo: m.nombre, html: h, tamano: 'ancho' });
    (acciones || []).forEach((a, i) => v.el.querySelector('[data-accion="' + i + '"]').addEventListener('click', () => { v.cerrar(); a.accion(); }));
    return v;
  }

  window.IC = {
    MENU, NOMBRE_ROL, esc, fecha, fechaLarga, fechaHora, dinero, numero, hace, etiqueta, etiquetaPrioridad, etiquetaEstadoMiembro,
    indexar, aviso, error, modal, confirmar, leerForm, mensajeForm, enviarForm, opciones, tabla, descargar, csv,
    selectorMiembro, activarSelectorMiembro,
    iniciarPagina, cargar, fichaMiembro
  };
})();
