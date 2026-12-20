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

  // El botón para subir aparece al bajar (más de 600 px) o cuando la persona toca la pantalla o
  // mueve el mouse, y se desvanece a los 2 segundos sin actividad (pedido del usuario, 2026-12-11).
  var esperaSubir = null;
  function mostrarSubir() {
    if (!subir) return; // la página de privacidad no lo tiene
    if (window.scrollY <= 600) {
      subir.classList.remove("es-visible");
      return;
    }
    subir.classList.add("es-visible");
    clearTimeout(esperaSubir);
    esperaSubir = setTimeout(function () { subir.classList.remove("es-visible"); }, 2000);
  }

  function alDesplazar() {
    var y = window.scrollY;
    cabecera.classList.toggle("con-sombra", y > 10);
    mostrarSubir();
  }
  window.addEventListener("scroll", alDesplazar, { passive: true });
  // «Sensor» de toque: en celular, tocar cualquier parte de la pantalla lo hace aparecer otra vez
  window.addEventListener("touchstart", mostrarSubir, { passive: true });
  window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") mostrarSubir(); }, { passive: true });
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

  // ---------- Jersey que gira (pedido del usuario, 2026-12-11) ----------
  // 4 vistas (espalda, costado, frente, costado). Al arrastrar, una se funde con la siguiente:
  // un ancho completo del visor es una vuelta entera. Al soltar, queda en la vista más cercana.
  // Con el teclado, las flechas izquierda y derecha pasan de vista en vista.
  var cajaGiro = document.querySelector("[data-giro]");
  var visor = cajaGiro && cajaGiro.querySelector(".giro");
  if (visor) {
    var vistas = visor.querySelectorAll(".giro__vista");
    var totalVistas = vistas.length;
    var posicion = 0;
    var animacionGiro = null;

    var pintarGiro = function () {
      var p = ((posicion % totalVistas) + totalVistas) % totalVistas;
      var actual = Math.floor(p);
      var fraccion = p - actual;
      var siguiente = (actual + 1) % totalVistas;
      vistas.forEach(function (vista, n) {
        vista.classList.remove("es-activa");
        vista.style.opacity = n === actual ? String(1 - fraccion) : (n === siguiente ? String(fraccion) : "0");
      });
      // Los puntos solo tienen sentido sobre la espalda (vista 0, casi quieta)
      var enEspalda = Math.round(p) % totalVistas === 0 && Math.abs(p - Math.round(p)) < 0.15;
      cajaGiro.classList.toggle("no-espalda", !enEspalda);
      if (!enEspalda) cerrarPuntos();
    };

    var irA = function (destino) {
      if (animacionGiro) cancelAnimationFrame(animacionGiro);
      if (reducirMovimiento) { posicion = destino; pintarGiro(); return; }
      var desde = posicion;
      var inicio = null;
      var paso = function (t) {
        if (inicio === null) inicio = t;
        var k = Math.min(1, (t - inicio) / 280);
        posicion = desde + (destino - desde) * (1 - Math.pow(1 - k, 3));
        pintarGiro();
        animacionGiro = k < 1 ? requestAnimationFrame(paso) : null;
      };
      animacionGiro = requestAnimationFrame(paso);
    };

    var arrastre = null;
    visor.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      if (animacionGiro) cancelAnimationFrame(animacionGiro);
      arrastre = { x: e.clientX, desde: posicion, id: e.pointerId, movido: false };
      visor.classList.add("es-arrastrando");
    });
    visor.addEventListener("pointermove", function (e) {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      var dx = e.clientX - arrastre.x;
      if (!arrastre.movido && Math.abs(dx) > 4) {
        arrastre.movido = true;
        try { visor.setPointerCapture(e.pointerId); } catch (err) { /* sin captura, igual funciona */ }
      }
      if (!arrastre.movido) return;
      // Ancho real en pantalla (con el zoom de public/js/ajuste-pantalla.js, clientWidth no lo es)
      posicion = arrastre.desde + dx / (visor.getBoundingClientRect().width / totalVistas);
      pintarGiro();
    });
    var soltar = function (e) {
      if (!arrastre || (e && e.pointerId !== arrastre.id)) return;
      arrastre = null;
      visor.classList.remove("es-arrastrando");
      irA(Math.round(posicion));
    };
    visor.addEventListener("pointerup", soltar);
    visor.addEventListener("pointercancel", soltar);
    visor.addEventListener("lostpointercapture", soltar);
    visor.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        irA(Math.round(posicion) + (e.key === "ArrowRight" ? 1 : -1));
      }
    });
  }

  // Botón «Ver detalles ›» de las tarjetas de Niveles y Agenda (2026-12-20). Se ve «Ver detalles ›»
  // y el lector de pantalla oye «Ver detalles del nivel Básico» (o «de» + nombre de la salida):
  // el complemento va oculto a la vista y la flecha oculta al lector, así el nombre empieza con el
  // texto visible (WCAG 2.5.3 «Etiqueta en el nombre»).
  function botonVerDetalles(clase, complemento) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = clase;
    var oculto = document.createElement("span");
    oculto.className = "oculto";
    oculto.textContent = " " + complemento;
    var flecha = document.createElement("span");
    flecha.setAttribute("aria-hidden", "true");
    flecha.textContent = " ›";
    b.append("Ver detalles", oculto, flecha);
    return b;
  }

  // ---------- Niveles: foto grande y detalles en primer plano ----------
  // Pedido del usuario, 2026-12-14 («la misma regla que en las tarjetas de agenda»): la tarjeta
  // muestra la foto, el nombre y la frase; al tocarla (o con Enter) se abre en grande con la lista
  // y «Quiero unirme». Se cierra con ×, Escape o clic afuera.
  var dialogoNivel = document.getElementById("nivel-primer-plano");
  if (dialogoNivel) {
    var cajaNivel = document.getElementById("nivel-primer-plano-tarjeta");
    var abrirNivel = function (tarjeta) {
      var copia = tarjeta.cloneNode(true);
      copia.classList.remove("aparecer", "es-visible");
      copia.removeAttribute("tabindex");
      copia.removeAttribute("role");
      copia.removeAttribute("aria-label");
      // Todo menos la foto va en una columna aparte (al lado de la foto en computador)
      var cuerpo = document.createElement("div");
      cuerpo.className = "nivel__cuerpo";
      Array.prototype.slice.call(copia.children).forEach(function (hijo) {
        if (hijo.classList.contains("nivel__ver")) hijo.remove();
        else if (!hijo.classList.contains("nivel__foto")) cuerpo.append(hijo);
      });
      copia.append(cuerpo);
      // Detrás de la foto, la misma imagen desenfocada rellena los lados (como en la agenda)
      var fotoNivel = copia.querySelector(".nivel__foto img");
      if (fotoNivel) {
        var relleno = fotoNivel.cloneNode(false);
        relleno.className = "nivel__foto-fondo";
        relleno.alt = "";
        relleno.setAttribute("aria-hidden", "true");
        fotoNivel.before(relleno);
      }
      cajaNivel.replaceChildren(copia);
      dialogoNivel.showModal();
    };
    document.querySelectorAll(".niveles__rejilla .nivel").forEach(function (t) {
      var ver = botonVerDetalles("nivel__ver", "del nivel " + t.querySelector("h3").textContent);
      t.append(ver);
      // Toda la tarjeta se puede tocar con el mouse o el dedo; con teclado y lector de pantalla
      // se usa el botón «Ver detalles» (un <article> no puede llevar role="button": Lighthouse,
      // aria-allowed-role, 2026-12-20)
      t.addEventListener("click", function (e) {
        var control = e.target.closest("a, button");
        if (control && control !== ver) return;
        abrirNivel(t);
      });
    });
    document.getElementById("nivel-cerrar").addEventListener("click", function () { dialogoNivel.close(); });
    dialogoNivel.addEventListener("click", function (e) {
      if (e.target === dialogoNivel) dialogoNivel.close();
      // «Quiero unirme» lleva a la sección Únete: primero se cierra la ventana
      else if (e.target.closest('a[href^="#"]')) dialogoNivel.close();
    });
    dialogoNivel.addEventListener("close", function () { cajaNivel.replaceChildren(); });
  }

  // ---------- Ajuste automático a secciones (como en el sitio de la iglesia) ----------
  // Pedido del usuario, 2026-12-10. Al dejar de desplazarse cerca del comienzo de una sección, la
  // página se acomoda sola para encuadrarla justo debajo del menú fijo, sin restos de la anterior.
  // Va a la sección siguiente si su comienzo está a menos del 75 % de la pantalla en la dirección
  // del movimiento; si no, vuelve a la actual si está a menos del 25 % en contra (en la iglesia se
  // usa 35 % y 20 %, pero aquí la página se quedaba a medio camino entre dos secciones). Si una
  // sección es más alta que la pantalla (texto largo), mientras se lee no se mueve. No actúa en celular ni tableta, con
  // «reducir movimiento», mientras se escribe en un formulario, con el menú o una ventana abierta,
  // ni al final de la página (pie). Solo en la página que tiene data-secciones-completas (inicio).
  var contenedorSecciones = document.querySelector("[data-secciones-completas]");
  if (contenedorSecciones && !reducirMovimiento) (function () {
    var ESPERA = 180;        // milisegundos sin desplazarse para considerar que la persona se detuvo
    var DISTANCIA = 0.75;    // en la dirección del movimiento
    var CORRECCION = 0.25;   // en contra del movimiento
    var secciones = Array.prototype.slice.call(contenedorSecciones.querySelectorAll(":scope > section"));
    var pie = document.querySelector("[data-secciones-completas] + .pie");
    if (pie) secciones.push(pie); // el pie (Contacto) también es un destino
    var temporizador = null;
    var ajustando = false;
    var ultimoY = window.scrollY;
    var direccion = 1;

    function terminar() { ajustando = false; }

    function ajustar() {
      if (window.innerWidth < 1024 || window.innerHeight < 560) return; // igual que el CSS
      if (document.querySelector(".menu.esta-abierto, dialog[open]")) return;
      var activo = document.activeElement;
      if (activo && activo.matches("input, textarea, select")) return;

      var y = window.scrollY;
      var alto = window.innerHeight;
      var maximo = document.documentElement.scrollHeight - alto;
      if (y >= maximo - 4) return; // ya está al final de la página (el pie a la vista)

      var encabezado = document.getElementById("cabecera");
      // Medidas reales en pantalla (getBoundingClientRect): offsetHeight no cuenta el zoom de
      // public/js/ajuste-pantalla.js en portátiles, y aquí todo se compara con innerHeight y scrollY
      var altoMenu = encabezado ? encabezado.getBoundingClientRect().height : 0;
      var visible = alto - altoMenu;
      // Dentro de una sección más alta que la pantalla, mientras le quede contenido abajo, no se mueve
      var leyendo = secciones.some(function (seccion, i) {
        var inicio = i === 0 ? 0 : Math.round(seccion.getBoundingClientRect().top + y - altoMenu);
        var largo = seccion.getBoundingClientRect().height - (i === 0 ? alto : visible);
        return largo > 2 && y > inicio + 2 && y < inicio + largo - 2;
      });
      if (leyendo) return;
      var destino = null;
      secciones.forEach(function (seccion, i) {
        // Nunca más abajo de lo que la página puede bajar
        var d = Math.min(maximo, i === 0 ? 0 : Math.round(seccion.getBoundingClientRect().top + y - altoMenu));
        var diferencia = d - y;
        if (Math.abs(diferencia) < 2) return;
        var enDireccion = direccion > 0 ? diferencia > 0 : diferencia < 0;
        var limite = alto * (enDireccion ? DISTANCIA : CORRECCION);
        if (Math.abs(diferencia) < limite && (destino === null || Math.abs(diferencia) < Math.abs(destino - y))) destino = d;
      });
      if (destino === null) return;

      ajustando = true;
      window.scrollTo({ top: destino, behavior: "smooth" });
      setTimeout(terminar, 1000); // por seguridad, si el navegador no avisa que terminó
    }

    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      if (y !== ultimoY) direccion = y > ultimoY ? 1 : -1;
      ultimoY = y;
      if (ajustando) return;
      clearTimeout(temporizador);
      temporizador = setTimeout(ajustar, ESPERA);
    }, { passive: true });
    window.addEventListener("scrollend", function () { if (ajustando) setTimeout(terminar, 50); });
  })();

  // ---------- Agenda y contador ----------
  // Las salidas las publican los líderes en /panel → Agenda (tabla «salidas» de Supabase;
  // el público solo ve las publicadas y canceladas). Si Supabase no responde, se usa el
  // respaldo /public/data/salidas.json. Formato de cada salida: { "titulo", "fecha",
  //   "punto_encuentro", "nivel", "distancia_km", "lider", "descripcion", "estado" }.
  var formatoFecha = new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: "America/Bogota"
  });
  // El evento informativo no tiene hora (se guarda a las 23:59): solo se muestra el día
  var formatoDia = new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota"
  });
  var NIVELES = { basico: "Básico", intermedio: "Intermedio", avanzado: "Avanzado", todos: "Todos los niveles" };

  function fechaColombia(texto) {
    // Supabase trae la fecha completa con su zona. El respaldo JSON la trae como
    // AAAA-MM-DDTHH:MM en hora de Colombia (UTC-5, sin horario de verano).
    return new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto) ? texto + ":00-05:00" : texto);
  }

  // Tarjetas de la agenda (pedido del usuario, 2026-12-10): carrusel con 4 tarjetas completas a
  // la vista (2 en tableta, 1 en celular) y flechas que pasan de una en una; si hay más salidas,
  // también avanza solo. La próxima salida va resaltada en negro.
  var ROTAR_CADA = 6000; // milisegundos entre un paso y el siguiente
  var WHATSAPP_AGENDA = "573057058843"; // Pablo Mariño, responsable de contenido

  function equipoObligatorio() {
    var nombres = Array.prototype.map.call(document.querySelectorAll(".equipo__item h3"), function (h) {
      return h.textContent.trim();
    }).filter(Boolean);
    return nombres.length ? nombres : ["Casco", "Luces", "Hidratación", "Kit de despinche"];
  }

  function tarjetaSalida(s, destacada) {
    var cancelada = s.estado === "cancelada";
    // Evento informativo (pedido del usuario, 2026-12-11): sin nivel, distancia, líder ni equipo obligatorio
    var informativo = s.tipo === "informativo";
    var fechaTexto = (informativo ? formatoDia : formatoFecha).format(fechaColombia(s.fecha));
    var tarjeta = document.createElement("article");
    var articulo = tarjeta;
    tarjeta.className = "nivel salida" + (destacada ? " salida--destacada" : "") + (cancelada ? " salida--cancelada" : "");

    // Foto de la tarjeta, al estilo de las tarjetas de la iglesia (pedido del usuario, 2026-12-10):
    // el flyer se ve completo y detrás va la misma imagen desenfocada rellenando el recuadro.
    // Sin flyer, va el escudo del grupo para que todas se vean iguales.
    var urlFlyer = urlMedio(s.flyer_ruta);
    // La foto no es un enlace (pedido del usuario: no debe abrirse en otra página); al tocarla se
    // abre la tarjeta en grande, como al tocar cualquier otra parte de la tarjeta
    var marco = document.createElement("div");
    marco.className = "salida__flyer" + (urlFlyer ? "" : " salida__flyer--escudo");
    var fondo = document.createElement("img");
    fondo.className = "salida__fondo";
    fondo.alt = "";
    fondo.setAttribute("aria-hidden", "true");
    var foto = document.createElement("img");
    foto.className = "salida__foto";
    foto.decoding = "async";
    // Carga diferida (2026-12-20): los flyers pesan cientos de KB y la agenda no se ve al abrir
    foto.loading = "lazy";
    fondo.loading = "lazy";
    if (urlFlyer) {
      fondo.src = urlFlyer;
      foto.src = urlFlyer;
      foto.alt = s.flyer_alt || ("Flyer de la salida " + s.titulo);
      marco.append(fondo, foto);
    } else {
      foto.src = "/public/img/escudo.webp";
      foto.alt = "";
      marco.append(foto);
    }
    tarjeta.append(marco);

    var cuerpo = document.createElement("div");
    cuerpo.className = "salida__cuerpo";
    tarjeta.append(cuerpo);
    tarjeta = cuerpo; // de aquí en adelante, el texto va debajo de la foto

    if (destacada || informativo) {
      var marca = document.createElement("p");
      marca.className = "salida__marca";
      marca.textContent = destacada
        ? (informativo ? "Próximo evento · informativo" : "Próxima salida")
        : "Evento informativo";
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
    (informativo
      ? [["Lugar", s.punto_encuentro]]
      : [["Encuentro", s.punto_encuentro], ["Nivel", NIVELES[s.nivel] || s.nivel],
         ["Distancia", s.distancia_km ? String(s.distancia_km).replace(".", ",") + " km" : ""], ["Líder", s.lider]])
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
    if (!cancelada && !informativo) {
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

    // «Inscríbete» (pedido del usuario, 2026-12-11; desde el 2026-12-14 también en eventos informativos):
    // solo si la salida tiene enlace a su formulario de inscripción; se abre en otra pestaña. Solo https (la base también lo exige)
    // Botones elegidos en el panel (pedido del usuario, 2026-12-14): asistire, inscribete, ambos o
    // ninguno. Sin ese dato (antes de la migración 20261214110000_agenda_botones.sql), como antes:
    // «Asistiré», y también «Inscríbete» si hay enlace
    var eleccion = s.botones || (s.enlace_inscripcion ? "ambos" : "asistire");
    var conAsistire = eleccion === "asistire" || eleccion === "ambos";
    var conInscribete = eleccion === "inscribete" || eleccion === "ambos";
    var enlaceInscripcion = !cancelada && conInscribete && typeof s.enlace_inscripcion === "string" &&
      /^https:\/\/[^\s<>"]+$/.test(s.enlace_inscripcion) ? s.enlace_inscripcion : "";
    var botones = document.createElement("div");
    botones.className = "salida__botones";

    // «Asistiré» (antes «Voy a ir»; pedido del usuario, 2026-12-10): avisa por WhatsApp a Pablo (el registro en la base llegará con la tabla asistencias)
    if (!cancelada && conAsistire) {
      var voy = document.createElement("a");
      voy.className = "boton boton--dorado"; // amarillo en todas las tarjetas (pedido del usuario)
      voy.href = "https://wa.me/" + WHATSAPP_AGENDA + "?text=" +
        encodeURIComponent("Hola Pablo, asistiré " + (informativo ? "al evento" : "a la salida") + " «" + s.titulo + "» del " + fechaTexto + ".");
      voy.target = "_blank";
      voy.rel = "noopener";
      voy.textContent = "Asistiré";
      botones.append(voy);
    }
    if (enlaceInscripcion) {
      var inscribete = document.createElement("a");
      inscribete.className = "boton boton--borde-claro";
      inscribete.href = enlaceInscripcion;
      inscribete.target = "_blank";
      inscribete.rel = "noopener noreferrer";
      inscribete.textContent = "Inscríbete";
      botones.append(inscribete);
    }
    if (botones.children.length) tarjeta.append(botones);
    // En el carrusel la tarjeta muestra solo foto, nombre y fecha (pedido del usuario, 2026-12-14);
    // esta línea invita a tocarla para ver todo en grande
    tarjeta.append(botonVerDetalles("salida__ver", "de " + s.titulo));
    return articulo;
  }

  function pintarAgenda(salidas, siguiente) {
    var lista = document.getElementById("agenda-lista");
    if (!salidas.length) return; // Se queda el mensaje de «pronto publicaremos».
    var tarjetas = salidas.map(function (s) { return tarjetaSalida(s, s === siguiente); });
    lista.replaceChildren.apply(lista, tarjetas);

    var ventana = lista.parentElement;
    var antes = document.getElementById("agenda-anterior");
    var despues = document.getElementById("agenda-siguiente");
    var dialogo = document.getElementById("agenda-primer-plano");
    var caja = document.getElementById("agenda-primer-plano-tarjeta");
    var indice = 0; // primera tarjeta a la vista

    // Cuántas tarjetas caben a la vista: lo dice el CSS (--visibles: 4, 2 o 1 según la pantalla)
    function visibles() {
      return parseInt(getComputedStyle(lista).getPropertyValue("--visibles"), 10) || 1;
    }
    function maximo() { return Math.max(0, tarjetas.length - visibles()); }

    // Corre la fila para que la tarjeta «n» quede de primera; al pasar del final vuelve al inicio
    function mover(n) {
      var max = maximo();
      indice = n > max ? 0 : (n < 0 ? max : n);
      var paso = tarjetas.length > 1 ? tarjetas[1].offsetLeft - tarjetas[0].offsetLeft : 0;
      lista.style.transform = indice ? "translateX(" + (-indice * paso) + "px)" : "";
    }

    var reloj = null;
    function detener() { clearInterval(reloj); reloj = null; }
    // Rota solo si hay más salidas que tarjetas a la vista, no hay una tarjeta en primer plano y la
    // persona no pidió «reducir movimiento»
    function arrancar() {
      detener();
      if (!reducirMovimiento && !dialogo.open && maximo() > 0) reloj = setInterval(function () { mover(indice + 1); }, ROTAR_CADA);
    }

    // Flechas y «Pausar» solo si hay más salidas que tarjetas a la vista; si no, quedan centradas
    function ajustar() {
      var sobran = maximo() > 0;
      antes.hidden = !sobran;
      despues.hidden = !sobran;
      lista.classList.toggle("agenda__lista--centrada", !sobran);
      mover(Math.min(indice, maximo()));
      arrancar();
    }

    antes.addEventListener("click", function () { mover(indice - 1); arrancar(); });
    despues.addEventListener("click", function () { mover(indice + 1); arrancar(); });

    // Clic (o Enter) en una tarjeta: se abre en grande en primer plano y el carrusel se detiene;
    // al cerrarla (botón ×, Escape o clic afuera) vuelve a rotar. Los enlaces de la tarjeta
    // (equipo obligatorio y «Asistiré») siguen funcionando normal.
    function abrirPrimerPlano(tarjeta) {
      var copia = tarjeta.cloneNode(true);
      copia.removeAttribute("tabindex");
      copia.removeAttribute("role");
      copia.removeAttribute("aria-label");
      caja.replaceChildren(copia);
      detener();
      dialogo.showModal();
    }
    tarjetas.forEach(function (t) {
      // Igual que en Niveles: clic en cualquier parte de la tarjeta, y el botón «Ver detalles»
      // para teclado y lector de pantalla
      var ver = t.querySelector(".salida__ver");
      t.addEventListener("click", function (e) {
        var control = e.target.closest("a, button");
        if (control && control !== ver) return;
        abrirPrimerPlano(t);
      });
    });
    document.getElementById("agenda-cerrar").addEventListener("click", function () { dialogo.close(); });
    dialogo.addEventListener("click", function (e) { if (e.target === dialogo) dialogo.close(); });
    dialogo.addEventListener("close", function () { caja.replaceChildren(); arrancar(); });

    // Mientras el mouse o el teclado están sobre las tarjetas, no se mueven (para alcanzar a leer)
    ventana.addEventListener("mouseenter", detener);
    ventana.addEventListener("mouseleave", arrancar);
    ventana.addEventListener("focusout", function () { arrancar(); });
    // Si con el teclado se llega a una tarjeta escondida, la fila se corre hasta mostrarla
    ventana.addEventListener("focusin", function (e) {
      detener();
      ventana.scrollLeft = 0;
      var i = tarjetas.indexOf(e.target.closest(".salida"));
      if (i >= 0 && (i < indice || i >= indice + visibles())) mover(Math.min(i, maximo()));
    });

    // En celular: deslizar con el dedo pasa a la siguiente o a la anterior; al tocar, espera 15 s
    var inicioX = null;
    var reanudar = null;
    ventana.addEventListener("touchstart", function (e) {
      inicioX = e.touches[0].clientX;
      detener();
      clearTimeout(reanudar);
      reanudar = setTimeout(arrancar, 15000);
    }, { passive: true });
    ventana.addEventListener("touchend", function (e) {
      if (inicioX === null) return;
      var dx = e.changedTouches[0].clientX - inicioX;
      inicioX = null;
      if (Math.abs(dx) > 40 && maximo() > 0) mover(dx < 0 ? indice + 1 : indice - 1);
    }, { passive: true });

    var espera = null;
    window.addEventListener("resize", function () {
      clearTimeout(espera);
      espera = setTimeout(ajustar, 150);
    });
    ajustar();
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
    var pedir = function (columnas) {
      return fetch(config.supabaseUrl + "/rest/v1/salidas?select=" + columnas +
        "&estado=in.(publicada,cancelada)&fecha=gte." + encodeURIComponent(desde) + "&order=fecha.asc&limit=24", {
        headers: { apikey: config.supabaseClavePublica, Authorization: "Bearer " + config.supabaseClavePublica }
      }).then(function (r) {
        if (!r.ok) throw new Error("supabase-" + r.status);
        return r.json();
      });
    };
    var columnas = "titulo,fecha,punto_encuentro,nivel,distancia_km,lider,descripcion,estado,flyer_ruta,flyer_alt";
    // El enlace de inscripción llega con la migración 20261211140000_agenda_inscripcion.sql; mientras
    // no esté aplicada, se piden las salidas sin esa columna (y, por si acaso, también sin «tipo»)
    // (lo mismo con «botones», de la migración 20261214110000_agenda_botones.sql)
    return pedir(columnas + ",tipo,enlace_inscripcion,botones")
      .catch(function () { return pedir(columnas + ",tipo,enlace_inscripcion"); })
      .catch(function () { return pedir(columnas + ",tipo"); })
      .catch(function () { return pedir(columnas); });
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
      // El contador y la tarjeta resaltada van a la próxima rodada que NO esté cancelada
      // (los eventos informativos no tienen hora, así que no entran al contador)
      var siguiente = proximas.filter(function (s) { return s.estado !== "cancelada" && s.tipo !== "informativo"; })[0];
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

  // Video que no está en la portada (el del jersey, unos 3 MB): se descarga cuando su sección
  // está a menos de una pantalla, no al abrir la página (2026-12-20, rendimiento en celular).
  // El de la portada se ve al abrir y se carga de una vez.
  function cargarVideoCerca(el, video, url) {
    if (el.closest(".portada") || !("IntersectionObserver" in window)) {
      video.src = url;
      return;
    }
    var vigia = new IntersectionObserver(function (entradas) {
      if (!entradas.some(function (e) { return e.isIntersecting; })) return;
      vigia.disconnect();
      video.src = url;
    }, { rootMargin: "100% 0px" });
    vigia.observe(el);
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
      cargarVideoCerca(el, video, url);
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
      if (el.hasAttribute("data-medio-fondo")) {
        // Foto de fondo de una sección: es decoración, los lectores de pantalla la saltan
        img.alt = "";
        img.setAttribute("aria-hidden", "true");
      }
      el.appendChild(img);
    }
    el.hidden = false;
    // La sección con foto de fondo pasa a texto claro sobre una capa oscura (estilos.css)
    if (el.hasAttribute("data-medio-fondo") && el.parentElement) el.parentElement.classList.add("con-fondo");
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

  // ---------- Franja de aliados y patrocinadores (pie de la portada) ----------
  // Los logos corren sin parar de derecha a izquierda, como las letras de las noticias. La lista
  // se repite hasta llenar el ancho y luego se duplica: la cinta avanza media vuelta y vuelve a
  // empezar sin que se note el salto. Se detiene con el mouse encima o al recorrerla con el
  // teclado; con «reducir movimiento» los logos quedan quietos y centrados. Sin aliados, no se ve.
  var RUTA_LOGO = /^aliados\/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png)$/;
  var franjaAliados = document.getElementById("aliados-franja");

  function logoAliado(a, copia) {
    var config = window.TYGUAS_CONFIG || {};
    var li = document.createElement("li");
    li.className = "aliados-franja__item";
    var enlace = typeof a.enlace === "string" && /^https:\/\/[^\s<>"]{4,300}$/.test(a.enlace);
    var caja = document.createElement(enlace ? "a" : "span");
    caja.className = "aliados-franja__logo";
    if (enlace) {
      caja.href = a.enlace;
      caja.target = "_blank";
      caja.rel = "noopener";
      caja.title = a.nombre;
    }
    var img = document.createElement("img");
    img.src = config.supabaseUrl + "/storage/v1/object/public/medios/" + a.logo_ruta;
    img.alt = a.nombre;
    img.decoding = "async";
    img.loading = "lazy"; // la franja está al final de la página (2026-12-20)
    caja.appendChild(img);
    li.appendChild(caja);
    if (copia) {
      // Las copias son solo para que la cinta no se corte: los lectores de pantalla y el
      // teclado pasan por cada aliado una sola vez
      li.setAttribute("aria-hidden", "true");
      if (enlace) caja.tabIndex = -1;
    }
    return li;
  }

  function armarFranja(lista) {
    var ventana = franjaAliados.querySelector(".aliados-franja__ventana");
    var cinta = document.getElementById("aliados-cinta");
    cinta.replaceChildren();
    lista.forEach(function (a) { cinta.appendChild(logoAliado(a, false)); });
    if (reducirMovimiento) { franjaAliados.classList.add("aliados-franja--quieta"); return; }
    // Repetir la lista hasta cubrir el ancho de la ventana, y después duplicar todo
    var anchoLista = cinta.scrollWidth || 1;
    var vueltas = Math.max(1, Math.ceil(ventana.clientWidth / anchoLista));
    for (var v = 1; v < vueltas * 2; v++) {
      lista.forEach(function (a) { cinta.appendChild(logoAliado(a, true)); });
    }
    // Velocidad pareja (unos 45 píxeles por segundo) sin importar cuántos aliados haya
    var mitad = cinta.scrollWidth / 2;
    cinta.style.setProperty("--duracion", Math.max(12, Math.round(mitad / 45)) + "s");
  }

  function esperarLogos(cinta) {
    return Promise.all(Array.prototype.map.call(cinta.querySelectorAll("img"), function (img) {
      return img.complete ? Promise.resolve() : new Promise(function (listo) {
        img.addEventListener("load", listo, { once: true });
        img.addEventListener("error", listo, { once: true });
      });
    }));
  }

  if (franjaAliados) {
    var configAliados = window.TYGUAS_CONFIG || {};
    if (configAliados.supabaseUrl && configAliados.supabaseClavePublica) {
      fetch(configAliados.supabaseUrl + "/rest/v1/aliados?select=nombre,logo_ruta,enlace&order=orden.asc,nombre.asc", {
        headers: { apikey: configAliados.supabaseClavePublica, Authorization: "Bearer " + configAliados.supabaseClavePublica }
      })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (filas) {
          var lista = (Array.isArray(filas) ? filas : []).filter(function (a) {
            return a && typeof a.nombre === "string" && RUTA_LOGO.test(a.logo_ruta || "");
          });
          if (!lista.length) return;
          franjaAliados.hidden = false;
          var cinta = document.getElementById("aliados-cinta");
          // Primero se pinta una vez para medir el ancho real de los logos ya cargados
          lista.forEach(function (a) { cinta.appendChild(logoAliado(a, false)); });
          esperarLogos(cinta).then(function () {
            armarFranja(lista);
            if (reducirMovimiento) return;
            var anchoAntes = window.innerWidth;
            var espera = null;
            window.addEventListener("resize", function () {
              if (window.innerWidth === anchoAntes) return; // en celular la barra del navegador cambia el alto
              anchoAntes = window.innerWidth;
              clearTimeout(espera);
              espera = setTimeout(function () { armarFranja(lista); }, 300);
            });
          });
        })
        .catch(function () { /* Sin conexión la franja no se muestra. */ });
    }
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
