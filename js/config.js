/* =====================================================================
   IRON CORE - Configuración
   ---------------------------------------------------------------------
   MODO:
     'local' -> Los datos se guardan en el navegador (localStorage).
                Funciona directo en GitHub Pages, sin servidor.
     'api'   -> Los datos se guardan en MySQL a través del backend
                Node.js + Express (carpeta /backend).
   API_URL:   Dirección pública del backend cuando MODO = 'api'.
              Ejemplo: 'https://ironcore-api.onrender.com'
   ===================================================================== */
window.IRONCORE_CONFIG = {
  MODO: 'local',
  API_URL: 'http://localhost:3000'
};
