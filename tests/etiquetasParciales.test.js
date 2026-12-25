// Ronda 46: las etiquetas de una entrada se cuentan por partida. Imprimir una de tres deja la entrada a medias
// («1 de 3»), sigue apareciendo entre las que faltan y solo se ofrece lo que falta. Las marcas de antes, que no
// dicen su partida, cuentan como la entrada completa.

import assert from "node:assert/strict";
import { test } from "node:test";
import { Indices } from "../src/nucleo/estado.js";
import * as en from "../src/servicios/entradas.js";
import * as et from "../src/servicios/etiquetas.js";
import { cargaSintetica } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";

/** Un estado con una entrada de tres partidas con existencia y una de diésel. */
function preparar({ idInventario = "DLTA", partidas = ["6309-2Z/C3", '1/2"', "ISOFLEX", 136] } = {}) {
  const { estado } = cargaSintetica({ idInventario });
  const indices = new Indices(estado);
  const b = en.nuevoBorradorEntrada(estado, { usuario: USUARIO, fecha: "2026-10-02" });
  Object.assign(b, { folio_externo: "B-100", origen: "BASE PRUEBA", depto_origen: "ALMACEN GENERAL" });
  b.lineas = partidas.map((p) => {
    if (typeof p === "number") return { ...en.entradaSinExistencia(en.entradaConArticulo(estado, en.lineaEntradaVacia(), p, { indices })), cantidad: "200", um: "LTS" };
    const e = estado.existencias.find((x) => indices.variante(x.variante_id).dimension === p);
    return { ...en.conRenglonExistente(estado, en.lineaEntradaVacia(), e.id, indices), cantidad: "2" };
  });
  const vale = en.confirmarEntrada(estado, b.id, { usuario: USUARIO });
  const etiquetas = (...n) => et.etiquetasDeEntrada(estado, vale.id).filter((_, i) => n.includes(i)).map((p) => p.etiqueta);
  const imprimir = (...n) => et.registrarImpresion(estado, "material", et.agregarEtiquetas(estado, "material", etiquetas(...n)), { usuario: USUARIO });
  const como = (inventario) => {
    const { impresas, enLista, total, completa, faltan } = et.estadoEtiquetas(estado, vale, inventario ? { inventario } : {});
    return { impresas, enLista, total, completa, faltan };
  };
  return { estado, vale, etiquetas, imprimir, como, ids: vale.lineas.map((l) => l.id) };
}
const faltantes = (estado, opciones) => et.entradasSinEtiquetas(estado, opciones).map((v) => v.id);

test("imprimir una partida no marca toda la entrada: queda a medias y sigue faltando", () => {
  const { estado, vale, imprimir, como, ids } = preparar();
  assert.deepEqual(como(), { impresas: 0, enLista: 0, total: 3, completa: false, faltan: 3 });
  const registro = imprimir(0);
  assert.deepEqual(registro.vales, [{ inventario: "DLTA", vale_id: vale.id, emitido_en: vale.emitido_en, lineas: [ids[0]] }]);
  assert.deepEqual(como(), { impresas: 1, enLista: 0, total: 3, completa: false, faltan: 2 });
  assert.deepEqual(faltantes(estado), [vale.id]);
  // La misma partida otra vez no cuenta doble.
  imprimir(0);
  assert.equal(como().impresas, 1);
  // Las que faltan, en otra impresión: ya está completa (el diésel no lleva etiqueta).
  imprimir(1, 2);
  assert.deepEqual(como(), { impresas: 3, enLista: 0, total: 3, completa: true, faltan: 0 });
  assert.deepEqual(faltantes(estado), []);
  assert.equal(et.estadoEtiquetas(estado, vale).registros.length, 3);
});

test("a medias con lo que falta en la lista ya no se sugiere; solo una parte en la lista, sí", () => {
  const { estado, vale, etiquetas, imprimir, como } = preparar();
  imprimir(0);
  const [una] = et.agregarEtiquetas(estado, "material", etiquetas(1));
  assert.deepEqual(como(), { impresas: 1, enLista: 1, total: 3, completa: false, faltan: 1 });
  assert.deepEqual(faltantes(estado), [vale.id]);
  et.agregarEtiquetas(estado, "ax", etiquetas(2));
  assert.equal(como().faltan, 0);
  assert.deepEqual(faltantes(estado), []);
  // Quitarla de la lista: vuelve a faltar.
  et.quitarEtiquetas(estado, "material", [una]);
  assert.deepEqual(faltantes(estado), [vale.id]);
});

test("al abrir las etiquetas de la entrada solo va marcado lo que falta", () => {
  const { estado, vale, etiquetas, imprimir } = preparar();
  imprimir(0);
  et.agregarEtiquetas(estado, "ax", etiquetas(1));
  const filas = et.etiquetasDeEntrada(estado, vale.id, { registro: estado });
  assert.deepEqual(
    filas.map((f) => [f.impresa, f.enLista, f.incluir, f.sinExistencia]),
    [
      [true, false, false, false],
      [false, true, false, false],
      [false, false, true, false],
      [false, false, false, true],
    ],
  );
  // Sin el registro, como siempre: todas las que llevan existencia.
  assert.deepEqual(et.etiquetasDeEntrada(estado, vale.id).map((f) => f.incluir), [true, true, true, false]);
});

test("las marcas y las etiquetas de antes (sin su partida) cuentan como la entrada completa", () => {
  const { estado, vale, etiquetas, imprimir, como } = preparar();
  const [sinLinea] = etiquetas(0).map((e) => ({ ...e, origen: { ...e.origen, linea_id: undefined } }));
  const ids = et.agregarEtiquetas(estado, "material", [sinLinea]);
  assert.deepEqual(como(), { impresas: 0, enLista: 3, total: 3, completa: false, faltan: 0 });
  // Junto con otra que sí la dice: la marca es de la entrada completa.
  const registro = et.registrarImpresion(estado, "material", [...ids, ...et.agregarEtiquetas(estado, "material", etiquetas(1))], { usuario: USUARIO });
  assert.deepEqual(registro.vales, [{ inventario: "DLTA", vale_id: vale.id, emitido_en: vale.emitido_en }]);
  assert.equal(como().completa, true);
  imprimir(1);
  assert.deepEqual(como(), { impresas: 3, enLista: 0, total: 3, completa: true, faltan: 0 });
  assert.deepEqual(faltantes(estado), []);
});

test("una entrada sin partidas con existencia queda completa con una marca", () => {
  const { estado, vale, imprimir, como } = preparar({ partidas: [136] });
  assert.deepEqual(como(), { impresas: 0, enLista: 0, total: 0, completa: false, faltan: 1 });
  assert.deepEqual(faltantes(estado), [vale.id]);
  imprimir(0);
  assert.deepEqual(como(), { impresas: 0, enLista: 0, total: 0, completa: true, faltan: 0 });
  assert.deepEqual(faltantes(estado), []);
});

test("una partida agregada al corregir deja la entrada a medias", () => {
  const { estado, vale, imprimir, como } = preparar({ partidas: ["6309-2Z/C3", '1/2"'] });
  imprimir(0, 1);
  assert.equal(como().completa, true);
  const datos = en.datosParaCorregirEntrada(estado, vale.id);
  const balero = estado.existencias.find((e) => e.id === vale.lineas[0].existencia_id);
  datos.lineas.push({ ...en.conRenglonExistente(estado, en.lineaEntradaVacia(), balero.id, new Indices(estado)), cantidad: "1" });
  en.corregirEntrada(estado, vale.id, datos, "FALTABA UNA PARTIDA", USUARIO);
  const ahora = et.estadoEtiquetas(estado, estado.vales.find((v) => v.id === vale.id));
  assert.deepEqual([ahora.impresas, ahora.total, ahora.completa], [2, 3, false]);
  assert.deepEqual(faltantes(estado), [vale.id]);
});

test("la bitácora compartida no pierde las partidas: la de GSM impresa en parte desde DLTA se ve a medias en los dos", () => {
  const gsm = preparar({ idInventario: "GSM" });
  const dlta = preparar();
  const registro = et.registrarImpresion(dlta.estado, "material", et.agregarEtiquetas(dlta.estado, "material", [...gsm.etiquetas(0), ...dlta.etiquetas(0, 1)]), { usuario: USUARIO });
  assert.deepEqual(registro.vales.map((m) => [m.inventario, m.lineas]), [["GSM", [gsm.ids[0]]], ["DLTA", [dlta.ids[0], dlta.ids[1]]]]);
  assert.deepEqual(faltantes(gsm.estado, { registro: dlta.estado }), [gsm.vale.id]);
  const junta = et.juntarImpresiones(gsm.estado.impresiones_etiquetas, dlta.estado.impresiones_etiquetas);
  gsm.estado.impresiones_etiquetas = junta;
  assert.equal(gsm.como().impresas, 1);
  // La misma impresión en las dos copias, una sin las partidas o sin cuándo se registró: se quedan las partidas.
  const sin = (campo) => [{ ...registro, vales: registro.vales.map((m) => ({ ...m, [campo]: undefined })) }];
  for (const [a, b] of [[sin("lineas"), [registro]], [[registro], sin("lineas")], [sin("emitido_en"), [registro]]]) {
    const [r, ...mas] = et.juntarImpresiones(structuredClone(a), structuredClone(b));
    assert.equal(mas.length, 0);
    assert.deepEqual(r.vales.map((m) => [m.lineas, m.emitido_en]), registro.vales.map((m) => [m.lineas, m.emitido_en]));
  }
});
