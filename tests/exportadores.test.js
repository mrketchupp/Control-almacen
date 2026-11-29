// Exportación sobre plantilla: solo cambian las partes necesarias y los datos cuadran.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { exportarEntradas } from "../src/exportadores/entradas.js";
import { exportarInventario, fechaEnTexto } from "../src/exportadores/inventario.js";
import { pareceFecha } from "../src/nucleo/normalizar.js";
import { comoFraccion } from "../src/xlsx/estiloUniforme.js";
import { exportarVales } from "../src/exportadores/vales.js";
import { FechaCelda, isoDesdeSerial } from "../src/nucleo/fechas.js";
import { Indices } from "../src/nucleo/estado.js";
import { corregirDatosGeneralesLote } from "../src/servicios/correccionLotes.js";
import { desplazarFormula } from "../src/xlsx/celdas.js";
import { letraColumna } from "../src/xlsx/celdas.js";
import { LibroLeido } from "../src/xlsx/leer.js";
import { crearZip, descomprimirZip } from "../src/xlsx/zip.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

function partesDistintas(original, exportado) {
  const a = descomprimirZip(original);
  const b = descomprimirZip(exportado);
  const distintas = new Set();
  for (const [nombre, datos] of a) {
    const otro = b.get(nombre);
    if (!otro || otro.length !== datos.length || !otro.every((x, i) => x === datos[i])) distintas.add(nombre);
  }
  return distintas;
}

function filasDiario(datos) {
  const hoja = new LibroLeido(datos).hoja("DIARIO");
  const filas = [];
  for (let f = 1; f <= hoja.maxFila; f++) filas.push(hoja.fila(f, 1, 20));
  return filas;
}

// ------------------------------------------------------------------ fórmulas

test("desplazar fórmulas como Excel", () => {
  const casos = [
    [
      'IF(B2="","",VLOOKUP(Tabla1[[#This Row],[CODIGO AX]],ARTICULOS_MX!$A$2:$B$5000,2,))',
      3,
      'IF(B5="","",VLOOKUP(Tabla1[[#This Row],[CODIGO AX]],ARTICULOS_MX!$A$2:$B$5000,2,))',
    ],
    ["Tabla315[[#This Row],[INGRESO]]+Tabla315[[#This Row],[CANTIDAD]]", 10, "Tabla315[[#This Row],[INGRESO]]+Tabla315[[#This Row],[CANTIDAD]]"],
    ["SUBTOTAL(109,Tabla1[CANTIDAD])", 5, "SUBTOTAL(109,Tabla1[CANTIDAD])"],
    ['A1&"B2"&$C$3&D$4&Hoja!E5', 1, 'A2&"B2"&$C$3&D$4&Hoja!E6'],
    ["TABLA315[x]+B2", 1, "TABLA315[x]+B3"],
  ];
  for (const [formula, delta, esperada] of casos) assert.equal(desplazarFormula(formula, delta), esperada);
  assert.deepEqual([1, 20, 26, 27, 52].map(letraColumna), ["A", "T", "Z", "AA", "AZ"]);
});

// --------------------------------------------------------------------- vales

test("vales: solo cambia el DIARIO; macros, botón, imagen y customXml intactos", () => {
  const { estado } = cargaSintetica();
  const original = bytesVales();
  const resultado = exportarVales(estado, original);
  assert.equal(resultado.renglones, 13);
  assert.equal(resultado.ultimoFolio, 9);
  const distintas = partesDistintas(original, resultado.datos);
  assert.ok([...distintas].every((p) => ["xl/worksheets/sheet1.xml", "xl/workbook.xml"].includes(p)), [...distintas].join());
  const nombres = [...descomprimirZip(resultado.datos).keys()];
  for (const parte of ["xl/vbaProject.bin", "xl/drawings/drawing1.xml", "xl/media/image1.png", "customXml/item1.xml", "xl/calcChain.xml"]) {
    assert.ok(nombres.includes(parte), parte);
  }
  // mismo orden de partes que la plantilla
  assert.deepEqual(nombres, [...descomprimirZip(original).keys()]);
});

test("vales: valores del DIARIO como los dejaba la macro", () => {
  const { estado } = cargaSintetica();
  const filas = filasDiario(exportarVales(estado, bytesVales()).datos);
  assert.equal(filas[0][1], "No. folio");
  const datos = filas.slice(1);
  assert.deepEqual(datos.map((f) => f[1]), [1, 1, 2, 2, 3, 3, 4, 5, 6, 6, 7, 7, 9]);
  const primero = datos[0];
  assert.ok(primero[0] instanceof FechaCelda);
  assert.equal(isoDesdeSerial(primero[0].serial), "2026-09-01");
  assert.deepEqual(primero.slice(2, 4), [0, "XXXXX"]);
  assert.equal(primero[8], "S/OC");
  assert.equal(primero[17], 0); // sin autorizó → 0, como la macro
  assert.deepEqual(datos[4].slice(4, 6), ["RIG 91", "MANTENIMIENTO"]); // encabezado perdido completado
  const folio7 = datos.slice(10, 12);
  assert.equal(folio7[0][11], "FILTROS");
  assert.equal(folio7[1][8], 11536);
  assert.equal(folio7[1][14], "NUEVO");
  assert.deepEqual(folio7[1].slice(18, 20), ["INV", "CONSUMO"]);
  assert.equal(datos[9][12], 555001); // número guardado como texto vuelve a ser número
});

test("vales: un vale cancelado aparece con su folio", () => {
  const { estado } = cargaSintetica();
  const vale = estado.vales.find((v) => v.folio === 9);
  vale.estado = "CANCELADO";
  vale.motivo_cancelacion = "Captura duplicada";
  const filas = filasDiario(exportarVales(estado, bytesVales()).datos);
  const ultimo = filas[filas.length - 1];
  assert.deepEqual([ultimo[1], ultimo[9], ultimo[11]], [9, 0, "CANCELADO – Captura duplicada"]);
});

test("la corrección general se exporta sin alterar partidas ni encabezados que no se eligieron", () => {
  const { estado } = cargaSintetica();
  const vale = estado.vales.find((v) => v.folio === 1 && v.tipo === "SALIDA");
  vale.lineas.forEach((linea, i) => {
    linea.encabezado_original = {
      ...linea.encabezado_original,
      fecha: "2026-09-01", entrego: "PERSONA ORIGINAL",
      origen: `ORIGEN ORIGINAL ${i + 1}`,
    };
  });
  const partidas = JSON.stringify(vale.lineas);
  const anteriores = filasDiario(exportarVales(estado, bytesVales()).datos).filter((fila) => fila[1] === vale.folio);
  corregirDatosGeneralesLote(estado, [vale.id], { fecha: "2026-10-09", entrego_nombre: "PERSONA CORREGIDA" }, "Corregir datos generales");
  assert.equal(JSON.stringify(vale.lineas), partidas);
  const resultado = exportarVales(estado, bytesVales());
  const nuevas = filasDiario(resultado.datos).filter((fila) => fila[1] === vale.folio);
  nuevas.forEach((fila, i) => {
    assert.equal(isoDesdeSerial(fila[0].serial), "2026-10-09");
    assert.equal(fila[15], "PERSONA CORREGIDA");
    assert.equal(fila[4], anteriores[i][4], "El origen propio de la partida se conserva");
    assert.deepEqual(fila.slice(8, 15), anteriores[i].slice(8, 15), "O.C., cantidad, material, clave, UM y lote se conservan");
    assert.deepEqual(fila.slice(16), anteriores[i].slice(16));
  });
  assert.ok([...partesDistintas(bytesVales(), resultado.datos)].every((parte) =>
    ["xl/worksheets/sheet1.xml", "xl/workbook.xml"].includes(parte),
  ));
});

test("las entradas exportan el encabezado corregido y conservan sus folios y material", () => {
  const { estado } = cargaSintetica();
  const vale = {
    ...structuredClone(estado.vales[0]), tipo: "ENTRADA", folio: 1,
    folio_externo: "BASE-PRUEBA", motivo: "BASE",
  };
  estado.vales = [vale];
  vale.lineas.forEach((linea) => {
    linea.encabezado_original = { ...linea.encabezado_original, fecha: "2026-09-01", recibio: "PERSONA ORIGINAL" };
  });
  const anteriores = new LibroLeido(exportarEntradas(estado).datos).hoja("DIARIO");
  const partidas = JSON.stringify(vale.lineas);
  corregirDatosGeneralesLote(estado, [vale.id], { fecha: "2026-10-09", recibio_nombre: "PERSONA CORREGIDA" }, "Corregir datos generales");
  assert.equal(JSON.stringify(vale.lineas), partidas);
  const nuevas = new LibroLeido(exportarEntradas(estado).datos).hoja("DIARIO");
  for (let r = 2; r <= nuevas.maxFila; r++) {
    const antes = anteriores.fila(r, 1, 21), despues = nuevas.fila(r, 1, 21);
    assert.equal(isoDesdeSerial(despues[0].serial), "2026-10-09");
    assert.equal(despues[16], "PERSONA CORREGIDA");
    assert.deepEqual(despues.slice(1, 16), antes.slice(1, 16));
    assert.deepEqual(despues.slice(17), antes.slice(17));
    assert.deepEqual([despues[1], despues[20]], ["BASE-PRUEBA", "E-0001"]);
  }
});

// ---------------------------------------------------------------- inventario

test("inventario: partes intactas y recálculo al abrir", () => {
  const { estado } = cargaSintetica();
  const original = bytesInventario();
  const resultado = exportarInventario(estado, original);
  assert.equal(resultado.renglones, 20);
  const distintas = partesDistintas(original, resultado.datos);
  const permitidas = new Set([
    "[Content_Types].xml",
    "xl/_rels/workbook.xml.rels",
    "xl/workbook.xml",
    "xl/calcChain.xml",
    ...[1, 2, 3, 4, 5].map((i) => `xl/worksheets/sheet${i}.xml`),
    ...[1, 2, 3, 4].map((i) => `xl/tables/table${i}.xml`),
    "xl/comments/comment1.xml",
    "xl/drawings/commentsDrawing1.vml",
    "xl/styles.xml", // Ronda 25: se agregan al final los estilos uniformes (lo que había no cambia)
  ]);
  for (const parte of distintas) assert.ok(permitidas.has(parte), parte);
  assert.ok(!distintas.has("xl/theme/theme1.xml"));
  const partes = descomprimirZip(resultado.datos);
  assert.ok(!partes.has("xl/calcChain.xml"));
  assert.ok(!new TextDecoder().decode(partes.get("[Content_Types].xml")).includes("calcChain"));
  assert.match(new TextDecoder().decode(partes.get("xl/workbook.xml")), /fullCalcOnLoad="1"/);
});

test("inventario: la fecha del encabezado de página es la del inventario", () => {
  const { estado } = cargaSintetica();
  const encabezado = (datos) => /<oddHeader>([\s\S]*?)<\/oddHeader>/.exec(new TextDecoder().decode(descomprimirZip(datos).get("xl/worksheets/sheet1.xml")))[1];
  const original = bytesInventario();
  assert.match(encabezado(original), /LUNES 28 SEPTIEMBRE DE {2}2026/);
  const exportado = encabezado(exportarInventario(estado, original, { fecha: "2026-10-04" }).datos);
  assert.match(exportado, /&amp;RDOMINGO 4 OCTUBRE DE {2}2026/);
  assert.match(exportado, /POZO PRUEBA 7/); // el título no cambia
  assert.equal(encabezado(exportarInventario(estado, original).datos), encabezado(original));
  assert.equal(fechaEnTexto("&RDOMINGO 19 DE ABRIL 2026", "2026-09-30"), "&RMIÉRCOLES 30 DE SEPTIEMBRE 2026");
  assert.equal(fechaEnTexto("Fecha: 5/9/2026, 28 de septiembre de 2026", "2026-10-01"), "Fecha: 01/10/2026, 1 de octubre de 2026");
});

/**
 * El inventario sintético con un logo en el encabezado de página de la primera hoja, como lo inserta Excel
 * (`&G` + `<legacyDrawingHF>` + su VML con la imagen), y su nota de D4 en un VML como el de Excel (prefijos v: / x:;
 * el de openpyxl usa otros y la exportación no lo reconoce). La relación del logo va antes que la de la nota.
 */
function conLogoEnEncabezado(bytes) {
  const partes = descomprimirZip(bytes);
  const texto = (nombre) => new TextDecoder().decode(partes.get(nombre));
  const poner = (nombre, contenido) => partes.set(nombre, typeof contenido === "string" ? new TextEncoder().encode(contenido) : contenido);
  const relaciones = (cuerpo) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${cuerpo}</Relationships>`;
  const vml = (formas) =>
    `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">${formas}</xml>`;
  poner("xl/media/logo.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]));
  poner(
    "xl/drawings/vmlDrawingHF1.vml",
    vml(`<v:shape id="LH" o:spid="_x0000_s2049" type="#_x0000_t75" style='position:absolute;margin-left:0;margin-top:0;width:90pt;height:36pt;z-index:1'><v:imagedata o:relid="rId1" o:title="logo"/><o:lock v:ext="edit" rotation="t"/></v:shape>`),
  );
  poner("xl/drawings/_rels/vmlDrawingHF1.vml.rels", relaciones('<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/>'));
  poner(
    "xl/drawings/commentsDrawing1.vml",
    vml(`<v:shape id="_x0000_s1026" type="#_x0000_t202" style='position:absolute;visibility:hidden' fillcolor="#ffffe1"><v:textbox/><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>4, 15, 2, 10, 6, 15, 6, 4</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>3</x:Row><x:Column>3</x:Column></x:ClientData></v:shape>`),
  );
  poner(
    "xl/worksheets/_rels/sheet1.xml.rels",
    texto("xl/worksheets/_rels/sheet1.xml.rels").replace(
      /(<Relationships\b[^>]*>)/,
      '$1<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/vmlDrawing" Target="../drawings/vmlDrawingHF1.vml"/>',
    ),
  );
  poner(
    "xl/worksheets/sheet1.xml",
    texto("xl/worksheets/sheet1.xml")
      .replace("<oddHeader>", "<oddHeader>&amp;L&amp;G")
      .replace(/(<legacyDrawing\b[^>]*\/>)/, '$1<legacyDrawingHF xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdLogo"/>'),
  );
  poner("[Content_Types].xml", texto("[Content_Types].xml").replace("<Default ", '<Default Extension="png" ContentType="image/png"/><Default '));
  return crearZip([...partes]);
}

test("inventario: el logo del encabezado de página queda intacto y la nota mueve su propio dibujo", () => {
  const { estado } = cargaSintetica();
  const hoja = estado.ubicaciones.find((u) => u.hoja_excel === "CONTENEDOR #1 INVENTARIABLE");
  // Sin la partida de la fila 2, la de la nota (D4) queda en la fila 3.
  estado.existencias.find((e) => e.ubicacion_id === hoja.id && e.fila_origen === 2).activo = false;
  const plantilla = conLogoEnEncabezado(bytesInventario());
  const original = descomprimirZip(plantilla);
  const salida = descomprimirZip(exportarInventario(estado, plantilla, { fecha: "2026-10-04" }).datos);
  const texto = (partes, nombre) => new TextDecoder().decode(partes.get(nombre));
  for (const parte of ["xl/drawings/vmlDrawingHF1.vml", "xl/drawings/_rels/vmlDrawingHF1.vml.rels", "xl/media/logo.png", "xl/worksheets/_rels/sheet1.xml.rels"]) {
    assert.deepEqual(salida.get(parte), original.get(parte), parte);
  }
  const xml = texto(salida, "xl/worksheets/sheet1.xml");
  assert.match(xml, /<legacyDrawingHF\b[^>]*r:id="rIdLogo"\/>/);
  assert.match(/<oddHeader>([\s\S]*?)<\/oddHeader>/.exec(xml)[1], /^&amp;L&amp;G.*&amp;RDOMINGO 4 OCTUBRE DE {2}2026/s);
  assert.match(texto(salida, "xl/comments/comment1.xml"), /ref="D3"/);
  const nota = texto(salida, "xl/drawings/commentsDrawing1.vml");
  assert.match(nota, /<x:Row>2<\/x:Row>/);
  assert.match(nota, /<x:Anchor>4, 15, 1, 10, 6, 15, 5, 4<\/x:Anchor>/);
});

test("inventario: un solo estilo por columna, anchos iguales y lo de antes intacto en styles.xml (Ronda 25)", () => {
  const { estado } = cargaSintetica();
  const partes = descomprimirZip(exportarInventario(estado, bytesInventario()).datos);
  const texto = (bytes) => new TextDecoder().decode(bytes);
  const estilos = texto(partes.get("xl/styles.xml"));
  const original = texto(descomprimirZip(bytesInventario()).get("xl/styles.xml"));
  const lista = (xml, sec, hijo) =>
    [...new RegExp(`<${sec}\\b[^>]*>([\\s\\S]*?)</${sec}>`).exec(xml)[1].matchAll(new RegExp(`<${hijo}\\b[^>]*?/>|<${hijo}\\b[^>]*>[\\s\\S]*?</${hijo}>`, "g"))].map((m) => m[0]);
  for (const [sec, hijo] of [["cellXfs", "xf"], ["fonts", "font"], ["borders", "border"], ["fills", "fill"]]) {
    const antes = lista(original, sec, hijo);
    assert.deepEqual(lista(estilos, sec, hijo).slice(0, antes.length), antes, sec);
  }
  const xfs = lista(estilos, "cellXfs", "xf");
  const bordes = lista(estilos, "borders", "border");
  const letras = lista(estilos, "fonts", "font");
  const hoja = texto(partes.get("xl/worksheets/sheet1.xml"));
  const atributo = (xf, n) => new RegExp(`\\s${n}="([^"]*)"`).exec(xf)?.[1];
  const estiloDe = (ref) => xfs[Number(new RegExp(`<c\\b(?=[^>]*\\sr="${ref}")[^>]*?\\ss="(\\d+)"`).exec(hoja)[1])];
  for (const ref of ["A1", "C1", "J1", "A2", "B3", "D4", "E5", "H6", "J6"]) {
    const xf = estiloDe(ref);
    assert.match(bordes[Number(atributo(xf, "borderId"))], /<left style="thin">[\s\S]*<right style="thin">[\s\S]*<top style="thin">[\s\S]*<bottom style="thin">/, ref);
    assert.match(letras[Number(atributo(xf, "fontId"))], /<b\/>[\s\S]*<sz val="12"\/>[\s\S]*Calibri/, ref);
  }
  assert.equal(atributo(estiloDe("D4"), "numFmtId"), "49"); // texto
  assert.equal(atributo(estiloDe("A2"), "fillId"), "0"); // sin color de fila
  assert.notEqual(atributo(estiloDe("H6"), "fillId"), "0"); // CONSUMO conserva su color
  assert.match(hoja, /<cols><col min="1" max="1" width="8\.7109375" customWidth="1"\/><col min="2" max="2" width="14\.7109375"/);
  assert.deepEqual([5.875, 5.5, 4, 1.25, 0.0625].map(comoFraccion), ["5 7/8", "5 1/2", "4", "1 1/4", "1/16"]);
  assert.deepEqual(["1903-02-15", "2-15", "NP-1"].map(pareceFecha), [true, false, false]);
});

test("inventario: datos, fórmulas, totales y notas", () => {
  const { estado } = cargaSintetica();
  const libro = new LibroLeido(exportarInventario(estado, bytesInventario()).datos);
  const c1 = libro.hoja("CONTENEDOR #1 INVENTARIABLE");
  assert.equal(c1.tablas()[0].ref, "A1:J7");
  assert.ok(c1.formulas.get("C3").startsWith('IF(B3="","",VLOOKUP(Tabla1[[#This Row],[CODIGO AX]]'));
  assert.equal(c1.formulas.get("J6"), "Tabla1[[#This Row],[INGRESO]]+Tabla1[[#This Row],[CANTIDAD]]-Tabla1[[#This Row],[CONSUMO]]");
  assert.equal(c1.valorRef("A7"), "Total");
  assert.equal(c1.formulas.get("F7"), "SUBTOTAL(109,Tabla1[CANTIDAD])");
  assert.deepEqual([2, 3, 4, 5, 6].map((f) => c1.valor(f, 1)), [1, 2, 3, 4, 5]); // ITEM renumerado
  assert.equal(c1.valorRef("D6"), "555001"); // NP y DIMENSIÓN siempre como texto (Ronda 25)
  assert.equal(c1.valorRef("H6"), 1); // CONSUMO del vale 6
  assert.equal(c1.valorRef("G3"), "PZA"); // 'PZA ' sin el espacio sobrante
  assert.ok(c1.comentarios().has("D4")); // la nota sigue en su celda
  const consumible = libro.hoja("CONTENEDOR #1 CONSUMIBLE ");
  assert.equal(consumible.tablas()[0].ref, "A1:J7"); // se quitó el renglón vacío
  assert.equal(consumible.valorRef("H2"), 4); // vale 7, ubicado automáticamente
  assert.equal(consumible.valorRef("I6"), null); // INGRESO sin vale que lo respalde
  assert.equal(libro.hoja("CONTENEDOR #2 CONSUMIBLE").valorRef("A6"), "TEXTO FUERA DE LA TABLA");
});

test("inventario diario: CANTIDAD = lo que había al empezar el día; CONSUMO e INGRESO = solo los vales de ese día", () => {
  const { estado } = cargaSintetica();
  const del = (fecha) => new LibroLeido(exportarInventario(estado, bytesInventario(), { fecha }).datos).hoja("CONTENEDOR #1 INVENTARIABLE");
  // 706 (fila 6): conteo 2 y el vale 6 del 04-sep por 1.
  const ese = del("2026-09-04");
  assert.deepEqual([ese.valorRef("F6"), ese.valorRef("H6")], [2, 1]);
  // Al día siguiente el consumo ya está en la CANTIDAD (como el Excel del almacén) y CONSUMO queda vacío.
  const despues = del("2026-09-05");
  assert.deepEqual([despues.valorRef("F6"), despues.valorRef("H6")], [1, null]);
  assert.equal(despues.formulas.get("J6"), ese.formulas.get("J6")); // el TOTAL sigue siendo la fórmula
});

test("inventario: al crecer se recorren totales y notas", () => {
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const ubicacion = estado.ubicaciones.find((u) => u.hoja_excel === "CONTENEDOR #1 INVENTARIABLE");
  const propias = estado.existencias.filter((e) => e.ubicacion_id === ubicacion.id);
  const primera = propias.find((e) => e.orden === 1);
  for (const e of propias) e.orden += 1;
  indices.agregarExistencia({
    variante_id: primera.variante_id,
    ubicacion_id: ubicacion.id,
    orden: 1,
    item: null,
    cantidad_conteo: "9",
    conteo_id: primera.conteo_id,
    nota: null,
    fila_origen: null,
    dimension_hoja: null,
    np_hoja: null,
    um_hoja: null,
  });
  const c1 = new LibroLeido(exportarInventario(estado, bytesInventario()).datos).hoja("CONTENEDOR #1 INVENTARIABLE");
  assert.equal(c1.tablas()[0].ref, "A1:J8");
  assert.equal(c1.valorRef("A8"), "Total");
  assert.equal(c1.valorRef("F2"), 9);
  const notas = c1.comentarios();
  assert.ok(notas.has("D5") && !notas.has("D4")); // la nota bajó con su renglón
});

test("inventario: agrega códigos nuevos al catálogo oculto", () => {
  const { estado } = cargaSintetica();
  const libro = new LibroLeido(exportarInventario(estado, bytesInventario()).datos);
  const catalogo = libro.hoja("ARTICULOS_MX");
  const codigos = [];
  for (let f = 3; f <= catalogo.maxFila; f++) codigos.push(catalogo.valor(f, 1));
  assert.ok(codigos.includes(799) && codigos.includes(721));
  assert.equal(libro.hojas.find((h) => h.nombre === "ARTICULOS_MX").estado, "hidden");
});

const soffice = spawnSync("soffice", ["--version"], { encoding: "utf8" });
test("LibreOffice abre los exportados", { skip: soffice.status !== 0 && "LibreOffice no está instalado" }, () => {
  const { estado } = cargaSintetica();
  const carpeta = mkdtempSync(join(tmpdir(), "exportados-"));
  writeFileSync(join(carpeta, "vales.xlsm"), exportarVales(estado, bytesVales()).datos);
  writeFileSync(join(carpeta, "inventario.xlsx"), exportarInventario(estado, bytesInventario()).datos);
  writeFileSync(join(carpeta, "entradas.xlsx"), exportarEntradas(estado).datos);
  for (const nombre of ["vales", "inventario", "entradas"]) {
    const ruta = join(carpeta, nombre === "vales" ? "vales.xlsm" : `${nombre}.xlsx`);
    const r = spawnSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", carpeta, ruta], { timeout: 180000 });
    assert.equal(r.status, 0, String(r.stderr));
    assert.ok(existsSync(join(carpeta, `${nombre}.pdf`)));
  }
});

// ------------------------------------------------------------------ fase 3

test("una entrada de material nuevo queda en la hoja y contenedor correctos del inventario exportado (criterio F3)", async () => {
  const en = await import("../src/servicios/entradas.js");
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const c2cons = estado.ubicaciones.find((u) => u.hoja_excel.trim() === "CONTENEDOR #2 CONSUMIBLE");
  const b = en.nuevoBorradorEntrada(estado, { usuario: "ALMACENISTA UNO", fecha: "2026-10-02" });
  Object.assign(b, { folio_externo: "B-100", origen: "BASE PRUEBA" });
  const linea = en.conVarianteNueva({ ...en.entradaConArticulo(estado, en.lineaEntradaVacia(), 701, { indices }), cantidad: "4" }, { dimension: "6310-2RS", um: "PZA", ubicacionId: c2cons.id });
  const nuevoCodigo = { ...en.lineaEntradaVacia(), codigo: 950, descripcion: "CODIGO NUEVO DE PRUEBA", cantidad: "2" };
  b.lineas = [linea, en.conVarianteNueva(nuevoCodigo, { dimension: "X1", um: "PZA", ubicacionId: c2cons.id })];
  en.confirmarEntrada(estado, b.id, { usuario: "ALMACENISTA UNO" });

  const original = bytesInventario();
  const resultado = exportarInventario(estado, original);
  const libro = new LibroLeido(resultado.datos);
  const hoja = libro.hoja("CONTENEDOR #2 CONSUMIBLE");
  const [, fin] = hoja.tablas()[0].ref.split(":");
  const ultima = Number(fin.replace(/\D/g, "")) - 1; // antes de la fila de totales
  // Los dos renglones nuevos van al final de la tabla de esa hoja, con INGRESO y CANTIDAD 0.
  assert.deepEqual(hoja.fila(ultima - 1, 2, 9).map((x) => (x === null ? null : String(x))), ["701", null, "6310-2RS", null, "0", "PZA", null, "4"]);
  assert.deepEqual(hoja.fila(ultima, 2, 9).map((x) => (x === null ? null : String(x))), ["950", null, "X1", null, "0", "PZA", null, "2"]);
  assert.match(hoja.formulas.get(`J${ultima}`), /^Tabla\d+\[\[#This Row\],\[INGRESO\]\]\+Tabla\d+\[\[#This Row\],\[CANTIDAD\]\]-/);
  assert.equal(hoja.valorRef(`A${ultima + 1}`), "Total");
  // El código nuevo entra al catálogo oculto para que la descripción no salga #N/A (P-15).
  const catalogo = libro.hoja("ARTICULOS_MX");
  const codigos = [];
  for (let f = 1; f <= catalogo.maxFila; f++) codigos.push(catalogo.valor(f, 1));
  assert.ok(codigos.includes(950));
  // Ninguna otra hoja de contenedor cambia de tamaño.
  const antes = new LibroLeido(exportarInventario(cargaSintetica().estado, original).datos);
  for (const nombre of libro.nombresHojas.filter((n) => n.startsWith("CONTENEDOR") && n.trim() !== "CONTENEDOR #2 CONSUMIBLE")) {
    assert.equal(libro.hoja(nombre).tablas()[0].ref, antes.hoja(nombre).tablas()[0].ref, nombre);
  }
});

test("entradas: VALES DE ENTRADA DLTA.xlsx con las columnas del DIARIO y el folio interno", async () => {
  const en = await import("../src/servicios/entradas.js");
  const { exportarEntradas, ENCABEZADOS_ENTRADAS } = await import("../src/exportadores/entradas.js");
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const vacio = exportarEntradas(estado);
  assert.equal(vacio.renglones, 0);
  // Vale del 02 que llegó el 04 (Ronda 22): FECHA = la del vale; FECHA RECIBIDO, al final.
  const b = en.nuevoBorradorEntrada(estado, { usuario: "ALMACENISTA UNO", fecha: "2026-10-02", fechaRecibido: "2026-10-04" });
  Object.assign(b, { folio_externo: "12345", origen: "BASE PRUEBA", depto_origen: "ALMACEN GENERAL", entrego_nombre: "chofer uno" });
  b.lineas = [
    { ...en.entradaConArticulo(estado, en.lineaEntradaVacia(), 708, { indices }), cantidad: "3", oc: "4500123" },
    { ...en.entradaSinExistencia({ ...en.lineaEntradaVacia(), codigo: 136, descripcion: "DIESEL", um: "LTS" }), cantidad: "500" },
  ];
  en.confirmarEntrada(estado, b.id, { usuario: "ALMACENISTA UNO" });
  const { datos, renglones, ultimoFolio } = exportarEntradas(estado);
  assert.deepEqual([renglones, ultimoFolio], [2, 1]);
  const libro = new LibroLeido(datos);
  const hoja = libro.hoja("DIARIO");
  assert.equal(ENCABEZADOS_ENTRADAS.length, 22);
  assert.deepEqual(hoja.fila(1, 1, 22), ENCABEZADOS_ENTRADAS);
  assert.deepEqual(ENCABEZADOS_ENTRADAS.slice(20), ["Folio interno", "FECHA RECIBIDO"]);
  const fila = hoja.fila(2, 1, 22);
  assert.ok(fila[0] instanceof FechaCelda);
  assert.equal(isoDesdeSerial(fila[0].serial), "2026-10-02");
  assert.deepEqual(fila.slice(1, 18).map((x) => (x === null ? null : String(x))), [
    "12345", "XXXXX", "0", "BASE PRUEBA", "ALMACEN", "RIG 91", "ALMACEN", "4500123", "3", "708", fila[11], "ISOFLEX", "PZA", "0", "CHOFER UNO", "ALMACENISTA UNO", "0",
  ]);
  assert.equal(fila[20], "E-0001");
  assert.ok(fila[21] instanceof FechaCelda);
  assert.equal(isoDesdeSerial(fila[21].serial), "2026-10-04");
  assert.equal(hoja.fila(3, 1, 22)[8], "S/OC");
  assert.equal(isoDesdeSerial(hoja.fila(3, 1, 22)[21].serial), "2026-10-04");
  // Las dos columnas de fecha con el mismo estilo (dd/mm/yyyy): la celda V lleva el mismo s que la A.
  const xml = new TextDecoder().decode(descomprimirZip(datos).get("xl/worksheets/sheet1.xml"));
  const estilo = (ref) => new RegExp(`<c r="${ref}"[^>]*\\bs="(\\d+)"`).exec(xml)?.[1];
  assert.ok(estilo("A2"));
  assert.equal(estilo("V2"), estilo("A2"));
});

test("hoja de conteo: una por contenedor, sin cantidades y con renglones en blanco", async () => {
  const { documentoHojaConteo } = await import("../src/impresion/conteo.js");
  const { estado } = cargaSintetica();
  const ids = estado.ubicaciones.slice(0, 2).map((u) => u.id);
  const { html, css } = documentoHojaConteo(estado, { ubicaciones: ids, fecha: "2026-10-05", usuario: "ALMACENISTA UNO" });
  assert.equal(html.match(/class="conteo-hoja"/g).length, 2);
  assert.match(html, /Hoja de conteo · CONTENEDOR #1 INVENTARIABLE/);
  assert.match(html, /05\/10\/2026/);
  assert.ok(!/>7</.test(html.split("CONTENEDOR #1 CONSUMIBLE")[0].replace(/<td class="n">7<\/td>/g, "")), "no muestra existencias");
  assert.match(css, /@page/);
});
