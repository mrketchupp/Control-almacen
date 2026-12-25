// Ronda 46: el folio de corte del conteo de auditoría debe ser uno ya emitido (con 99999, los vales siguientes hasta
// ese número no descontarían) y no se aplica con un conteo físico en captura. También `partidasRepetidas`.

import assert from "node:assert/strict";
import { test } from "node:test";
import { leerReporteAx } from "../src/importadores/ax.js";
import * as b from "../src/servicios/baseOficial.js";
import { foliosActuales, iniciarConteo } from "../src/servicios/conteos.js";
import { partidasRepetidas } from "../src/servicios/vales.js";
import { NOMBRE_KARDEX, bytesKardex, cargaSintetica } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";
const FECHA = "2026-10-26";

function preparar() {
  const { estado } = cargaSintetica();
  const hojas = [{ hoja: "PRINCIPAL", uso: "propio", tabla: leerReporteAx(bytesKardex(), NOMBRE_KARDEX).tablas.find((t) => t.hoja === "PRINCIPAL") }];
  // El conteo sintético anotó un contenedor que no existe (709): ya se eligió dónde va.
  const decisiones = { ubicaciones: { "n:PRINCIPAL#8": estado.ubicaciones.find((u) => u.clase === "INV").id } };
  const plan = (folioSalida) => b.planBaseOficial(estado, b.analizarKardex(estado, hojas, { fecha: FECHA, folioSalida }), decisiones);
  const aplicar = (folioSalida) => b.aplicarBaseOficial(estado, { hojas, fecha: FECHA, folioSalida, decisiones, archivo: NOMBRE_KARDEX, huella: "kardex" }, USUARIO);
  return { estado, plan, aplicar, ultimo: foliosActuales(estado).salida };
}

test("un folio de corte que no existe, no es entero o es negativo bloquea la vista previa y la aplicación", () => {
  const { estado, plan, aplicar, ultimo } = preparar();
  assert.ok(ultimo > 1);
  const mensaje = `Escribe un folio de salida hasta el ${ultimo}.`;
  const omision = plan("").corte.salida;
  const antes = JSON.stringify(estado);
  for (const folio of ["99999", ultimo + 1, "-1", "2.5", "abc", "1e1", "12 3"]) {
    const p = plan(folio);
    assert.deepEqual(p.errores.filter((e) => e.campo === "folio").map((e) => e.mensaje), [mensaje], String(folio));
    assert.equal(p.corte.salida, omision, "la vista previa no usa el folio que no sirve");
    assert.throws(() => aplicar(folio), (e) => e instanceof b.ErrorBaseOficial && e.errores.some((x) => x.mensaje === mensaje));
  }
  assert.equal(JSON.stringify(estado), antes);
});

test("los folios que sí sirven: vacío, 0, uno anterior y el último", () => {
  const { plan, aplicar, ultimo } = preparar();
  for (const [folio, corte] of [["0", 0], [` ${ultimo - 1} `, ultimo - 1], [ultimo, ultimo]]) {
    assert.deepEqual(plan(folio).errores, []);
    assert.equal(plan(folio).corte.salida, corte);
  }
  assert.deepEqual(plan(null).errores, []);
  assert.equal(aplicar(String(ultimo)).conteo.ultimo_folio_salida, ultimo);
});

test("con un conteo en captura no se aplica el de auditoría", () => {
  const { estado, plan, aplicar } = preparar();
  iniciarConteo(estado, { usuario: USUARIO });
  const mensaje = "Hay un conteo en captura: aplícalo o descártalo antes.";
  assert.deepEqual(plan("").errores.map((e) => e.mensaje), [mensaje]);
  assert.throws(() => aplicar(""), (e) => e instanceof b.ErrorBaseOficial && e.errores[0].mensaje === mensaje);
  assert.ok(estado.conteo_en_curso);
  estado.conteo_en_curso = null;
  assert.ok(aplicar("").conteo);
});

test("partidas repetidas en captura: la misma del inventario; sin existencia, mismo código y clave", () => {
  // Con existencia manda la partida: el mismo material de otro contenedor no es repetido.
  const conPartida = (uid, existencia_id, clave = "15-1010-52") => ({ uid, codigo: 715, clave, cantidad: "", existencia_id });
  assert.deepEqual([...partidasRepetidas([conPartida("a", 1), conPartida("b", 2), conPartida("c", 1), conPartida("d", null)])], [["c", 1]]);
  // Dos sin dimensión y con NP distinto son dos partidas; la misma dos veces sí se repite aunque cambie su clave escrita.
  assert.deepEqual([...partidasRepetidas([conPartida("a", 5, "SIN DIMENSIÓN"), conPartida("b", 6, "SIN DIMENSIÓN"), conPartida("c", 6, "OTRA")])], [["c", 2]]);
  const l = (uid, codigo, clave, cantidad = "") => ({ uid, codigo, clave, cantidad });
  const repetidas = partidasRepetidas([
    l("a", 715, "15-1010-52", "1"),
    l("b", 701, "15-1010-52"),
    l("c", 715, "15101052"),
    l("d", null, ""),
    l("e", null, ""),
    l("f", 715, "15-1010-53"),
    l("g", 715, "15-1010-52", "3"),
  ]);
  assert.deepEqual([...repetidas], [["c", 1], ["g", 1]]);
});
