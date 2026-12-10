/* =====================================================================
   TYGUAS del Páramo — generador de archivos de Excel (.xlsx) sin librerías
   Un .xlsx es un archivo ZIP con unos XML adentro. Este archivo arma esos XML
   y los empaca sin comprimir (método «stored»), que Excel abre sin problema.
   Se hace con código propio porque la CSP solo permite scripts del sitio.
   Uso: TyguasExcel.crear(nombreHoja, encabezados, filas) → Uint8Array
        TyguasExcel.descargar(nombreArchivo, bytes)
   Todo se escribe como texto o número, nunca como fórmula: así un dato que
   empiece por «=» no se ejecuta al abrir el archivo (inyección de fórmulas).
   ===================================================================== */
(function () {
  "use strict";

  var codificador = new TextEncoder();

  // ---------- XML ----------
  // Quita caracteres de control que el XML no acepta y escapa los especiales
  function xml(texto) {
    return String(texto)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // 0 → A, 25 → Z, 26 → AA …
  function columna(n) {
    var s = "";
    n += 1;
    while (n > 0) {
      var r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function celda(valor, ref, estilo) {
    var s = estilo ? ' s="' + estilo + '"' : "";
    if (valor === null || valor === undefined || valor === "") return "";
    if (typeof valor === "number" && isFinite(valor)) {
      return '<c r="' + ref + '"' + s + "><v>" + valor + "</v></c>";
    }
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xml(valor) + "</t></is></c>";
  }

  function hoja(encabezados, filas) {
    var anchos = encabezados.map(function (e, i) {
      var max = String(e).length;
      filas.forEach(function (f) { max = Math.max(max, String(f[i] === null || f[i] === undefined ? "" : f[i]).length); });
      return Math.min(Math.max(max + 2, 10), 60);
    });
    var cols = anchos.map(function (a, i) {
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + a + '" customWidth="1"/>';
    }).join("");
    var datos = [encabezados].concat(filas).map(function (fila, r) {
      var celdas = fila.map(function (v, c) { return celda(v, columna(c) + (r + 1), r === 0 ? 1 : 0); }).join("");
      return '<row r="' + (r + 1) + '">' + celdas + "</row>";
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      // Encabezado fijo: al bajar por la hoja, los títulos siguen a la vista
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      "<cols>" + cols + "</cols>" +
      "<sheetData>" + datos + "</sheetData>" +
      "</worksheet>";
  }

  function archivosDelLibro(nombreHoja, encabezados, filas) {
    var nombre = xml(String(nombreHoja).replace(/[\\\/\?\*\[\]:]/g, " ").slice(0, 31) || "Hoja1");
    return [
      ["[Content_Types].xml",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        "</Types>"],
      ["_rels/.rels",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>"],
      ["xl/workbook.xml",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="' + nombre + '" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ["xl/_rels/workbook.xml.rels",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        "</Relationships>"],
      // Estilo 0: normal. Estilo 1: encabezado en negrita con fondo dorado del escudo.
      ["xl/styles.xml",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFEFC732"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        "</styleSheet>"],
      ["xl/worksheets/sheet1.xml", hoja(encabezados, filas)]
    ];
  }

  // ---------- ZIP sin compresión ----------
  var tablaCrc = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = tablaCrc[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zip(archivos) {
    var ahora = new Date();
    var hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | Math.floor(ahora.getSeconds() / 2);
    var fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
    var partes = [];
    var central = [];
    var desplazamiento = 0;

    archivos.forEach(function (a) {
      var nombre = codificador.encode(a[0]);
      var datos = codificador.encode(a[1]);
      var crc = crc32(datos);

      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);   // firma de archivo local
      local.setUint16(4, 20, true);           // versión necesaria
      local.setUint16(6, 0x0800, true);       // nombres en UTF-8
      local.setUint16(8, 0, true);            // sin compresión
      local.setUint16(10, hora, true);
      local.setUint16(12, fecha, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, datos.length, true);
      local.setUint32(22, datos.length, true);
      local.setUint16(26, nombre.length, true);
      local.setUint16(28, 0, true);
      partes.push(new Uint8Array(local.buffer), nombre, datos);

      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true);      // firma del directorio central
      cd.setUint16(4, 20, true);
      cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true);
      cd.setUint16(12, hora, true);
      cd.setUint16(14, fecha, true);
      cd.setUint32(16, crc, true);
      cd.setUint32(20, datos.length, true);
      cd.setUint32(24, datos.length, true);
      cd.setUint16(28, nombre.length, true);
      cd.setUint32(42, desplazamiento, true);
      central.push(new Uint8Array(cd.buffer), nombre);

      desplazamiento += 30 + nombre.length + datos.length;
    });

    var tamCentral = central.reduce(function (t, p) { return t + p.length; }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);       // fin del directorio central
    fin.setUint16(8, archivos.length, true);
    fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true);
    fin.setUint32(16, desplazamiento, true);

    var todo = partes.concat(central, [new Uint8Array(fin.buffer)]);
    var total = todo.reduce(function (t, p) { return t + p.length; }, 0);
    var salida = new Uint8Array(total);
    var pos = 0;
    todo.forEach(function (p) { salida.set(p, pos); pos += p.length; });
    return salida;
  }

  function crear(nombreHoja, encabezados, filas) {
    return zip(archivosDelLibro(nombreHoja, encabezados, filas));
  }

  function descargar(nombreArchivo, bytes) {
    var blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  window.TyguasExcel = { crear: crear, descargar: descargar };
})();
