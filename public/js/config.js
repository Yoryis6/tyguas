/* =====================================================================
   TYGUAS del Páramo — configuración común de Supabase
   La usan la inscripción (inscripcion.js) y el panel de líderes (panel.js).
   Solo va la clave PÚBLICA («publishable»), hecha para el navegador: sola no
   permite leer nada, porque la base protege cada tabla con RLS. La clave
   secreta (sb_secret_… o service_role) NUNCA va aquí ni en ningún archivo.
   Si se cambia el proyecto, actualizar también connect-src en _headers.
   ===================================================================== */
window.TYGUAS_CONFIG = Object.freeze({
  supabaseUrl: "https://qicekejixastaehvffev.supabase.co",
  supabaseClavePublica: "sb_publishable_w1NSIALzoWSyeLiHhnjE5A_3PjL7zdY" // clave pública del proyecto tyguas
});
