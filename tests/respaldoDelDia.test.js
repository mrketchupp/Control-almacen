// Ronda 46: con la ventana abierta varios días, el respaldo de cada día se hace solo (antes solo al abrir la
// herramienta). El reloj es simulado: `avanzar` mueve la hora minuto a minuto y deja terminar lo que se haya iniciado.
import assert from "node:assert/strict";
import { setImmediate as respiro } from "node:timers";
import { test } from "node:test";
import { Almacen } from "../src/almacen/almacen.js";
import { BaseSoltada } from "../src/almacen/bd.js";
import { Sesion } from "../src/ui/sesion.js";
import { almacenReporteGsm } from "./ayudaReporteGsm.js";
import { CarpetaFalsa } from "./ayudaCarpetas.js";

const MIN = 60000;
const HORA = 60 * MIN;
const LUNES = new Date(2026, 10, 23, 9, 0, 0).getTime();

const terminar = async () => {
  for (let i = 0; i < 60; i++) await new Promise((r) => respiro(r));
};

/** Una sesión abierta el lunes a las 9:00, con reloj simulado y la carpeta de trabajo con (o sin) permiso. */
async function abrir(t, { permiso = "granted" } = {}) {
  const { almacen: base } = await almacenReporteGsm({ inventario: "GSM" });
  const carpeta = new CarpetaFalsa("ONEDRIVE");
  carpeta.permiso = permiso;
  await base.backend.guardarAjuste("carpeta", carpeta);
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: LUNES });
  const errores = [];
  t.mock.method(console, "error", (...a) => /ExperimentalWarning/.test(a[0]) || errores.push(a));
  const advertencias = [];
  t.mock.method(console, "warn", (...a) => advertencias.push(a));
  const sesion = new Sesion(new Almacen(base.backend, { inventario: "GSM" }), base.backend);
  await sesion.iniciar();
  sesion.alAbrir();
  t.after(() => sesion.cerrar());
  const avanzar = async (ms) => {
    for (let resta = ms; resta > 0; resta -= MIN) {
      t.mock.timers.tick(Math.min(resta, MIN));
      await terminar();
    }
  };
  /** La computadora suspendida: pasa el tiempo sin que corra ningún temporizador. */
  const suspender = (ms) => t.mock.timers.setTime(Date.now() + ms);
  const respaldos = () => [...(carpeta.hijos.get("respaldos")?.hijos.keys() ?? [])].map((n) => /_(\d{4}-\d{2}-\d{2})_/.exec(n)[1]);
  return { sesion, carpeta, avanzar, suspender, respaldos, errores, advertencias, backend: base.backend };
}

/** Página de prueba: los eventos de la ventana y las descargas (un <a download>). */
function conPagina(t) {
  const descargas = [];
  const antes = { document: globalThis.document, window: globalThis.window, crear: URL.createObjectURL };
  const documento = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    documentElement: { dataset: { animaciones: "no" } },
    createElement: () => { const a = { click: () => descargas.push(a.download), remove() {} }; return a; },
    body: { appendChild() {} },
  });
  globalThis.document = documento;
  globalThis.window = new EventTarget();
  URL.createObjectURL = () => "blob:prueba";
  t.after(() => { globalThis.document = antes.document; globalThis.window = antes.window; URL.createObjectURL = antes.crear; });
  return { descargas, documento, ventana: globalThis.window };
}

test("la ventana abierta de lunes a miércoles deja un respaldo de cada día en la carpeta, sin pedir permiso", async (t) => {
  const r = await abrir(t);
  await r.avanzar(HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23"], "el de abrir");
  await r.avanzar(13 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23"], "uno al día");
  await r.avanzar(48 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23", "2026-11-24", "2026-11-25"]);
  assert.equal(r.backend.instantaneas.filter((i) => i.motivo === "inicio del día").length, 3, "y una copia interna de cada día");
  assert.deepEqual(r.carpeta.pedidos, []);
  assert.equal(r.sesion.respaldoDeHoy, true);
  assert.deepEqual(r.errores, []);
});

test("computadora suspendida: el respaldo se hace al volver a la ventana, sin esperar los 15 min y una sola vez", async (t) => {
  const { documento, ventana } = conPagina(t);
  const r = await abrir(t);
  await r.avanzar(5 * MIN);
  let dibujos = 0;
  r.sesion.suscribir(() => dibujos++);
  r.suspender(23 * HORA);
  documento.visibilityState = "hidden";
  documento.dispatchEvent(new Event("visibilitychange"));
  await r.avanzar(5000);
  assert.deepEqual(r.respaldos(), ["2026-11-23"], "al ocultarse no");
  documento.visibilityState = "visible";
  documento.dispatchEvent(new Event("visibilitychange"));
  ventana.dispatchEvent(new Event("focus"));
  assert.equal(dibujos, 1, "lo que dice «hoy» se vuelve a dibujar una vez");
  await r.avanzar(5000);
  assert.deepEqual(r.respaldos(), ["2026-11-23", "2026-11-24"]);
  ventana.dispatchEvent(new Event("focus"));
  await r.avanzar(5000);
  assert.equal(r.respaldos().length, 2);
});

test("sin permiso: copia interna y, a los 2 min, el archivo en Descargas; si el permiso llega antes, a la carpeta", async (t) => {
  const { descargas } = conPagina(t);
  const r = await abrir(t, { permiso: "prompt" });
  await r.avanzar(3 * MIN);
  assert.equal(descargas.length, 1, "el del día en que se abrió");
  await r.avanzar(16 * HORA);
  assert.equal(descargas.length, 2, "el del día siguiente");
  assert.match(descargas[1], /2026-11-24_\d{6}_inicio\.zip$/);
  assert.equal(r.backend.instantaneas.length, 2);
  assert.deepEqual(r.carpeta.pedidos, [], "nunca pide permiso solo");
  // El siguiente día ya tiene permiso (se dio en otra ventana): directo a la carpeta.
  r.carpeta.permiso = "granted";
  await r.avanzar(24 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-25"]);
  assert.equal(descargas.length, 2);
});

test("si la copia interna tarda más de 2 min, el archivo en Descargas no se pierde: va al terminar, y una sola vez", async (t) => {
  const { descargas } = conPagina(t);
  const r = await abrir(t, { permiso: "prompt" });
  const instantanea = r.sesion.almacen.instantanea.bind(r.sesion.almacen);
  let seguir;
  r.sesion.almacen.instantanea = async (...a) => { await new Promise((listo) => { seguir = listo; }); return instantanea(...a); };
  await r.avanzar(3 * MIN);
  assert.equal(typeof seguir, "function", "la copia interna sigue a medias");
  assert.equal(descargas.length, 0);
  seguir();
  await r.avanzar(MIN);
  assert.equal(descargas.length, 1);
  await r.avanzar(3 * HORA);
  assert.equal(descargas.length, 1);
  assert.equal(r.backend.instantaneas.length, 1);
  assert.deepEqual([r.sesion.avisos, r.errores], [[], []]);
});

test("Edge quitó el permiso de un día para otro: el respaldo no se pierde, va a Descargas a los 2 min", async (t) => {
  const { descargas } = conPagina(t);
  const r = await abrir(t);
  await r.avanzar(HORA);
  r.carpeta.permiso = "prompt";
  await r.avanzar(16 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23"]);
  assert.equal(descargas.length, 1);
  assert.equal(r.sesion.permiso, "prompt", "el aviso de la carpeta se ve");
  assert.deepEqual(r.sesion.avisos.map((a) => a.texto), [], "sin errores: se supo antes de escribir");
});

test("si el respaldo falla se intenta a la hora, no en bucle, y se avisa una sola vez al día", async (t) => {
  const r = await abrir(t);
  await r.avanzar(HORA);
  const original = r.sesion.almacen.respaldo.bind(r.sesion.almacen);
  let intentos = 0;
  r.sesion.almacen.respaldo = async () => { intentos++; throw new Error("falla de prueba"); };
  await r.avanzar(14 * HORA + 30 * MIN); // 24 de noviembre, 00:30
  assert.equal(intentos, 1);
  await r.avanzar(2 * HORA);
  assert.equal(intentos, 3, "uno por hora");
  assert.equal(r.sesion.avisos.length, 1);
  r.sesion.almacen.respaldo = original;
  await r.avanzar(75 * MIN);
  assert.deepEqual(r.respaldos(), ["2026-11-23", "2026-11-24"]);
});

test("mientras la herramienta está ocupada el respaldo espera", async (t) => {
  const r = await abrir(t);
  await r.avanzar(14 * HORA);
  r.sesion.ocupado = "Generando Excel…";
  await r.avanzar(3 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23"]);
  r.sesion.ocupado = null;
  await r.avanzar(2 * MIN);
  assert.deepEqual(r.respaldos(), ["2026-11-23", "2026-11-24"], "al minuto de desocuparse");
});

test("al cerrar la sesión (otro inventario u otra ventana) nada sigue corriendo ni da errores", async (t) => {
  const { ventana, descargas } = conPagina(t);
  const r = await abrir(t, { permiso: "prompt" });
  await r.avanzar(1000); // a media espera del respaldo de abrir
  r.sesion.cerrar();
  for (const metodo of ["guardarAjuste", "leerAjuste", "guardarInstantanea", "guardarEstado"]) r.backend[metodo] = async () => { throw new BaseSoltada(); };
  r.sesion.revisarDia();
  await r.avanzar(30 * HORA);
  ventana.dispatchEvent(new Event("focus"));
  await r.avanzar(HORA);
  assert.deepEqual(r.respaldos(), []);
  assert.deepEqual(descargas, []);
  assert.deepEqual(r.sesion.avisos, []);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.advertencias, []);
});

test("la base se suelta con el respaldo a medias: sin errores ni avisos", async (t) => {
  const r = await abrir(t);
  r.sesion.almacen.respaldo = async () => { r.sesion.cerrar(); throw new BaseSoltada(); };
  await r.avanzar(HORA);
  assert.deepEqual([r.sesion.avisos, r.errores, r.advertencias], [[], [], []]);
});

test("descargar un Excel con el respaldo del día a medias no hace otro", async (t) => {
  const r = await abrir(t);
  await r.avanzar(HORA);
  r.suspender(23 * HORA);
  // OneDrive tarda en recibir el archivo: el respaldo del martes se queda a medias.
  const instantanea = r.sesion.almacen.instantanea.bind(r.sesion.almacen);
  let seguir;
  r.sesion.almacen.instantanea = async (...a) => { await new Promise((listo) => { seguir = listo; }); return instantanea(...a); };
  await r.avanzar(20 * MIN);
  assert.equal(typeof seguir, "function", "el del día ya va");
  let descargado = null;
  r.sesion.exportar("VALES").then((x) => (descargado = x), (x) => (descargado = x));
  await r.avanzar(2 * MIN);
  // El Excel se genera de verdad (la huella va en otro hilo): con la PC ocupada tarda más que las vueltas de `avanzar`.
  for (const limite = performance.now() + 5000; !descargado && performance.now() < limite; ) await terminar();
  assert.ok(descargado?.destino, String(descargado));
  assert.deepEqual(r.respaldos(), ["2026-11-23"], "la descarga no hace uno aparte");
  seguir();
  await r.avanzar(MIN);
  assert.deepEqual(r.respaldos(), ["2026-11-23", "2026-11-24"]);
  assert.deepEqual(r.errores, []);
});

test("con la herramienta vacía no hay nada que respaldar", async (t) => {
  const r = await abrir(t);
  await r.avanzar(HORA);
  await r.sesion.almacen.borrarTodo();
  await r.avanzar(24 * HORA);
  assert.deepEqual(r.respaldos(), ["2026-11-23"]);
  assert.deepEqual(r.sesion.avisos, []);
});

test("lo guardado desde el reporte se recuerda por inventario y por día, con su hora", async (t) => {
  const r = await abrir(t);
  assert.deepEqual(r.sesion.descargasDe("2026-11-20"), {});
  r.sesion.recordarDescarga("2026-11-20", "VALES", { destino: "A.xlsm" });
  r.sesion.recordarDescarga("2026-11-20", "INVENTARIO", { destino: "B.xlsx" });
  // Al volver a este inventario la Sesion es otra.
  const otra = new Sesion(new Almacen(r.backend, { inventario: "GSM" }), r.backend);
  assert.deepEqual(otra.descargasDe("2026-11-20"), {
    VALES: { destino: "A.xlsm", guardado_en: "2026-11-23T09:00:00" },
    INVENTARIO: { destino: "B.xlsx", guardado_en: "2026-11-23T09:00:00" },
  });
  assert.deepEqual(otra.descargasDe("2026-11-21"), {});
  assert.deepEqual(new Sesion(new Almacen(r.backend, { inventario: "DLTA" }), r.backend).descargasDe("2026-11-20"), {});
});
