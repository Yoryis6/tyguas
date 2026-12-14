/* =====================================================================
   TYGUAS del Páramo — panel de líderes (panel.html, dirección /panel)
   - Ingreso con correo y contraseña, o con Google o Microsoft.
   - «Activar mi cuenta»: quien recibió un código de activación crea aquí su
     contraseña (el código lo valida el servidor).
   - Solo entra quien es líder activo (tabla «lideres»; la base lo exige con RLS).
   - Roles: root > principal > administrador > asistente. El panel muestra a
     cada uno solo lo que puede hacer, pero quien decide es siempre la base.
   - Inscripciones: lista con filtros, ficha, estado y notas; dar rol (admins).
   - Excel con todas las inscripciones (solo administradores; queda registro).
   - Equipo (solo administradores): roles activos y códigos pendientes.
   - Agenda: crear, editar y cancelar salidas (todos); borrarlas (administradores).
   Todo dato que viene de la base se pinta con textContent, nunca con innerHTML.
   La sesión se guarda en sessionStorage: se borra al cerrar la pestaña.
   ===================================================================== */
(function () {
  "use strict";

  var config = window.TYGUAS_CONFIG || {};
  var URL_BASE = config.supabaseUrl;
  var CLAVE = config.supabaseClavePublica;
  var LLAVE_SESION = "tyguas_panel_sesion";
  var MINUTOS_INACTIVIDAD = 30;
  var DIRECCION_PANEL = window.location.origin + "/panel";

  var NIVEL = { root: 4, principal: 3, administrador: 2, asistente: 1 };
  var NOMBRE_ROL = { root: "Super root", principal: "Administrador principal", administrador: "Administrador", asistente: "Asistente" };

  var $ = function (id) { return document.getElementById(id); };
  var vistaIngreso = $("vista-ingreso");
  var vistaPanel = $("vista-panel");
  var formIngreso = $("form-ingreso");
  var formActivar = $("form-activar");
  var mensajeIngreso = $("ingreso-mensaje");
  var botonIngresar = $("ingresar");
  var mensajePanel = $("panel-mensaje");
  var cuerpoTabla = $("tabla-cuerpo");
  var ficha = $("ficha");

  var inscripciones = [];
  var lider = null;          // { nombre, rol, nivel }
  var actualId = null;
  var temporizador = null;

  // =================================================== Textos de cada opción
  var OPCIONES = {
    estado: { pendiente: "Pendiente de aprobación", aprobado: "Aprobado", rechazado: "Rechazado", inactivo: "Inactivo" },
    genero: { masculino: "Hombre", femenino: "Mujer", no_especifica: "No especificó" },
    contacto_preferido: { whatsapp: "WhatsApp", llamada: "Llamada", correo: "Correo" },
    salud_consideracion: { si: "Sí", no: "No", prefiero_no: "Prefiere no responder" },
    tiempo_practica: { comenzando: "Está comenzando", menos_6m: "Menos de 6 meses", "6m_1a": "6 meses a 1 año", "1a_3a": "1 a 3 años", mas_3a: "Más de 3 años" },
    nivel: { principiante: "Principiante", intermedio: "Intermedio", avanzado: "Avanzado", competitivo: "Competitivo" },
    frecuencia: { "1_semana": "1 vez por semana", "2_semana": "2 veces por semana", "3_4_semana": "3 o 4 veces por semana", mas_4_semana: "Más de 4 veces por semana", ocasional: "Ocasionalmente" },
    distancia: { menos_15: "Menos de 15 km", "15_30": "15 a 30 km", "30_50": "30 a 50 km", "50_80": "50 a 80 km", mas_80: "Más de 80 km", depende: "Depende de la ruta" },
    terrenos: { senderos: "Senderos naturales", montana: "Montaña", rurales: "Caminos rurales", trochas: "Trochas", descensos: "Descensos técnicos", ascensos: "Ascensos exigentes", mixtas: "Rutas mixtas" },
    bici_tipo: { rigida: "MTB rígida", doble: "MTB doble suspensión", xc: "XC", trail: "Trail", enduro: "Enduro", downhill: "Downhill", electrica: "Eléctrica (E-MTB)", otra: "Otra" },
    bici_rodada: { "26": "26 pulgadas", "27.5": "27.5 pulgadas", "29": "29 pulgadas", otra: "Otra" },
    bici_material: { aluminio: "Aluminio", carbono: "Carbono", acero: "Acero", otro: "Otro", no_se: "No sabe" },
    bici_frenos: { disco_hidraulico: "Disco hidráulico", disco_mecanico: "Disco mecánico", v_brake: "V-Brake", otro: "Otro" },
    bici_suspension: { rigida: "Rígida", delantera: "Delantera", doble: "Doble suspensión" },
    dias: { lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", sabado: "Sábado", domingo: "Domingo" },
    horario: { madrugada: "Madrugada", manana: "Mañana", tarde: "Tarde", noche: "Noche" },
    actividades: { recreativas: "Salidas recreativas", entrenamientos: "Entrenamientos", montana: "Rutas de montaña", competencias: "Competencias", eventos: "Eventos y encuentros", integracion: "Integración del grupo" },
    quiere_competir: { si: "Sí", no: "No", tal_vez: "Tal vez" },
    como_conocio: { whatsapp: "WhatsApp", facebook: "Facebook", instagram: "Instagram", amigo: "Amigo o familiar", en_ruta: "Nos vio en una ruta", otro: "Otro" }
  };

  // =================================================== Columnas (ficha y Excel)
  // [campo, título, tipo u opciones, grupo]. «edad» se calcula; «codigo» se acorta.
  var CAMPOS = [
    ["codigo", "Código", "codigo", "Inscripción"],
    ["creada_en", "Fecha de inscripción", "fecha_hora", "Inscripción"],
    ["estado", "Estado", "estado", "Inscripción"],
    ["usuario_id", "Se inscribió con cuenta de Google o Microsoft", "con_cuenta", "Inscripción"],
    ["nombres", "Nombres", "", "Datos personales"],
    ["apellidos", "Apellidos", "", "Datos personales"],
    ["fecha_nacimiento", "Fecha de nacimiento", "", "Datos personales"],
    ["edad", "Edad", "edad", "Datos personales"],
    ["genero", "Género", "genero", "Datos personales"],
    ["ciudad", "Ciudad", "", "Datos personales"],
    ["barrio", "Barrio o localidad", "", "Datos personales"],
    ["celular", "Celular", "", "Contacto"],
    ["correo", "Correo", "", "Contacto"],
    ["instagram", "Instagram", "", "Contacto"],
    ["contacto_preferido", "Contacto preferido", "contacto_preferido", "Contacto"],
    ["emergencia_nombre", "Contacto de emergencia", "", "Emergencia y salud"],
    ["emergencia_parentesco", "Parentesco", "", "Emergencia y salud"],
    ["emergencia_celular", "Celular de emergencia", "", "Emergencia y salud"],
    ["emergencia_alterno", "Otro número de emergencia", "", "Emergencia y salud"],
    ["tipo_sangre", "Tipo de sangre", "", "Emergencia y salud"],
    ["eps", "EPS", "", "Emergencia y salud"],
    ["salud_consideracion", "Consideración de salud", "salud_consideracion", "Emergencia y salud"],
    ["salud_detalle", "Detalle de salud", "", "Emergencia y salud"],
    ["acudiente_nombre", "Acudiente", "", "Acudiente (menores)"],
    ["acudiente_relacion", "Relación del acudiente", "", "Acudiente (menores)"],
    ["acudiente_celular", "Celular del acudiente", "", "Acudiente (menores)"],
    ["acudiente_correo", "Correo del acudiente", "", "Acudiente (menores)"],
    ["acudiente_autoriza", "Acudiente autoriza", "si_no", "Acudiente (menores)"],
    ["practica_actualmente", "Practica actualmente", "si_no", "Experiencia"],
    ["tiempo_practica", "Tiempo practicando", "tiempo_practica", "Experiencia"],
    ["nivel", "Nivel", "nivel", "Experiencia"],
    ["frecuencia", "Frecuencia", "frecuencia", "Experiencia"],
    ["distancia_habitual", "Distancia habitual", "distancia", "Experiencia"],
    ["terrenos", "Terrenos preferidos", "terrenos", "Experiencia"],
    ["ha_competido", "Ha competido", "si_no", "Experiencia"],
    ["rutas_montana", "Ha hecho rutas de montaña", "si_no", "Experiencia"],
    ["bici_marca", "Marca de la bici", "", "Bicicleta y equipo"],
    ["bici_modelo", "Modelo", "", "Bicicleta y equipo"],
    ["bici_tipo", "Tipo de bici", "bici_tipo", "Bicicleta y equipo"],
    ["bici_rodada", "Rodada", "bici_rodada", "Bicicleta y equipo"],
    ["bici_material", "Material del marco", "bici_material", "Bicicleta y equipo"],
    ["bici_frenos", "Frenos", "bici_frenos", "Bicicleta y equipo"],
    ["bici_suspension", "Suspensión", "bici_suspension", "Bicicleta y equipo"],
    ["tiene_casco", "Casco", "si_no", "Bicicleta y equipo"],
    ["tiene_hidratacion", "Hidratación", "si_no", "Bicicleta y equipo"],
    ["tiene_guantes", "Guantes", "si_no", "Bicicleta y equipo"],
    ["tiene_herramientas", "Kit de herramientas", "si_no", "Bicicleta y equipo"],
    ["tiene_luces", "Luces", "si_no", "Bicicleta y equipo"],
    ["dias", "Días disponibles", "dias", "Disponibilidad"],
    ["horario", "Horario", "horario", "Disponibilidad"],
    ["distancia_preferida", "Distancia preferida", "distancia", "Disponibilidad"],
    ["actividades", "Actividades", "actividades", "Disponibilidad"],
    ["quiere_competir", "Quiere competir", "quiere_competir", "Disponibilidad"],
    ["como_conocio", "Cómo conoció el grupo", "como_conocio", "Disponibilidad"],
    ["acepta_datos", "Autoriza datos (Ley 1581)", "si_no", "Autorizaciones"],
    ["acepta_normas", "Acepta normas", "si_no", "Autorizaciones"],
    ["acepta_riesgos", "Reconoce riesgos", "si_no", "Autorizaciones"],
    ["confirma_informacion", "Confirma información", "si_no", "Autorizaciones"],
    ["acepta_fotos", "Autoriza fotos y videos", "si_no", "Autorizaciones"],
    ["autorizaciones_en", "Fecha de las autorizaciones", "fecha_hora", "Autorizaciones"],
    ["notas_lider", "Notas de los líderes", "", "Seguimiento"],
    ["actualizada_en", "Última actualización", "fecha_hora", "Seguimiento"]
  ];

  // =================================================== Formatos
  var formatoFechaHora = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  });

  function edad(fecha) {
    if (!fecha) return "";
    var p = fecha.split("-").map(Number);
    var hoy = new Date();
    var e = hoy.getFullYear() - p[0];
    if (hoy.getMonth() + 1 < p[1] || (hoy.getMonth() + 1 === p[1] && hoy.getDate() < p[2])) e -= 1;
    return e;
  }

  // Valor legible de un campo («para Excel» deja la edad como número)
  function valor(fila, campo, tipo, paraExcel) {
    if (tipo === "edad") return edad(fila.fecha_nacimiento);
    if (tipo === "con_cuenta") return fila.usuario_id ? "Sí" : "No";
    var v = fila[campo];
    if (v === null || v === undefined || v === "") return "";
    if (tipo === "codigo") return String(v).slice(0, 8).toUpperCase();
    if (tipo === "fecha_hora") return formatoFechaHora.format(new Date(v));
    if (tipo === "si_no") return v === true ? "Sí" : v === false ? "No" : "";
    if (tipo && OPCIONES[tipo]) {
      var mapa = OPCIONES[tipo];
      return Array.isArray(v) ? v.map(function (x) { return mapa[x] || x; }).join(", ") : (mapa[v] || v);
    }
    return paraExcel ? String(v) : v;
  }

  function nombreCompleto(f) { return (f.nombres || "") + " " + (f.apellidos || ""); }
  function esAdmin() { return lider && lider.nivel >= 2; }

  // =================================================== Sesión
  function leerSesion() {
    try { return JSON.parse(sessionStorage.getItem(LLAVE_SESION)); } catch (e) { return null; }
  }
  function guardarSesion(datos) {
    var anterior = leerSesion() || {};
    sessionStorage.setItem(LLAVE_SESION, JSON.stringify({
      access_token: datos.access_token,
      refresh_token: datos.refresh_token,
      expira: Date.now() + (datos.expires_in || 3600) * 1000,
      usuario_id: (datos.user && datos.user.id) || anterior.usuario_id || null
    }));
  }
  function borrarSesion() { sessionStorage.removeItem(LLAVE_SESION); }

  function pedirAuth(ruta, cuerpo, metodo, token) {
    var cabeceras = { "Content-Type": "application/json", apikey: CLAVE };
    if (token) cabeceras.Authorization = "Bearer " + token;
    return fetch(URL_BASE + "/auth/v1/" + ruta, {
      method: metodo || "POST",
      headers: cabeceras,
      body: JSON.stringify(cuerpo)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, cuerpo: j }; });
    });
  }

  // Renueva el permiso de la sesión un minuto antes de que venza
  function sesionVigente() {
    var s = leerSesion();
    if (!s) return Promise.reject(new Error("sin-sesion"));
    if (s.expira - 60000 > Date.now()) return Promise.resolve(s);
    return pedirAuth("token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(function (r) {
      if (!r.ok) { borrarSesion(); throw new Error("sin-sesion"); }
      guardarSesion(r.cuerpo);
      return leerSesion();
    });
  }

  // Llamada a la base con la sesión del líder (RLS decide qué puede ver o hacer)
  function api(ruta, opciones) {
    opciones = opciones || {};
    return sesionVigente().then(function (s) {
      return fetch(URL_BASE + "/rest/v1/" + ruta, {
        method: opciones.metodo || "GET",
        headers: {
          "Content-Type": "application/json",
          apikey: CLAVE,
          Authorization: "Bearer " + s.access_token
        },
        body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined
      });
    }).then(function (r) {
      if (r.status === 401) { borrarSesion(); throw new Error("sin-sesion"); }
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j && j.code === "P0001" && j.message ? j.message : "La base de datos no respondió bien. Intenta de nuevo.");
          e.paraPersona = true;
          throw e;
        }
        return j;
      });
    });
  }

  function manejarError(err) {
    if (err && err.message === "sin-sesion") {
      mostrarIngreso("Tu sesión terminó. Vuelve a ingresar.");
      return;
    }
    mostrarMensajePanel(err && err.paraPersona ? err.message : "No hay conexión en este momento. Revisa tu internet.");
  }

  function sinConexion(err) {
    return !err || !err.message || err.message === "Failed to fetch" || err.message === "sin-sesion";
  }

  // =================================================== Ingreso
  function avisoIngreso(texto) {
    mensajeIngreso.textContent = texto;
    mensajeIngreso.hidden = !texto;
  }

  function mostrarIngreso(texto) {
    lider = null;
    vistaPanel.hidden = true;
    vistaIngreso.hidden = false;
    inscripciones = [];
    cuerpoTabla.replaceChildren();
    if (ficha.open) ficha.close();
    avisoIngreso(texto || "");
  }

  function faltaClave() {
    if (CLAVE) return false;
    avisoIngreso("El panel todavía no está conectado a la base de datos (falta la clave pública en config.js).");
    return true;
  }

  formIngreso.addEventListener("submit", function (ev) {
    ev.preventDefault();
    avisoIngreso("");
    var correo = formIngreso.elements.correo.value.trim();
    var clave = formIngreso.elements.contrasena.value;
    if (!correo || !clave) { avisoIngreso("Escribe tu correo y tu contraseña."); return; }
    if (faltaClave()) return;
    botonIngresar.disabled = true;
    botonIngresar.textContent = "Ingresando…";
    pedirAuth("token?grant_type=password", { email: correo, password: clave })
      .then(function (r) {
        if (!r.ok) {
          throw new Error(r.status === 429
            ? "Demasiados intentos. Espera unos minutos y vuelve a intentar."
            : "Correo o contraseña incorrectos.");
        }
        guardarSesion(r.cuerpo);
        formIngreso.reset();
        return entrar();
      })
      .catch(function (err) {
        avisoIngreso(sinConexion(err) ? "No hay conexión en este momento. Revisa tu internet." : err.message);
      })
      .then(function () {
        botonIngresar.disabled = false;
        botonIngresar.textContent = "Ingresar";
      });
  });

  // Google y Microsoft
  document.querySelectorAll("[data-proveedor]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (faltaClave()) return;
      window.TyguasCuentas.ir(b.getAttribute("data-proveedor"), DIRECCION_PANEL);
    });
  });

  // «Activar mi cuenta» con el código que dio el administrador
  $("mostrar-activar").addEventListener("click", function () {
    formActivar.hidden = !formActivar.hidden;
    if (!formActivar.hidden) formActivar.elements.correo.focus();
  });

  formActivar.addEventListener("submit", function (ev) {
    ev.preventDefault();
    avisoIngreso("");
    var el = formActivar.elements;
    var correo = el.correo.value.trim().toLowerCase();
    var codigo = el.codigo.value.trim().toUpperCase().replace(/\s/g, "");
    var clave = el.contrasena.value;
    if (!correo || !codigo || !clave) { avisoIngreso("Escribe tu correo, el código y una contraseña."); return; }
    if (!/^[0-9A-F]{12}$/.test(codigo)) { avisoIngreso("El código tiene 12 caracteres (números y letras de la A a la F)."); return; }
    if (clave.length < 10) { avisoIngreso("La contraseña debe tener al menos 10 caracteres."); return; }
    if (clave !== el.repetir.value) { avisoIngreso("Las dos contraseñas no coinciden."); return; }
    if (faltaClave()) return;
    var boton = $("activar");
    boton.disabled = true;
    boton.textContent = "Activando…";
    pedirAuth("signup", { email: correo, password: clave, data: { codigo: codigo } })
      .then(function (r) {
        if (!r.ok) {
          throw new Error((r.cuerpo && (r.cuerpo.msg || r.cuerpo.message)) ||
            "No pudimos activar la cuenta. Revisa el correo y el código, o pídele uno nuevo al administrador.");
        }
        if (!r.cuerpo.access_token) {
          throw new Error("Cuenta creada. Revisa tu correo para confirmarla y luego ingresa.");
        }
        guardarSesion(r.cuerpo);
        formActivar.reset();
        formActivar.hidden = true;
        return entrar();
      })
      .catch(function (err) {
        avisoIngreso(sinConexion(err) ? "No hay conexión en este momento. Revisa tu internet." : err.message);
      })
      .then(function () {
        boton.disabled = false;
        boton.textContent = "Activar mi cuenta";
      });
  });

  // Comprueba que la cuenta sea de un líder activo y abre el panel
  function entrar() {
    return sesionVigente()
      .then(function (s) {
        if (s.usuario_id) return s.usuario_id;
        return window.TyguasCuentas.usuario(s.access_token).then(function (u) {
          s.usuario_id = u.id;
          sessionStorage.setItem(LLAVE_SESION, JSON.stringify(s));
          return u.id;
        });
      })
      .then(function (uid) {
        return api("lideres?select=nombre,rol,activo&usuario_id=eq." + encodeURIComponent(uid));
      })
      .then(function (filas) {
        var yo = (filas || [])[0];
        if (!yo || !yo.activo) {
          cerrarSesion("Tu cuenta no tiene un rol en el panel. Si eres del equipo, pídele al administrador que te lo dé.");
          return;
        }
        lider = { nombre: yo.nombre, rol: yo.rol, nivel: NIVEL[yo.rol] || 0 };
        $("lider-nombre").textContent = yo.nombre;
        $("lider-rol").textContent = NOMBRE_ROL[yo.rol] || yo.rol;
        // Lo que solo ven los administradores (la base igual lo exige)
        document.querySelectorAll(".solo-admin").forEach(function (e) { e.hidden = !esAdmin(); });
        vistaIngreso.hidden = true;
        vistaPanel.hidden = false;
        mostrarPestana("inscripciones");
        reiniciarInactividad();
        return cargar();
      });
  }

  function cerrarSesion(texto) {
    var s = leerSesion();
    borrarSesion();
    if (s) {
      fetch(URL_BASE + "/auth/v1/logout", {
        method: "POST",
        headers: { apikey: CLAVE, Authorization: "Bearer " + s.access_token }
      }).catch(function () { /* la sesión local ya se borró */ });
    }
    mostrarIngreso(texto || "");
  }

  $("salir").addEventListener("click", function () { cerrarSesion("Cerraste sesión."); });

  // Cierre automático tras 30 minutos sin usar el panel (protege los datos de salud)
  function reiniciarInactividad() {
    clearTimeout(temporizador);
    temporizador = setTimeout(function () {
      if (lider) cerrarSesion("Cerramos tu sesión por inactividad.");
    }, MINUTOS_INACTIVIDAD * 60000);
  }
  ["click", "keydown"].forEach(function (t) { document.addEventListener(t, function () { if (lider) reiniciarInactividad(); }); });

  // =================================================== Cambiar mi contraseña
  $("form-contrasena").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var el = ev.target.elements;
    var aviso = $("contrasena-mensaje");
    aviso.className = "panel__aviso";
    if (el.nueva.value.length < 10) { aviso.textContent = "La contraseña debe tener al menos 10 caracteres."; aviso.hidden = false; return; }
    if (el.nueva.value !== el.repetir.value) { aviso.textContent = "Las dos contraseñas no coinciden."; aviso.hidden = false; return; }
    sesionVigente()
      .then(function (s) { return pedirAuth("user", { password: el.nueva.value }, "PUT", s.access_token); })
      .then(function (r) {
        if (!r.ok) throw new Error((r.cuerpo && (r.cuerpo.msg || r.cuerpo.message)) || "No se pudo cambiar la contraseña.");
        ev.target.reset();
        aviso.className = "panel__aviso panel__aviso--ok";
        aviso.textContent = "Contraseña cambiada.";
        aviso.hidden = false;
      })
      .catch(function (err) {
        aviso.textContent = sinConexion(err) ? "No hay conexión en este momento." : err.message;
        aviso.hidden = false;
      });
  });

  // =================================================== Pestañas
  var pestanas = Array.prototype.slice.call(document.querySelectorAll("[data-pestana]"));
  function mostrarPestana(nombre) {
    pestanas.forEach(function (b) {
      var activa = b.getAttribute("data-pestana") === nombre;
      b.setAttribute("aria-selected", activa ? "true" : "false");
      $("pestana-" + b.getAttribute("data-pestana")).hidden = !activa;
    });
    if (nombre === "equipo") cargarEquipo();
    if (nombre === "agenda") cargarAgenda();
    if (nombre === "textos") cargarTextos();
    if (nombre === "tienda") cargarTienda();
  }
  pestanas.forEach(function (b) {
    b.addEventListener("click", function () { mostrarPestana(b.getAttribute("data-pestana")); });
  });

  // =================================================== Lista de inscripciones
  function mostrarMensajePanel(t) { mensajePanel.textContent = t; mensajePanel.hidden = false; }

  function cargar() {
    mensajePanel.hidden = true;
    $("recargar").disabled = true;
    return api("inscripciones?select=*&order=creada_en.desc")
      .then(function (filas) {
        inscripciones = filas || [];
        pintar();
      })
      .catch(manejarError)
      .then(function () { $("recargar").disabled = false; });
  }

  $("recargar").addEventListener("click", cargar);
  $("filtro-estado").addEventListener("change", pintar);
  $("filtro-texto").addEventListener("input", pintar);

  function filtradas() {
    var estado = $("filtro-estado").value;
    var texto = $("filtro-texto").value.trim().toLowerCase();
    return inscripciones.filter(function (f) {
      if (estado && f.estado !== estado) return false;
      if (!texto) return true;
      return (nombreCompleto(f) + " " + f.celular + " " + f.correo).toLowerCase().indexOf(texto) !== -1;
    });
  }

  function td(texto) {
    var c = document.createElement("td");
    c.textContent = texto === null || texto === undefined ? "" : String(texto);
    return c;
  }

  function boton(texto, clase, alPulsar, etiqueta) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "boton boton--chico " + clase;
    b.textContent = texto;
    if (etiqueta) b.setAttribute("aria-label", etiqueta);
    b.addEventListener("click", alPulsar);
    return b;
  }

  function pintar() {
    ["pendiente", "aprobado", "rechazado", "inactivo"].forEach(function (e) {
      $("cuenta-" + e).textContent = inscripciones.filter(function (f) { return f.estado === e; }).length;
    });
    $("cuenta-total").textContent = inscripciones.length;

    var lista = filtradas();
    cuerpoTabla.replaceChildren();
    lista.forEach(function (f) {
      var tr = document.createElement("tr");
      tr.appendChild(td(valor(f, "creada_en", "fecha_hora")));
      tr.appendChild(td(nombreCompleto(f)));
      var e = edad(f.fecha_nacimiento);
      tr.appendChild(td(e + (e < 18 ? " (menor)" : "")));
      tr.appendChild(td(f.celular));
      tr.appendChild(td(valor(f, "nivel", "nivel")));
      var celdaEstado = document.createElement("td");
      var chip = document.createElement("span");
      chip.className = "estado estado--" + f.estado;
      chip.textContent = OPCIONES.estado[f.estado] || f.estado;
      celdaEstado.appendChild(chip);
      tr.appendChild(celdaEstado);
      var celdaVer = document.createElement("td");
      celdaVer.appendChild(boton("Ver y actualizar", "boton--borde-oscuro", function () { abrirFicha(f.id); },
        "Ver y actualizar la inscripción de " + nombreCompleto(f)));
      tr.appendChild(celdaVer);
      cuerpoTabla.appendChild(tr);
    });
    $("sin-resultados").hidden = lista.length > 0;
    $("descargar").textContent = "Descargar Excel (" + inscripciones.length + ")";
    $("descargar").disabled = inscripciones.length === 0;
  }

  // =================================================== Ficha de una inscripción
  function abrirFicha(id) {
    var f = inscripciones.filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    actualId = id;
    $("ficha-mensaje").hidden = true;
    $("rol-mensaje").hidden = true;
    $("rol-codigo").hidden = true;
    pintarFicha(f);
    $("ficha-estado").value = f.estado;
    $("ficha-notas").value = f.notas_lider || "";
    ficha.showModal();
  }

  // Pinta los datos de la ficha (también después de guardar, para mostrar el estado nuevo)
  function pintarFicha(f) {
    $("ficha-titulo").textContent = nombreCompleto(f);

    // Enlace directo a WhatsApp de la persona (solo dígitos, con el 57 de Colombia)
    $("ficha-whatsapp").href = "https://wa.me/57" + String(f.celular).replace(/\D/g, "");

    // Dar rol: solo administradores, solo con la inscripción aprobada y solo roles menores al propio
    var cajaRol = $("ficha-rol");
    cajaRol.hidden = !esAdmin();
    if (esAdmin()) {
      var select = $("rol-elegido");
      select.replaceChildren();
      ["asistente", "administrador", "principal"].forEach(function (r) {
        if (NIVEL[r] < lider.nivel) {
          var o = document.createElement("option");
          o.value = r;
          o.textContent = NOMBRE_ROL[r];
          select.appendChild(o);
        }
      });
      var aprobada = f.estado === "aprobado";
      $("rol-dar").disabled = !aprobada;
      $("rol-nota").textContent = aprobada
        ? "Si la persona ya tiene cuenta (por ejemplo, entró con Google o Microsoft con este mismo correo), el rol queda de una vez. Si no, te damos un código de activación para entregarle; y si en vez de usarlo entra con Google o Microsoft con este mismo correo, el rol también le queda puesto."
        : "Para darle un rol, primero aprueba su inscripción.";
    }

    var cont = $("ficha-datos");
    cont.replaceChildren();
    var grupoActual = null;
    var dl = null;
    CAMPOS.forEach(function (c) {
      if (c[3] === "Acudiente (menores)" && !f.acudiente_nombre) return;
      if (c[0] === "notas_lider") return; // se edita arriba
      if (c[3] !== grupoActual) {
        grupoActual = c[3];
        var h = document.createElement("h3");
        h.textContent = grupoActual;
        cont.appendChild(h);
        dl = document.createElement("dl");
        cont.appendChild(dl);
      }
      var dt = document.createElement("dt");
      dt.textContent = c[1];
      var dd = document.createElement("dd");
      var v = valor(f, c[0], c[2]);
      dd.textContent = v === "" ? "—" : String(v);
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
  }

  $("ficha-cerrar").addEventListener("click", function () { ficha.close(); });

  $("ficha-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var b = $("ficha-guardar");
    var aviso = $("ficha-mensaje");
    b.disabled = true;
    b.textContent = "Guardando…";
    aviso.hidden = true;
    api("rpc/actualizar_inscripcion", {
      metodo: "POST",
      cuerpo: { p_id: actualId, p_estado: $("ficha-estado").value, p_notas: $("ficha-notas").value }
    })
      .then(function (r) {
        var f = inscripciones.filter(function (x) { return x.id === actualId; })[0];
        if (f) {
          f.estado = r.estado;
          f.notas_lider = $("ficha-notas").value.trim() || null;
          f.actualizada_en = r.actualizada_en;
          pintarFicha(f);
        }
        pintar();
        aviso.className = "panel__aviso panel__aviso--ok";
        aviso.textContent = "Cambios guardados.";
        aviso.hidden = false;
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { ficha.close(); manejarError(err); return; }
        aviso.className = "panel__aviso";
        aviso.textContent = err && err.paraPersona ? err.message : "No se pudo guardar. Revisa tu conexión.";
        aviso.hidden = false;
      })
      .then(function () {
        b.disabled = false;
        b.textContent = "Guardar cambios";
      });
  });

  // Dar un rol a la persona de la ficha
  $("rol-dar").addEventListener("click", function () {
    var f = inscripciones.filter(function (x) { return x.id === actualId; })[0];
    var rol = $("rol-elegido").value;
    if (!f || !rol) return;
    if (!window.confirm("¿Darle a " + nombreCompleto(f) + " el rol de " + NOMBRE_ROL[rol] + "?")) return;
    var aviso = $("rol-mensaje");
    var cajaCodigo = $("rol-codigo");
    aviso.hidden = true;
    cajaCodigo.hidden = true;
    $("rol-dar").disabled = true;
    api("rpc/designar", { metodo: "POST", cuerpo: { p_inscripcion_id: f.id, p_rol: rol } })
      .then(function (r) {
        aviso.className = "panel__aviso panel__aviso--ok";
        if (r.modo === "directo") {
          aviso.textContent = "Listo: " + nombreCompleto(f) + " ya es " + NOMBRE_ROL[r.rol] + ". Puede entrar al panel con su cuenta.";
        } else {
          aviso.textContent = "Código creado. Entrégaselo a " + nombreCompleto(f) + " por WhatsApp o en persona. Solo se muestra esta vez.";
          $("rol-codigo-valor").textContent = r.codigo;
          var vence = formatoFechaHora.format(new Date(r.expira_en));
          $("rol-codigo-mensaje").value =
            "Hola " + f.nombres + ", te dimos el rol de " + NOMBRE_ROL[r.rol] + " en el panel de TYGUAS del Páramo Colombia. " +
            "Entra a " + DIRECCION_PANEL + ", pulsa «Activar mi cuenta» y escribe tu correo (" + r.correo + "), " +
            "este código: " + r.codigo + " y la contraseña que quieras. El código sirve una sola vez y vence el " + vence + ". " +
            "Si prefieres, en lugar del código pulsa «Entrar con Google» o «Entrar con Microsoft» con ese mismo correo y el rol te queda puesto.";
          cajaCodigo.hidden = false;
        }
        aviso.hidden = false;
      })
      .catch(function (err) {
        aviso.className = "panel__aviso";
        aviso.textContent = err && err.paraPersona ? err.message : "No se pudo dar el rol. Revisa tu conexión.";
        aviso.hidden = false;
      })
      .then(function () { $("rol-dar").disabled = false; });
  });

  $("rol-copiar").addEventListener("click", function () {
    var texto = $("rol-codigo-mensaje").value;
    var listo = function () { $("rol-copiar").textContent = "Mensaje copiado"; };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(texto).then(listo, function () { $("rol-codigo-mensaje").select(); });
    } else {
      $("rol-codigo-mensaje").select();
    }
  });

  // =================================================== Equipo (solo administradores)
  function cargarEquipo() {
    if (!esAdmin()) return;
    var aviso = $("equipo-mensaje");
    aviso.hidden = true;
    Promise.all([
      api("lideres?select=usuario_id,nombre,correo,rol,activo,actualizado_en&order=activo.desc,nombre.asc"),
      api("nombramientos?select=id,nombre,correo,rol,expira_en&usado_en=is.null&anulado=is.false&order=creado_en.desc")
    ])
      .then(function (res) { pintarEquipo(res[0] || [], res[1] || []); })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { manejarError(err); return; }
        aviso.className = "panel__aviso";
        aviso.textContent = err && err.paraPersona ? err.message : "No se pudo cargar el equipo.";
        aviso.hidden = false;
      });
  }

  function pintarEquipo(equipo, codigos) {
    var cuerpo = $("equipo-cuerpo");
    cuerpo.replaceChildren();
    equipo.forEach(function (m) {
      var tr = document.createElement("tr");
      tr.appendChild(td(m.nombre));
      tr.appendChild(td(m.correo || "—"));
      tr.appendChild(td(NOMBRE_ROL[m.rol] || m.rol));
      tr.appendChild(td(m.activo ? "Activo" : "Sin acceso"));
      var acciones = document.createElement("td");
      if (m.activo && (NIVEL[m.rol] || 0) < lider.nivel) {
        acciones.appendChild(boton("Quitar rol", "boton--borde-oscuro", function () {
          if (!window.confirm("¿Quitarle el rol a " + m.nombre + "? Ya no podrá entrar al panel.")) return;
          api("rpc/quitar_rol", { metodo: "POST", cuerpo: { p_usuario_id: m.usuario_id } })
            .then(cargarEquipo)
            .catch(manejarError);
        }, "Quitarle el rol a " + m.nombre));
      }
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
    var vencen = $("codigos-cuerpo");
    vencen.replaceChildren();
    codigos.forEach(function (c) {
      var tr = document.createElement("tr");
      tr.appendChild(td(c.nombre));
      tr.appendChild(td(c.correo));
      tr.appendChild(td(NOMBRE_ROL[c.rol] || c.rol));
      tr.appendChild(td(formatoFechaHora.format(new Date(c.expira_en))));
      var acciones = document.createElement("td");
      if ((NIVEL[c.rol] || 0) < lider.nivel) {
        acciones.appendChild(boton("Anular", "boton--borde-oscuro", function () {
          if (!window.confirm("¿Anular el código de " + c.nombre + "? Ya no servirá para activar la cuenta.")) return;
          api("rpc/anular_codigo", { metodo: "POST", cuerpo: { p_id: c.id } })
            .then(cargarEquipo)
            .catch(manejarError);
        }, "Anular el código de " + c.nombre));
      }
      tr.appendChild(acciones);
      vencen.appendChild(tr);
    });
    $("codigos-vacio").hidden = codigos.length > 0;
  }

  // =================================================== Agenda de salidas (todos los líderes)
  // Tabla «salidas» (migración 20261210220000_agenda.sql). La base decide: cualquier líder
  // crea y edita; solo administradores borran; el público ve publicadas y canceladas.
  var salidas = [];
  var salidaActual = null; // id de la salida que se edita (null = nueva)
  var dialogoSalida = $("salida");
  var formSalida = $("salida-form");
  var NIVEL_SALIDA = { basico: "Básico", intermedio: "Intermedio", avanzado: "Avanzado", todos: "Todos los niveles" };
  var ESTADO_SALIDA = { publicada: "Publicada", borrador: "Borrador", cancelada: "Cancelada" };
  var CLASE_ESTADO_SALIDA = { publicada: "aprobado", borrador: "pendiente", cancelada: "rechazado" };
  var COLUMNAS_SALIDA = "id,titulo,fecha,tipo,punto_encuentro,nivel,distancia_km,lider,descripcion,estado,flyer_ruta,flyer_alt,enlace_inscripcion,botones";
  // Mientras no se apliquen las migraciones 20261214110000_agenda_botones.sql (botones) y
  // 20261211140000_agenda_inscripcion.sql (enlace), esas columnas no existen: la lista se pide sin
  // ellas, de a una, para que la agenda siga funcionando
  var COLUMNAS_SALIDA_SIN_BOTONES = COLUMNAS_SALIDA.replace(",botones", "");
  var COLUMNAS_SALIDA_SIN_TIPO = COLUMNAS_SALIDA_SIN_BOTONES.replace(",enlace_inscripcion", "");
  // Botones de la tarjeta (pedido del usuario, 2026-12-14): «Inscríbete» necesita el enlace
  function botonesConInscripcion(valor) { return valor === "inscribete" || valor === "ambos"; }
  // Lo que mostraba una salida antes de poder elegir: «Asistiré», y también «Inscríbete» si tenía enlace
  function botonesDeAntes(s) { return s && s.enlace_inscripcion ? "ambos" : "asistire"; }
  function ajustarBotonesSalida() {
    $("s-inscripcion-caja").hidden = !botonesConInscripcion($("s-botones").value);
  }

  // Rodada o evento informativo: el informativo no lleva nivel, distancia ni líder
  // El evento informativo no lleva hora: se guarda a las 11:59 p. m. de ese día (hora de Colombia)
  // para que siga en la agenda todo el día, y el sitio muestra solo la fecha
  var HORA_INFORMATIVO = "T23:59";
  function ajustarTipoSalida() {
    var informativo = $("s-tipo").value === "informativo";
    formSalida.querySelectorAll("[data-solo-rodada]").forEach(function (caja) { caja.hidden = informativo; });
    $("s-encuentro-rotulo").textContent = informativo ? "Lugar" : "Punto de encuentro";
    $("s-titulo-rotulo").textContent = informativo ? "Nombre del evento" : "Nombre de la rodada";
    $("s-titulo").placeholder = informativo ? "Ej.: Día Internacional de las Montañas" : "Ej.: Rodada al páramo de Sumapaz";
    $("s-encuentro").placeholder = informativo ? "Ej.: Parque principal de Usme" : "Ej.: Portal Usme, frente a la estación";
    $("s-descripcion").placeholder = informativo ? "De qué se trata el evento…" : "Qué llevar, ritmo, regreso aproximado…";
    $("s-fecha-rotulo").textContent = informativo ? "Fecha" : "Fecha de salida";
    $("s-tipo-nota").textContent = informativo
      ? "Solo informa: la tarjeta no muestra nivel, distancia, líder ni el equipo obligatorio."
      : "La tarjeta muestra el nivel, la distancia, el líder y el equipo obligatorio.";
  }
  // ---------- Reloj de la hora de la rodada: flechas, rueda del mouse o teclado ----------
  function dosCifras(n) { return (n < 10 ? "0" : "") + n; }
  function leerReloj(id) {
    var campo = $(id), max = Number(campo.max), n = parseInt(campo.value, 10);
    return isNaN(n) ? 0 : Math.min(Math.max(n, 0), max);
  }
  function ponerReloj(id, n) {
    var max = Number($(id).max) + 1;
    $(id).value = dosCifras(((n % max) + max) % max); // da la vuelta: 23 → 0 y 0 → 23
    textoReloj();
  }
  function textoReloj() {
    var h = leerReloj("s-hora"), m = dosCifras(leerReloj("s-minuto"));
    var texto = (h % 12 === 0 ? 12 : h % 12) + ":" + m + (h < 12 ? " a. m." : " p. m.");
    if (h === 0 && m === "00") texto += " (medianoche)";
    if (h === 12 && m === "00") texto += " (mediodía)";
    $("s-hora-texto").textContent = texto;
  }
  formSalida.querySelectorAll("[data-reloj]").forEach(function (b) {
    b.addEventListener("click", function () {
      var id = b.getAttribute("data-reloj");
      ponerReloj(id, leerReloj(id) + Number(b.getAttribute("data-paso")));
    });
  });
  ["s-hora", "s-minuto"].forEach(function (id) {
    var paso = id === "s-hora" ? 1 : 5;
    // Rueda del mouse encima del número: arriba suma, abajo resta (sin mover la ventana)
    $(id).addEventListener("wheel", function (ev) {
      ev.preventDefault();
      ponerReloj(id, leerReloj(id) + (ev.deltaY < 0 ? paso : -paso));
    }, { passive: false });
    $(id).addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
        ev.preventDefault();
        ponerReloj(id, leerReloj(id) + (ev.key === "ArrowUp" ? paso : -paso));
      }
    });
    $(id).addEventListener("input", textoReloj);
    $(id).addEventListener("blur", function () { ponerReloj(id, leerReloj(id)); });
  });

  var flyerActual = null; // ruta del flyer de la salida que se está editando
  var formatoDiaAgenda = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });

  // De la fecha guardada (con zona) al formato AAAA-MM-DDTHH:MM, en hora de Colombia
  var partesBogota = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  function aCampoFecha(iso) {
    var p = {};
    partesBogota.formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
    return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
  }
  // Del campo a una fecha completa: Colombia es UTC-5 todo el año (sin horario de verano)
  function deCampoFecha(valorCampo) { return valorCampo + ":00-05:00"; }

  function avisoAgenda(texto, ok) {
    var aviso = $("agenda-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  function cargarAgenda() {
    avisoAgenda("");
    $("agenda-recargar").disabled = true;
    var ruta = "salidas?select=" + COLUMNAS_SALIDA + "&order=fecha.asc";
    if (!$("agenda-pasadas").checked) {
      // Desde hace 12 horas, para que la salida del día siga a la vista
      ruta += "&fecha=gte." + encodeURIComponent(new Date(Date.now() - 12 * 3600000).toISOString());
    }
    return api(ruta)
      .catch(function (err) {
        if (err && err.message === "sin-sesion") throw err;
        return api(ruta.replace(COLUMNAS_SALIDA, COLUMNAS_SALIDA_SIN_BOTONES)).catch(function (err2) {
          if (err2 && err2.message === "sin-sesion") throw err2;
          return api(ruta.replace(COLUMNAS_SALIDA, COLUMNAS_SALIDA_SIN_TIPO));
        });
      })
      .then(function (filas) { salidas = filas || []; pintarAgendaPanel(); })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { manejarError(err); return; }
        avisoAgenda(err && err.paraPersona ? err.message : "No se pudo cargar la agenda.");
      })
      .then(function () { $("agenda-recargar").disabled = false; });
  }

  function pintarAgendaPanel() {
    var cuerpo = $("agenda-cuerpo");
    cuerpo.replaceChildren();
    salidas.forEach(function (s) {
      var tr = document.createElement("tr");
      // El evento informativo no tiene hora: en la lista solo va el día
      tr.appendChild(td(s.tipo === "informativo" ? formatoDiaAgenda.format(new Date(s.fecha)) : formatoFechaHora.format(new Date(s.fecha))));
      tr.appendChild(td(s.titulo));
      tr.appendChild(td(s.tipo === "informativo" ? "Informativo" : (NIVEL_SALIDA[s.nivel] || "—")));
      var celdaEstado = document.createElement("td");
      var chip = document.createElement("span");
      chip.className = "estado estado--" + (CLASE_ESTADO_SALIDA[s.estado] || "inactivo");
      chip.textContent = ESTADO_SALIDA[s.estado] || s.estado;
      celdaEstado.appendChild(chip);
      tr.appendChild(celdaEstado);
      var acciones = document.createElement("td");
      acciones.appendChild(boton("Editar", "boton--borde-oscuro", function () { abrirSalida(s); },
        "Editar la salida " + s.titulo));
      if (esAdmin()) {
        acciones.appendChild(boton("Borrar", "boton--borde-oscuro", function () { borrarSalida(s); },
          "Borrar la salida " + s.titulo));
      }
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
    $("agenda-vacia").hidden = salidas.length > 0;
  }

  function abrirSalida(s) {
    formSalida.reset();
    salidaActual = s ? s.id : null;
    flyerActual = s && s.flyer_ruta ? s.flyer_ruta : null;
    vistaPrevia($("salida-flyer-vista"), flyerActual ? urlPublica(flyerActual) : "", false, s ? s.flyer_alt : "");
    $("s-flyer-alt").value = s && s.flyer_alt ? s.flyer_alt : "";
    $("s-flyer-quitar-caja").hidden = !flyerActual;
    $("salida-titulo-dialogo").textContent = s ? "Editar evento" : "Nuevo evento";
    $("salida-mensaje").hidden = true;
    var el = formSalida.elements;
    if (s) {
      el.titulo.value = s.titulo || "";
      el.fecha.value = aCampoFecha(s.fecha).slice(0, 10);
      el.estado.value = s.estado;
      el.tipo.value = s.tipo === "informativo" ? "informativo" : "rodada";
      el.punto_encuentro.value = s.punto_encuentro || "";
      el.nivel.value = s.nivel || "";
      el.distancia_km.value = s.distancia_km === null || s.distancia_km === undefined ? "" : s.distancia_km;
      el.lider.value = s.lider || "";
      el.enlace_inscripcion.value = s.enlace_inscripcion || "";
      el.botones.value = s.botones || botonesDeAntes(s);
      el.descripcion.value = s.descripcion || "";
    }
    // La hora empieza en 00:00; al editar una rodada se muestra la hora que tiene guardada
    var horaGuardada = s && s.tipo !== "informativo" ? aCampoFecha(s.fecha).slice(11) : "00:00";
    ponerReloj("s-hora", Number(horaGuardada.slice(0, 2)));
    ponerReloj("s-minuto", Number(horaGuardada.slice(3, 5)));
    // Para una salida nueva, no se puede elegir una fecha que ya pasó
    el.fecha.min = s ? "" : aCampoFecha(new Date().toISOString()).slice(0, 10);
    ajustarTipoSalida();
    ajustarBotonesSalida();
    dialogoSalida.showModal();
    el.titulo.focus();
  }

  function avisoSalida(texto, ok) {
    var aviso = $("salida-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  $("salida-nueva").addEventListener("click", function () { abrirSalida(null); });
  $("s-tipo").addEventListener("change", ajustarTipoSalida);
  $("s-botones").addEventListener("change", ajustarBotonesSalida);
  // Vista previa del flyer elegido antes de guardar
  $("s-flyer").addEventListener("change", function () {
    var archivo = this.files && this.files[0];
    if (archivo) vistaPrevia($("salida-flyer-vista"), URL.createObjectURL(archivo), false, "");
  });
  $("salida-cerrar").addEventListener("click", function () { dialogoSalida.close(); });
  $("agenda-recargar").addEventListener("click", cargarAgenda);
  $("agenda-pasadas").addEventListener("change", cargarAgenda);

  formSalida.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var el = formSalida.elements;
    var titulo = el.titulo.value.trim();
    var distancia = el.distancia_km.value.trim();
    var informativo = el.tipo.value === "informativo";
    // Validación en el navegador (la base vuelve a validar todo)
    if (titulo.length < 3) {
      avisoSalida("Escribe el nombre " + (informativo ? "del evento" : "de la rodada") + " (mínimo 3 letras).");
      el.titulo.focus(); return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(el.fecha.value)) {
      avisoSalida(informativo ? "Elige la fecha del evento." : "Elige la fecha de salida."); el.fecha.focus(); return;
    }
    var horaRodada = "T" + dosCifras(leerReloj("s-hora")) + ":" + dosCifras(leerReloj("s-minuto"));
    // El informativo no tiene hora: se guarda al final del día para que se vea todo ese día
    var fecha = deCampoFecha(el.fecha.value + (informativo ? HORA_INFORMATIVO : horaRodada));
    if (salidaActual === null && new Date(fecha).getTime() < Date.now()) {
      avisoSalida("Esa fecha ya pasó. Elige una fecha futura."); el.fecha.focus(); return;
    }
    if (informativo) distancia = ""; // el evento informativo no lleva distancia
    if (distancia && !(Number(distancia) > 0 && Number(distancia) <= 500)) {
      avisoSalida("La distancia debe estar entre 1 y 500 km."); el.distancia_km.focus(); return;
    }
    // Enlace de inscripción (rodadas y eventos informativos): solo si los botones incluyen «Inscríbete»,
    // y ahí es obligatorio. Si lo pegan sin «https://» o con «http://», se completa solo, porque la
    // base solo acepta direcciones seguras. Sin «Inscríbete», el enlace no se guarda
    var botones = el.botones.value;
    var enlace = botonesConInscripcion(botones) ? el.enlace_inscripcion.value.trim() : "";
    if (botonesConInscripcion(botones) && !enlace) {
      avisoSalida("Para mostrar «Inscríbete», pega el enlace de inscripción (o elige solo «Asistiré»).");
      el.enlace_inscripcion.focus(); return;
    }
    if (enlace && !/^[a-z][a-z0-9+.-]*:/i.test(enlace)) enlace = "https://" + enlace.replace(/^\/+/, "");
    if (/^http:\/\//i.test(enlace)) enlace = "https://" + enlace.slice(7);
    if (enlace) el.enlace_inscripcion.value = enlace;
    if (enlace && !(/^https:\/\/[^\s<>"]+$/.test(enlace) && enlace.length >= 12 && enlace.length <= 500)) {
      avisoSalida("Revisa el enlace de inscripción: cópialo completo de la barra de direcciones, sin espacios.");
      el.enlace_inscripcion.focus(); return;
    }
    var datos = {
      titulo: titulo,
      fecha: fecha,
      estado: el.estado.value,
      tipo: informativo ? "informativo" : "rodada",
      punto_encuentro: el.punto_encuentro.value.trim() || null,
      nivel: informativo ? null : (el.nivel.value || null),
      distancia_km: distancia ? Number(distancia) : null,
      lider: informativo ? null : (el.lider.value.trim() || null),
      descripcion: el.descripcion.value.trim() || null,
      enlace_inscripcion: enlace || null,
      botones: botones
    };
    // Flyer: uno nuevo (se achica y se sube antes de guardar), quitar el actual o dejarlo igual
    var archivoFlyer = $("s-flyer").files && $("s-flyer").files[0];
    var quitarFlyer = $("s-flyer-quitar").checked && !archivoFlyer;
    var altFlyer = $("s-flyer-alt").value.trim();
    // La descripción es opcional: si la dejan vacía, se usa el nombre del evento
    if (altFlyer.length < 5) altFlyer = ("Flyer de " + titulo).slice(0, 200);
    var anterior = flyerActual;
    var nuevo = null;
    var guardar = $("salida-guardar");
    guardar.disabled = true; // evita el doble clic
    if (archivoFlyer) avisoSalida("Subiendo el flyer… no cierres esta ventana.", true);
    var subida = archivoFlyer
      ? achicarFoto(archivoFlyer, 2000).then(function (listo) {
          nuevo = nombreArchivo("salidas", "flyer", listo.extension);
          return subirArchivo(nuevo, listo.blob);
        })
      : Promise.resolve(null);
    var pedido = subida.then(function () {
      if (nuevo) { datos.flyer_ruta = nuevo; datos.flyer_alt = altFlyer; }
      else if (quitarFlyer) { datos.flyer_ruta = null; datos.flyer_alt = null; }
      else if (flyerActual) { datos.flyer_alt = altFlyer; }
      var enviar = function (cuerpo) {
        return salidaActual === null
          ? api("salidas", { metodo: "POST", cuerpo: cuerpo })
          : api("salidas?id=eq." + salidaActual, { metodo: "PATCH", cuerpo: cuerpo });
      };
      return enviar(datos).catch(function (err) {
        // Sin la migración de los botones, se guarda igual sin ese dato si lo elegido es lo de antes
        // («Asistiré», más «Inscríbete» si hay enlace); otra elección necesita la migración
        if (!err || err.message === "sin-sesion" || datos.botones !== botonesDeAntes(datos)) throw err;
        var sinBotones = Object.assign({}, datos);
        delete sinBotones.botones;
        return enviar(sinBotones).catch(function (err2) {
          // Sin la migración del enlace de inscripción, una salida sin enlace se guarda igual sin ese dato
          if (!err2 || err2.message === "sin-sesion" || sinBotones.enlace_inscripcion) throw err2;
          delete sinBotones.enlace_inscripcion;
          return enviar(sinBotones);
        });
      });
    });
    pedido
      .then(function () {
        // El flyer anterior ya no se usa: se borra de la carpeta
        if (anterior && (nuevo || quitarFlyer)) borrarArchivo(anterior);
        dialogoSalida.close();
        var listo = datos.estado === "borrador"
          ? "Salida guardada como borrador: todavía no se ve en el sitio."
          : "Salida guardada. Ya se ve en la portada del sitio.";
        return cargarAgenda().then(function () { avisoAgenda(listo, true); });
      })
      .catch(function (err) {
        if (nuevo) borrarArchivo(nuevo); // la salida no se guardó: no dejar el flyer suelto
        if (err && err.message === "sin-sesion") { dialogoSalida.close(); manejarError(err); return; }
        avisoSalida(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { guardar.disabled = false; });
  });

  function borrarSalida(s) {
    if (!esAdmin()) return;
    if (!window.confirm("¿Borrar la salida «" + s.titulo + "»? Si solo cambió de plan, mejor edítala y márcala como cancelada.")) return;
    api("salidas?id=eq." + s.id, { metodo: "DELETE" })
      .then(function () { if (s.flyer_ruta) borrarArchivo(s.flyer_ruta); })
      .then(cargarAgenda)
      .then(function () { avisoAgenda("Salida borrada.", true); })
      .catch(manejarError);
  }

  // =================================================== Textos del sitio
  // Al guardar, el texto queda publicado de una vez (rpc/guardar_texto; decisión del usuario,
  // 2026-12-10). Historia, misión, visión y valores (solo_admin) solo los cambian
  // administradores. La base vuelve a validar quién llama, el largo y el formato.
  var textos = [];
  var textoActual = null;
  var originales = null; // textos que trae index.html (respaldo), leídos una sola vez
  var dialogoTexto = $("texto");
  var formTexto = $("texto-form");
  var AYUDA_FORMATO = {
    linea: "Escríbelo en una sola línea.",
    parrafos: "Deja una línea en blanco entre un párrafo y otro.",
    lista: "Escribe un punto por línea (máximo 15).",
    numero: "Solo el número, sin puntos ni letras."
  };

  // Lee de la página de inicio el texto que se ve hoy cuando no hay nada guardado
  function cargarOriginales() {
    if (originales) return Promise.resolve(originales);
    return fetch("/", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (html) {
        originales = {};
        var doc = new DOMParser().parseFromString(html, "text/html");
        doc.querySelectorAll("[data-texto]").forEach(function (el) {
          var formato = el.getAttribute("data-formato") || "linea";
          var valor;
          if (formato === "lista") {
            valor = Array.prototype.map.call(el.querySelectorAll("li"), function (li) { return li.textContent.trim(); }).join("\n");
          } else if (formato === "parrafos") {
            valor = Array.prototype.map.call(el.querySelectorAll("p"), function (p) { return p.textContent.trim(); }).join("\n\n");
          } else if (formato === "numero") {
            valor = el.getAttribute("data-contar") || el.textContent.trim();
          } else {
            valor = el.textContent.replace(/\s+/g, " ").trim();
          }
          originales[el.getAttribute("data-texto")] = valor;
        });
        return originales;
      })
      .catch(function () { originales = {}; return originales; });
  }

  function avisoTextos(texto, ok) {
    var aviso = $("textos-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  function cargarTextos() {
    avisoTextos("");
    $("textos-recargar").disabled = true;
    return Promise.all([
      api("textos?select=clave,seccion,etiqueta,formato,max_caracteres,ayuda,solo_admin,publicado,publicado_en&order=orden.asc"),
      api("medios?select=clave,seccion,etiqueta,tipo,ayuda,ruta,alt&order=orden.asc"),
      cargarOriginales()
    ])
      .then(function (res) {
        textos = res[0] || [];
        medios = res[1] || [];
        pintarTextos();
        pintarMedios();
        return cargarAliados();
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { manejarError(err); return; }
        avisoTextos(err && err.paraPersona ? err.message : "No se pudieron cargar los textos y las fotos.");
      })
      .then(function () { $("textos-recargar").disabled = false; });
  }

  function chipTexto(clase, texto) {
    var celda = document.createElement("td");
    var chip = document.createElement("span");
    chip.className = "estado estado--" + clase;
    chip.textContent = texto;
    celda.appendChild(chip);
    return celda;
  }

  function puedeEditarTexto(t) { return !t.solo_admin || esAdmin(); }

  function pintarTextos() {
    var cuerpo = $("textos-cuerpo");
    cuerpo.replaceChildren();
    textos.forEach(function (t) {
      var tr = document.createElement("tr");
      tr.appendChild(td(t.seccion));
      tr.appendChild(td(t.etiqueta));
      tr.appendChild(t.publicado ? chipTexto("aprobado", "Editado") : chipTexto("inactivo", "Texto original"));
      var acciones = document.createElement("td");
      if (puedeEditarTexto(t)) {
        acciones.appendChild(boton("Editar", "boton--borde-oscuro", function () { abrirTexto(t); }, "Editar " + t.etiqueta));
      } else {
        acciones.textContent = "Solo administradores";
      }
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
  }

  function lineaDeAyuda(t) {
    return [t.ayuda, AYUDA_FORMATO[t.formato], "Máximo " + t.max_caracteres + " caracteres."]
      .filter(Boolean).join(" ");
  }

  function contarTexto() {
    if (!textoActual) return;
    var n = $("texto-contenido").value.trim().length;
    var c = $("texto-contador");
    c.textContent = n + " de " + textoActual.max_caracteres + " caracteres";
    c.classList.toggle("es-excedido", n > textoActual.max_caracteres);
  }

  function abrirTexto(t) {
    textoActual = t;
    var original = (originales && originales[t.clave]) || "";
    $("texto-titulo").textContent = t.etiqueta;
    $("texto-etiqueta").textContent = t.etiqueta + " (" + t.seccion + ")";
    $("texto-ayuda").textContent = lineaDeAyuda(t);
    $("texto-mensaje").hidden = true;
    var area = $("texto-contenido");
    area.value = t.publicado || original;
    area.rows = t.formato === "linea" || t.formato === "numero" ? 2 : 8;
    $("texto-actual").textContent = t.publicado || original || "(Todavía no aparece en el sitio: se mostrará cuando lo guardes.)";
    $("texto-retirar").disabled = !t.publicado;
    contarTexto();
    dialogoTexto.showModal();
    area.focus();
  }

  function avisoTexto(texto, ok) {
    var aviso = $("texto-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  // Validación en el navegador con los mismos límites de la base (la base vuelve a validar)
  function validarTexto(valor) {
    var t = textoActual;
    if (!valor) return "Escribe el texto. Si quieres el texto original, usa «Volver al texto original».";
    if (valor.length > t.max_caracteres) return "Máximo " + t.max_caracteres + " caracteres; tienes " + valor.length + ".";
    if ((t.formato === "linea" || t.formato === "numero") && valor.indexOf("\n") !== -1) return "Este texto va en una sola línea.";
    if (t.formato === "numero" && !/^\d{1,6}$/.test(valor)) return "Escribe solo el número, sin puntos ni letras.";
    if (t.formato === "lista") {
      var puntos = valor.split("\n").filter(function (l) { return l.trim(); });
      if (puntos.length > 15) return "Máximo 15 puntos; tienes " + puntos.length + ".";
      if (puntos.some(function (l) { return l.trim().length > 200; })) return "Cada punto admite máximo 200 caracteres.";
    }
    return "";
  }

  function botonesTexto(activos) {
    $("texto-guardar").disabled = !activos;
    $("texto-retirar").disabled = !activos || !(textoActual && textoActual.publicado);
  }

  function enviarTexto(ruta, cuerpo, listo) {
    botonesTexto(false); // evita el doble clic
    api(ruta, { metodo: "POST", cuerpo: cuerpo })
      .then(function () {
        dialogoTexto.close();
        return cargarTextos().then(function () { avisoTextos(listo, true); });
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { dialogoTexto.close(); manejarError(err); return; }
        avisoTexto(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesTexto(true); });
  }

  $("textos-recargar").addEventListener("click", cargarTextos);
  $("texto-cerrar").addEventListener("click", function () { dialogoTexto.close(); });
  $("texto-contenido").addEventListener("input", contarTexto);
  formTexto.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var valor = $("texto-contenido").value.replace(/\r/g, "").trim();
    var error = validarTexto(valor);
    if (error) { avisoTexto(error); $("texto-contenido").focus(); return; }
    enviarTexto("rpc/guardar_texto", { p_clave: textoActual.clave, p_contenido: valor },
      "Guardado. Ya se ve en el sitio (recarga la página de inicio para verlo).");
  });
  $("texto-retirar").addEventListener("click", function () {
    if (!textoActual || !textoActual.publicado) return;
    if (!window.confirm("¿Volver al texto original de «" + textoActual.etiqueta + "»? Se pierde el texto que escribieron.")) return;
    enviarTexto("rpc/retirar_texto", { p_clave: textoActual.clave }, "Listo: el sitio volvió al texto original.");
  });

  // =================================================== Archivos (fotos, videos y flyers)
  // Se guardan en la carpeta pública «medios» de Supabase Storage. Las fotos se achican en el
  // navegador (WebP, o JPG si el navegador no sabe hacer WebP) para que el sitio cargue rápido
  // con datos móviles. Cada archivo lleva un nombre nuevo; el anterior se borra después.
  var MAX_ORIGINAL = 30 * 1024 * 1024; // foto tal como sale del celular
  var MAX_VIDEO = 25 * 1024 * 1024;    // mismo límite de la carpeta en Supabase

  function errorPersona(texto) { var e = new Error(texto); e.paraPersona = true; return e; }

  function urlPublica(ruta) { return URL_BASE + "/storage/v1/object/public/medios/" + ruta; }

  function nombreArchivo(carpeta, base, extension) {
    var azar = Math.random().toString(36).slice(2, 8);
    return carpeta + "/" + base.replace(/_/g, "-") + "-" + Date.now().toString(36) + azar + "." + extension;
  }

  // Achica una foto a un lado máximo y la convierte a WebP (o JPG)
  function achicarFoto(archivo, maximo) {
    return new Promise(function (resolver, rechazar) {
      if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
        rechazar(errorPersona("Usa una foto JPG, PNG o WebP."));
        return;
      }
      if (archivo.size > MAX_ORIGINAL) {
        rechazar(errorPersona("La foto pesa más de 30 MB. Elige otra."));
        return;
      }
      var url = URL.createObjectURL(archivo);
      var img = new Image();
      img.onload = function () {
        var escala = Math.min(1, maximo / Math.max(img.naturalWidth, img.naturalHeight));
        var lienzo = document.createElement("canvas");
        lienzo.width = Math.round(img.naturalWidth * escala);
        lienzo.height = Math.round(img.naturalHeight * escala);
        lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
        URL.revokeObjectURL(url);
        lienzo.toBlob(function (webp) {
          if (webp && webp.type === "image/webp") { resolver({ blob: webp, extension: "webp" }); return; }
          lienzo.toBlob(function (jpg) {
            if (jpg) resolver({ blob: jpg, extension: "jpg" });
            else rechazar(errorPersona("No se pudo preparar la foto. Intenta con otra."));
          }, "image/jpeg", 0.85);
        }, "image/webp", 0.82);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        rechazar(errorPersona("No se pudo leer la foto. Usa una foto JPG, PNG o WebP."));
      };
      img.src = url;
    });
  }

  function subirArchivo(ruta, blob) {
    return sesionVigente().then(function (s) {
      return fetch(URL_BASE + "/storage/v1/object/medios/" + ruta, {
        method: "POST",
        headers: {
          apikey: CLAVE,
          Authorization: "Bearer " + s.access_token,
          "Content-Type": blob.type,
          "cache-control": "max-age=31536000",
          "x-upsert": "false"
        },
        body: blob
      });
    }).then(function (r) {
      if (r.status === 401) { borrarSesion(); throw new Error("sin-sesion"); }
      if (!r.ok) {
        throw errorPersona(r.status === 413 ? "El archivo pesa demasiado (máximo 25 MB)."
          : "No se pudo subir el archivo. Revisa tu conexión e intenta de nuevo.");
      }
      return ruta;
    });
  }

  // Borra un archivo que ya no se usa; si falla, no pasa nada grave (queda guardado sin usarse)
  function borrarArchivo(ruta) {
    if (!ruta) return Promise.resolve();
    return sesionVigente().then(function (s) {
      return fetch(URL_BASE + "/storage/v1/object/medios/" + ruta, {
        method: "DELETE",
        headers: { apikey: CLAVE, Authorization: "Bearer " + s.access_token }
      });
    }).catch(function () {});
  }

  // Muestra en un recuadro la foto o el video que hay ahora (o un aviso si no hay)
  function vistaPrevia(caja, url, esVideo, alt) {
    caja.replaceChildren();
    if (!url) {
      var vacio = document.createElement("p");
      vacio.className = "formulario__nota";
      vacio.textContent = "Todavía no hay nada puesto aquí.";
      caja.appendChild(vacio);
      return;
    }
    var el = document.createElement(esVideo ? "video" : "img");
    el.src = url;
    if (esVideo) { el.muted = true; el.controls = true; el.playsInline = true; }
    else el.alt = alt || "";
    caja.appendChild(el);
  }

  // =================================================== Fotos y videos de las secciones
  var medios = [];
  var medioActual = null;
  var dialogoMedio = $("medio");

  function pintarMedios() {
    var cuerpo = $("medios-cuerpo");
    cuerpo.replaceChildren();
    medios.forEach(function (m) {
      var tr = document.createElement("tr");
      tr.appendChild(td(m.seccion));
      tr.appendChild(td(m.etiqueta));
      tr.appendChild(m.ruta ? chipTexto("aprobado", m.tipo === "video" ? "Video puesto" : "Foto puesta")
        : chipTexto("inactivo", m.tipo === "video" ? "Sin video" : "Sin foto"));
      var acciones = document.createElement("td");
      acciones.appendChild(boton(m.ruta ? "Cambiar" : "Poner", "boton--borde-oscuro", function () { abrirMedio(m); },
        "Cambiar " + m.etiqueta));
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
  }

  function avisoMedio(texto, ok) {
    var aviso = $("medio-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  function abrirMedio(m) {
    medioActual = m;
    var esVideo = m.tipo === "video";
    $("medio-form").reset();
    $("medio-titulo").textContent = m.etiqueta;
    $("medio-ayuda").textContent = m.ayuda || "";
    $("medio-mensaje").hidden = true;
    $("medio-archivo").accept = esVideo ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp";
    $("medio-etiqueta-archivo").textContent = esVideo ? "Elige el video (MP4 o WebM, máximo 25 MB)" : "Elige la foto (JPG, PNG o WebP)";
    $("medio-alt-caja").hidden = esVideo;
    $("medio-alt").value = m.alt || "";
    $("medio-quitar").disabled = !m.ruta;
    vistaPrevia($("medio-vista"), m.ruta ? urlPublica(m.ruta) : "", esVideo, m.alt);
    dialogoMedio.showModal();
  }

  function botonesMedio(activos) {
    $("medio-guardar").disabled = !activos;
    $("medio-quitar").disabled = !activos || !(medioActual && medioActual.ruta);
  }

  $("medio-cerrar").addEventListener("click", function () { dialogoMedio.close(); });

  // Vista previa del archivo elegido antes de subirlo
  $("medio-archivo").addEventListener("change", function () {
    var archivo = this.files && this.files[0];
    if (!archivo || !medioActual) return;
    vistaPrevia($("medio-vista"), URL.createObjectURL(archivo), medioActual.tipo === "video", "");
  });

  $("medio-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var m = medioActual;
    var archivo = $("medio-archivo").files && $("medio-archivo").files[0];
    var alt = $("medio-alt").value.trim();
    var esVideo = m.tipo === "video";
    if (!archivo && !(m.ruta && !esVideo)) { avisoMedio(esVideo ? "Elige un video." : "Elige una foto."); return; }
    // La descripción es opcional: si la dejan vacía, se usa el nombre del espacio
    if (!esVideo && alt.length < 5) alt = m.etiqueta.slice(0, 200);
    if (archivo && esVideo) {
      if (!/^video\/(mp4|webm)$/.test(archivo.type)) { avisoMedio("Usa un video MP4 o WebM."); return; }
      if (archivo.size > MAX_VIDEO) { avisoMedio("El video pesa más de 25 MB. Recórtalo o comprímelo."); return; }
    }
    botonesMedio(false);
    avisoMedio(archivo ? "Subiendo… no cierres esta ventana." : "Guardando…", true);
    var nueva = null;
    var preparar = !archivo
      ? Promise.resolve(m.ruta) // solo cambió la descripción de la foto
      : (esVideo
        ? Promise.resolve({ blob: archivo, extension: archivo.type === "video/webm" ? "webm" : "mp4" })
        : achicarFoto(archivo, m.clave.indexOf("portada") === 0 ? 1920 : 1600))
        .then(function (listo) {
          nueva = nombreArchivo("secciones", m.clave, listo.extension);
          return subirArchivo(nueva, listo.blob);
        });
    preparar
      .then(function (ruta) {
        return api("rpc/guardar_medio", { metodo: "POST", cuerpo: { p_clave: m.clave, p_ruta: ruta, p_alt: esVideo ? "" : alt } });
      })
      .then(function (r) {
        if (nueva && r && r.anterior && r.anterior !== nueva) borrarArchivo(r.anterior);
        dialogoMedio.close();
        return cargarTextos().then(function () { avisoTextos("Listo: ya se ve en el sitio (recarga la página de inicio).", true); });
      })
      .catch(function (err) {
        if (nueva) borrarArchivo(nueva); // no dejar archivos sueltos si algo falló
        if (err && err.message === "sin-sesion") { dialogoMedio.close(); manejarError(err); return; }
        avisoMedio(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesMedio(true); });
  });

  $("medio-quitar").addEventListener("click", function () {
    var m = medioActual;
    if (!m || !m.ruta) return;
    if (!window.confirm("¿Quitar «" + m.etiqueta + "» del sitio?")) return;
    botonesMedio(false);
    api("rpc/quitar_medio", { metodo: "POST", cuerpo: { p_clave: m.clave } })
      .then(function (r) {
        if (r && r.anterior) borrarArchivo(r.anterior);
        dialogoMedio.close();
        return cargarTextos().then(function () { avisoTextos("Listo: se quitó del sitio.", true); });
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { dialogoMedio.close(); manejarError(err); return; }
        avisoMedio(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesMedio(true); });
  });

  // =================================================== Tienda oficial (catálogo; los pedidos llegan por WhatsApp)
  var productos = [];
  var productoActual = null;
  var dialogoProducto = $("producto");
  var DISPONIBILIDAD = { disponible: ["aprobado", "Disponible"], encargo: ["pendiente", "Por encargo"], agotado: ["rechazado", "Agotado"] };
  var formatoPesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  function precioTexto(p) { return p === null || p === undefined ? "Cotiza por WhatsApp" : formatoPesos.format(p); }

  function avisoTienda(texto, ok) {
    var aviso = $("tienda-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  function cargarTienda() {
    avisoTienda("");
    $("tienda-recargar").disabled = true;
    return api("productos?select=id,nombre,descripcion,categoria,precio,tallas,foto_ruta,foto_alt,disponibilidad,orden,visible&order=orden.asc,nombre.asc")
      .then(function (filas) { productos = filas || []; pintarTienda(); })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { manejarError(err); return; }
        productos = [];
        pintarTienda();
        avisoTienda("No se pudieron cargar los productos. Si es la primera vez, falta aplicar la migración de la tienda en Supabase.");
      })
      .then(function () { $("tienda-recargar").disabled = false; });
  }

  function pintarTienda() {
    var cuerpo = $("tienda-cuerpo");
    cuerpo.replaceChildren();
    $("tienda-vacia").hidden = productos.length > 0;
    productos.forEach(function (p) {
      var tr = document.createElement("tr");
      var celdaFoto = document.createElement("td");
      if (p.foto_ruta) {
        var img = document.createElement("img");
        img.className = "aliado__miniatura";
        img.src = urlPublica(p.foto_ruta);
        img.alt = p.foto_alt || "";
        img.loading = "lazy";
        celdaFoto.appendChild(img);
      } else {
        celdaFoto.textContent = "Sin foto";
      }
      tr.appendChild(celdaFoto);
      tr.appendChild(td(p.nombre + (p.tallas && p.tallas.length ? " (" + p.tallas.join(", ") + ")" : "")));
      tr.appendChild(td(precioTexto(p.precio)));
      var d = DISPONIBILIDAD[p.disponibilidad] || ["inactivo", p.disponibilidad];
      tr.appendChild(chipTexto(d[0], d[1]));
      tr.appendChild(p.visible ? chipTexto("aprobado", "Se ve") : chipTexto("inactivo", "Oculto"));
      var acciones = document.createElement("td");
      acciones.appendChild(boton("Editar", "boton--borde-oscuro", function () { abrirProducto(p); }, "Editar " + p.nombre));
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
  }

  function avisoProducto(texto, ok) {
    var aviso = $("producto-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  function casillasTallas() { return Array.prototype.slice.call(document.querySelectorAll('#producto-form input[name="tallas"]')); }

  function abrirProducto(p) {
    productoActual = p;
    $("producto-form").reset();
    $("producto-titulo").textContent = p ? "Editar producto" : "Nuevo producto";
    $("producto-mensaje").hidden = true;
    $("p-nombre").value = p ? p.nombre : "";
    $("p-categoria").value = p ? p.categoria : "jersey";
    $("p-precio").value = p && p.precio !== null ? String(p.precio) : "";
    $("p-descripcion").value = p ? p.descripcion : "";
    casillasTallas().forEach(function (c) { c.checked = !!(p && p.tallas && p.tallas.indexOf(c.value) >= 0); });
    $("p-disponibilidad").value = p ? p.disponibilidad : "disponible";
    $("p-orden").value = p ? p.orden : (productos.length ? Math.min(999, Math.max.apply(null, productos.map(function (x) { return x.orden; })) + 1) : 0);
    $("p-visible").checked = p ? p.visible : true;
    $("p-foto-alt").value = p ? p.foto_alt : "";
    $("p-foto-quitar-caja").hidden = !(p && p.foto_ruta);
    $("p-foto-etiqueta").textContent = p && p.foto_ruta ? "Cambiar la foto (déjalo vacío para conservar la actual)" : "Foto del producto (JPG, PNG o WebP)";
    $("producto-borrar").hidden = !p || !esAdmin();
    vistaPrevia($("producto-vista"), p && p.foto_ruta ? urlPublica(p.foto_ruta) : "", false, p ? p.foto_alt : "");
    dialogoProducto.showModal();
    $("p-nombre").focus();
  }

  function botonesProducto(activos) {
    $("producto-guardar").disabled = !activos;
    $("producto-borrar").disabled = !activos;
  }

  $("producto-nuevo").addEventListener("click", function () { abrirProducto(null); });
  $("tienda-recargar").addEventListener("click", cargarTienda);
  $("producto-cerrar").addEventListener("click", function () { dialogoProducto.close(); });

  $("p-foto").addEventListener("change", function () {
    var archivo = this.files && this.files[0];
    if (archivo) vistaPrevia($("producto-vista"), URL.createObjectURL(archivo), false, "");
  });

  $("producto-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var p = productoActual;
    var nombre = $("p-nombre").value.trim();
    // El precio se puede escribir con puntos o con el signo de pesos: se dejan solo los números
    var precioCampo = $("p-precio").value.replace(/[$\s.,]/g, "");
    var precio = precioCampo === "" ? null : Number(precioCampo);
    var archivo = $("p-foto").files && $("p-foto").files[0];
    var quitarFoto = $("p-foto-quitar").checked && !archivo;
    var alt = $("p-foto-alt").value.trim();
    var orden = Number($("p-orden").value);
    var tendraFoto = !!archivo || (p && p.foto_ruta && !quitarFoto);
    if (nombre.length < 2) { avisoProducto("Escribe el nombre del producto."); $("p-nombre").focus(); return; }
    if (precio !== null && (!/^\d{1,8}$/.test(precioCampo))) {
      avisoProducto("Escribe el precio solo con números, sin centavos (ej.: 150000), o déjalo vacío."); $("p-precio").focus(); return;
    }
    if (!Number.isInteger(orden) || orden < 0 || orden > 999) { avisoProducto("El orden es un número de 0 a 999."); $("p-orden").focus(); return; }
    // La descripción es opcional: si la dejan vacía, se usa el nombre del producto
    if (tendraFoto && alt.length < 5) alt = ("Foto de " + nombre).slice(0, 200);
    botonesProducto(false);
    avisoProducto(archivo ? "Subiendo la foto… no cierres esta ventana." : "Guardando…", true);
    var nueva = null;
    var preparar = !archivo ? Promise.resolve(quitarFoto ? null : (p ? p.foto_ruta : null))
      : achicarFoto(archivo, 1400).then(function (listo) {
        nueva = nombreArchivo("tienda", "producto", listo.extension);
        return subirArchivo(nueva, listo.blob);
      });
    preparar
      .then(function (ruta) {
        var datos = {
          nombre: nombre,
          categoria: $("p-categoria").value,
          precio: precio,
          descripcion: $("p-descripcion").value.trim(),
          tallas: casillasTallas().filter(function (c) { return c.checked; }).map(function (c) { return c.value; }),
          disponibilidad: $("p-disponibilidad").value,
          orden: orden,
          visible: $("p-visible").checked,
          foto_ruta: ruta,
          foto_alt: ruta ? alt : ""
        };
        return p ? api("productos?id=eq." + p.id, { metodo: "PATCH", cuerpo: datos })
          : api("productos", { metodo: "POST", cuerpo: datos });
      })
      .then(function () {
        // La foto anterior ya no se usa si se cambió o se quitó
        if (p && p.foto_ruta && (nueva || quitarFoto)) borrarArchivo(p.foto_ruta);
        dialogoProducto.close();
        return cargarTienda().then(function () { avisoTienda("Listo: ya se ve en la tienda (recarga la página de la tienda).", true); });
      })
      .catch(function (err) {
        if (nueva) borrarArchivo(nueva); // no dejar archivos sueltos si algo falló
        if (err && err.message === "sin-sesion") { dialogoProducto.close(); manejarError(err); return; }
        avisoProducto(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesProducto(true); });
  });

  $("producto-borrar").addEventListener("click", function () {
    var p = productoActual;
    if (!p || !esAdmin()) return;
    if (!window.confirm("¿Borrar «" + p.nombre + "» de la tienda? Si solo se acabó, mejor márcalo como agotado o desmarca «Mostrar en la tienda».")) return;
    botonesProducto(false);
    api("productos?id=eq." + p.id, { metodo: "DELETE" })
      .then(function () {
        if (p.foto_ruta) borrarArchivo(p.foto_ruta);
        dialogoProducto.close();
        return cargarTienda().then(function () { avisoTienda("Producto borrado.", true); });
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { dialogoProducto.close(); manejarError(err); return; }
        avisoProducto(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesProducto(true); });
  });

  // =================================================== Aliados y patrocinadores (franja de logos del pie)
  var aliados = [];
  var aliadoActual = null;
  var dialogoAliado = $("aliado");

  function avisoAliados(texto, ok) {
    var aviso = $("aliados-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  // Se carga aparte: si la tabla todavía no existe en Supabase, lo demás de la pestaña sigue funcionando
  function cargarAliados() {
    return api("aliados?select=id,nombre,logo_ruta,enlace,orden,activo&order=orden.asc,nombre.asc")
      .then(function (filas) { aliados = filas || []; pintarAliados(); })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { manejarError(err); return; }
        aliados = [];
        pintarAliados();
        avisoAliados("No se pudieron cargar los aliados. Si es la primera vez, falta aplicar la migración de aliados en Supabase.");
      });
  }

  function pintarAliados() {
    var cuerpo = $("aliados-cuerpo");
    cuerpo.replaceChildren();
    $("aliados-vacio").hidden = aliados.length > 0;
    aliados.forEach(function (a) {
      var tr = document.createElement("tr");
      var celdaLogo = document.createElement("td");
      var img = document.createElement("img");
      img.className = "aliado__miniatura";
      img.src = urlPublica(a.logo_ruta);
      img.alt = "Logo de " + a.nombre;
      img.loading = "lazy";
      celdaLogo.appendChild(img);
      tr.appendChild(celdaLogo);
      tr.appendChild(td(a.nombre));
      tr.appendChild(td(String(a.orden)));
      tr.appendChild(a.activo ? chipTexto("aprobado", "Se ve") : chipTexto("inactivo", "Oculto"));
      var acciones = document.createElement("td");
      acciones.appendChild(boton("Editar", "boton--borde-oscuro", function () { abrirAliado(a); }, "Editar " + a.nombre));
      tr.appendChild(acciones);
      cuerpo.appendChild(tr);
    });
  }

  function avisoAliado(texto, ok) {
    var aviso = $("aliado-mensaje");
    aviso.className = "panel__aviso" + (ok ? " panel__aviso--ok" : "");
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  function abrirAliado(a) {
    aliadoActual = a;
    $("aliado-form").reset();
    $("aliado-titulo").textContent = a ? "Editar aliado" : "Nuevo aliado";
    $("aliado-mensaje").hidden = true;
    $("a-nombre").value = a ? a.nombre : "";
    $("a-enlace").value = a && a.enlace ? a.enlace : "";
    $("a-orden").value = a ? a.orden : (aliados.length ? Math.min(999, Math.max.apply(null, aliados.map(function (x) { return x.orden; })) + 1) : 0);
    $("a-activo").checked = a ? a.activo : true;
    $("a-logo-etiqueta").textContent = a ? "Cambiar el logo (déjalo vacío para conservar el actual)" : "Logo (PNG con fondo transparente, JPG o WebP)";
    $("aliado-borrar").hidden = !a || !esAdmin();
    vistaPrevia($("aliado-vista"), a ? urlPublica(a.logo_ruta) : "", false, a ? "Logo de " + a.nombre : "");
    dialogoAliado.showModal();
    $("a-nombre").focus();
  }

  function botonesAliado(activos) {
    $("aliado-guardar").disabled = !activos;
    $("aliado-borrar").disabled = !activos;
  }

  $("aliado-nuevo").addEventListener("click", function () { abrirAliado(null); });
  $("aliado-cerrar").addEventListener("click", function () { dialogoAliado.close(); });

  $("a-logo").addEventListener("change", function () {
    var archivo = this.files && this.files[0];
    if (archivo) vistaPrevia($("aliado-vista"), URL.createObjectURL(archivo), false, "");
  });

  $("aliado-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var a = aliadoActual;
    var nombre = $("a-nombre").value.trim();
    var enlace = $("a-enlace").value.trim();
    // El enlace es opcional. Si lo escriben sin «https://» (por ejemplo www.taller.com) o con
    // «http://», se completa solo, porque la base solo acepta direcciones seguras
    if (enlace && !/^[a-z][a-z0-9+.-]*:/i.test(enlace)) enlace = "https://" + enlace.replace(/^\/+/, "");
    if (/^http:\/\//i.test(enlace)) enlace = "https://" + enlace.slice(7);
    $("a-enlace").value = enlace;
    var orden = Number($("a-orden").value);
    var archivo = $("a-logo").files && $("a-logo").files[0];
    if (nombre.length < 2) { avisoAliado("Escribe el nombre del aliado."); $("a-nombre").focus(); return; }
    if (enlace && !/^https:\/\/[^\s<>"]{4,292}$/.test(enlace)) {
      avisoAliado("Revisa el enlace: cópialo completo de la barra de direcciones del navegador, sin espacios."); $("a-enlace").focus(); return;
    }
    if (!Number.isInteger(orden) || orden < 0 || orden > 999) { avisoAliado("El orden es un número de 0 a 999."); $("a-orden").focus(); return; }
    if (!a && !archivo) { avisoAliado("Elige el logo del aliado."); $("a-logo").focus(); return; }
    botonesAliado(false);
    avisoAliado(archivo ? "Subiendo el logo… no cierres esta ventana." : "Guardando…", true);
    var nueva = null;
    var preparar = !archivo ? Promise.resolve(a.logo_ruta)
      : achicarFoto(archivo, 600).then(function (listo) {
        nueva = nombreArchivo("aliados", "logo", listo.extension);
        return subirArchivo(nueva, listo.blob);
      });
    preparar
      .then(function (ruta) {
        var datos = { nombre: nombre, logo_ruta: ruta, enlace: enlace || null, orden: orden, activo: $("a-activo").checked };
        return a ? api("aliados?id=eq." + a.id, { metodo: "PATCH", cuerpo: datos })
          : api("aliados", { metodo: "POST", cuerpo: datos });
      })
      .then(function () {
        if (nueva && a && a.logo_ruta !== nueva) borrarArchivo(a.logo_ruta); // el logo anterior ya no se usa
        dialogoAliado.close();
        return cargarAliados().then(function () { avisoAliados("Listo: ya se ve en el sitio (recarga la página de inicio).", true); });
      })
      .catch(function (err) {
        if (nueva) borrarArchivo(nueva); // no dejar archivos sueltos si algo falló
        if (err && err.message === "sin-sesion") { dialogoAliado.close(); manejarError(err); return; }
        avisoAliado(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesAliado(true); });
  });

  $("aliado-borrar").addEventListener("click", function () {
    var a = aliadoActual;
    if (!a || !esAdmin()) return;
    if (!window.confirm("¿Borrar a «" + a.nombre + "» de los aliados? Si solo quieres que no se vea por un tiempo, mejor desmarca «Mostrar en el sitio».")) return;
    botonesAliado(false);
    api("aliados?id=eq." + a.id, { metodo: "DELETE" })
      .then(function () {
        borrarArchivo(a.logo_ruta);
        dialogoAliado.close();
        return cargarAliados().then(function () { avisoAliados("Aliado borrado.", true); });
      })
      .catch(function (err) {
        if (err && err.message === "sin-sesion") { dialogoAliado.close(); manejarError(err); return; }
        avisoAliado(err && err.paraPersona ? err.message : "No hay conexión en este momento. Intenta de nuevo.");
      })
      .then(function () { botonesAliado(true); });
  });

  // =================================================== Descarga en Excel (solo administradores)
  $("descargar").addEventListener("click", function () {
    if (!inscripciones.length || !esAdmin()) return;
    var ok = window.confirm(
      "El archivo trae datos de salud y de contacto de emergencia de " + inscripciones.length +
      " personas. Guárdalo en un lugar seguro y no lo compartas por grupos ni redes. ¿Descargar?");
    if (!ok) return;
    var b = $("descargar");
    b.disabled = true;
    // Primero queda el registro de la descarga; si no se puede registrar, no se descarga
    api("rpc/registrar_descarga", { metodo: "POST", cuerpo: { p_cantidad: inscripciones.length } })
      .then(function () {
        var encabezados = CAMPOS.map(function (c) { return c[1]; });
        var filas = inscripciones.map(function (f) {
          return CAMPOS.map(function (c) { return valor(f, c[0], c[2], true); });
        });
        var hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
        window.TyguasExcel.descargar("inscripciones-tyguas-" + hoy + ".xlsx",
          window.TyguasExcel.crear("Inscripciones", encabezados, filas));
      })
      .catch(manejarError)
      .then(function () { b.disabled = false; });
  });

  // =================================================== Inicio
  var retorno = window.TyguasCuentas.leerRetorno();
  if (retorno && retorno.error) {
    mostrarIngreso(retorno.error);
  } else if (retorno) {
    guardarSesion(retorno);
    entrar().catch(function (err) { mostrarIngreso(sinConexion(err) ? "No se pudo entrar. Intenta de nuevo." : err.message); });
  } else if (leerSesion()) {
    entrar().catch(manejarError);
  } else {
    mostrarIngreso("");
  }
})();
