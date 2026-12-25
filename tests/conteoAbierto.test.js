// Ronda 46: lo que pasa con el inventario mientras hay un conteo abierto (mover material, encontrados que ya estaban y
// cambio de unidad). Los datos son sintéticos.

import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularSaldos } from "../src/nucleo/existencias.js";
import { DUENO_FX, duenoDe } from "../src/nucleo/inventarios.js";
import { aplicarConteoIA } from "../src/servicios/capturaIA.js";
import * as co from "../src/servicios/conteos.js";
import { confirmarEntrada, corregirEntrada, lineaEntradaVacia, nuevoBorradorEntrada } from "../src/servicios/entradas.js";
import { hoyIso } from "../src/nucleo/fechas.js";
import { corregirYVincularFisico, preverVinculoCorregido } from "../src/servicios/correccionAx.js";
import { datosCorreccion, deshacerCorreccion } from "../src/servicios/deshacerCorreccion.js";
import { crearRenglon } from "../src/servicios/inventario.js";
import { Indices } from "../src/nucleo/estado.js";
import { ENCONTRADA_POR_RESOLVER, ErrorReacomodo, movimientoEnConteo, movimientosDuranteConteo, reacomodar } from "../src/servicios/reacomodos.js";
import { corregirUnidadInventario } from "../src/servicios/unidadesAx.js";
import { cargaSintetica, cargaSinteticaGsm } from "./ayuda.js";
import { escenarioGruposAx } from "./ayudaGruposAx.js";

const USUARIO = "ALMACENISTA UNO";
const total = (estado, id) => calcularSaldos(estado, [id]).get(id).total.toFixed();
const sinCambios = (estado, accion, error) => {
  const antes = JSON.stringify(estado);
  assert.throws(accion, error);
  assert.equal(JSON.stringify(estado), antes, "no cambia nada si no se puede");
};

/** El NP de la variante de una partida. */
const npDe = (estado, e) => estado.variantes.find((v) => v.id === e.variante_id).np ?? "";

/** 701 6309-2Z/C3: 7 en #1 Inv. y 3 en #2 Inv., con un conteo total abierto. */
function preparar(opciones = {}) {
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const ubicacion = (nombre) => estado.ubicaciones.find((u) => u.hoja_excel.trim() === nombre);
  const partida = (codigo, nombre, dimension) => estado.existencias.find((e) => {
    const v = indices.variante(e.variante_id);
    return v.codigo === codigo && e.ubicacion_id === ubicacion(nombre).id && (dimension === undefined || v.dimension === dimension);
  });
  const C1 = "CONTENEDOR #1 INVENTARIABLE", C2 = "CONTENEDOR #2 INVENTARIABLE", C2C = "CONTENEDOR #2 CONSUMIBLE";
  const origen = partida(701, C1, "6309-2Z/C3"), destino = partida(701, C2, "6309-2Z/C3");
  co.iniciarConteo(estado, { usuario: USUARIO, ...opciones });
  const capturar = (capturas, mas = {}) => co.guardarConteoEnCurso(estado, { ...estado.conteo_en_curso, capturas, ...mas });
  const encontrado = (ubicacionId, datos) => ({ ...co.nuevoSobrante(ubicacionId), codigo: 701, dimension: "6309-2Z/C3", um: "PZA", cantidad: "2", ...datos });
  return { estado, indices, ubicacion, partida, origen, destino, capturar, encontrado, C1, C2, C2C };
}

// ---------------------------------------------------------------- mover con un conteo abierto

test("mover lo que se contó antes de moverlo corrige lo capturado y el material no se pierde al aplicar", () => {
  const { estado, origen, destino, capturar } = preparar();
  capturar({ [origen.id]: "7", [destino.id]: "3" });
  const datos = { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "2", usuario: USUARIO };
  assert.deepEqual(movimientoEnConteo(estado, datos), {
    contadas: [{ lado: "desde", existencia_id: origen.id, cantidad: "7", lugar: "#1 Inv." }, { lado: "hacia", existencia_id: destino.id, cantidad: "3", lugar: "#2 Inv." }],
    impide: null,
  });
  sinCambios(estado, () => reacomodar(estado, datos), ErrorReacomodo);
  sinCambios(estado, () => reacomodar(estado, { ...datos, contado: "otro" }), ErrorReacomodo);
  reacomodar(estado, { ...datos, contado: "antes" });
  assert.deepEqual([estado.conteo_en_curso.capturas[origen.id], estado.conteo_en_curso.capturas[destino.id]], ["5", "5"]);
  const { despues } = estado.auditoria.at(-1);
  assert.deepEqual(despues.contado, { desde: "antes", hacia: "antes" });
  assert.deepEqual(despues.ajustes_conteo, [{ existencia_id: origen.id, antes: "7", despues: "5" }, { existencia_id: destino.id, antes: "3", despues: "5" }]);
  co.aplicarConteo(estado, { usuario: USUARIO });
  assert.deepEqual([total(estado, origen.id), total(estado, destino.id)], ["5", "5"]);
});

test("mover lo que se contó ya movido deja igual lo capturado", () => {
  const { estado, origen, destino, capturar } = preparar();
  capturar({ [origen.id]: "5", [destino.id]: "5" });
  reacomodar(estado, { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "2", contado: "movido" });
  assert.deepEqual(estado.conteo_en_curso.capturas, { [origen.id]: "5", [destino.id]: "5" });
  assert.deepEqual(estado.auditoria.at(-1).despues.contado, { desde: "movido", hacia: "movido" });
  co.aplicarConteo(estado);
  assert.deepEqual([total(estado, origen.id), total(estado, destino.id)], ["5", "5"]);
});

test("uno contado antes de moverlo y el otro ya movido: cada uno con su respuesta", () => {
  for (const [escrito, contado] of [[["7", "5"], { desde: "antes", hacia: "movido" }], [["5", "3"], { desde: "movido", hacia: "antes" }]]) {
    const { estado, origen, destino, capturar } = preparar();
    capturar({ [origen.id]: escrito[0], [destino.id]: escrito[1] });
    const datos = { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "2" };
    for (const falta of [{ desde: "antes" }, { hacia: "movido" }, {}]) sinCambios(estado, () => reacomodar(estado, { ...datos, contado: falta }), ErrorReacomodo);
    reacomodar(estado, { ...datos, contado });
    co.aplicarConteo(estado);
    assert.deepEqual([total(estado, origen.id), total(estado, destino.id)], ["5", "5"], JSON.stringify(contado));
  }
});

test("mover a donde se anotó como encontrado también pregunta: queda contado en la partida nueva", () => {
  for (const [contado, queda] of [["antes", "7"], ["movido", "4"]]) {
    const { estado, origen, ubicacion, capturar, encontrado, C2C } = preparar();
    const consumible = ubicacion(C2C);
    capturar({}, { nuevos: [encontrado(consumible.id, { uid: "a", cantidad: "4", np: "OTRO" }), encontrado(consumible.id, { uid: "b", cantidad: "4", np: npDe(estado, origen) })] });
    const datos = { desdeId: origen.id, ubicacionId: consumible.id, cantidad: "3" };
    assert.deepEqual(movimientoEnConteo(estado, datos).contadas, [{ lado: "hacia", uid: "b", cantidad: "4", lugar: "#2 Cons." }]);
    sinCambios(estado, () => reacomodar(estado, datos), ErrorReacomodo);
    const { hacia_existencia_id: nueva } = reacomodar(estado, { ...datos, contado });
    assert.deepEqual([estado.conteo_en_curso.nuevos.map((s) => s.uid), estado.conteo_en_curso.capturas], [["a"], { [nueva]: queda }]);
    assert.deepEqual(estado.auditoria.at(-1).despues.ajustes_conteo, [{ existencia_id: nueva, uid: "b", antes: "4", despues: queda }]);
    // Ya contada, tampoco cambia de unidad (antes: lo movido se contaba dos veces).
    sinCambios(estado, () => corregirUnidadInventario(estado, { existenciaId: nueva, um: "CJA", equivalencia: { origen: "3", destino: "1" } }), /Ya la contaste en el conteo abierto/);
    co.aplicarConteo(estado);
    assert.equal(total(estado, nueva), queda);
  }
});

test("lo que se movió antes de capturarlo se avisa: pudo contarse antes, en la hoja impresa", () => {
  const { estado, origen, destino, capturar } = preparar();
  const datos = { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "1" };
  estado.reacomodos.push({ ...reacomodar(structuredClone(estado), datos), registrado_en: "2020-01-01T00:00:00" }); // de antes del conteo
  const registro = reacomodar(estado, datos);
  assert.equal("contado" in registro, false, "nada contado todavía: no se pregunta");
  assert.deepEqual(movimientosDuranteConteo(estado), []);
  capturar({ [destino.id]: "3" });
  assert.deepEqual(movimientosDuranteConteo(estado).map((r) => [r.id, r.cantidad, r.de, r.a]), [[registro.id, "1", "#1 Inv.", "#2 Inv."]]);
  // Lo que ya se contestó al mover no se vuelve a decir.
  const otra = reacomodar(estado, { ...datos, contado: "movido" });
  assert.deepEqual(otra.contado, { hacia: "movido" });
  assert.deepEqual(movimientosDuranteConteo(estado).map((r) => r.id), [registro.id]);
  co.aplicarConteo(estado);
  assert.deepEqual(movimientosDuranteConteo(estado), []);
});

test("con un encontrado sin resolver de ese material no se mueve: primero se resuelve en el conteo", () => {
  const { estado, origen, destino, ubicacion, capturar, encontrado, C2C } = preparar();
  const np = npDe(estado, origen);
  const consumible = ubicacion(C2C).id;
  const casos = [
    [destino.ubicacion_id, [encontrado(destino.ubicacion_id, { np })]], // el destino ya tenía su partida
    [destino.ubicacion_id, [encontrado(origen.ubicacion_id, { np })]], // el origen también
    [consumible, [encontrado(consumible, { np }), encontrado(consumible, { np })]], // dos veces lo mismo
  ];
  for (const [ubicacionId, nuevos] of casos) {
    capturar({}, { nuevos });
    const datos = { desdeId: origen.id, ubicacionId, cantidad: "2", contado: "antes" };
    sinCambios(estado, () => reacomodar(estado, datos), /resuélvelo ahí primero/);
    assert.equal(movimientoEnConteo(estado, datos).impide, ENCONTRADA_POR_RESOLVER);
  }
  // Si esa partida va a cambiar de clave en el conteo, lo encontrado es otro material: no estorba.
  capturar({}, { nuevos: casos[1][1], correcciones: [{ existencia_id: origen.id, dimension: "OTRA-46", np: "" }] });
  assert.deepEqual(movimientoEnConteo(estado, { desdeId: origen.id, ubicacionId: destino.ubicacion_id }), { contadas: [], impide: null });
  // Y una partida así tampoco cambia de unidad.
  capturar({}, { nuevos: casos[0][1] });
  sinCambios(estado, () => corregirUnidadInventario(estado, { existenciaId: destino.id, um: "CJA", equivalencia: { origen: "3", destino: "1" } }), /Ya la contaste en el conteo abierto/);
});

test("lo encontrado sin cantidad, de otro contenedor o de lo que se mueve de FX no cuenta como contado", () => {
  const { estado, origen, destino, ubicacion, capturar, encontrado, C2C } = preparar();
  const np = npDe(estado, origen);
  capturar({}, { nuevos: [encontrado(destino.ubicacion_id, { cantidad: "", np }), encontrado(ubicacion(C2C).id, { np })] });
  assert.deepEqual(movimientoEnConteo(estado, { desdeId: origen.id, ubicacionId: destino.ubicacion_id }).contadas, []);
  origen.dueno = DUENO_FX;
  assert.deepEqual(movimientoEnConteo(estado, { desdeId: origen.id, ubicacionId: ubicacion(C2C).id }).contadas, []);
});

test("solo se corrige la partida capturada; con decimales, exacto", () => {
  const { estado, origen, destino, capturar } = preparar();
  capturar({ [destino.id]: "0.1" });
  reacomodar(estado, { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "0.2", contado: "antes" });
  assert.deepEqual(estado.conteo_en_curso.capturas, { [destino.id]: "0.3" });
});

test("no se mueve más de lo contado ni una partida que el conteo va a quitar", () => {
  const { estado, origen, destino, capturar } = preparar();
  const datos = { desdeId: origen.id, ubicacionId: destino.ubicacion_id, cantidad: "6", contado: "antes" };
  capturar({ [origen.id]: "5" });
  sinCambios(estado, () => reacomodar(estado, datos), /Contaste 5 en #1 Inv\.; no puedes mover 6\./);
  capturar({ [origen.id]: "abc" });
  sinCambios(estado, () => reacomodar(estado, datos), /no es un número/);
  for (const id of [origen.id, destino.id]) {
    capturar({}, { correcciones: [{ existencia_id: id, quitar: true }] });
    sinCambios(estado, () => reacomodar(estado, datos), /En el conteo abierto vas a quitar esa partida\./);
  }
});

test("sin capturas de esas partidas no se pregunta nada; la partida nueva aparece en el conteo sin capturar", () => {
  const { estado, origen, partida, capturar, ubicacion, C2, C2C } = preparar();
  capturar({ [partida(799, C2).id]: "1" });
  const r = reacomodar(estado, { desdeId: origen.id, ubicacionId: ubicacion(C2C).id, cantidad: "2" });
  assert.equal(r.renglon_nuevo, true);
  assert.equal("contado" in estado.auditoria.at(-1).despues, false);
  const fila = co.renglonesDelConteo(estado).find((f) => f.id === r.hacia_existencia_id);
  assert.deepEqual([fila.capturado, fila.contado, fila.teorico.toFixed()], ["", null, "2"]);
  co.aplicarConteo(estado);
  assert.deepEqual([total(estado, origen.id), total(estado, r.hacia_existencia_id)], ["5", "2"]);
});

test("mover lo de FX no toma por contada la partida del inventario que hay en el destino", () => {
  const { estado } = cargaSinteticaGsm();
  const indices = new Indices(estado);
  const fx = estado.existencias.find((e) => indices.variante(e.variante_id).codigo >= 1000 && indices.ubicacion(e.ubicacion_id).clase === "INV" && Number(total(estado, e.id)) >= 2);
  fx.dueno = DUENO_FX;
  const otro = estado.ubicaciones.find((u) => u.clase === "INV" && u.id !== fx.ubicacion_id);
  const propia = crearRenglon(estado, indices, { varianteId: fx.variante_id, ubicacionId: otro.id, cantidad: "4", origen: "PRUEBA" });
  co.iniciarConteo(estado, { ubicaciones: [otro.id] });
  co.guardarConteoEnCurso(estado, { ...estado.conteo_en_curso, capturas: { [propia.id]: "4" } });
  assert.deepEqual(movimientoEnConteo(estado, { desdeId: fx.id, ubicacionId: otro.id }), { contadas: [], impide: null });
  reacomodar(estado, { desdeId: fx.id, ubicacionId: otro.id, cantidad: "1", usuario: USUARIO });
  assert.deepEqual([estado.conteo_en_curso.capturas[propia.id], total(estado, propia.id)], ["4", "4"]);
});

// ---------------------------------------------------------------- encontrado que ya está en ese contenedor

test("un encontrado que ya tiene partida ahí no se aplica: ni reemplaza lo que había ni crea otra igual", () => {
  for (const capturas of [{}, { si: "20" }]) for (const conVariante of [true, false]) {
    const { estado, origen, capturar, encontrado } = preparar();
    const nuevo = encontrado(origen.ubicacion_id, conVariante ? { variante_id: origen.variante_id } : { dimension: "6309 2z/c3 " });
    capturar(capturas.si ? { [origen.id]: capturas.si } : {}, { nuevos: [nuevo] });
    const variantes = estado.variantes.length;
    assert.deepEqual(co.validarConteo(estado), [{ id: nuevo.uid, campo: "repetida", mensaje: "Ya está en el inventario de ese contenedor." }]);
    assert.equal(estado.variantes.length, variantes, "buscar no crea nada");
    assert.deepEqual(co.repetidosDelConteo(estado).get(nuevo.uid), { existencia_id: origen.id, quitar: false, contada: Boolean(capturas.si), cantidad: capturas.si ? "22" : "2" });
    sinCambios(estado, () => co.aplicarConteo(estado), co.ErrorConteo);
  }
});

test("en otro contenedor, con otra unidad u otra dimensión sí es una partida nueva", () => {
  const { estado, origen, capturar, encontrado, ubicacion, C2C } = preparar();
  capturar({}, { nuevos: [
    encontrado(ubicacion(C2C).id, { variante_id: origen.variante_id }),
    encontrado(origen.ubicacion_id, { um: "CJA" }),
    encontrado(origen.ubicacion_id, { dimension: "6400" }),
  ] });
  assert.deepEqual(co.validarConteo(estado), []);
  assert.equal(co.aplicarConteo(estado).nuevos.length, 3);
});

test("lo de FX es otra partida: lo encontrado del inventario no se toma por repetido", () => {
  const { estado } = cargaSinteticaGsm();
  const indices = new Indices(estado);
  const fx = estado.existencias.find((e) => indices.variante(e.variante_id).codigo >= 1000 && indices.ubicacion(e.ubicacion_id).clase === "INV");
  fx.dueno = DUENO_FX;
  const v = indices.variante(fx.variante_id);
  co.iniciarConteo(estado, { ubicaciones: [fx.ubicacion_id] });
  const nuevo = { ...co.nuevoSobrante(fx.ubicacion_id), codigo: v.codigo, variante_id: v.id, um: v.um, cantidad: "2" };
  co.guardarConteoEnCurso(estado, { ...estado.conteo_en_curso, nuevos: [nuevo] });
  assert.deepEqual(co.validarConteo(estado), []);
  const propia = crearRenglon(estado, indices, { varianteId: v.id, ubicacionId: fx.ubicacion_id, cantidad: "1", origen: "PRUEBA" });
  assert.equal(duenoDe(propia), null);
  assert.equal(co.repetidosDelConteo(estado).get(nuevo.uid).existencia_id, propia.id);
});

test("dos encontrados iguales: se señala el de arriba y dice cuánto queda en el de abajo", () => {
  const { estado, origen, capturar, encontrado } = preparar();
  const a = encontrado(origen.ubicacion_id, { dimension: "6400" });
  const b = encontrado(origen.ubicacion_id, { dimension: " 64-00", cantidad: "3" });
  const sinContenedor = [encontrado(null, { dimension: "6401" }), encontrado(null, { dimension: "6401" })];
  capturar({}, { nuevos: [a, b] });
  assert.deepEqual(co.validarConteo(estado), [{ id: a.uid, campo: "repetida", mensaje: "Repetida: ya está abajo como encontrada." }]);
  assert.deepEqual([...co.repetidosDelConteo(estado)], [[a.uid, { otra: b.uid, cantidad: "5" }]]);
  sinCambios(estado, () => co.aplicarConteo(estado), co.ErrorConteo);
  capturar({}, { nuevos: sinContenedor });
  assert.equal(co.repetidosDelConteo(estado).size, 0, "sin contenedor aún no se sabe");
  capturar({}, { nuevos: [{ ...a, cantidad: "" }, b] });
  assert.equal(co.repetidosDelConteo(estado).get(a.uid).cantidad, null, "sin cantidad no hay qué sumar");
});

test("si el contenedor ya trae dos partidas iguales, lo encontrado va a la que falta por capturar", () => {
  const { estado, partida, encontrado, capturar } = preparar();
  const primera = partida(704, "CONTENEDOR #1 CONSUMIBLE");
  const segunda = estado.existencias.find((e) => e.id !== primera.id && e.variante_id === primera.variante_id && e.ubicacion_id === primera.ubicacion_id);
  const nuevo = encontrado(primera.ubicacion_id, { codigo: 704, variante_id: primera.variante_id });
  capturar({ [primera.id]: "65" }, { nuevos: [nuevo] });
  assert.equal(co.repetidosDelConteo(estado).get(nuevo.uid).existencia_id, segunda.id);
});

test("con claves por corregir, lo encontrado se compara como van a quedar", () => {
  const { estado, origen, capturar, encontrado } = preparar();
  const correcciones = [{ existencia_id: origen.id, dimension: "6500", np: "" }];
  const quedaIgual = encontrado(origen.ubicacion_id, { dimension: "6500" });
  capturar({}, { correcciones, nuevos: [quedaIgual] });
  assert.equal(co.validarConteo(estado)[0].campo, "repetida");
  // Por quitar: tampoco se reemplaza por una nueva; se puede volver a contar en la suya.
  const otra = encontrado(origen.ubicacion_id, {});
  capturar({ [origen.id]: "7" }, { correcciones: [{ existencia_id: origen.id, quitar: true }], nuevos: [otra] });
  assert.deepEqual(co.repetidosDelConteo(estado).get(otra.uid), { existencia_id: origen.id, quitar: true, contada: false, cantidad: "2" });
});

test("si la corrección cambia el nombre de la variante elegida, lo encontrado conserva la que se eligió", () => {
  const { estado, partida, capturar, encontrado, C1 } = preparar();
  const unica = partida(701, C1, "6205-2Z"); // la única partida de su variante: corregirla le cambia el nombre
  capturar({}, { correcciones: [{ existencia_id: unica.id, dimension: "6500", np: "" }], nuevos: [encontrado(unica.ubicacion_id, { variante_id: unica.variante_id, dimension: "6205-2Z" })] });
  assert.deepEqual(co.validarConteo(estado), []);
  const conteo = co.aplicarConteo(estado);
  const indices = new Indices(estado);
  const dimension = (id) => indices.variante(indices.existencia(id).variante_id).dimension;
  assert.deepEqual([dimension(unica.id), dimension(conteo.nuevos[0])], ["6500", "6205-2Z"]);
});

test("Copilot: lo que ya tiene partida se captura en ella, aunque venga sin dimensión como en la hoja", () => {
  const { estado, partida, ubicacion, C2 } = preparar();
  const fila = partida(714, C2, "S/D");
  for (const dimension of ["", "S/D"]) {
    const { datos, reporte } = aplicarConteoIA(estado, estado.conteo_en_curso, { hojas: [{ contenedor: C2, renglones: [{ codigo: "714", dimension, um: "PZA", contado: 4 }] }] });
    assert.deepEqual([datos.capturas, datos.nuevos, reporte.capturados], [{ [fila.id]: "4" }, [], 1]);
    assert.deepEqual(co.validarConteo(estado, datos), []);
  }
  assert.equal(ubicacion(C2).id, fila.ubicacion_id);
});

test("Copilot: con dos partidas de la misma dimensión decide el NP; si no se sabe cuál es, no la adivina", () => {
  const { estado, indices, origen, C1 } = preparar();
  const otra = indices.obtenerOCrearVariante(701, "6309-2Z/C3", "NP-SINTETICO-2", "PZA");
  const segunda = crearRenglon(estado, indices, { varianteId: otra.id, ubicacionId: origen.ubicacion_id, cantidad: "9", conteoId: origen.conteo_id, origen: "PRUEBA" });
  const leer = (mas) => aplicarConteoIA(estado, estado.conteo_en_curso, { hojas: [{ contenedor: C1, renglones: [{ codigo: "701", dimension: "6309-2Z/C3", um: "PZA", contado: 4, ...mas }] }] });
  assert.deepEqual(leer({ np: "NP SINTETICO 2" }).datos.capturas, { [segunda.id]: "4" }, "antes caía en la primera");
  const npPropio = indices.variante(origen.variante_id).np;
  assert.deepEqual(leer({ np: npPropio }).datos.capturas, { [origen.id]: "4" });
  const { datos, reporte } = leer({ np: "OTRO NP" });
  assert.deepEqual([datos.capturas, datos.nuevos, reporte.capturados], [{}, [], 0]);
  assert.match(reporte.noReconocidos[0], /hay 2 partidas con esa dimensión, captúrala a mano$/);
});

test("Copilot: cargar otra vez la misma respuesta no repite lo encontrado; dos iguales en la hoja sí se señalan", () => {
  const { estado, C2 } = preparar();
  const fila = { codigo: "701", dimension: "NUEVA-46", um: "PZA", contado: 5 };
  const respuesta = { hojas: [{ contenedor: C2, renglones: [fila] }] };
  const uno = aplicarConteoIA(estado, estado.conteo_en_curso, respuesta).datos;
  assert.equal(uno.nuevos.length, 1);
  assert.equal(aplicarConteoIA(estado, uno, respuesta).datos.nuevos.length, 1);
  const cambiada = aplicarConteoIA(estado, uno, { hojas: [{ contenedor: C2, renglones: [{ ...fila, contado: 6 }] }] }).datos;
  assert.equal(cambiada.nuevos.length, 2, "con otra cantidad no se decide sola");
  const dos = aplicarConteoIA(estado, estado.conteo_en_curso, { hojas: [{ contenedor: C2, renglones: [fila, fila] }] }).datos;
  assert.equal(dos.nuevos.length, 2);
  assert.ok(co.validarConteo(estado, dos).some((e) => e.campo === "repetida"));
});

test("Copilot: dos montones de la misma partida se suman y se dice; el mismo renglón leído dos veces cuenta una", () => {
  const { estado, origen, C1 } = preparar();
  const lista = estado.existencias.filter((e) => e.ubicacion_id === origen.ubicacion_id && e.activo !== false).sort((a, b) => a.orden - b.orden);
  const item = lista.indexOf(origen) + 1;
  const leer = (...filas) => aplicarConteoIA(estado, estado.conteo_en_curso, { hojas: [{ contenedor: C1, renglones: filas.map((f) => ({ codigo: "701", dimension: "6309-2Z/C3", um: "PZA", ...f })) }] });
  const suma = leer({ item, contado: 5 }, { contado: "3 PZA" }, { contado: 0.5 });
  assert.deepEqual([suma.datos.capturas, suma.reporte.capturados], [{ [origen.id]: "8.5" }, 1], "antes quedaba lo último");
  assert.match(suma.reporte.dudosos.at(-1), /viene dos veces, 5 \+ 3 \+ 0\.5 = 8\.5$/);
  const repetida = leer({ item, contado: 5 }, { item, contado: 5 });
  assert.deepEqual([repetida.datos.capturas, repetida.reporte.dudosos.length], [{ [origen.id]: "5" }, 1]);
  assert.match(repetida.reporte.dudosos[0], /viene dos veces con 5; se contó una$/);
  const sinNumero = leer({ item, contado: 5 }, { contado: "1,250" });
  assert.deepEqual(sinNumero.datos.capturas, { [origen.id]: "5" });
  assert.match(sinNumero.reporte.noReconocidos[0], /viene dos veces, captúrala a mano$/);
  // Otra respuesta (otra foto) reemplaza lo de antes: no se suma con lo ya capturado.
  estado.conteo_en_curso.capturas = { [origen.id]: "5" };
  assert.deepEqual(leer({ item, contado: 6 }).datos.capturas, { [origen.id]: "6" });
});

test("Copilot: lo que se va a quitar no se captura y un NP o una unidad distintos se señalan", () => {
  const { estado, origen, capturar, C1 } = preparar();
  const leer = (mas) => aplicarConteoIA(estado, estado.conteo_en_curso, { hojas: [{ contenedor: C1, renglones: [{ codigo: "701", dimension: "6309-2Z/C3", um: "PZA", contado: 4, ...mas }] }] });
  assert.deepEqual(leer({}).reporte.dudosos, []);
  assert.deepEqual(leer({ um: "pzas", np: npDe(estado, origen) }).reporte.dudosos, []);
  const otro = leer({ np: "OTRO NP", um: "CAJA" });
  assert.deepEqual(otro.datos.capturas, { [origen.id]: "4" });
  assert.equal(otro.reporte.dudosos.length, 2);
  assert.match(otro.reporte.dudosos[1], /en el inventario va en PZA$/);
  capturar({}, { correcciones: [{ existencia_id: origen.id, quitar: true }] });
  const quitada = leer({});
  assert.deepEqual([quitada.datos.capturas, quitada.reporte.capturados], [{}, 0]);
  assert.match(quitada.reporte.noReconocidos[0], /la vas a quitar en este conteo$/);
});

test("corregir una entrada no se lleva la partida que el conteo abierto ya contó", () => {
  for (const contada of [true, false]) {
    const { estado, ubicacion, capturar, C1, C2C } = preparar();
    const linea = (lugar) => ({ ...lineaEntradaVacia(), codigo: 701, descripcion: "BALEROS", dimension: "NUEVA-47", clave: "NUEVA-47", um: "PZA", cantidad: "5", ubicacion_id: ubicacion(lugar).id });
    const encabezado = { fecha: hoyIso(), fecha_recibido: hoyIso(), origen: "BASE", folio_externo: "T-47", entrego_nombre: "CHOFER", recibio_nombre: USUARIO };
    const { id } = nuevoBorradorEntrada(estado, { usuario: USUARIO });
    Object.assign(estado.borradores_entrada.find((b) => b.id === id), encabezado, { lineas: [linea(C1)] });
    const vale = confirmarEntrada(estado, id, { usuario: USUARIO });
    const creada = vale.lineas[0].existencia_id;
    if (contada) capturar({ [creada]: "5" });
    corregirEntrada(estado, vale.id, { ...vale, lineas: [{ ...linea(C2C), id: vale.lineas[0].id }] }, "ESTABA EN OTRO CONTENEDOR", USUARIO);
    const sigue = estado.existencias.some((e) => e.id === creada);
    assert.equal(sigue, contada, "antes desaparecía con lo contado");
    if (!contada) continue;
    const fila = co.renglonesDelConteo(estado).find((f) => f.id === creada);
    assert.deepEqual([fila.capturado, fila.teorico.toFixed()], ["5", "0"]);
    co.aplicarConteo(estado);
    assert.equal(total(estado, creada), "5");
  }
});

// ---------------------------------------------------------------- cambio de unidad

test("una partida ya contada en el conteo abierto no cambia de unidad; sin contar, sí", () => {
  const mensaje = /Ya la contaste en el conteo abierto: aplícalo antes de cambiar la unidad\./;
  const armar = () => {
    const e = escenarioGruposAx(undefined, { segundaUm: "CJA", segundaDimension: "MODELO SINTETICO", lineas: (l) => [l("150VA", "26"), l("100VA", "4")] });
    co.iniciarConteo(e.estado, { usuario: USUARIO });
    const contar = (capturas) => co.guardarConteoEnCurso(e.estado, { ...e.estado.conteo_en_curso, capturas });
    const datos = { corteId: e.corte.id, lineaIds: [1], varianteIds: [e.uno.v.id, e.dos.v.id], corregirClaves: true, corregirUnidades: true,
      equivalencias: { [e.uno.v.id]: { origen: "1", destino: "1" }, [e.dos.v.id]: { origen: "1", destino: "12" } } };
    return { ...e, contar, datos };
  };
  const contada = armar();
  contada.contar({ [contada.dos.e.id]: "2" });
  sinCambios(contada.estado, () => corregirUnidadInventario(contada.estado, { existenciaId: contada.dos.e.id, um: "PZA", equivalencia: { origen: "1", destino: "12" } }), mensaje);
  sinCambios(contada.estado, () => preverVinculoCorregido(contada.estado, contada.datos), mensaje);
  sinCambios(contada.estado, () => corregirYVincularFisico(contada.estado, contada.datos), mensaje);
  // Contada otra partida, que no cambia de unidad: se puede. Y si luego se cuenta en piezas, deshacer ya no.
  const libre = armar();
  libre.contar({ [libre.uno.e.id]: "2" });
  const antes = datosCorreccion(libre.estado);
  corregirYVincularFisico(libre.estado, libre.datos);
  assert.equal(libre.dos.e.cantidad_conteo, "24");
  const despues = datosCorreccion(libre.estado);
  libre.contar({ [libre.dos.e.id]: "24" });
  sinCambios(libre.estado, () => deshacerCorreccion(libre.estado, antes, despues), mensaje);
});
