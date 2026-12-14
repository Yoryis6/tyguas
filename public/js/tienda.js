/* =====================================================================
   Tienda oficial de TYGUAS (tienda.html) — 2026-12-11
   ---------------------------------------------------------------------
   Pinta los productos visibles que los líderes cargan en /panel → Tienda (tabla «productos»
   de Supabase). La compra es por WhatsApp a Pablo Mariño (decisión del usuario): el botón
   arma el mensaje con el producto, la talla y la cantidad. El sitio no cobra ni guarda
   datos de pago (regla 8). Todo el texto que viene de la base se pinta con textContent.
   ===================================================================== */
(function () {
  "use strict";

  var WHATSAPP_PABLO = "573057058843";
  var RUTA_FOTO = /^tienda\/[a-z0-9_-]{3,80}\.(webp|jpg|jpeg|png)$/;
  var CATEGORIAS = { jersey: "Jersey", ropa: "Ropa", accesorios: "Accesorios", otros: "Otros" };
  var DISPONIBILIDAD = { disponible: "Disponible", encargo: "Por encargo", agotado: "Agotado" };
  var formatoPesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

  var lista = document.getElementById("tienda-lista");
  var vacia = document.getElementById("tienda-vacia");
  var filtros = document.getElementById("tienda-filtros");
  if (!lista) return;

  var config = window.TYGUAS_CONFIG || {};

  function crear(etiqueta, clase, texto) {
    var el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  function precioTexto(p) {
    // Sin precio en el panel: se cotiza con Pablo por WhatsApp (pedido del usuario, 2026-12-14)
    return typeof p === "number" ? formatoPesos.format(p) : "Cotiza por WhatsApp";
  }

  function urlFoto(ruta) {
    if (!config.supabaseUrl || !RUTA_FOTO.test(ruta || "")) return "";
    return config.supabaseUrl + "/storage/v1/object/public/medios/" + ruta;
  }

  // Mensaje de WhatsApp con el pedido ya escrito
  function enlacePedido(p, talla, cantidad) {
    var lineas = [
      "Hola Pablo, quiero hacer un pedido en la tienda de TYGUAS:",
      "• Producto: " + p.nombre
    ];
    if (talla) lineas.push("• Talla: " + talla);
    lineas.push("• Cantidad: " + cantidad);
    if (typeof p.precio === "number") lineas.push("• Precio: " + precioTexto(p.precio) + (cantidad > 1 ? " cada uno" : ""));
    else lineas.push("• Precio: quiero cotizarlo");
    if (p.disponibilidad === "encargo") lineas.push("(Sé que es por encargo.)");
    lineas.push("¿Me confirmas la disponibilidad, la forma de pago y la entrega? Gracias.");
    return "https://wa.me/" + WHATSAPP_PABLO + "?text=" + encodeURIComponent(lineas.join("\n"));
  }

  // Un campo de selección con su etiqueta (talla o cantidad)
  function selector(idBase, texto, opciones) {
    var caja = crear("div", "producto__campo");
    var etiqueta = crear("label", "", texto);
    etiqueta.htmlFor = idBase;
    var select = crear("select");
    select.id = idBase;
    opciones.forEach(function (o) {
      var op = crear("option", "", o[1]);
      op.value = o[0];
      select.appendChild(op);
    });
    caja.appendChild(etiqueta);
    caja.appendChild(select);
    return { caja: caja, select: select };
  }

  function tarjetaProducto(p) {
    var tarjeta = crear("article", "producto producto--" + p.disponibilidad);
    tarjeta.setAttribute("data-categoria", p.categoria);

    // Foto completa sobre la misma foto desenfocada (como las tarjetas de la agenda)
    var marco = crear("div", "producto__foto");
    var url = urlFoto(p.foto_ruta);
    if (url) {
      var fondo = crear("img", "producto__fondo");
      fondo.src = url;
      fondo.alt = "";
      fondo.loading = "lazy";
      fondo.setAttribute("aria-hidden", "true");
      var foto = crear("img", "producto__imagen");
      foto.src = url;
      foto.alt = typeof p.foto_alt === "string" ? p.foto_alt : "";
      foto.loading = "lazy";
      foto.decoding = "async";
      marco.appendChild(fondo);
      marco.appendChild(foto);
    } else {
      marco.classList.add("producto__foto--escudo");
      var escudo = crear("img", "producto__imagen");
      escudo.src = "/public/img/escudo.webp";
      escudo.alt = "";
      marco.appendChild(escudo);
    }
    if (p.disponibilidad !== "disponible") {
      marco.appendChild(crear("span", "producto__estado", DISPONIBILIDAD[p.disponibilidad] || ""));
    }
    tarjeta.appendChild(marco);

    var cuerpo = crear("div", "producto__cuerpo");
    cuerpo.appendChild(crear("p", "producto__categoria", CATEGORIAS[p.categoria] || ""));
    cuerpo.appendChild(crear("h3", "", p.nombre));
    cuerpo.appendChild(crear("p", "producto__precio", precioTexto(p.precio)));
    if (p.descripcion) cuerpo.appendChild(crear("p", "producto__descripcion", p.descripcion));

    var tallas = Array.isArray(p.tallas) ? p.tallas.filter(function (t) { return typeof t === "string"; }) : [];
    var agotado = p.disponibilidad === "agotado";
    var campos = crear("div", "producto__campos");
    var selTalla = null;
    if (tallas.length) {
      selTalla = selector("talla-" + p.id, "Talla", [["", "Elige"]].concat(tallas.map(function (t) { return [t, t]; })));
      selTalla.select.disabled = agotado;
      campos.appendChild(selTalla.caja);
    }
    var cantidades = [];
    for (var i = 1; i <= 10; i++) cantidades.push([String(i), String(i)]);
    var selCantidad = selector("cantidad-" + p.id, "Cantidad", cantidades);
    selCantidad.select.disabled = agotado;
    campos.appendChild(selCantidad.caja);
    cuerpo.appendChild(campos);

    var aviso = crear("p", "producto__aviso");
    aviso.setAttribute("role", "status");
    aviso.hidden = true;
    cuerpo.appendChild(aviso);

    if (agotado) {
      var boton = crear("button", "boton producto__boton", "Agotado");
      boton.type = "button";
      boton.disabled = true;
      cuerpo.appendChild(boton);
    } else {
      // Enlace real a WhatsApp: se actualiza al cambiar talla o cantidad, así funciona aunque
      // el navegador bloquee ventanas nuevas abiertas desde código
      var pedir = crear("a", "boton boton--dorado producto__boton", "Pedir por WhatsApp");
      pedir.target = "_blank";
      pedir.rel = "noopener";
      var actualizar = function () {
        pedir.href = enlacePedido(p, selTalla ? selTalla.select.value : "", Number(selCantidad.select.value) || 1);
        if (selTalla && selTalla.select.value) aviso.hidden = true;
      };
      if (selTalla) selTalla.select.addEventListener("change", actualizar);
      selCantidad.select.addEventListener("change", actualizar);
      actualizar();
      pedir.addEventListener("click", function (ev) {
        if (selTalla && !selTalla.select.value) {
          ev.preventDefault();
          aviso.textContent = "Elige tu talla antes de pedir.";
          aviso.hidden = false;
          selTalla.select.focus();
        }
      });
      cuerpo.appendChild(pedir);
      if (p.disponibilidad === "encargo") {
        cuerpo.appendChild(crear("p", "producto__nota", "Por encargo: Pablo te cuenta el tiempo de entrega."));
      }
    }
    tarjeta.appendChild(cuerpo);
    return tarjeta;
  }

  // Botones para ver solo una categoría (solo aparecen si hay más de una)
  function pintarFiltros(productos) {
    var presentes = Object.keys(CATEGORIAS).filter(function (c) {
      return productos.some(function (p) { return p.categoria === c; });
    });
    if (presentes.length < 2) return;
    var botones = [];
    function elegir(categoria) {
      botones.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-filtro") === categoria ? "true" : "false"); });
      Array.prototype.forEach.call(lista.children, function (t) {
        t.hidden = categoria !== "todo" && t.getAttribute("data-categoria") !== categoria;
      });
    }
    [["todo", "Todo"]].concat(presentes.map(function (c) { return [c, CATEGORIAS[c]]; })).forEach(function (f) {
      var b = crear("button", "tienda__filtro", f[1]);
      b.type = "button";
      b.setAttribute("data-filtro", f[0]);
      b.addEventListener("click", function () { elegir(f[0]); });
      botones.push(b);
      filtros.appendChild(b);
    });
    elegir("todo");
    filtros.hidden = false;
  }

  function sinProductos() {
    lista.replaceChildren();
    lista.hidden = true;
    vacia.hidden = false;
  }

  if (!config.supabaseUrl || !config.supabaseClavePublica) { sinProductos(); return; }

  fetch(config.supabaseUrl + "/rest/v1/productos?select=id,nombre,descripcion,categoria,precio,tallas,foto_ruta,foto_alt,disponibilidad&order=orden.asc,nombre.asc", {
    headers: { apikey: config.supabaseClavePublica, Authorization: "Bearer " + config.supabaseClavePublica }
  })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (filas) {
      var productos = (Array.isArray(filas) ? filas : []).filter(function (p) {
        return p && typeof p.nombre === "string" && typeof p.id === "number" && DISPONIBILIDAD[p.disponibilidad];
      });
      if (!productos.length) { sinProductos(); return; }
      lista.replaceChildren();
      productos.forEach(function (p) { lista.appendChild(tarjetaProducto(p)); });
      pintarFiltros(productos);
    })
    .catch(sinProductos);
})();
