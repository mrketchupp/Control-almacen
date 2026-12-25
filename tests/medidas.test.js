// Ronda 46: 1.5" no es 15" y 1 3/16" no es 13/16". Antes compartían la clave: una entrada de una sumaba en la otra, la
// primera carga las juntaba en una variante y AX las emparejaba solas. Datos inventados.

import assert from "node:assert/strict";
import { test } from "node:test";
import { FORMATO_ESTADO, Indices, dimensionMostrada, migrarEstado, npMostrado } from "../src/nucleo/estado.js";
import { calcularSaldos } from "../src/nucleo/existencias.js";
import { ejecutarPrimeraCarga } from "../src/servicios/primeraCarga.js";
import { buscarMaterial, indiceMaterial } from "../src/servicios/buscarMaterial.js";
import { destinoDe, lineaEntradaVacia } from "../src/servicios/entradas.js";
import { partidasDuplicadas } from "../src/servicios/vales.js";
import * as c from "../src/servicios/conciliacion.js";
import { FOLIO_CORTE, cargaSintetica, libroInventario, libroVales } from "./ayuda.js";

const CODIGO = 770;

/** Agrega al estado partidas inventadas del código 770: [dimensión, cantidad]. */
function conPartidas(estado, partidas) {
  const indices = new Indices(estado);
  const modelo = estado.existencias[0];
  indices.obtenerOCrearArticulo(CODIGO, "TUBO SINTETICO", "INVENTARIO");
  return partidas.map(([dimension, cantidad], i) => {
    const v = indices.obtenerOCrearVariante(CODIGO, dimension, null, "PZA");
    return indices.agregarExistencia({ variante_id: v.id, ubicacion_id: modelo.ubicacion_id, orden: 500 + i, item: null, cantidad_conteo: cantidad, conteo_id: modelo.conteo_id, nota: null, conversiones_um: [], factores_um_vales: {} });
  });
}

test("una entrada de otra medida es una partida nueva, no suma en la parecida", () => {
  const { estado } = cargaSintetica();
  const [quince, trece] = conPartidas(estado, [['15"', "4"], ['13/16"', "7"]]);
  const linea = (dimension) => ({ ...lineaEntradaVacia(), codigo: CODIGO, clave: dimension, dimension, np: "", um: "PZA", ubicacion_id: quince.ubicacion_id, cantidad: "1" });
  assert.deepEqual([destinoDe(estado, linea('15"')).existencia?.id, destinoDe(estado, linea('13/16"')).existencia?.id], [quince.id, trece.id]);
  for (const otra of ['1.5"', '1 3/16"', '1-3/16"']) assert.equal(destinoDe(estado, linea(otra)).tipo, "nuevo", otra);
  // La misma medida escrita de otra forma sí entra a su partida.
  assert.equal(destinoDe(estado, linea('15 "')).existencia?.id, quince.id);
});

test("la primera carga no junta dos medidas del mismo código", () => {
  const libro = libroInventario();
  const hoja = libro.hojas[0];
  const modelo = hoja.renglones[0];
  hoja.renglones.push(
    { ...modelo, codigo: CODIGO, descripcion: "TUBO SINTETICO", dimension: '15"', np: null, cantidad: modelo.cantidad, fila: 90 },
    { ...modelo, codigo: CODIGO, descripcion: "TUBO SINTETICO", dimension: '1.5"', np: null, cantidad: modelo.cantidad, fila: 91 },
  );
  const { estado } = ejecutarPrimeraCarga(libro, libroVales(), { folioCorte: FOLIO_CORTE, fechaConteo: "2026-09-03", usuario: "PRUEBA" });
  assert.deepEqual(estado.variantes.filter((v) => v.codigo === CODIGO).map((v) => v.dimension), ['15"', '1.5"']);
});

test("dos medidas en un vale no son una partida duplicada", () => {
  const linea = (clave) => ({ codigo: CODIGO, clave, cantidad: "2", existencia_id: null });
  assert.equal(partidasDuplicadas({ lineas: [linea('1.5"'), linea('15"')] }).size ?? partidasDuplicadas({ lineas: [linea('1.5"'), linea('15"')] }).length, 0);
  const repetidas = partidasDuplicadas({ lineas: [linea('1 1/2"'), linea('11/2"')] });
  assert.ok((repetidas.size ?? repetidas.length) > 0, "la misma medida escrita distinto sí");
});

test("buscar una fracción no trae el número mixto, y la clave escrita sale primero", () => {
  const { estado } = cargaSintetica();
  conPartidas(estado, [['1 3/16"', "1"], ['13/16"', "2"], ['1.5"', "3"], ['5"', "4"], ["15-1010-52", "5"]]);
  const items = indiceMaterial(estado);
  const claves = (dimension) => buscarMaterial(items, { material: String(CODIGO), dimension }).grupos[0]?.filas.map((f) => f.clave) ?? [];
  assert.deepEqual(claves('13/16"'), ['13/16"']);
  assert.deepEqual(claves("13/16"), ['13/16"']);
  for (const escrita of ['1 3/16"', '1-3/16"', "1 3/16"]) assert.deepEqual(claves(escrita), ['1 3/16"'], escrita);
  // Mientras se escribe todavía no se sabe cuál es: salen las dos.
  assert.deepEqual(claves("13/"), ['1 3/16"', '13/16"']);
  assert.deepEqual(claves('5"'), ['5"', '1.5"'], "la escrita, primero");
  // La misma clave sin sus guiones también se encuentra (antes no salía nada, ni «Usar»).
  assert.deepEqual(claves("15101052"), ["15-1010-52"]);
});

test("dos fracciones seguidas, o un número y una fracción, se buscan palabra por palabra", () => {
  const { estado } = cargaSintetica();
  conPartidas(estado, [['3/4" X 1/2"', "1"], ['1 1/2" X 3/4"', "2"], ['7018 X 1/8"', "3"], ["1/4 X 1/4 X 1/8", "4"], ["31/2X21/4", "5"], ['3/16" X 1"', "6"]]);
  const items = indiceMaterial(estado);
  const claves = (dimension) => buscarMaterial(items, { material: String(CODIGO), dimension }).grupos[0]?.filas.map((f) => f.clave) ?? [];
  assert.deepEqual(claves("3/4 1/2"), ['3/4" X 1/2"', '1 1/2" X 3/4"']);
  assert.ok(claves("1 1/2 3/4").includes('1 1/2" X 3/4"'));
  assert.deepEqual(claves("7018 1/8"), ['7018 X 1/8"']);
  assert.deepEqual(claves("1/4 1/4 1/8"), ["1/4 X 1/4 X 1/8"]);
  // 31/2 es 3 1/2: se encuentra también mientras se escribe la segunda medida.
  for (const escrita of ["31/2 21", "31/2 21/", "31/2 21/4", "3 1/2 2 1/4"]) assert.deepEqual(claves(escrita), ["31/2X21/4"], escrita);
  assert.equal(buscarMaterial(items, { material: String(CODIGO), dimension: "13/16" }).grupos[0].sinCoincidencia, true, "13/16 no es 3/16 X 1");
});

test("AX no empareja solas dos medidas distintas", () => {
  const linea = (tamano) => ({ codigo: CODIGO, tamano, color: "", um: "PZA" });
  assert.equal(c.cuadraConAx(linea('1.5"'), { dimension: '15"', np: "", um: "PZA" }), false);
  assert.equal(c.cuadraConAx(linea('1 3/16"'), { dimension: '13/16"', np: "", um: "PZA" }), false);
  assert.equal(c.cuadraConAx(linea('1 3/16"'), { dimension: '1-3/16"', np: "", um: "PZA" }), true);
});

test("formato 19: se recalculan las claves, y la partida que había caído en otra medida pasa a la suya", () => {
  const { estado } = cargaSintetica();
  const [quince, trece] = conPartidas(estado, [['15"', "4"], ['13/16"', "7"]]);
  const indices = new Indices(estado);
  // Como quedaba con el formato 18: la clave sin punto y dos partidas en la variante de otra medida.
  const deQuince = indices.variante(quince.variante_id);
  const deTrece = indices.variante(trece.variante_id);
  const [media] = conPartidas(estado, [['1 1/2"', "1"]]);
  const deMedia = estado.variantes.find((v) => v.id === media.variante_id);
  deMedia.dimension_clave = '11/2"';
  const mal = new Indices(estado).agregarExistencia({ ...quince, id: undefined, orden: 600, variante_id: deQuince.id, dimension_hoja: '1.5"', cantidad_conteo: "3" });
  mal.id = Math.max(...estado.existencias.map((e) => e.id ?? 0)) + 1;
  const mixta = { ...trece, id: mal.id + 1, orden: 601, variante_id: deTrece.id, dimension_hoja: '1 3/16"', cantidad_conteo: "9" };
  const igual = { ...quince, id: mal.id + 2, orden: 602, variante_id: deQuince.id, dimension_hoja: '15 "', cantidad_conteo: "2" };
  estado.existencias.push(mixta, igual);
  estado.secuencias.existencia = igual.id;
  estado.formato = 18;
  const antes = new Map([...calcularSaldos(estado)].map(([id, s]) => [id, s.total.toFixed()]));

  migrarEstado(estado);
  assert.equal(estado.formato, FORMATO_ESTADO);
  assert.equal(deMedia.dimension_clave, '1-1/2"');
  const nuevos = new Indices(estado);
  const de = (e) => nuevos.variante(e.variante_id);
  assert.deepEqual([de(mal).dimension, dimensionMostrada(mal, de(mal)), npMostrado(mal, de(mal))], ['1.5"', '1.5"', null]);
  assert.deepEqual([de(mixta).dimension, dimensionMostrada(mixta, de(mixta))], ['1 3/16"', '1 3/16"']);
  assert.deepEqual([igual.variante_id, dimensionMostrada(igual, de(igual))], [deQuince.id, '15 "'], "la misma medida se queda donde estaba, como la escribió su hoja");
  assert.equal(new Set(estado.variantes.map((v) => `${v.codigo}|${v.dimension_clave}|${v.np_clave}|${v.um}`)).size, estado.variantes.length, "sin claves repetidas");
  // Las cantidades no cambian, y queda anotado qué se separó.
  assert.deepEqual(new Map([...calcularSaldos(estado)].map(([id, s]) => [id, s.total.toFixed()])), antes);
  assert.deepEqual(estado.auditoria.filter((a) => a.accion === "SEPARAR_MEDIDA").map((a) => [a.antes.clave, a.despues.clave]), [['15"', '1.5"'], ['13/16"', '1 3/16"']]);
  // Volver a pasar no cambia nada.
  const otraVez = structuredClone(estado);
  migrarEstado(otraVez);
  assert.deepEqual(otraVez, estado);
  // Si después se abrió una versión anterior y escribió una clave con su regla, se corrige al volver a esta.
  otraVez.variantes.find((v) => v.id === de(mal).id).dimension_clave = '15"';
  migrarEstado(otraVez);
  assert.deepEqual(otraVez, estado);
});

test("formato 19: los vales asignados y los vínculos de un corte de AX siguen a la partida que se separa", () => {
  const { estado } = cargaSintetica();
  const [quince] = conPartidas(estado, [['15"', "4"]]);
  const mal = new Indices(estado).agregarExistencia({ ...quince, id: undefined, orden: 600, dimension_hoja: '1.5"', cantidad_conteo: "3" });
  mal.id = Math.max(...estado.existencias.map((e) => e.id ?? 0)) + 1;
  estado.secuencias.existencia = mal.id;
  const linea = (id, existencia_id, clave) => ({ id, codigo: CODIGO, clave, cantidad: "1", existencia_id });
  const vale = estado.vales.find((x) => x.tipo === "SALIDA");
  vale.lineas.push(linea(9001, quince.id, '15"'), linea(9002, mal.id, '1.5"'), linea(9003, null, '1.5"'), linea(9004, null, '15"'));
  const asignada = (id, partida_id) => ({ id, partida_id, vale_id: vale.id, codigo: CODIGO, cantidad: "1", variante_id: quince.variante_id, linea_ax_id: null });
  estado.cortes_ax = [{
    id: 1, fecha: "2026-09-05", almacen: "RIG91-IX25", lineas: [],
    asignaciones: [asignada(1, 9001), asignada(2, 9002), asignada(3, 9003), asignada(4, 9004)],
    vinculos_fisicos: [{ linea_ax_id: 1, variante_ids: [quince.variante_id] }],
  }];
  estado.formato = 18;
  migrarEstado(estado);
  assert.notEqual(mal.variante_id, quince.variante_id);
  const [corte] = estado.cortes_ax;
  // La ligada a la partida y la que decía 1.5" pasan con ella; las de 15" se quedan.
  assert.deepEqual(corte.asignaciones.map((a) => a.variante_id), [quince.variante_id, mal.variante_id, mal.variante_id, quince.variante_id]);
  assert.deepEqual(corte.vinculos_fisicos[0].variante_ids, [quince.variante_id, mal.variante_id], "el vínculo sigue juntando las dos");
});

test("formato 19: las parejas de AX de antes de la Ronda 9 siguen a su clave nueva; las que no se distinguían se vuelven a proponer", () => {
  const { estado } = cargaSintetica();
  const linea = (id, tamano) => ({ id, codigo: CODIGO, tamano, color: "", um: "PZA", disponible: "1", modelo: "INV" });
  estado.cortes_ax = [{ id: 1, fecha: "2026-09-05", almacen: "RIG91-IX25", lineas: [linea(1, '2.5"'), linea(2, '1 3/16"'), linea(3, '13/16"'), linea(4, '7"'), linea(5, "3.5"), linea(6, "35")] }];
  estado.equivalencias_ax = {
    '770|25"|': { variante_id: 11 },
    '770|13/16"|': { variante_id: 12 }, // ¿la de 1 3/16 o la de 13/16?
    '770|7"|': { variante_id: 13 },
    "770|35|": { variante_id: null }, // «no está en el físico»: valía para las dos
  };
  estado.formato = 18;
  migrarEstado(estado);
  assert.deepEqual(estado.equivalencias_ax, { '770|2.5"|': { variante_id: 11 }, '770|7"|': { variante_id: 13 }, "770|3.5|": { variante_id: null }, "770|35|": { variante_id: null } });
  assert.equal(estado.equivalencias_ax[c.claveAx(estado.cortes_ax[0].lineas[0])].variante_id, 11);
});
