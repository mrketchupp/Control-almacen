// Ronda 46: «1,250» (mil doscientos cincuenta) se guardaba como 1.25 sin avisar. «1,5» es 1.5; con comas de miles no se
// adivina lo que escribe una persona o lee Copilot (se queda igual y no pasa) y lo de un archivo se toma como miles.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cantidadEscrita, conPunto, decTexto, numeroDeArchivo, problemaDeCantidad, sinMiles, textoCantidadNoNumero } from "../src/nucleo/decimal.js";
import { Indices } from "../src/nucleo/estado.js";
import { calcularSaldos } from "../src/nucleo/existencias.js";
import { separarCantidad } from "../src/nucleo/normalizar.js";
import { aplicarConteoIA, aplicarEntradaIA, leerRespuesta } from "../src/servicios/capturaIA.js";
import { aplicarConteo, iniciarConteo, nuevoSobrante, renglonesDelConteo, validarConteo } from "../src/servicios/conteos.js";
import { confirmarEntrada, conRenglonExistente, lineaEntradaVacia, nuevoBorradorEntrada, validarEntrada } from "../src/servicios/entradas.js";
import { antesDeRegistrar } from "../src/servicios/pasosEntrada.js";
import { pendientesParaEmitir } from "../src/servicios/pasosVale.js";
import { reacomodar } from "../src/servicios/reacomodos.js";
import { cantidadAplicada } from "../src/servicios/seguimiento.js";
import { equivalenciaUnidad } from "../src/servicios/unidadesAx.js";
import { emitirBorrador, lineaDesdeExistencia, nuevoBorrador, validarVale } from "../src/servicios/vales.js";
import { cargaSintetica } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";
const SIN_COMA = /sin coma: 1250/;

function escenario() {
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const balero = estado.existencias.find((e) => indices.variante(e.variante_id).codigo === 701);
  return { estado, indices, balero };
}

test("la coma: «1,5» es decimal, «1,250» son miles y «0,500» no", () => {
  for (const [t, n] of [["1,250", "1250"], [" 12,500 ", "12500"], ["1,250,000", "1250000"], ["12,500.5", "12500.5"], ["1,250.", "1250"], ["+1,250", "+1250"], ["-1,250", "-1250"]]) {
    assert.equal(sinMiles(t), n, t);
    assert.equal(conPunto(t), t, t);
    assert.equal(problemaDeCantidad(conPunto(t)), "numero", t);
    assert.equal(textoCantidadNoNumero(t), `escribe la cantidad sin coma: ${n}`);
  }
  for (const [t, n] of [["1,5", "1.5"], ["0,500", "0.500"], ["1,25", "1.25"], ["1,2500", "1.2500"], ["1250,5", "1250.5"], [",5", ".5"], ["1,", "1."], ["7", "7"], ["", ""]]) {
    assert.equal(sinMiles(t), null, t);
    assert.equal(conPunto(t), n, t);
  }
  assert.equal(sinMiles(null), null);
  assert.equal(conPunto(null), "");
  assert.equal(cantidadEscrita(conPunto("1,2,3")), null);
  assert.equal(textoCantidadNoNumero("abc"), "escribe solo números (ej. 2 o 2.5)");
});

test("lo que viene de un archivo: miles sin comas, y «1,5» sigue siendo 1.5", () => {
  assert.equal(numeroDeArchivo("1,250"), "1250");
  const leido = (t) => { const [c, resto] = separarCantidad(t); return [decTexto(c), resto]; };
  assert.deepEqual(leido("1,250 LTS"), ["1250", "LTS"]);
  assert.deepEqual(leido("1,250.5LTS"), ["1250.5", "LTS"]);
  assert.deepEqual(leido("1,250,000"), ["1250000", null]);
  assert.deepEqual(leido("1,5"), ["1.5", null]);
  assert.deepEqual(leido("1,2505 KG"), ["1.2505", "KG"]);
  assert.deepEqual(leido("0,500 KG"), ["0.5", "KG"]);
  assert.deepEqual(leido("15LTS"), ["15", "LTS"]);
  assert.deepEqual(leido("2.5 kg"), ["2.5", "kg"]);
  for (const [t, n] of [["1,250", "1250"], ["1,250 Y 2", "1252"], ["4 Y 2", "6"], ["2|", "2"], ["2,5", "2.5"], ["1234,567", "1234.567"]]) assert.equal(decTexto(cantidadAplicada(t)), n, t);
});

test("equivalencia de unidades: «1,5» vale 1.5 y «1,250» no es un número", () => {
  assert.deepEqual(equivalenciaUnidad({ origen: "1", destino: "1,5" }), { origen: "1", destino: "1.5" });
  assert.throws(() => equivalenciaUnidad({ origen: "1", destino: "1,250" }), /mayor que cero/);
  assert.throws(() => equivalenciaUnidad({ origen: "1,250", destino: "1" }), /mayor que cero/);
});

test("vale de salida: «1,250» no se emite y el paso 3 dice cómo escribirla", () => {
  const { estado, balero } = escenario();
  const b = nuevoBorrador(estado, { usuario: USUARIO, plantillaId: estado.plantillas_area.find((p) => p.nombre === "MECANICO").id });
  Object.assign(b, { recibio_nombre: "PERSONA SINTETICA", recibio_puesto: "MECANICO", etapa_perforacion: b.etapa_perforacion || "12 1/4" });
  b.lineas = [{ ...lineaDesdeExistencia(estado, balero.id), cantidad: "1,250", uid: "p1", justificacion: "PRUEBA" }];
  const antes = estado.vales.length;
  assert.deepEqual(validarVale(estado, b).errores.map((e) => e.campo), ["cantidad"]); // solo la coma lo detiene
  assert.match(validarVale(estado, b).errores[0].mensaje, SIN_COMA);
  const p = pendientesParaEmitir(estado, b, { usuario: USUARIO }).pendientes.find((x) => x.tipo === "cantidad");
  assert.equal(p.corto, "Escribe la cantidad sin coma: 1250.");
  assert.throws(() => emitirBorrador(estado, b.id, { usuario: USUARIO }));
  assert.equal(estado.vales.length, antes);
});

test("entrada: «1,250» no se registra y *Antes de registrar* dice cómo escribirla", () => {
  const { estado, indices, balero } = escenario();
  const b = nuevoBorradorEntrada(estado, { usuario: USUARIO, fecha: "2026-10-01", fechaRecibido: "2026-10-02" });
  Object.assign(b, { folio_externo: "B-1", origen: "BASE PRUEBA", entrego_nombre: "CHOFER UNO", entrego_puesto: "CHOFER" });
  b.lineas = [{ ...conRenglonExistente(estado, lineaEntradaVacia(), balero.id, indices), cantidad: "1,250" }];
  const antes = estado.vales.length;
  assert.deepEqual(validarEntrada(estado, b).errores.map((e) => e.campo), ["cantidad"]);
  assert.match(validarEntrada(estado, b).errores[0].mensaje, SIN_COMA);
  assert.equal(antesDeRegistrar(estado, b, { usuario: USUARIO }).bloquean.find((x) => x.campo === "cantidad").texto, "Partida 1: escribe la cantidad sin coma: 1250");
  b.lineas[0].cantidad = "abc";
  assert.equal(antesDeRegistrar(estado, b, { usuario: USUARIO }).bloquean.find((x) => x.campo === "cantidad").texto, "Partida 1: la cantidad no es un número");
  b.lineas[0].cantidad = "1,250";
  assert.throws(() => confirmarEntrada(estado, b.id, { usuario: USUARIO }));
  assert.equal(estado.vales.length, antes);
});

test("conteo y reacomodo: «1,250» no se aplica", () => {
  const { estado, balero } = escenario();
  estado.conteo_en_curso = { ...iniciarConteo(estado, { ubicaciones: [balero.ubicacion_id] }), capturas: { [balero.id]: "1,250" } };
  estado.conteo_en_curso.nuevos = [{ ...nuevoSobrante(balero.ubicacion_id), codigo: 701, descripcion: "BALEROS", dimension: "X", um: "PZA", cantidad: "1,250" }];
  const errores = validarConteo(estado);
  assert.match(errores.find((e) => e.campo === "contado").mensaje, SIN_COMA);
  assert.match(errores.find((e) => e.campo === "cantidad").mensaje, SIN_COMA);
  assert.equal(renglonesDelConteo(estado).find((f) => f.id === balero.id).contado, null);
  const antes = estado.conteos.length;
  assert.throws(() => aplicarConteo(estado, { usuario: USUARIO }));
  assert.equal(estado.conteos.length, antes);
  const otra = estado.ubicaciones.find((u) => u.id !== balero.ubicacion_id);
  assert.throws(() => reacomodar(estado, { desdeId: balero.id, ubicacionId: otra.id, cantidad: "1,250" }), SIN_COMA);
  assert.equal(estado.conteos.length, antes);
  assert.ok(calcularSaldos(estado).get(balero.id).total.gt(0));
});

test("Copilot: una cantidad que no se entiende queda vacía, nunca cortada en su primer número", () => {
  const { estado, balero, indices } = escenario();
  const conteo = iniciarConteo(estado, { ubicaciones: [balero.ubicacion_id] });
  const dimension = indices.variante(balero.variante_id).dimension;
  const leer = (escrito) => aplicarConteoIA(estado, conteo, leerRespuesta(
    `{"hojas":[{"contenedor":${JSON.stringify(indices.ubicacion(balero.ubicacion_id).hoja_excel)},"renglones":[{"codigo":"701","dimension":${JSON.stringify(dimension)},"contado":${escrito},"um":"PZA"}]}]}`));
  for (const sinComillas of ["1,250 PZA", "3,500 MTS"]) assert.equal(leer(sinComillas).datos.capturas[balero.id], sinComillas.split(" ")[0], sinComillas);
  for (const t of ["12 000", "1'250", "1/2", "2 1/2", "1.250,5", "12 5"]) for (const escrito of [t, `"${t}"`]) {
    const { datos, reporte } = leer(escrito);
    assert.deepEqual([datos.capturas, reporte.noReconocidos.length], [{}, 1], escrito);
  }
  for (const [t, n] of [["5 PZA", "5"], ["5 PZA.", "5"], ['"5 (2 rotas)"', "5"], ["5", "5"], ["2.5", "2.5"], ["1,5", "1.5"], ["12,500.5", "12500.5"]]) assert.equal(leer(t).datos.capturas[balero.id], n, t);
});

test("Copilot: «1,250» queda como viene, en la entrada y en el conteo; «1,5» y «12,500.5» se entienden", () => {
  const { estado, indices, balero } = escenario();
  const b = nuevoBorradorEntrada(estado, { usuario: USUARIO });
  const leida = (cantidad) => aplicarEntradaIA(estado, b, { partidas: [{ codigo: "701", cantidad, dimension: "6315", um: "PZA" }] }).datos.lineas[0].cantidad;
  for (const [t, n] of [["1,250", "1,250"], ["1,250 PZA", "1,250"], ["1,250 PZA.", "1,250"], ["1,250.", "1,250"], ["1,5", "1.5"], ["12,500.5", "12500.5"], ["1,000.5 LTS", "1000.5"], ["5 pzas", "5"], ["5,5 pz.", "5.5"], ["+3", "3"], ["0,500", "0.5"], [1250, "1250"], ["1e40", ""], ["12e5", ""], ["1.250,5", ""], ["ILEGIBLE", ""]]) {
    assert.equal(leida(t), n, String(t));
  }
  const conteo = { ...iniciarConteo(estado, { ubicaciones: [balero.ubicacion_id] }) };
  const v = indices.variante(balero.variante_id);
  const { datos } = aplicarConteoIA(estado, conteo, { hojas: [{ contenedor: indices.ubicacion(balero.ubicacion_id).hoja_excel, renglones: [{ codigo: "701", dimension: v.dimension, contado: "1,250 PZA" }] }] });
  assert.equal(datos.capturas[balero.id], "1,250");
  assert.equal(validarConteo(estado, datos).some((e) => e.campo === "contado"), true);
});

test("Copilot: un número con comas sin comillas en el JSON no se corta en la coma", () => {
  assert.deepEqual(leerRespuesta('{"partidas":[{"cantidad": 1,250, "um": "PZA"},{"cantidad": 1,5},{"cantidad": 3,"um":"PZA",}]}').partidas,
    [{ cantidad: "1,250", um: "PZA" }, { cantidad: "1,5" }, { cantidad: 3, um: "PZA" }]);
  assert.deepEqual(leerRespuesta("{lista: [1,250], a: 1,b: 2}"), { lista: [1, 250], a: 1, b: 2 });
});
