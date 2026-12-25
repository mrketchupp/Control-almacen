// Ronda 46: secuencias al azar de vales, entradas, conteos y movimientos (también con un conteo abierto), comparadas en
// cada paso contra un almacén «de verdad» llevado aparte: lo que dice la herramienta = lo que hay. Las semillas son fijas,
// así que un fallo siempre se repite. Con más: AZAR=2000 node --test tests/azar.test.js

import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularSaldos } from "../src/nucleo/existencias.js";
import { hoyIso, sumarDias } from "../src/nucleo/fechas.js";
import { duenoDe } from "../src/nucleo/inventarios.js";
import * as co from "../src/servicios/conteos.js";
import { estadoAlCierre } from "../src/servicios/corte.js";
import * as en from "../src/servicios/entradas.js";
import { movimientoEnConteo, reacomodar } from "../src/servicios/reacomodos.js";
import * as v from "../src/servicios/vales.js";
import { cargaSintetica } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";
const SEMILLAS = Number(process.env.AZAR ?? 40);

/** Números al azar que se repiten con la misma semilla (mulberry32). */
function generador(semilla) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Almacen {
  constructor(semilla) {
    this.estado = cargaSintetica().estado;
    const r = generador(semilla);
    this.azar = (n) => Math.floor(r() * n);
    this.uno = (lista) => lista[this.azar(lista.length)];
    this.mecanico = this.estado.plantillas_area.find((p) => p.nombre === "MECANICO");
    /** Lo que hay de verdad: id de la partida → cantidad. */
    this.hay = new Map([...calcularSaldos(this.estado)].map(([id, s]) => [id, Number(s.total)]));
    this.pasos = [`semilla ${semilla}`];
  }

  cuanto(id) {
    return this.hay.get(id) ?? 0;
  }

  mas(id, n) {
    this.hay.set(id, this.cuanto(id) + n);
  }

  vivas() {
    return this.estado.existencias.filter((e) => e.activo !== false);
  }

  /** Una partida con material y cuánto tomar de ella (hasta 5). */
  tomar() {
    const e = this.uno(this.vivas().filter((x) => this.cuanto(x.id) >= 1));
    return [e, 1 + this.azar(Math.min(5, Math.floor(this.cuanto(e.id))))];
  }

  vale() {
    const [e, n] = this.tomar();
    const b = v.nuevoBorrador(this.estado, { usuario: USUARIO, plantillaId: this.mecanico.id });
    Object.assign(b, { recibio_nombre: "PERSONA UNO", recibio_puesto: "MECANICO" });
    // Durante un conteo puede haber más de lo que dice el sistema: se justifica.
    b.lineas.push({ ...v.lineaDesdeExistencia(this.estado, e.id), cantidad: String(n), justificacion: "HABÍA MÁS" });
    v.emitirBorrador(this.estado, b.id, { usuario: USUARIO });
    this.mas(e.id, -n);
    this.pasos.push(`vale de ${n} de la ${e.id}`);
  }

  entrada() {
    const e = this.uno(this.vivas());
    const n = 1 + this.azar(9);
    const b = en.nuevoBorradorEntrada(this.estado, { usuario: USUARIO });
    Object.assign(b, { folio_externo: String(90000 + this.pasos.length), origen: "BASE", entrego_nombre: "CHOFER UNO", entrego_puesto: "CHOFER" });
    b.lineas = [{ ...en.conRenglonExistente(this.estado, en.lineaEntradaVacia(), e.id), cantidad: String(n), revisada: true }];
    en.confirmarEntrada(this.estado, b.id, { usuario: USUARIO });
    this.mas(e.id, n);
    this.pasos.push(`entrada de ${n} a la ${e.id}`);
  }

  mover() {
    const [e, n] = this.tomar();
    const u = this.uno(this.estado.ubicaciones.filter((x) => x.id !== e.ubicacion_id));
    const { contadas } = movimientoEnConteo(this.estado, { desdeId: e.id, ubicacionId: u.id });
    // Lo que falta o sobra se sabe hasta aplicar el conteo: del sistema no se puede mover más de lo que dice.
    if (n > Number(calcularSaldos(this.estado, [e.id]).get(e.id).total)) return;
    reacomodar(this.estado, { desdeId: e.id, ubicacionId: u.id, cantidad: String(n), usuario: USUARIO, contado: contadas.length ? "antes" : null });
    const hacia = this.vivas().find((x) => x.variante_id === e.variante_id && x.ubicacion_id === u.id && duenoDe(x) === duenoDe(e));
    this.mas(e.id, -n);
    this.mas(hacia.id, n);
    this.pasos.push(`se mueven ${n} de la ${e.id} a la ${hacia.id}${contadas.length ? ` (ya contadas: ${contadas.join(", ")})` : ""}`);
  }

  capturar(ids) {
    const c = this.estado.conteo_en_curso;
    co.guardarConteoEnCurso(this.estado, { ...c, capturas: { ...c.capturas, ...Object.fromEntries(ids.map((id) => [id, String(this.cuanto(id))])) } });
  }

  /** Un conteo total o por contenedor, con material que falta o sobra, y vales y movimientos antes de aplicarlo. */
  conteo() {
    const alFinal = this.azar(2) === 1; // ¿se cuenta después de los vales y movimientos, o antes?
    const ubicaciones = this.azar(2) ? null : this.estado.ubicaciones.filter(() => this.azar(2)).map((u) => u.id);
    if (ubicaciones?.length === 0) return;
    co.iniciarConteo(this.estado, { usuario: USUARIO, ubicaciones });
    const lista = co.renglonesDelConteo(this.estado).map((f) => f.id);
    const distintas = lista.filter(() => this.azar(6) === 0);
    for (const id of distintas) this.hay.set(id, Math.max(0, this.cuanto(id) + this.azar(7) - 3));
    // Lo que no cuadra se cuenta siempre; lo demás, a veces.
    const contar = lista.filter((id) => distintas.includes(id) || this.azar(2));
    if (!contar.length) return void co.descartarConteo(this.estado, USUARIO);
    this.pasos.push(`conteo ${ubicaciones?.join(", ") ?? "total"}, contado ${alFinal ? "al final" : "al empezar"}`);
    if (!alFinal) this.capturar(contar);
    for (let i = this.azar(4); i > 0; i--) this.mover();
    for (let i = this.azar(3); i > 0; i--) this.vale();
    if (alFinal) this.capturar(contar);
    co.aplicarConteo(this.estado, { usuario: USUARIO, corteAlAplicar: alFinal });
  }

  comprobar() {
    const saldos = calcularSaldos(this.estado);
    const dice = Object.fromEntries(this.vivas().map((e) => [e.id, Number(saldos.get(e.id).total)]));
    assert.deepEqual(dice, Object.fromEntries(this.vivas().map((e) => [e.id, this.cuanto(e.id)])), this.pasos.join("\n"));
  }
}

test("vales, entradas, conteos y movimientos al azar: la herramienta siempre dice lo que hay, y el cierre de ayer no cambia", () => {
  const ayer = sumarDias(hoyIso(), -1);
  for (let semilla = 1; semilla <= SEMILLAS; semilla++) {
    const a = new Almacen(semilla);
    const alEmpezar = new Map(a.hay);
    for (let paso = 0; paso < 12; paso++) {
      a[a.uno(["vale", "entrada", "mover", "conteo"])]();
      a.comprobar();
    }
    const deAyer = calcularSaldos(estadoAlCierre(a.estado, ayer).estado);
    assert.deepEqual(new Map([...deAyer].map(([id, s]) => [id, Number(s.total)])), alEmpezar, a.pasos.join("\n"));
  }
});
