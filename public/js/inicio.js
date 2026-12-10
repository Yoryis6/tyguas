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

  // ---------- Agenda y contador (datos en /public/data/salidas.json) ----------
  // Formato de cada salida: { "titulo", "fecha" (AAAA-MM-DDTHH:MM, hora de Colombia),
  //   "punto_encuentro", "nivel", "distancia_km", "lider" }.
  // Cuando exista el panel, estos datos vendrán de Supabase.
  var formatoFecha = new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
    timeZone: "America/Bogota"
  });

  function fechaColombia(texto) {
    // Las fechas se escriben en hora de Colombia (UTC-5, sin horario de verano).
    return new Date(texto + ":00-05:00");
  }

  function pintarAgenda(salidas) {
    var lista = document.getElementById("agenda-lista");
    if (!salidas.length) return; // Se queda el mensaje de «pronto publicaremos».
    lista.replaceChildren();
    salidas.slice(0, 6).forEach(function (s) {
      var tarjeta = document.createElement("article");
      tarjeta.className = "salida";

      var fecha = document.createElement("p");
      fecha.className = "salida__fecha";
      fecha.textContent = formatoFecha.format(fechaColombia(s.fecha));

      var titulo = document.createElement("h3");
      titulo.textContent = s.titulo;

      var datos = document.createElement("dl");
      [["Encuentro", s.punto_encuentro], ["Nivel", s.nivel],
       ["Distancia", s.distancia_km ? s.distancia_km + " km" : ""], ["Líder", s.lider]]
        .forEach(function (par) {
          if (!par[1]) return;
          var dt = document.createElement("dt");
          dt.textContent = par[0];
          var dd = document.createElement("dd");
          dd.textContent = par[1];
          datos.append(dt, dd);
        });

      tarjeta.append(fecha, titulo, datos);
      lista.append(tarjeta);
    });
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

  // Solo en la página que tiene agenda (el inicio); las demás páginas no la cargan
  if (document.getElementById("agenda-lista")) fetch("/public/data/salidas.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (todas) {
      var ahora = Date.now();
      var proximas = (Array.isArray(todas) ? todas : [])
        .filter(function (s) { return s && s.titulo && s.fecha && fechaColombia(s.fecha).getTime() > ahora; })
        .sort(function (a, b) { return fechaColombia(a.fecha) - fechaColombia(b.fecha); });
      pintarAgenda(proximas);
      if (proximas.length) iniciarContador(proximas[0]);
    })
    .catch(function () { /* Sin datos se quedan los mensajes de «pronto». */ });

  // ---------- Año del pie de página ----------
  var anio = document.getElementById("anio");
  if (anio) anio.textContent = String(new Date().getFullYear());
})();
