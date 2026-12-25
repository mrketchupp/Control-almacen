// Ronda 46: «Códigos con diferencia» y «Por artículo» abrían con «Esta sección falló», y «Corregir las seguras» tomaba por
// segura una pieza parecida. Datos sintéticos en el HTML compilado.
//   node --test --test-concurrency=1 tests/conciliacionVistas.navegador.mjs   (tras npm run build)

import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { Indices } from "../src/nucleo/estado.js";
import { delAlmacen, leerReporteAx } from "../src/importadores/ax.js";
import { registrarCorteAx } from "../src/servicios/conciliacion.js";
import { NOMBRE_AX, bytesAx, bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

// Código, dimensión en el inventario y Tamaño en AX.
const PAREJAS = [
  [760, '1 1/2" X 3"', "1 1/2 X 3"],
  [761, '3 1/2" X 5"', "3 1/2 X 5"],
  [762, '3/4"NPTX10"', '3/4"NPTX12'],
];

function escenario() {
  const { estado } = cargaSintetica();
  const indices = new Indices(estado);
  const modelo = estado.existencias[0];
  PAREJAS.forEach(([codigo, dimension], i) => {
    indices.obtenerOCrearArticulo(codigo, `PIEZA ${codigo}`, "INVENTARIO");
    const v = indices.obtenerOCrearVariante(codigo, dimension, null, "PZA");
    indices.agregarExistencia({ variante_id: v.id, ubicacion_id: modelo.ubicacion_id, orden: 500 + i, item: null, cantidad_conteo: "5", conteo_id: modelo.conteo_id, nota: null, conversiones_um: [], factores_um_vales: {} });
  });
  const reporte = leerReporteAx(bytesAx(), NOMBRE_AX);
  const extra = PAREJAS.map(([codigo, , tamano], i) => ({ fila: 200 + i, codigo, codigo_texto: String(codigo).padStart(9, "0"), nombre: `PIEZA ${codigo}`, modelo: "INV", um: "PZA", almacen: "RIG91-IX25", tamano, color: "", disponible: "5", valor_financiero: "50", valor_inventario: "50" }));
  registrarCorteAx(estado, { fecha: reporte.fechaSugerida, almacen: "RIG91-IX25", archivo: NOMBRE_AX, huella: "vistas", renglones: [...delAlmacen(reporte.renglones, "RIG91-IX25"), ...extra] }, "ALMACENISTA UNO");
  estado.config.usuario_en_turno = "ALMACENISTA UNO";
  return estado;
}

test("las vistas por artículo abren, y «Corregir las seguras» no toca una pieza parecida, en Chromium", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(process.env.HTML ? process.env.HTML : new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "almacen-vistas-ax-"));
  await Promise.all([mkdir(join(carpeta, "cache")), mkdir(join(carpeta, "config"))]);
  const server = createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" }); res.end(req.url === "/blank" ? "<html><body></body></html>" : html); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origen = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
    env: { ...process.env, XDG_CACHE_HOME: join(carpeta, "cache"), XDG_CONFIG_HOME: join(carpeta, "config") },
    args: ["--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad"],
  });
  t.after(async () => { await browser.close(); await new Promise((resolve) => server.close(resolve)); await rm(carpeta, { recursive: true, force: true }); });

  const almacen = new Almacen(new BackendMemoria());
  await almacen.iniciar();
  await almacen.cargarPrimeraVez(escenario(), [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  const fixture = { estado: structuredClone(almacen.estado), archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  await page.goto(origen + "/blank");
  await page.evaluate(async (f) => {
    const db = await new Promise((resolve, reject) => {
      const q = indexedDB.open("control-almacen", 1);
      q.onupgradeneeded = () => { for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined); };
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(["estado", "archivos"], "readwrite");
      tx.objectStore("estado").put(f.estado, "actual");
      for (const a of f.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, fixture);
  await page.goto(origen + "/#conciliacion");

  await t.test("«Códigos con diferencia» y todas las vistas de Diferencias", async () => {
    await page.getByRole("button", { name: /Códigos con diferencia/ }).click();
    const ventana = page.locator(".ventana");
    await ventana.locator("tbody tr").first().waitFor();
    assert.equal(await page.getByText("Esta sección falló").count(), 0);
    assert.match(await ventana.locator("tbody").innerText(), /FILTROS\t2 \/ 2/, "partidas de AX / del físico, en números");
    // El buscador de esa vista también sirve (busca en lo que antes la tiraba).
    const buscador = ventana.getByPlaceholder(/Código/).first();
    await buscador.fill("filtros");
    await page.waitForFunction(() => document.querySelectorAll(".ventana tbody tr").length === 1);
    await buscador.fill("");
    const vistas = ventana.locator(".segmentos").first().getByRole("radio");
    const cuantas = await vistas.count();
    assert.ok(cuantas >= 3, "Diferencias tiene varias vistas");
    for (let i = 0; i < cuantas; i++) {
      await vistas.nth(i).click();
      assert.equal(await page.getByText("Esta sección falló").count(), 0, await vistas.nth(i).innerText());
    }
    await page.keyboard.press("Escape");
    assert.deepEqual(errores, []);
  });

  await t.test("«Corregir las seguras» deja la pieza parecida para confirmarla a mano", async () => {
    await page.getByRole("button", { name: /Emparejar con AX|Emparejar/ }).first().click();
    const ventana = page.locator(".ventana");
    const boton = ventana.getByRole("button", { name: /Corregir las/ });
    assert.equal((await boton.innerText()).trim(), "✓ Corregir las 2 seguras");
    const parecida = ventana.locator(".item-confirmar").filter({ hasText: "762" });
    assert.match(await parecida.innerText(), /88%/); // antes, con 88 % se corregía con las demás
    assert.equal(await parecida.locator(".pastilla-alerta").count(), 1, "parecida: en ámbar");
    if (process.env.CAPTURAS) { await mkdir(process.env.CAPTURAS, { recursive: true }); await page.screenshot({ path: join(process.env.CAPTURAS, "seguras.png") }); }
    await boton.click();
    await page.getByText("2 partidas corregidas").first().waitFor();
    const dimensiones = await page.evaluate(() => new Promise((resolve) => {
      const q = indexedDB.open("control-almacen", 1);
      q.onsuccess = () => { const r = q.result.transaction("estado").objectStore("estado").get("actual"); r.onsuccess = () => { resolve(r.result.variantes.filter((v) => v.codigo >= 760 && v.codigo <= 762).map((v) => v.dimension)); q.result.close(); }; };
    }));
    assert.deepEqual(dimensiones, ["1 1/2 X 3", "3 1/2 X 5", '3/4"NPTX10"']);
    assert.equal(await ventana.getByRole("button", { name: /Corregir las/ }).count(), 0);
    assert.deepEqual(errores, []);
  });
});
