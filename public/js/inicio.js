/*
 * TYGUAS del Páramo — comportamiento de la página de inicio.
 * Sin librerías externas (la CSP solo permite scripts propios).
 * Todo texto que viene de datos se pinta con textContent, nunca con innerHTML.
 */
(function () {
  "use strict";

  // Marca que el JavaScript cargó: así las animaciones de aparición solo
  // ocultan el contenido cuando de verdad pueden volver a mostrarlo.
  document.documentElement.classList.add("con-js");

  var reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Menú en celular ----------
  var menuBoton = document.getElementById("menu-boton");
  var menu = document.getElementById("menu");

  function cerrarMenu() {
    menu.classList.remove("esta-abierto");
    menuBoton.setAttribute("aria-expanded", "false");
    menuBoton.querySelector(".oculto").textContent = "Abrir menú";
  }

  menuBoton.addEventListener("click", function () {
    var abierto = menu.classList.toggle("esta-abierto");
    menuBoton.setAttribute("aria-expanded", abierto ? "true" : "false");
    menuBoton.querySelector(".oculto").textContent = abierto ? "Cerrar menú" : "Abrir menú";
  });

  // Al tocar un enlace del menú, este se cierra y se va a la sección.
  menu.addEventListener("click", function (evento) {
    if (evento.target.closest("a")) cerrarMenu();
  });

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape") {
      cerrarMenu();
      cerrarPuntos();
    }
  });

  // ---------- Sombra del encabezado y botón para subir ----------
  var cabecera = document.getElementById("cabecera");
  var subir = document.getElementById("subir");

  function alDesplazar() {
    var y = window.scrollY;
    cabecera.classList.toggle("con-sombra", y > 10);
    if (subir) subir.classList.toggle("es-visible", y > 600); // la página de privacidad no lo tiene
  }
  window.addEventListener("scroll", alDesplazar, { passive: true });
  alDesplazar();

  // ---------- Carrusel de la portada (fundido cada 5 segundos) ----------
  var diapositivas = document.querySelectorAll("#carrusel .carrusel__item");
  var actual = 0;
  if (diapositivas.length > 1 && !reducirMovimiento) {
    setInterval(function () {
      if (document.hidden) return; // No gasta batería con la pestaña oculta.
      diapositivas[actual].classList.remove("es-activo");
      actual = (actual + 1) % diapositivas.length;
      diapositivas[actual].classList.add("es-activo");
    }, 5000);
  }

  // ---------- Aparición gradual al bajar ----------
  var aparecen = document.querySelectorAll(".aparecer");
  if ("IntersectionObserver" in window && !reducirMovimiento) {
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("es-visible");
          observador.unobserve(entrada.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    aparecen.forEach(function (el) { observador.observe(el); });
  } else {
    aparecen.forEach(function (el) { el.classList.add("es-visible"); });
  }

  // ---------- Cifras que cuentan desde cero ----------
  var cifras = document.querySelectorAll("[data-contar]");
  function contar(el) {
    var meta = parseInt(el.getAttribute("data-contar"), 10);
    if (!meta || reducirMovimiento) return;
    var inicio = null;
    var duracion = 1600;
    function paso(t) {
      if (inicio === null) inicio = t;
      var avance = Math.min((t - inicio) / duracion, 1);
      // Frena al final para que se sienta natural.
      // Se vuelve a leer la meta en cada paso: si el número publicado en el panel llega
      // mientras cuenta, termina en ese número y no en el que trae la página
      meta = parseInt(el.getAttribute("data-contar"), 10) || meta;
      el.textContent = String(Math.round(meta * (1 - Math.pow(1 - avance, 3))));
      if (avance < 1) window.requestAnimationFrame(paso);
    }
    window.requestAnimationFrame(paso);
  }
  if ("IntersectionObserver" in window) {
    var observadorCifras = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          contar(entrada.target);
          observadorCifras.unobserve(entrada.target);
        }
      });
    }, { threshold: 0.6 });
    cifras.forEach(function (el) { observadorCifras.observe(el); });
  }

  // ---------- Puntos interactivos del jersey ----------
  var puntos = document.querySelectorAll(".punto");

  function cerrarPuntos(excepto) {
    puntos.forEach(function (p) {
      if (p === excepto) return;
      p.setAttribute("aria-expanded", "false");
      document.getElementById(p.getAttribute("aria-controls")).hidden = true;
    });
  }

  puntos.forEach(function (punto) {
    punto.addEventListener("click", function (evento) {
      evento.stopPropagation();
      var info = document.getElementById(punto.getAttribute("aria-controls"));
      var abrir = punto.getAttribute("aria-expanded") !== "true";
      cerrarPuntos(punto);
      punto.setAttribute("aria-expanded", abrir ? "true" : "false");
      info.hidden = !abrir;
    });
  });
  document.addEventListener("click", function () { cerrarPuntos(); });

  // ---------- Agenda y contador ----------
  // Las salidas las publican los líderes en /panel → Agenda (tabla «salidas» de Supabase;
  // el público solo ve las publicadas y canceladas). Si Supabase no responde, se usa el
  // respaldo /public/data/salidas.json. Formato de cada salida: { "titulo", "fecha",
  //   "punto_encuentro", "nivel", "distancia_km", "lider", "descripcion", "estado" }.
  var formatoFecha = new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
    timeZone: "America/Bogota"
  });
  var NIVELES = { basico: "Básico", intermedio: "Intermedio", avanzado: "Avanzado", todos: "Todos los niveles" };

  function fechaColombia(texto) {
    // Supabase trae la fecha completa con su zona. El respaldo JSON la trae como
    // AAAA-MM-DDTHH:MM en hora de Colombia (UTC-5, sin horario de verano).
    return new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto) ? texto + ":00-05:00" : texto);
  }

  // Tarjetas de la agenda con el mismo diseño de las de «Niveles de rodada» (pedido del
  // usuario, 2026-12-10): se ven 4 a la vez; si hay más salidas programadas, rotan solas de 4
  // en 4 hasta mostrarlas todas y vuelven a empezar. La próxima salida va resaltada en negro.
  var POR_PAGINA = 4;
  var ROTAR_CADA = 8000; // milisegundos que se ve cada grupo de 4
  var WHATSAPP_AGENDA = "573057058843"; // Pablo Mariño, responsable de contenido

  function equipoObligatorio() {
    var nombres = Array.prototype.map.call(document.querySelectorAll(".equipo__item h3"), function (h) {
      return h.textContent.trim();
    }).filter(Boolean);
    return nombres.length ? nombres : ["Casco", "Luces", "Hidratación", "Kit de despinche"];
  }

  function tarjetaSalida(s, destacada) {
    var cancelada = s.estado === "cancelada";
    var fechaTexto = formatoFecha.format(fechaColombia(s.fecha));
    var tarjeta = document.createElement("article");
    var articulo = tarjeta;
    tarjeta.className = "nivel salida" + (destacada ? " nivel--destacado" : "") + (cancelada ? " salida--cancelada" : "");

    // Foto de la tarjeta, al estilo de las tarjetas de la iglesia (pedido del usuario, 2026-12-10):
    // el flyer se ve completo y detrás va la misma imagen desenfocada rellenando el recuadro.
    // Al tocarlo se abre en grande. Sin flyer, va el escudo del grupo para que todas se vean iguales.
    var urlFlyer = urlMedio(s.flyer_ruta);
    var marco = document.createElement(urlFlyer ? "a" : "div");
    marco.className = "salida__flyer" + (urlFlyer ? "" : " salida__flyer--escudo");
    var fondo = document.createElement("img");
    fondo.className = "salida__fondo";
    fondo.alt = "";
    fondo.setAttribute("aria-hidden", "true");
    var foto = document.createElement("img");
    foto.className = "salida__foto";
    foto.loading = "lazy";
    foto.decoding = "async";
    if (urlFlyer) {
      marco.href = urlFlyer;
      marco.target = "_blank";
      marco.rel = "noopener";
      fondo.src = urlFlyer;
      foto.src = urlFlyer;
      foto.alt = s.flyer_alt || ("Flyer de la salida " + s.titulo);
      marco.append(fondo, foto);
    } else {
      foto.src = "/public/img/escudo.webp";
      foto.alt = "";
      marco.append(foto);
    }
    fondo.loading = "lazy";
    tarjeta.append(marco);

    var cuerpo = document.createElement("div");
    cuerpo.className = "salida__cuerpo";
    tarjeta.append(cuerpo);
    tarjeta = cuerpo; // de aquí en adelante, el texto va debajo de la foto

    if (destacada) {
      var marca = document.createElement("p");
      marca.className = "salida__marca";
      marca.textContent = "Próxima salida";
      tarjeta.append(marca);
    }

    var titulo = document.createElement("h3");
    titulo.textContent = s.titulo;
    var fecha = document.createElement("p");
    fecha.className = "nivel__frase salida__fecha";
    fecha.textContent = fechaTexto;
    tarjeta.append(titulo, fecha);

    if (cancelada) {
      var aviso = document.createElement("p");
      aviso.className = "salida__cancelada";
      aviso.textContent = "Cancelada";
      tarjeta.append(aviso);
    }

    var datos = document.createElement("ul");
    [["Encuentro", s.punto_encuentro], ["Nivel", NIVELES[s.nivel] || s.nivel],
     ["Distancia", s.distancia_km ? String(s.distancia_km).replace(".", ",") + " km" : ""], ["Líder", s.lider]]
      .forEach(function (par) {
        if (!par[1]) return;
        var li = document.createElement("li");
        var nombre = document.createElement("strong");
        nombre.textContent = par[0] + ": ";
        li.append(nombre, document.createTextNode(par[1]));
        datos.append(li);
      });
    if (s.descripcion) {
      var detalle = document.createElement("li");
      detalle.className = "salida__descripcion";
      detalle.textContent = s.descripcion;
      datos.append(detalle);
    }
    tarjeta.append(datos);

    // Equipo de seguridad obligatorio: va siempre en cada salida (pedido del usuario, 2026-12-10).
    // Se toma de la sección «Seguridad en ruta» para que las dos digan lo mismo.
    if (!cancelada) {
      var equipo = document.createElement("a");
      equipo.className = "salida__equipo";
      equipo.href = "#seguridad";
      var rotulo = document.createElement("strong");
      rotulo.textContent = "Equipo obligatorio";
      var cosas = document.createElement("span");
      cosas.textContent = equipoObligatorio().join(" · ");
      equipo.append(rotulo, cosas);
      tarjeta.append(equipo);
    }

    // «Voy a ir»: avisa por WhatsApp a Pablo (el registro en la base llegará con la tabla asistencias)
    if (!cancelada) {
      var voy = document.createElement("a");
      voy.className = "boton " + (destacada ? "boton--dorado" : "boton--oscuro");
      voy.href = "https://wa.me/" + WHATSAPP_AGENDA + "?text=" +
        encodeURIComponent("Hola Pablo, voy a ir a la salida «" + s.titulo + "» del " + fechaTexto + ".");
      voy.target = "_blank";
      voy.rel = "noopener";
      voy.textContent = "Voy a ir";
      tarjeta.append(voy);
    }
    return articulo;
  }

  function pintarAgenda(salidas, siguiente) {
    var lista = document.getElementById("agenda-lista");
    if (!salidas.length) return; // Se queda el mensaje de «pronto publicaremos».
    var tarjetas = salidas.map(function (s) { return tarjetaSalida(s, s === siguiente); });
    var paginas = Math.ceil(tarjetas.length / POR_PAGINA);
    var pagina = 0;

    function mostrar(n, conEfecto) {
      pagina = (n + paginas) % paginas;
      var poner = function () {
        lista.replaceChildren.apply(lista, tarjetas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA));
        lista.classList.remove("agenda__lista--cambiando");
        var estado = document.getElementById("agenda-pagina");
        if (estado) estado.textContent = (pagina + 1) + " de " + paginas;
      };
      if (conEfecto && !reducirMovimiento) {
        lista.classList.add("agenda__lista--cambiando");
        setTimeout(poner, 300);
      } else {
        poner();
      }
    }
    mostrar(0, false);
    if (paginas < 2) return;

    // Hay más de 4 salidas: controles para pasar a mano y rotación automática
    var controles = document.getElementById("agenda-controles");
    var pausa = document.getElementById("agenda-pausa");
    controles.hidden = false;
    var reloj = null;
    var pausadaPorPersona = reducirMovimiento; // con «reducir movimiento» no rota sola
    function detener() { clearInterval(reloj); reloj = null; }
    function arrancar() {
      detener();
      if (!pausadaPorPersona) reloj = setInterval(function () { mostrar(pagina + 1, true); }, ROTAR_CADA);
    }
    function pintarPausa() {
      pausa.textContent = pausadaPorPersona ? "Reanudar" : "Pausar";
      pausa.setAttribute("aria-pressed", pausadaPorPersona ? "true" : "false");
    }
    document.getElementById("agenda-anterior").addEventListener("click", function () { mostrar(pagina - 1, true); arrancar(); });
    document.getElementById("agenda-siguiente").addEventListener("click", function () { mostrar(pagina + 1, true); arrancar(); });
    pausa.addEventListener("click", function () { pausadaPorPersona = !pausadaPorPersona; pintarPausa(); arrancar(); });
    // Mientras el mouse o el teclado están sobre las tarjetas, no cambian (para alcanzar a leer)
    lista.addEventListener("mouseenter", detener);
    lista.addEventListener("mouseleave", arrancar);
    lista.addEventListener("focusin", detener);
    lista.addEventListener("focusout", arrancar);
    // En celular no hay mouse: al tocar las tarjetas, esperan 15 segundos antes de seguir rotando
    var reanudar = null;
    lista.addEventListener("touchstart", function () {
      detener();
      clearTimeout(reanudar);
      reanudar = setTimeout(arrancar, 15000);
    }, { passive: true });
    pintarPausa();
    arrancar();
  }

  function iniciarContador(salida) {
    var detalle = document.getElementById("contador-detalle");
    var cajas = document.getElementById("contador-cifras");
    var meta = fechaColombia(salida.fecha).getTime();
    detalle.textContent = salida.titulo + " · " + formatoFecha.format(new Date(meta));
    cajas.hidden = false;

    var dias = document.getElementById("c-dias");
    var horas = document.getElementById("c-horas");
    var min = document.getElementById("c-min");
    var seg = document.getElementById("c-seg");

    function actualizar() {
      var faltan = Math.max(0, meta - Date.now());
      var s = Math.floor(faltan / 1000);
      dias.textContent = String(Math.floor(s / 86400));
      horas.textContent = String(Math.floor((s % 86400) / 3600));
      min.textContent = String(Math.floor((s % 3600) / 60));
      seg.textContent = String(s % 60);
      if (faltan === 0) {
        clearInterval(reloj);
        detalle.textContent = salida.titulo + " · ¡Hoy rodamos!";
      }
    }
    var reloj = setInterval(actualizar, 1000);
    actualizar();
  }

  // Pide las salidas próximas a Supabase (solo lectura con la clave pública; la base solo
  // entrega lo publicado o cancelado). Si falla, usa el respaldo JSON.
  function salidasDeSupabase() {
    var config = window.TYGUAS_CONFIG || {};
    if (!config.supabaseUrl || !config.supabaseClavePublica) return Promise.reject(new Error("sin-config"));
    var desde = new Date(Date.now() - 6 * 3600000).toISOString();
    return fetch(config.supabaseUrl + "/rest/v1/salidas?select=titulo,fecha,punto_encuentro,nivel,distancia_km,lider,descripcion,estado,flyer_ruta,flyer_alt" +
      "&estado=in.(publicada,cancelada)&fecha=gte." + encodeURIComponent(desde) + "&order=fecha.asc&limit=24", {
      headers: { apikey: config.supabaseClavePublica, Authorization: "Bearer " + config.supabaseClavePublica }
    }).then(function (r) {
      if (!r.ok) throw new Error("supabase-" + r.status);
      return r.json();
    });
  }

  function salidasDeRespaldo() {
    return fetch("/public/data/salidas.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : []; });
  }

  // Solo en la página que tiene agenda (el inicio); las demás páginas no la cargan
  if (document.getElementById("agenda-lista")) salidasDeSupabase()
    .catch(salidasDeRespaldo)
    .then(function (todas) {
      var ahora = Date.now();
      var proximas = (Array.isArray(todas) ? todas : [])
        .filter(function (s) { return s && s.titulo && s.fecha && s.estado !== "borrador" && fechaColombia(s.fecha).getTime() > ahora; })
        .sort(function (a, b) { return fechaColombia(a.fecha) - fechaColombia(b.fecha); });
      // El contador y la tarjeta resaltada van a la próxima salida que NO esté cancelada
      var siguiente = proximas.filter(function (s) { return s.estado !== "cancelada"; })[0];
      pintarAgenda(proximas, siguiente);
      if (siguiente) iniciarContador(siguiente);
    })
    .catch(function () { /* Sin datos se quedan los mensajes de «pronto». */ });

  // ---------- Textos del sitio publicados desde el panel (/panel → Textos) ----------
  // Cada elemento con data-texto="clave" trae en el HTML el texto de respaldo; si en Supabase
  // hay uno publicado para esa clave, se cambia. Siempre con textContent (nunca HTML).
  function pintarTexto(el, valor) {
    var formato = el.getAttribute("data-formato") || "linea";
    if (formato === "lista") {
      el.replaceChildren();
      valor.split("\n").forEach(function (linea) {
        if (!linea.trim()) return;
        var li = document.createElement("li");
        li.textContent = linea.trim();
        el.appendChild(li);
      });
    } else if (formato === "parrafos") {
      el.replaceChildren();
      valor.split(/\n\s*\n/).forEach(function (parrafo) {
        if (!parrafo.trim()) return;
        var p = document.createElement("p");
        p.textContent = parrafo.trim();
        el.appendChild(p);
      });
    } else if (formato === "numero") {
      if (!/^\d{1,6}$/.test(valor)) return;
      el.setAttribute("data-contar", valor);
      el.textContent = valor;
    } else {
      el.textContent = valor;
    }
  }

  function aplicarTextos(filas) {
    var publicados = {};
    filas.forEach(function (f) {
      if (f && typeof f.clave === "string" && typeof f.publicado === "string" && f.publicado.trim()) {
        publicados[f.clave] = f.publicado;
      }
    });
    document.querySelectorAll("[data-texto]").forEach(function (el) {
      var valor = publicados[el.getAttribute("data-texto")];
      if (valor) pintarTexto(el, valor);
    });
    // Bloques que solo existen cuando se publican (misión, visión, valores, normas)
    document.querySelectorAll("[data-texto-bloque]").forEach(function (el) {
      if (publicados[el.getAttribute("data-texto-bloque")]) el.hidden = false;
    });
    // Notas «en revisión»: se quitan cuando ya está publicado todo lo que anuncian
    document.querySelectorAll("[data-nota-borrador]").forEach(function (el) {
      var claves = el.getAttribute("data-nota-borrador").split(/\s+/);
      if (claves.every(function (c) { return publicados[c]; })) el.hidden = true;
    });
  }

  if (document.querySelector("[data-texto]")) {
    var configTextos = window.TYGUAS_CONFIG || {};
    if (configTextos.supabaseUrl && configTextos.supabaseClavePublica) {
      fetch(configTextos.supabaseUrl + "/rest/v1/textos?select=clave,publicado&publicado=not.is.null", {
        headers: { apikey: configTextos.supabaseClavePublica, Authorization: "Bearer " + configTextos.supabaseClavePublica }
      })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (filas) { if (Array.isArray(filas)) aplicarTextos(filas); })
        .catch(function () { /* Sin conexión se quedan los textos que trae la página. */ });
    }
  }

  // ---------- Fotos y videos que suben los líderes (/panel → Textos y fotos) ----------
  // Se guardan en la carpeta pública «medios» de Supabase. Solo se aceptan rutas con el formato
  // que permite la base (carpeta, nombre en minúsculas y extensión de foto o video).
  var RUTA_MEDIO = /^(secciones|salidas)\/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png|mp4|webm)$/;
  function urlMedio(ruta) {
    var config = window.TYGUAS_CONFIG || {};
    if (!config.supabaseUrl || !RUTA_MEDIO.test(ruta || "")) return "";
    return config.supabaseUrl + "/storage/v1/object/public/medios/" + ruta;
  }

  function ponerMedio(el, ruta, alt) {
    var url = urlMedio(ruta);
    if (!url) return;
    if (el.tagName === "IMG") {
      // Foto que reemplaza una imagen de la página (por ejemplo, el águila de Nosotros)
      el.removeAttribute("width");
      el.removeAttribute("height");
      el.src = url;
      el.alt = alt || "";
      if (el.parentElement) el.parentElement.classList.add("con-foto");
      return;
    }
    el.replaceChildren();
    if (/\.(mp4|webm)$/.test(ruta)) {
      var video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      // Sin botones: los videos se repiten sin fin y sin sonido (portada y jersey)
      video.setAttribute("aria-hidden", "true");
      video.src = url;
      // Con «reducir movimiento» el video no arranca solo (queda la foto de fondo, si hay)
      if (!reducirMovimiento) {
        video.autoplay = true;
        video.addEventListener("canplay", function () { video.play().catch(function () {}); }, { once: true });
      }
      el.appendChild(video);
      if (reducirMovimiento) return; // no se muestra el video quieto encima de la foto
      if (el.hasAttribute("data-medio-ampliar")) ponerBotonesAmpliar(el);
    } else {
      var img = document.createElement("img");
      img.src = url;
      img.alt = alt || "";
      img.loading = "lazy";
      img.decoding = "async";
      el.appendChild(img);
    }
    el.hidden = false;
  }

  // Video del jersey: sin controles del navegador (no se pausa ni se le pone sonido); solo un
  // botón para verlo en pantalla completa y otro para salir. Si el navegador no deja poner un
  // bloque en pantalla completa (iPhone), se agranda sobre la página con la clase es-ampliado.
  function ponerBotonesAmpliar(el) {
    function boton(clase, texto, etiqueta) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "video-ampliar " + clase;
      b.textContent = texto;
      b.setAttribute("aria-label", etiqueta);
      return b;
    }
    var abrir = boton("video-ampliar--abrir", "⛶", "Ver el video del jersey en pantalla completa");
    var cerrar = boton("video-ampliar--cerrar", "✕", "Salir de la pantalla completa");
    function enPantallaCompleta() {
      return document.fullscreenElement === el || document.webkitFullscreenElement === el;
    }
    abrir.addEventListener("click", function () {
      var pedir = el.requestFullscreen || el.webkitRequestFullscreen;
      function agrandar() { if (!enPantallaCompleta()) el.classList.add("es-ampliado"); }
      if (pedir) {
        try {
          var promesa = pedir.call(el);
          if (promesa && promesa.catch) promesa.catch(agrandar);
        } catch (e) { agrandar(); }
        // Algunos navegadores (o páginas dentro de otras) no avisan cuando lo niegan
        setTimeout(agrandar, 400);
      } else {
        agrandar();
      }
      cerrar.focus();
    });
    function salir() {
      if (enPantallaCompleta()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      }
      el.classList.remove("es-ampliado");
      abrir.focus();
    }
    cerrar.addEventListener("click", salir);
    // Escape también cierra el modo agrandado (la pantalla completa real ya sale con Escape)
    document.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape" && el.classList.contains("es-ampliado")) salir();
    });
    el.appendChild(abrir);
    el.appendChild(cerrar);
  }

  if (document.querySelector("[data-medio]")) {
    var configMedios = window.TYGUAS_CONFIG || {};
    if (configMedios.supabaseUrl && configMedios.supabaseClavePublica) {
      fetch(configMedios.supabaseUrl + "/rest/v1/medios?select=clave,ruta,alt&ruta=not.is.null", {
        headers: { apikey: configMedios.supabaseClavePublica, Authorization: "Bearer " + configMedios.supabaseClavePublica }
      })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (filas) {
          if (!Array.isArray(filas)) return;
          filas.forEach(function (f) {
            if (!f || typeof f.clave !== "string") return;
            document.querySelectorAll('[data-medio="' + f.clave.replace(/[^a-z_]/g, "") + '"]').forEach(function (el) {
              ponerMedio(el, f.ruta, typeof f.alt === "string" ? f.alt : "");
            });
          });
        })
        .catch(function () { /* Sin conexión se quedan las imágenes que trae la página. */ });
    }
  }

  // ---------- Año del pie de página ----------
  var anio = document.getElementById("anio");
  if (anio) anio.textContent = String(new Date().getFullYear());
})();
