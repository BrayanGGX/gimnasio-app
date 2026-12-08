/* IRON CORE - Inicio de sesión */
(function () {
  'use strict';
  const form = document.getElementById('formLogin');
  const destino = () => 'dashboard.html';

  const actual = Api.sesion();
  if (actual) { location.replace(destino(actual.rol)); return; }

  if (Api.modo === 'local') {
    const caja = document.getElementById('credencialesDemo');
    caja.hidden = false;
    caja.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      form.usuario.value = b.dataset.u;
      form.contrasena.value = b.dataset.p;
      form.requestSubmit();
    }));
  }

  const ver = document.getElementById('verContrasena');
  ver.addEventListener('click', () => {
    const mostrar = form.contrasena.type === 'password';
    form.contrasena.type = mostrar ? 'text' : 'password';
    ver.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    ver.setAttribute('aria-pressed', mostrar);
    ver.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    IC.mensajeForm(form, null);
    const boton = form.querySelector('[type=submit]');
    boton.disabled = true;
    boton.textContent = 'Verificando…';
    try {
      const s = await Api.login(form.usuario.value, form.contrasena.value);
      location.href = destino(s.rol);
    } catch (err) {
      IC.mensajeForm(form, err.message);
      form.contrasena.value = '';
      form.contrasena.focus();
      boton.disabled = false;
      boton.textContent = 'Ingresar';
    }
  });
})();
