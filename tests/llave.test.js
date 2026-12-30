// La llave y las actualizaciones (Ronda 48): el motor cifrado, la frase, lo que dice GitHub y cuándo se avisa.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { readFile } from "node:fs/promises";
import { Actualizador } from "../src/almacen/actualizacion.js";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { conCanal, esPruebas } from "../src/almacen/llave.js";
import { infoDeNombre, nombreRespaldo, respaldosABorrar } from "../src/almacen/respaldos.js";
import { ErrorLlave, LLAVE, abrirCerradura, abrirMotor, cerrarMotor, crearCerradura, leerMotor, leerVersion, normalizarFrase, partesDelMotor } from "../src/llave/formato.js";
import { NOVEDADES, novedadesDe } from "../src/novedades.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

const FRASE = "frase inventada";
const HTML = `<!doctype html><html><head><meta name="llave" content="1" /><style>a{}</style></head><body><div id="app"></div><script>console.log("ñ <\\/script>")</script></body></html>`;
const DATOS = { version: "9.9.9", fecha: "2026-12-30", formato: 19, novedades: ["Algo."] };
const cerradura = await crearCerradura(FRASE, { vueltas: 1000 });

afterEach(() => delete globalThis.controlAlmacenLlave);

test("la frase abre sin importar mayúsculas, acentos, signos ni espacios; otra no", async () => {
  assert.equal(normalizarFrase("  El  Almacén, del POZO. "), "el almacen del pozo");
  assert.ok(await abrirCerradura(cerradura, "  Frase,  INVENTADÁ "));
  assert.equal(await abrirCerradura(cerradura, "frase inventad"), null);
  assert.equal(await abrirCerradura(cerradura, ""), null);
  await assert.rejects(crearCerradura("ab"), ErrorLlave);
});

test("el motor va y vuelve igual, sin que se lea nada de la herramienta en el archivo", async () => {
  const motor = await cerrarMotor(HTML, cerradura, DATOS);
  assert.ok(!Buffer.from(motor).includes("console.log"));
  const { ficha } = leerMotor(motor);
  assert.deepEqual({ version: ficha.version, formato: ficha.formato, novedades: ficha.novedades }, { version: "9.9.9", formato: 19, novedades: ["Algo."] });
  const privada = await abrirCerradura(cerradura, FRASE);
  assert.equal(await abrirMotor(motor, privada), HTML);
  // La clave no se puede sacar del navegador.
  assert.equal(privada.extractable, false);
  // Otra versión con el mismo candado abre con la misma clave: la frase no se vuelve a pedir.
  assert.equal(await abrirMotor(await cerrarMotor(HTML + "<!-- 2 -->", cerradura, DATOS), privada), HTML + "<!-- 2 -->");
});

test("un motor cambiado, cortado o ajeno no se abre", async () => {
  const motor = await cerrarMotor(HTML, cerradura, DATOS);
  const privada = await abrirCerradura(cerradura, FRASE);
  const roto = motor.slice();
  roto[roto.length - 40] ^= 1;
  await assert.rejects(abrirMotor(roto, privada), { codigo: "danado" });
  await assert.rejects(abrirMotor(motor.slice(0, -10), privada), { codigo: "danado" });
  const ajena = await abrirCerradura(await crearCerradura("otra frase", { vueltas: 1000 }), "otra frase");
  await assert.rejects(abrirMotor(motor, ajena), { codigo: "danado" });
  assert.throws(() => leerMotor(new TextEncoder().encode(HTML)), { codigo: "danado" });
  const futura = await cerrarMotor(HTML, cerradura, { ...DATOS, llave: LLAVE + 1 });
  assert.throws(() => leerMotor(futura), { codigo: "llave-vieja" });
});

test("version.json: lo que no cuadra se rechaza y las novedades se limpian", () => {
  const v = { llave: 1, version: "1.0.0", fecha: "2026-12-30", formato: 19, bytes: 10, sha256: "a".repeat(64), novedades: ["Uno", 2, "Tres"] };
  assert.deepEqual(leerVersion(JSON.stringify(v)).novedades, ["Uno", "Tres"]);
  for (const mal of ["<html>", "null", "{}", JSON.stringify({ ...v, sha256: "x" }), JSON.stringify({ ...v, bytes: "10" }), JSON.stringify({ ...v, formato: null })]) {
    assert.throws(() => leerVersion(mal), { codigo: "github" });
  }
});

test("partes del motor: estilos y programa; sin ellos, está dañado", () => {
  assert.deepEqual(partesDelMotor(HTML), { css: "a{}", js: 'console.log("ñ <\\/script>")', avisa: true });
  assert.equal(partesDelMotor(HTML.replace('<meta name="llave" content="1" />', "")).avisa, false);
  assert.throws(() => partesDelMotor("<html></html>"), { codigo: "danado" });
});

test("las novedades empiezan con la versión de package.json", async () => {
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(NOVEDADES[0].version, version);
  assert.ok(novedadesDe(`${version} (2026-12-30)`).length);
  assert.deepEqual(novedadesDe("0.0.1"), []);
});

test("pruebas: otras bases y otros respaldos; sin llave o en producción, los de siempre", () => {
  assert.equal(conCanal("control-almacen"), "control-almacen");
  globalThis.controlAlmacenLlave = { canal: "produccion" };
  assert.equal(conCanal("control-almacen"), "control-almacen");
  const real = nombreRespaldo("2026-10-07T08:09:10", "manual");
  assert.equal(real, "almacen_2026-10-07_080910_manual.zip");
  globalThis.controlAlmacenLlave = { canal: "pruebas" };
  assert.ok(esPruebas());
  assert.equal(conCanal("control-almacen"), "control-almacen-pruebas");
  const prueba = nombreRespaldo("2026-10-07T08:09:10", "manual", "GSM");
  assert.equal(prueba, "PRUEBAS_almacen_GSM_2026-10-07_080910_manual.zip");
  assert.equal(infoDeNombre(prueba, "GSM").fecha, "2026-10-07");
  // En pruebas no se ven (ni se borran) los de verdad, y al revés.
  assert.equal(infoDeNombre(real), null);
  assert.deepEqual(respaldosABorrar([real, real.replace("10-07", "10-06")], { diarios: 0, mensuales: 0 }), []);
  delete globalThis.controlAlmacenLlave;
  assert.equal(infoDeNombre(prueba, "GSM"), null);
});

const llaveDe = (respuestas) => ({ llamadas: [], async buscar(o) { this.llamadas.push(o); const r = respuestas.shift(); if (r instanceof Error) throw r; return r; } });

test("actualizador: avisa cuando hay versión lista, «Después» lo calla y otra más nueva vuelve a avisar", async () => {
  const lista = (version) => ({ estado: "lista", nueva: { version, novedades: [] } });
  const a = new Actualizador(llaveDe([{ estado: "al-dia", nueva: null }, lista("1.1.0"), lista("1.1.0"), new ErrorLlave("sin-conexion", "x"), lista("1.2.0")]));
  let cambios = 0;
  a.suscribir(() => cambios++);
  assert.equal(await a.buscar(), "al-dia");
  assert.equal(a.avisar, false);
  await a.buscar();
  assert.equal(a.avisar, true);
  a.posponer();
  await a.buscar();
  assert.equal(a.avisar, false);
  // Sin internet, la que ya estaba bajada sigue lista.
  assert.equal(await a.buscar(), "lista");
  assert.equal(a.nueva.version, "1.1.0");
  await a.buscar();
  assert.equal(a.avisar, true);
  assert.ok(cambios > 5);
});

test("actualizador: sin internet no molesta, el error se explica y sin llave no hace nada", async () => {
  const a = new Actualizador(llaveDe([new ErrorLlave("sin-conexion", "No hay"), new ErrorLlave("github", "GitHub no la entregó (404).")]));
  assert.equal(await a.buscar(), "sin-conexion");
  assert.equal(a.avisar, false);
  assert.equal(await a.buscar({ manual: true }), "error");
  assert.equal(a.mensaje, "GitHub no la entregó (404).");
  const suelta = new Actualizador(null);
  assert.equal(await suelta.buscar(), "sin-llave");
  suelta.iniciar();
});

test("al convertir los datos de una versión anterior queda una copia interna de como estaban", async () => {
  const almacen = new Almacen(new BackendMemoria());
  await almacen.iniciar();
  await almacen.cargarPrimeraVez(cargaSintetica().estado, [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  const { backend } = almacen;
  await new Almacen(backend).iniciar();
  assert.equal((await backend.listarInstantaneas()).length, 0); // mismo formato: nada que copiar
  backend.estado.formato = 18;
  await new Almacen(backend).iniciar();
  const [copia] = await backend.listarInstantaneas();
  assert.equal(copia.motivo, "antes de actualizar");
  assert.equal((await backend.leerInstantanea(copia.clave)).estado.formato, 18);
  assert.equal(backend.estado.formato, 19);
});
