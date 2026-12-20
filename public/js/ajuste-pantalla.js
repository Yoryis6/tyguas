/*
 * Ajuste a la pantalla del portátil (pedido del usuario, 2026-12-14): «que cuando el sitio se abra
 * en un portátil se adapte a su resolución para que todo quede ajustado y se vea completo como si
 * estuviera en una pantalla de 1080p».
 *
 * El sitio se diseñó para una ventana de 1920 × 940 píxeles (un monitor 1080p con la barra del
 * navegador). En computadores con pantalla más chica (portátiles de 1366, 1440, 1536 o 1600 de
 * ancho) se encoge toda la página con «zoom» en la misma proporción, así se ve igual que en 1080p.
 * Solo en computador (mouse y desde 1024 de ancho); en celular y tableta no se toca nada.
 *
 * Al encoger con «zoom», las medidas de pantalla del CSS (vw, vh, svh) también se encogen y las
 * secciones dejarían de llenar la pantalla. Por eso el CSS usa var(--vw), var(--vh) y var(--svh),
 * y aquí se ponen en píxeles ya compensados (la pantalla real dividida por el zoom).
 *
 * También deja el zoom en var(--zoom) (2026-12-20): los objetivos táctiles que se miden en píxeles
 * (WCAG 2.2, mínimo 24 px) lo usan para no quedar más chicos que eso al encoger la página.
 *
 * Va en <head> sin «defer» para que corra antes de pintar la página (sin saltos).
 */
(function () {
  "use strict";

  var ANCHO_BASE = 1920;
  var ALTO_BASE = 940;
  var ZOOM_MINIMO = 0.6; // por debajo la letra ya sería muy chica para leer
  var raiz = document.documentElement;
  var computador = window.matchMedia("(hover: hover) and (pointer: fine)");

  function ajustar() {
    var ancho = window.innerWidth;
    var alto = window.innerHeight;
    var zoom = 1;
    // Sin soporte de «zoom» (Firefox antes de la 126) no se toca nada: las medidas compensadas
    // sin el zoom agrandarían la página en vez de dejarla igual
    var conZoom = !!(window.CSS && CSS.supports && CSS.supports("zoom", "0.5"));
    if (conZoom && computador.matches && ancho >= 1024) {
      zoom = Math.min(1, ancho / ANCHO_BASE, alto / ALTO_BASE);
      zoom = Math.max(ZOOM_MINIMO, Math.round(zoom * 1000) / 1000);
    }
    if (zoom < 1) {
      raiz.style.zoom = String(zoom);
      raiz.style.setProperty("--vw", (ancho / zoom / 100) + "px");
      raiz.style.setProperty("--vh", (alto / zoom / 100) + "px");
      raiz.style.setProperty("--svh", (alto / zoom / 100) + "px");
      raiz.style.setProperty("--zoom", String(zoom));
      raiz.classList.add("pantalla-ajustada");
    } else {
      raiz.style.removeProperty("zoom");
      raiz.style.removeProperty("--vw");
      raiz.style.removeProperty("--vh");
      raiz.style.removeProperty("--svh");
      raiz.style.removeProperty("--zoom");
      raiz.classList.remove("pantalla-ajustada");
    }
    window.tyguasZoom = zoom;
  }

  ajustar();
  window.addEventListener("resize", ajustar);
  if (computador.addEventListener) computador.addEventListener("change", ajustar);
})();
