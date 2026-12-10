/* =====================================================================
   TYGUAS del Páramo — panel de líderes (panel.html, dirección /panel)
   - Inicio de sesión con usuario y contraseña de Supabase (cuentas creadas
     por el administrador; no hay registro libre).
   - Solo entra quien está en la tabla «lideres» y activo (la base lo exige con RLS).
   - Lista de inscripciones con filtros, ficha completa de cada una, cambio de
     estado y notas internas (función actualizar_inscripcion, deja registro).
   - Descarga de todas las inscripciones en Excel (queda registro de cada descarga).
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

  var $ = function (id) { return document.getElementById(id); };
  var vistaIngreso = $("vista-ingreso");
  var vistaPanel = $("vista-panel");
  var formIngreso = $("form-ingreso");
  var mensajeIngreso = $("ingreso-mensaje");
  var botonIngresar = $("ingresar");
  var mensajePanel = $("panel-mensaje");
  var cuerpoTabla = $("tabla-cuerpo");
  var ficha = $("ficha");

  var inscripciones = [];
  var lider = null;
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

  // =================================================== Sesión
  function leerSesion() {
    try { return JSON.parse(sessionStorage.getItem(LLAVE_SESION)); } catch (e) { return null; }
  }
  function guardarSesion(datos) {
    sessionStorage.setItem(LLAVE_SESION, JSON.stringify({
      access_token: datos.access_token,
      refresh_token: datos.refresh_token,
      expira: Date.now() + (datos.expires_in || 3600) * 1000,
      correo: datos.user && datos.user.email
    }));
  }
  function borrarSesion() { sessionStorage.removeItem(LLAVE_SESION); }

  function pedirAuth(ruta, cuerpo) {
    return fetch(URL_BASE + "/auth/v1/" + ruta, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CLAVE },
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

  // =================================================== Ingreso y salida
  function mostrarIngreso(texto) {
    vistaPanel.hidden = true;
    vistaIngreso.hidden = false;
    inscripciones = [];
    cuerpoTabla.replaceChildren();
    if (ficha.open) ficha.close();
    if (texto) { mensajeIngreso.textContent = texto; mensajeIngreso.hidden = false; }
    formIngreso.elements.correo.focus();
  }

  formIngreso.addEventListener("submit", function (ev) {
    ev.preventDefault();
    mensajeIngreso.hidden = true;
    var correo = formIngreso.elements.correo.value.trim();
    var clave = formIngreso.elements.contrasena.value;
    if (!correo || !clave) {
      mensajeIngreso.textContent = "Escribe tu correo y tu contraseña.";
      mensajeIngreso.hidden = false;
      return;
    }
    if (!CLAVE) {
      mensajeIngreso.textContent = "El panel todavía no está conectado a la base de datos (falta la clave pública en config.js).";
      mensajeIngreso.hidden = false;
      return;
    }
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
        mensajeIngreso.textContent = err && err.message && err.message !== "Failed to fetch" && err.message !== "sin-sesion"
          ? err.message : "No hay conexión en este momento. Revisa tu internet.";
        mensajeIngreso.hidden = false;
      })
      .then(function () {
        botonIngresar.disabled = false;
        botonIngresar.textContent = "Ingresar";
      });
  });

  // Comprueba que la cuenta sea de un líder activo y abre el panel
  function entrar() {
    return api("lideres?select=nombre,rol,activo").then(function (filas) {
      var yo = (filas || [])[0];
      if (!yo || !yo.activo) {
        cerrarSesion("Tu cuenta no tiene permiso para entrar al panel. Habla con el administrador.");
        return;
      }
      lider = yo;
      $("lider-nombre").textContent = yo.nombre;
      vistaIngreso.hidden = true;
      vistaPanel.hidden = false;
      reiniciarInactividad();
      return cargar();
    });
  }

  function cerrarSesion(texto) {
    var s = leerSesion();
    borrarSesion();
    lider = null;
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

  function pintar() {
    // Conteo por estado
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
      var ver = document.createElement("button");
      ver.type = "button";
      ver.className = "boton boton--chico boton--borde-oscuro";
      ver.textContent = "Ver y actualizar";
      ver.setAttribute("aria-label", "Ver y actualizar la inscripción de " + nombreCompleto(f));
      ver.addEventListener("click", function () { abrirFicha(f.id); });
      celdaVer.appendChild(ver);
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
    pintarFicha(f);
    $("ficha-estado").value = f.estado;
    $("ficha-notas").value = f.notas_lider || "";
    ficha.showModal();
  }

  // Pinta los datos de la ficha (también después de guardar, para mostrar el estado nuevo)
  function pintarFicha(f) {
    $("ficha-titulo").textContent = nombreCompleto(f);

    // Enlace directo a WhatsApp de la persona (solo dígitos, con el 57 de Colombia)
    var wa = $("ficha-whatsapp");
    wa.href = "https://wa.me/57" + String(f.celular).replace(/\D/g, "");

    var cont = $("ficha-datos");
    cont.replaceChildren();
    var grupoActual = null;
    var dl = null;
    CAMPOS.forEach(function (c) {
      if (c[3] === "Acudiente (menores)" && !f.acudiente_nombre) return;
      if (c[0] === "notas_lider") return; // se edita abajo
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
    var boton = $("ficha-guardar");
    var aviso = $("ficha-mensaje");
    boton.disabled = true;
    boton.textContent = "Guardando…";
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
        boton.disabled = false;
        boton.textContent = "Guardar cambios";
      });
  });

  // =================================================== Descarga en Excel
  $("descargar").addEventListener("click", function () {
    if (!inscripciones.length) return;
    var ok = window.confirm(
      "El archivo trae datos de salud y de contacto de emergencia de " + inscripciones.length +
      " personas. Guárdalo en un lugar seguro y no lo compartas por grupos ni redes. ¿Descargar?");
    if (!ok) return;
    var boton = $("descargar");
    boton.disabled = true;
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
      .then(function () { boton.disabled = false; });
  });

  // =================================================== Inicio
  if (leerSesion()) {
    entrar().catch(manejarError);
  } else {
    mostrarIngreso("");
  }
})();
