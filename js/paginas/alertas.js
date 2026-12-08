/* IRON CORE - Alertas de miembros en riesgo (RF-03, CU06, CU07) */
(async function () {
  'use strict';
  let s;
  try { s = await IC.iniciarPagina('alertas', { titulo: 'Alertas de miembros en riesgo', subtitulo: 'Monitoreo de asistencia y prevención de bajas' }); } catch (e) { return; }
  const N = Nucleo, esc = IC.esc;
  const vista = document.getElementById('vista');
  const params = new URLSearchParams(location.search);
  const ORDEN_P = { Alta: 0, Media: 1, Baja: 2 };
  let d, ix, pestana = 'activas';

  async function recargar(motor) { d = await IC.cargar(motor); ix = IC.indexar(d); }

  function dibujar() {
    const activas = d.alertas.filter((a) => a.estado === 'Activa');
    const mes = ix.hoy.slice(0, 7);
    vista.innerHTML = '<section class="estadisticas">' +
      '<div class="tarjeta"><h3>Miembros activos</h3><div class="valor">' + d.miembros.filter((m) => m.estado === 'Activo').length + '</div><span>Analizados por el motor</span></div>' +
      '<div class="tarjeta alerta"><h3>Miembros en riesgo</h3><div class="valor">' + activas.length + '</div><span>Requieren atención</span></div>' +
      '<div class="tarjeta aviso"><h3>Riesgo alto</h3><div class="valor">' + activas.filter((a) => a.prioridad === 'Alta').length + '</div><span>Atención prioritaria</span></div>' +
      '<div class="tarjeta ok"><h3>Seguimientos del mes</h3><div class="valor">' + d.seguimientos.filter((x) => x.fechaContacto.slice(0, 7) === mes).length + '</div><span>Contactos registrados</span></div></section>' +
      '<section class="panel"><div class="panel-cabecera"><div><h2>Miembros con disminución de asistencia</h2>' +
      '<p class="subtitulo">Comparación entre la frecuencia habitual (' + N.MOTOR.semanasReferencia + ' semanas previas) y la reciente (últimas ' + N.MOTOR.semanasRecientes + ' semanas). ' +
      'Se genera alerta con una caída de ' + N.MOTOR.umbralCaida + '% o más: baja < ' + N.MOTOR.umbralMedia + '%, media < ' + N.MOTOR.umbralAlta + '%, alta ≥ ' + N.MOTOR.umbralAlta + '%.</p></div>' +
      '<button type="button" class="boton-claro" id="btnRecalcular">↻ Recalcular alertas</button></div>' +
      '<div class="pestanas" role="tablist"><button type="button" role="tab" data-p="activas" aria-selected="' + (pestana === 'activas') + '">Alertas activas (' + activas.length + ')</button>' +
      '<button type="button" role="tab" data-p="historial" aria-selected="' + (pestana === 'historial') + '">Historial de seguimientos</button></div><div id="contenidoPestana"></div></section>';
    vista.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { pestana = b.dataset.p; dibujar(); }));
    document.getElementById('btnRecalcular').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try { const r = await Api.ejecutar('recalcularAlertas', {}); IC.aviso('Análisis completado: ' + r.nuevas + ' alerta(s) nueva(s), ' + r.vencidas + ' membresía(s) vencida(s) actualizadas.'); await recargar(false); dibujar(); }
      catch (err) { IC.error(err); e.target.disabled = false; }
    });
    if (pestana === 'activas') dibujarActivas(activas); else dibujarHistorial();
  }

  function dibujarActivas(activas) {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro…">' +
      '<label class="sr-only" for="fNivel">Nivel de riesgo</label><select id="fNivel">' + IC.opciones([{ valor: 'Alta', texto: 'Riesgo alto' }, { valor: 'Media', texto: 'Riesgo medio' }, { valor: 'Baja', texto: 'Riesgo bajo' }], '', 'Todos los niveles') + '</select></div><div id="tabla"></div>';
    const filtrar = () => {
      const q = N.normalizar(document.getElementById('fBuscar').value), n = document.getElementById('fNivel').value;
      return activas.filter((a) => (!n || a.prioridad === n) && (!q || N.normalizar(ix.nombreMiembro(a.idMiembro)).includes(q)))
        .sort((a, b) => ORDEN_P[a.prioridad] - ORDEN_P[b.prioridad] || b.porcentajeCaida - a.porcentajeCaida);
    };
    const t = IC.tabla({
      contenedor: '#tabla', filas: filtrar(), vacio: 'No hay miembros en riesgo con esos filtros.',
      columnas: [
        { titulo: 'Miembro', valor: (a) => ix.nombreMiembro(a.idMiembro) },
        { titulo: 'Habitual', clase: 'numero', orden: (a) => a.frecuenciaHabitual, html: (a) => IC.numero(a.frecuenciaHabitual, 1) + ' vis/sem' },
        { titulo: 'Reciente', clase: 'numero', orden: (a) => a.frecuenciaActual, html: (a) => IC.numero(a.frecuenciaActual, 1) + ' vis/sem' },
        { titulo: 'Disminución', clase: 'numero', orden: (a) => a.porcentajeCaida, html: (a) => '−' + IC.numero(a.porcentajeCaida, 0) + '%' },
        { titulo: 'Nivel de riesgo', orden: (a) => ORDEN_P[a.prioridad], html: (a) => IC.etiquetaPrioridad(a.prioridad) },
        { titulo: 'Última asistencia', orden: (a) => ix.ultimaAsistencia(a.idMiembro) || '', html: (a) => esc(IC.hace(ix.ultimaAsistencia(a.idMiembro))) },
        { titulo: 'Seguimiento', orden: (a) => (ix.seguimientosDe.get(a.idAlerta) || []).length, html: (a) => { const sg = ultimo(a); return sg ? '<span title="' + esc(sg.resultado) + '">' + esc(sg.resultado.split(' — ')[0]) + '</span><br><span class="texto-tenue">' + IC.fecha(sg.fechaContacto) + '</span>' : IC.etiqueta('Sin contactar', 'gris'); } },
        { titulo: 'Acción', html: (a) => '<div class="grupo-botones"><button type="button" class="boton-chico" data-seg="' + a.idAlerta + '">Dar seguimiento</button><button type="button" class="boton-chico boton-claro" data-ver="' + a.idMiembro + '">Ver</button></div>' }
      ],
      alDibujar: (cont) => {
        cont.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => seguimiento(ix.alerta.get(Number(b.dataset.seg)))));
        cont.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => IC.fichaMiembro(Number(b.dataset.ver), d, ix)));
      }
    });
    ['fBuscar', 'fNivel'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
  }

  const ultimo = (a) => (ix.seguimientosDe.get(a.idAlerta) || []).slice().sort((x, y) => (x.fechaContacto < y.fechaContacto ? 1 : -1))[0];

  function dibujarHistorial() {
    const c = document.getElementById('contenidoPestana');
    c.innerHTML = '<div class="filtros"><label class="sr-only" for="fBuscar">Buscar</label><input type="search" id="fBuscar" placeholder="Buscar miembro o resultado…">' +
      '<label class="sr-only" for="fMedio">Medio</label><select id="fMedio">' + IC.opciones(N.CATALOGOS.mediosContacto, '', 'Todos los medios') + '</select></div><div id="tabla"></div>';
    const base = d.seguimientos.map((x) => ({ x, a: ix.alerta.get(x.idAlerta) || {} }));
    const filtrar = () => {
      const q = N.normalizar(document.getElementById('fBuscar').value), m = document.getElementById('fMedio').value;
      return base.filter((r) => (!m || r.x.medioContacto === m) && (!q || N.normalizar(ix.nombreMiembro(r.a.idMiembro) + ' ' + r.x.resultado).includes(q)));
    };
    const t = IC.tabla({
      contenedor: '#tabla', ordenInicial: 0, descInicial: true, filas: filtrar(), vacio: 'Aún no hay seguimientos registrados.',
      columnas: [
        { titulo: 'Fecha de contacto', orden: (r) => r.x.fechaContacto, html: (r) => IC.fechaHora(r.x.fechaContacto) },
        { titulo: 'Miembro', valor: (r) => ix.nombreMiembro(r.a.idMiembro) },
        { titulo: 'Medio', valor: (r) => r.x.medioContacto },
        { titulo: 'Resultado', valor: (r) => r.x.resultado },
        { titulo: 'Registró', valor: (r) => ix.nombreUsuario(r.x.idUsuarioSistema) },
        { titulo: 'Alerta', valor: (r) => r.a.estado, html: (r) => IC.etiquetaPrioridad(r.a.prioridad) + ' ' + IC.etiqueta(r.a.estado, r.a.estado === 'Activa' ? 'azul' : 'gris') }
      ]
    });
    ['fBuscar', 'fMedio'].forEach((id) => document.getElementById(id).addEventListener('input', () => t.actualizar(filtrar())));
  }

  /* Registrar seguimiento (CU07) */
  function seguimiento(a) {
    if (!a) return;
    if (a.estado !== 'Activa') return IC.aviso('Esta alerta ya fue ' + a.estado.toLowerCase() + ' y no requiere seguimiento adicional.', 'error');
    const m = ix.miembro.get(a.idMiembro) || {};
    const previos = (ix.seguimientosDe.get(a.idAlerta) || []).slice().sort((x, y) => (x.fechaContacto < y.fechaContacto ? 1 : -1));
    const ahora = N.fechaISO() + 'T' + N.horaISO().slice(0, 5);
    const primerNombre = String(m.nombre || '').split(' ')[0];
    const msj = encodeURIComponent('Hola ' + primerNombre + ', te saludamos de IRON CORE. Notamos que hace unos días no vienes al gimnasio y queremos saber cómo estás. ¡Te esperamos!');
    const tel = String(m.telefono || '').replace(/^\+?52/, '');
    const h = '<div class="caja-info" style="margin-bottom:16px"><strong>' + esc(m.nombre) + '</strong> · ' + IC.etiquetaPrioridad(a.prioridad) +
      ' · de ' + IC.numero(a.frecuenciaHabitual, 1) + ' a ' + IC.numero(a.frecuenciaActual, 1) + ' visitas/semana (−' + IC.numero(a.porcentajeCaida, 0) + '%) · Última asistencia: ' + esc(IC.hace(ix.ultimaAsistencia(a.idMiembro))) +
      '<div class="grupo-botones" style="margin-top:10px"><a class="boton boton-chico boton-claro" href="tel:' + esc(m.telefono) + '">📞 Llamar ' + esc(m.telefono) + '</a>' +
      '<a class="boton boton-chico boton-claro" target="_blank" rel="noopener" href="https://wa.me/52' + esc(tel) + '?text=' + msj + '">💬 Abrir WhatsApp</a></div>' +
      (previos.length ? '<div style="margin-top:10px;font-size:13px"><strong>Contactos anteriores:</strong>' + previos.map((x) => '<div>• ' + IC.fechaHora(x.fechaContacto) + ' — ' + esc(x.medioContacto) + ': ' + esc(x.resultado) + '</div>').join('') + '</div>' : '') + '</div>' +
      '<form class="formulario" novalidate>' +
      '<div class="campo"><label for="sFecha">Fecha y hora de contacto</label><input type="datetime-local" id="sFecha" name="fechaContacto" required value="' + ahora + '" max="' + N.fechaISO() + 'T23:59"></div>' +
      '<div class="campo"><label for="sMedio">Medio de contacto</label><select id="sMedio" name="medioContacto" required>' + IC.opciones(N.CATALOGOS.mediosContacto, '', 'Seleccione una opción') + '</select></div>' +
      '<div class="campo"><label for="sRes">Resultado</label><select id="sRes" name="resultado" required>' + IC.opciones(N.CATALOGOS.resultadosContacto, '', 'Seleccione un resultado') + '</select></div>' +
      '<div class="campo"><label for="sAccion">Estado de la alerta</label><select id="sAccion" name="accion" required>' +
      IC.opciones([{ valor: 'Activa', texto: 'Mantener activa (dar más seguimiento)' }, { valor: 'Atendida', texto: 'Atendida (caso resuelto)' }, { valor: 'Descartada', texto: 'Descartada (no aplica)' }], 'Activa') + '</select></div>' +
      '<div class="campo ancho-completo"><label for="sObs">Observaciones <span class="opcional">(opcional)</span></label><textarea id="sObs" name="observaciones" maxlength="200" placeholder="Escriba las observaciones del seguimiento…"></textarea></div>' +
      '<div class="acciones-form"><button type="button" class="boton-claro" data-cerrar>Cancelar</button><button type="submit">Guardar seguimiento</button></div></form>';
    const v = IC.modal({ titulo: 'Registro de seguimiento', html: h, tamano: 'ancho' });
    const form = v.el.querySelector('form');
    form.querySelector('#sRes').addEventListener('change', (e) => {
      const r = e.target.value, acc = form.querySelector('#sAccion');
      if (r === 'Volverá a asistir' || r === 'Renovará su membresía') acc.value = 'Atendida';
      else if (r === 'Canceló su membresía') acc.value = 'Descartada';
      else acc.value = 'Activa';
    });
    IC.enviarForm(form, async (datos) => {
      const r = await Api.ejecutar('registrarSeguimiento', Object.assign({ idAlerta: a.idAlerta }, datos));
      v.cerrar(); IC.aviso(r.mensaje);
      if (params.get('alerta')) history.replaceState(null, '', 'alertas.html');
      await recargar(false); dibujar();
    });
  }

  /* Carga inicial */
  try { await recargar(true); dibujar(); }
  catch (e) { IC.error(e); vista.innerHTML = '<div class="panel">No se pudo cargar la información. ' + esc(e.message) + '</div>'; return; }
  if (params.get('alerta')) { const a = ix.alerta.get(Number(params.get('alerta'))); if (a) seguimiento(a); }
})();
