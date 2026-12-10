/* =====================================================================
   TYGUAS del Páramo — formulario de inscripción por pasos (inscripcion.html)
   - Muestra un paso a la vez, con indicador de progreso.
   - Valida cada paso en el navegador con mensajes en español junto a cada campo.
   - Envía todo a la función inscribirse() de Supabase, que valida otra vez.
   - Cuando el servidor confirma, muestra el número de inscripción y habilita el
     botón «Unirme al grupo» con el enlace que devuelve el servidor.
   El enlace del grupo NO está en este archivo ni en el HTML (CLAUDE.md, 2.2).
   ===================================================================== */
(function () {
  "use strict";

  // Dirección y clave PÚBLICA de Supabase: están en public/js/config.js
  var config = window.TYGUAS_CONFIG || {};
  var SUPABASE_URL = config.supabaseUrl;
  var SUPABASE_CLAVE_PUBLICA = config.supabaseClavePublica;

  var form = document.getElementById("form-inscripcion");
  if (!form) return;

  var pasos = Array.prototype.slice.call(form.querySelectorAll(".paso"));
  var marcas = Array.prototype.slice.call(document.querySelectorAll("#progreso li"));
  var botonAnterior = document.getElementById("f-anterior");
  var botonSiguiente = document.getElementById("f-siguiente");
  var botonEnviar = document.getElementById("f-enviar");
  var botonLimpiar = document.getElementById("f-limpiar");
  var mensaje = document.getElementById("f-mensaje");
  var nacimiento = document.getElementById("f-nacimiento");
  var textoEdad = document.getElementById("f-edad");
  var cajaAcudiente = document.getElementById("f-acudiente");
  var cajaAutorizaAcudiente = document.getElementById("f-acudiente-autoriza-caja");
  var cajaSaludDetalle = document.getElementById("f-salud-detalle-caja");
  var listo = document.getElementById("inscripcion-listo");
  var botonGrupo = document.getElementById("boton-grupo");

  var CELULAR = /^3\d{9}$/;               // celular colombiano: 10 dígitos, empieza por 3
  var TELEFONO = /^(3\d{9}|60\d{8})$/;    // celular o fijo con indicativo 60X
  var CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var INSTAGRAM = /^@?[A-Za-z0-9._]{1,30}$/;
  var ENLACE_GRUPO = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/;

  var actual = 0;        // paso que se ve (0 a 5)
  var enviando = false;  // evita el doble clic
  var enviado = false;
  var hayCambios = false;
  var tokenCuenta = "";      // sesión de Google o Microsoft: solo en memoria, nunca se guarda
  var yendoACuenta = false;  // al ir a Google o Microsoft no se muestra el aviso de salir

  nacimiento.max = fechaLocal(new Date()); // no se puede nacer en el futuro

  // ---------- Utilidades ----------
  function fechaLocal(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  // Deja solo los dígitos y quita el indicativo +57 si lo escribieron
  function soloDigitos(texto) {
    var d = String(texto || "").replace(/\D/g, "");
    if (d.length === 12 && d.indexOf("57") === 0) d = d.slice(2);
    return d;
  }

  function calcularEdad(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || "")) return null;
    var p = valor.split("-").map(Number);
    var hoy = new Date();
    var anios = hoy.getFullYear() - p[0];
    var mes = hoy.getMonth() + 1;
    if (mes < p[1] || (mes === p[1] && hoy.getDate() < p[2])) anios -= 1;
    return anios;
  }

  function esMenor() {
    var e = calcularEdad(nacimiento.value);
    return e !== null && e >= 0 && e < 18;
  }

  function campo(nombre) { return form.elements[nombre]; }
  function texto(nombre) { return (campo(nombre).value || "").trim(); }
  function marcados(nombre) {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="' + nombre + '"]:checked'))
      .map(function (i) { return i.value; });
  }

  // ---------- Mensajes de error junto a cada campo ----------
  // «control» es un input/select/textarea o un fieldset (grupo de opciones).
  function ponerError(control, textoError) {
    var caja = control.tagName === "FIELDSET" ? control : (control.closest(".campo") || control.parentNode);
    var error = caja.querySelector(".campo__error");
    if (!error) {
      error = document.createElement("p");
      error.className = "campo__error";
      error.id = "error-" + (control.id || control.querySelector("input").name);
      caja.appendChild(error);
    }
    error.textContent = textoError;
    caja.classList.add("es-invalido");
    if (control.tagName !== "FIELDSET") {
      control.setAttribute("aria-invalid", "true");
      var desc = (control.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
      if (desc.indexOf(error.id) === -1) desc.push(error.id);
      control.setAttribute("aria-describedby", desc.join(" "));
    }
  }

  function quitarErrores(contenedor) {
    contenedor.querySelectorAll(".campo__error").forEach(function (e) { e.remove(); });
    contenedor.querySelectorAll(".es-invalido").forEach(function (c) { c.classList.remove("es-invalido"); });
    contenedor.querySelectorAll("[aria-invalid]").forEach(function (c) { c.removeAttribute("aria-invalid"); });
  }

  function mostrarMensaje(t) { mensaje.textContent = t; mensaje.hidden = false; }
  function ocultarMensaje() { mensaje.hidden = true; mensaje.textContent = ""; }

  // ---------- Validación de un paso ----------
  // Devuelve el primer control con error (para llevar el foco ahí) o null.
  function validarPaso(i) {
    var paso = pasos[i];
    quitarErrores(paso);
    var errores = [];
    function error(control, t) { ponerError(control, t); errores.push(control); }

    // 1) Reglas generales a partir del HTML (required, minlength, correo)
    paso.querySelectorAll("input, select, textarea").forEach(function (c) {
      if (c.closest("[hidden]") || c.type === "radio" || c.type === "checkbox" || !c.name) return;
      var v = (c.value || "").trim();
      if (c.required && v === "") {
        error(c, c.tagName === "SELECT" ? "Elige una opción." : "Completa este campo.");
      } else if (v !== "" && c.minLength > 0 && v.length < c.minLength) {
        error(c, "Escribe al menos " + c.minLength + " letras.");
      } else if (v !== "" && c.type === "email" && !CORREO.test(v)) {
        error(c, "Revisa el correo: debe ser como nombre@correo.com.");
      }
    });

    // 2) Grupos de opciones obligatorios (Sí/No y selección múltiple)
    paso.querySelectorAll("fieldset[data-requerido]").forEach(function (g) {
      if (g.closest("[hidden]")) return;
      if (!g.querySelector("input:checked")) {
        error(g, g.querySelector("input[type=checkbox]") ? "Elige al menos una opción." : "Elige una opción.");
      }
    });

    // 3) Casillas obligatorias (autorizaciones)
    paso.querySelectorAll(".campo--casilla input[required]").forEach(function (c) {
      if (!c.closest("[hidden]") && !c.checked) error(c, "Debes marcar esta casilla para inscribirte.");
    });

    // 4) Reglas propias de cada paso
    var n = i + 1;
    if (n === 1 && nacimiento.value) {
      var e = calcularEdad(nacimiento.value);
      if (e === null || e < 0 || e > 100) error(nacimiento, "Revisa tu fecha de nacimiento.");
    }
    if (n === 2) {
      if (texto("celular") && !CELULAR.test(soloDigitos(texto("celular")))) {
        error(campo("celular"), "Escribe tu celular de 10 dígitos (empieza por 3).");
      }
      if (texto("instagram") && !INSTAGRAM.test(texto("instagram"))) {
        error(campo("instagram"), "Escribe solo tu usuario, por ejemplo @tyguas.");
      }
    }
    if (n === 3) {
      var emergencia = soloDigitos(texto("emergencia_celular"));
      if (texto("emergencia_celular") && !TELEFONO.test(emergencia)) {
        error(campo("emergencia_celular"), "Escribe un número de 10 dígitos.");
      } else if (emergencia && emergencia === soloDigitos(texto("celular"))) {
        error(campo("emergencia_celular"), "Debe ser un número distinto al tuyo.");
      }
      if (texto("emergencia_alterno") && !TELEFONO.test(soloDigitos(texto("emergencia_alterno")))) {
        error(campo("emergencia_alterno"), "Escribe un número de 10 dígitos o déjalo vacío.");
      }
      if (esMenor()) {
        if (texto("acudiente_nombre").length < 3) error(campo("acudiente_nombre"), "Escribe el nombre completo del acudiente.");
        if (texto("acudiente_relacion").length < 2) error(campo("acudiente_relacion"), "Escribe la relación contigo.");
        if (!TELEFONO.test(soloDigitos(texto("acudiente_celular")))) error(campo("acudiente_celular"), "Escribe el celular del acudiente (10 dígitos).");
        if (!CORREO.test(texto("acudiente_correo"))) error(campo("acudiente_correo"), "Escribe el correo del acudiente.");
      }
    }
    if (n === 6 && esMenor() && !campo("acudiente_autoriza").checked) {
      error(campo("acudiente_autoriza"), "El acudiente debe marcar esta casilla.");
    }

    return errores.length ? errores[0] : null;
  }

  function enfocar(control) {
    var destino = control.tagName === "FIELDSET" ? control.querySelector("input") : control;
    destino.focus();
  }

  // ---------- Navegación entre pasos ----------
  function irA(i, conFoco) {
    actual = i;
    pasos.forEach(function (p, k) { p.classList.toggle("es-actual", k === i); });
    marcas.forEach(function (m, k) {
      m.classList.toggle("es-hecho", k < i);
      m.classList.toggle("es-actual", k === i);
      if (k === i) m.setAttribute("aria-current", "step"); else m.removeAttribute("aria-current");
    });
    botonAnterior.hidden = i === 0;
    botonSiguiente.hidden = i === pasos.length - 1;
    botonEnviar.hidden = i !== pasos.length - 1;
    ocultarMensaje();
    if (conFoco) {
      document.getElementById("progreso").scrollIntoView({ block: "start" });
      pasos[i].querySelector("h2").setAttribute("tabindex", "-1");
      pasos[i].querySelector("h2").focus({ preventScroll: true });
    }
  }

  botonSiguiente.addEventListener("click", function () {
    var malo = validarPaso(actual);
    if (malo) {
      mostrarMensaje("Revisa los campos marcados en rojo para continuar.");
      enfocar(malo);
      return;
    }
    irA(actual + 1, true);
  });

  botonAnterior.addEventListener("click", function () { irA(actual - 1, true); });

  // ---------- Partes que aparecen según las respuestas ----------
  function revisarEdad() {
    var e = calcularEdad(nacimiento.value);
    textoEdad.textContent = e !== null && e >= 0 && e <= 100 ? "Edad: " + e + " años" : "";
    var menor = esMenor();
    cajaAcudiente.hidden = !menor;
    cajaAutorizaAcudiente.hidden = !menor;
  }
  nacimiento.addEventListener("change", revisarEdad);
  nacimiento.addEventListener("input", revisarEdad);

  function revisarSalud() {
    cajaSaludDetalle.hidden = marcados("salud_consideracion")[0] !== "si";
  }
  form.querySelectorAll('input[name="salud_consideracion"]').forEach(function (r) {
    r.addEventListener("change", revisarSalud);
  });

  // Si la persona corrige un campo, se quita su mensaje de error
  form.addEventListener("input", function (ev) {
    hayCambios = true;
    var caja = ev.target.closest(".es-invalido");
    if (caja) {
      var error = caja.querySelector(".campo__error");
      if (error) error.remove();
      caja.classList.remove("es-invalido");
      ev.target.removeAttribute("aria-invalid");
    }
  });
  form.addEventListener("change", function () { hayCambios = true; });

  // ---------- Aviso antes de salir con datos sin enviar ----------
  window.addEventListener("beforeunload", function (ev) {
    if (hayCambios && !enviado && !yendoACuenta) {
      ev.preventDefault();
      ev.returnValue = "";
    }
  });

  // ---------- Limpiar formulario (con confirmación) ----------
  botonLimpiar.addEventListener("click", function () {
    if (!window.confirm("¿Quieres borrar todo lo que escribiste y empezar de nuevo?")) return;
    form.reset();
    if (tokenCuenta) quitarCuenta(); // al borrar todo también se suelta la cuenta de Google o Microsoft
    quitarErrores(form);
    revisarEdad();
    revisarSalud();
    hayCambios = false;
    irA(0, true);
  });

  // ---------- Armar los datos para el servidor ----------
  function siNo(nombre) {
    var v = marcados(nombre)[0];
    return v === "true" ? true : v === "false" ? false : "";
  }

  function armarDatos() {
    var menor = esMenor();
    return {
      nombres: texto("nombres"),
      apellidos: texto("apellidos"),
      fecha_nacimiento: nacimiento.value,
      genero: texto("genero"),
      ciudad: texto("ciudad"),
      barrio: texto("barrio"),
      celular: soloDigitos(texto("celular")),
      correo: texto("correo").toLowerCase(),
      instagram: texto("instagram").replace(/^@/, ""),
      contacto_preferido: texto("contacto_preferido"),
      emergencia_nombre: texto("emergencia_nombre"),
      emergencia_parentesco: texto("emergencia_parentesco"),
      emergencia_celular: soloDigitos(texto("emergencia_celular")),
      emergencia_alterno: soloDigitos(texto("emergencia_alterno")),
      tipo_sangre: texto("tipo_sangre"),
      eps: texto("eps"),
      salud_consideracion: marcados("salud_consideracion")[0] || "",
      salud_detalle: marcados("salud_consideracion")[0] === "si" ? texto("salud_detalle") : "",
      acudiente_nombre: menor ? texto("acudiente_nombre") : "",
      acudiente_relacion: menor ? texto("acudiente_relacion") : "",
      acudiente_celular: menor ? soloDigitos(texto("acudiente_celular")) : "",
      acudiente_correo: menor ? texto("acudiente_correo").toLowerCase() : "",
      acudiente_autoriza: menor && campo("acudiente_autoriza").checked,
      practica_actualmente: siNo("practica_actualmente"),
      tiempo_practica: texto("tiempo_practica"),
      nivel: texto("nivel"),
      frecuencia: texto("frecuencia"),
      distancia_habitual: texto("distancia_habitual"),
      terrenos: marcados("terrenos"),
      ha_competido: siNo("ha_competido"),
      rutas_montana: siNo("rutas_montana"),
      bici_marca: texto("bici_marca"),
      bici_modelo: texto("bici_modelo"),
      bici_tipo: texto("bici_tipo"),
      bici_rodada: texto("bici_rodada"),
      bici_material: texto("bici_material"),
      bici_frenos: texto("bici_frenos"),
      bici_suspension: texto("bici_suspension"),
      tiene_casco: siNo("tiene_casco"),
      tiene_hidratacion: siNo("tiene_hidratacion"),
      tiene_guantes: siNo("tiene_guantes"),
      tiene_herramientas: siNo("tiene_herramientas"),
      tiene_luces: siNo("tiene_luces"),
      dias: marcados("dias"),
      horario: texto("horario"),
      distancia_preferida: texto("distancia_preferida"),
      actividades: marcados("actividades"),
      quiere_competir: texto("quiere_competir"),
      como_conocio: texto("como_conocio"),
      acepta_datos: campo("acepta_datos").checked,
      acepta_normas: campo("acepta_normas").checked,
      acepta_riesgos: campo("acepta_riesgos").checked,
      confirma_informacion: campo("confirma_informacion").checked,
      acepta_fotos: campo("acepta_fotos").checked,
      sitio_web: campo("sitio_web").value // campo trampa: vacío para las personas
    };
  }

  // ---------- Envío ----------
  function reactivar() {
    enviando = false;
    botonEnviar.disabled = false;
    botonEnviar.textContent = "Enviar inscripción";
    form.removeAttribute("aria-busy");
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (enviando) return;
    ocultarMensaje();

    // Revisa todos los pasos; si alguno tiene errores, lleva a la persona allí
    for (var i = 0; i < pasos.length; i++) {
      var malo = validarPaso(i);
      if (malo) {
        if (i !== actual) irA(i, false);
        mostrarMensaje("Revisa los campos marcados en rojo del paso " + (i + 1) + ".");
        enfocar(malo);
        return;
      }
    }

    if (!SUPABASE_CLAVE_PUBLICA) {
      mostrarMensaje("La inscripción en línea se habilita muy pronto. Mientras tanto, escríbele a Pablo Mariño (305 705 8843) o a Leonel Leal (300 338 8863) por WhatsApp.");
      return;
    }

    enviando = true;
    botonEnviar.disabled = true;
    botonEnviar.textContent = "Enviando…";
    form.setAttribute("aria-busy", "true");

    fetch(SUPABASE_URL + "/rest/v1/rpc/inscribirse", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_CLAVE_PUBLICA,
        // Con cuenta de Google o Microsoft, el servidor liga la inscripción a esa cuenta
        // y usa su correo verificado (migración 20261210200000_cuentas_externas.sql)
        Authorization: "Bearer " + (tokenCuenta || SUPABASE_CLAVE_PUBLICA)
      },
      body: JSON.stringify({ datos: armarDatos() })
    })
      .then(function (respuesta) {
        return respuesta.json().catch(function () { return {}; }).then(function (cuerpo) {
          return { ok: respuesta.ok, cuerpo: cuerpo };
        });
      })
      .then(function (r) {
        if (!r.ok && tokenCuenta && (r.cuerpo.code === "PGRST301" || r.cuerpo.code === "PGRST303")) {
          // La sesión de Google o Microsoft venció (dura una hora)
          quitarCuenta();
          var vencida = new Error("Tu sesión de Google o Microsoft venció. Escribe tu correo y vuelve a enviar.");
          vencida.paraPersona = true;
          throw vencida;
        }
        if (!r.ok) {
          // P0001 = mensaje escrito para la persona en la función inscribirse()
          var error = new Error(r.cuerpo && r.cuerpo.code === "P0001" && r.cuerpo.message
            ? r.cuerpo.message
            : "No pudimos guardar tu inscripción. Revisa los datos e intenta de nuevo, o escríbele a un líder.");
          error.paraPersona = true;
          throw error;
        }
        mostrarListo(r.cuerpo || {});
      })
      .catch(function (err) {
        // Sin respuesta del servidor (sin internet, bloqueo de red): mensaje general
        mostrarMensaje(err && err.paraPersona ? err.message
          : "No hay conexión en este momento. Revisa tu internet e intenta de nuevo.");
        reactivar();
      });
  });

  // ---------- Confirmación y botón del grupo ----------
  function mostrarListo(cuerpo) {
    enviado = true;
    form.hidden = true;
    document.getElementById("progreso").hidden = true;
    listo.hidden = false;
    if (cuerpo.codigo) {
      document.getElementById("listo-codigo").textContent = "Tu número de inscripción es " + cuerpo.codigo + ".";
    }
    if (typeof cuerpo.enlace_grupo === "string" && ENLACE_GRUPO.test(cuerpo.enlace_grupo)) {
      botonGrupo.href = cuerpo.enlace_grupo;
      botonGrupo.hidden = false;
    } else {
      // Si el enlace aún no está cargado en Supabase, un líder agrega a la persona
      document.getElementById("listo-texto").textContent =
        "Ya guardamos tus datos. Uno de los líderes te escribirá por WhatsApp para agregarte al grupo.";
    }
    listo.scrollIntoView({ block: "start" });
    listo.focus({ preventScroll: true });
  }

  // Borra todo lo escrito (también la cuenta de Google o Microsoft) para que nadie más lo vea
  function borrarTodo() {
    form.reset();
    if (tokenCuenta) quitarCuenta();
    hayCambios = false;
  }

  // «Unirme al grupo»: el enlace abre WhatsApp en otra pestaña (target="_blank"; en el celular
  // va directo a la app) y esta pestaña borra los datos y vuelve al inicio. Se usa replace()
  // para que «Atrás» no regrese a la confirmación con el formulario.
  botonGrupo.addEventListener("click", function () {
    if (botonGrupo.hidden || !ENLACE_GRUPO.test(botonGrupo.href)) return;
    borrarTodo();
    window.setTimeout(function () { window.location.replace("/"); }, 400);
  });

  // «Volver al inicio» de la confirmación: también borra los datos y no deja volver atrás
  listo.querySelectorAll('a[href="/"]:not(#boton-grupo)').forEach(function (a) {
    a.addEventListener("click", function (ev) {
      ev.preventDefault();
      borrarTodo();
      window.location.replace("/");
    });
  });

  // ---------- Inscribirse con Google o Microsoft (opcional) ----------
  var atajo = document.getElementById("atajo-cuenta");
  var conectada = document.getElementById("cuenta-conectada");
  var cuentas = window.TyguasCuentas;

  function quitarCuenta() {
    tokenCuenta = "";
    campo("correo").readOnly = false;
    conectada.hidden = true;
    atajo.hidden = false;
  }

  function usarCuenta(token) {
    return cuentas.usuario(token).then(function (u) {
      if (!u || !u.email) throw new Error("sin-correo");
      tokenCuenta = token;
      var n = cuentas.nombreDe(u);
      if (n.nombres && !texto("nombres")) campo("nombres").value = n.nombres;
      if (n.apellidos && !texto("apellidos")) campo("apellidos").value = n.apellidos;
      // El correo lo pone el servidor desde la cuenta; aquí solo se muestra
      campo("correo").value = u.email.toLowerCase();
      campo("correo").readOnly = true;
      document.getElementById("cuenta-conectada-texto").textContent =
        "Usarás el correo " + u.email.toLowerCase() + ". Revisa tus nombres y completa el resto. ";
      atajo.hidden = true;
      conectada.hidden = false;
    });
  }

  if (cuentas && SUPABASE_CLAVE_PUBLICA) {
    atajo.hidden = false;
    atajo.querySelectorAll("[data-proveedor]").forEach(function (b) {
      b.addEventListener("click", function () {
        yendoACuenta = true;
        cuentas.ir(b.getAttribute("data-proveedor"), window.location.origin + "/inscripcion");
      });
    });
    document.getElementById("cuenta-quitar").addEventListener("click", function () {
      quitarCuenta();
      campo("correo").value = "";
      campo("correo").focus();
    });
    var retorno = cuentas.leerRetorno();
    if (retorno && retorno.error) {
      mostrarMensaje("No se pudo usar esa cuenta: " + retorno.error + " Puedes llenar el formulario a mano.");
    } else if (retorno) {
      usarCuenta(retorno.access_token).catch(function () {
        mostrarMensaje("No pudimos leer el correo de esa cuenta. Llena el formulario a mano.");
        quitarCuenta();
      });
    }
  }

  // ---------- Inicio ----------
  revisarEdad();
  revisarSalud();
  irA(0, false);
})();
