/* =====================================================================
   TYGUAS del Páramo — ingreso con Google o Microsoft (común a la
   inscripción y al panel). Usa la API de Supabase Auth directamente.
   - ir(proveedor, volverA): lleva a la página de Google o Microsoft.
   - leerRetorno(): al volver, toma la sesión que Supabase deja en el «#» de
     la dirección y BORRA ese «#» enseguida (no debe quedar en el historial).
   - usuario(token): datos de la cuenta (correo, nombre).
   En Supabase el proveedor de Microsoft se llama «azure».
   ===================================================================== */
(function () {
  "use strict";

  var config = window.TYGUAS_CONFIG || {};

  function ir(proveedor, volverA) {
    var url = config.supabaseUrl + "/auth/v1/authorize?provider=" + encodeURIComponent(proveedor) +
      "&redirect_to=" + encodeURIComponent(volverA);
    // Microsoft solo entrega el correo si se pide expresamente
    if (proveedor === "azure") url += "&scopes=" + encodeURIComponent("email");
    window.location.assign(url);
  }

  function leerRetorno() {
    var hash = window.location.hash || "";
    if (hash.indexOf("access_token=") === -1 && hash.indexOf("error") === -1) return null;
    var datos = new URLSearchParams(hash.slice(1));
    // Quitar los datos de la sesión de la barra de direcciones y del historial
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (datos.get("error")) {
      return { error: datos.get("error_description") || "No se pudo entrar con esa cuenta." };
    }
    return {
      access_token: datos.get("access_token"),
      refresh_token: datos.get("refresh_token"),
      expires_in: Number(datos.get("expires_in")) || 3600
    };
  }

  function usuario(token) {
    return fetch(config.supabaseUrl + "/auth/v1/user", {
      headers: { apikey: config.supabaseClavePublica, Authorization: "Bearer " + token }
    }).then(function (r) {
      if (!r.ok) throw new Error("sin-sesion");
      return r.json();
    });
  }

  // Nombres y apellidos que entrega Google o Microsoft (si los entrega)
  function nombreDe(u) {
    var m = (u && u.user_metadata) || {};
    var completo = (m.full_name || m.name || "").trim();
    var nombres = (m.given_name || "").trim();
    var apellidos = (m.family_name || "").trim();
    if (!nombres && completo) {
      var partes = completo.split(/\s+/);
      nombres = partes.slice(0, Math.max(1, Math.ceil(partes.length / 2))).join(" ");
      apellidos = partes.slice(Math.max(1, Math.ceil(partes.length / 2))).join(" ");
    }
    return { nombres: nombres, apellidos: apellidos };
  }

  window.TyguasCuentas = { ir: ir, leerRetorno: leerRetorno, usuario: usuario, nombreDe: nombreDe };
})();
