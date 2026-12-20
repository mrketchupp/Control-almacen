// Ronda 43 (pedido del usuario): al cambiar de inventario (DLTA | GSM) se queda en la misma sección — el reporte del
// mismo día, los vales con el borrador que estaba abierto en cada uno —; un vale de este inventario va al historial del
// otro y, si el otro no tiene datos, a Inicio. El foco vuelve al selector. Datos SINTÉTICOS (tests/fixtures/generar.py).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { nuevoBorrador } from "../src/servicios/vales.js";
import { bytesInventario, bytesInventarioGsm, bytesVales, cargaSintetica, cargaSinteticaGsm } from "./ayuda.js";

const DIA = "2026-10-01";

test("cambiar de inventario sin salir de la sección en Chromium", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const documento = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "almacen-cambiar-"));
  await Promise.all([mkdir(join(carpeta, "cache")), mkdir(join(carpeta, "config"))]);
  const servidor = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
    res.end(req.url === "/blank" ? "<html><body></body></html>" : documento);
  });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const origen = `http://127.0.0.1:${servidor.address().port}`;
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
    env: { ...process.env, XDG_CACHE_HOME: join(carpeta, "cache"), XDG_CONFIG_HOME: join(carpeta, "config") },
    args: ["--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad"],
  });
  t.after(async () => {
    await browser.close();
    await new Promise((resolve) => servidor.close(resolve));
    await rm(carpeta, { recursive: true, force: true });
  });

  /** Un inventario ya cargado; DLTA con dos borradores de salida. */
  async function preparado(inventario) {
    const almacen = new Almacen(new BackendMemoria(), { inventario });
    await almacen.iniciar();
    const gsm = inventario === "GSM";
    const { estado } = gsm ? cargaSinteticaGsm() : cargaSintetica({ idInventario: inventario });
    estado.config.usuario_en_turno = "ALMACENISTA UNO";
    await almacen.cargarPrimeraVez(estado, [
      gsm ? { tipo: "INVENTARIO", nombre: "INVENTARIO GSM SINTETICO.xlsx", datos: bytesInventarioGsm() } : { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
      { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
    ]);
    if (!gsm) {
      await almacen.modificar((e) => {
        nuevoBorrador(e, { usuario: "ALMACENISTA UNO" });
        nuevoBorrador(e, { usuario: "ALMACENISTA UNO" });
      });
    }
    return { estado: structuredClone(almacen.estado), archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };
  }

  const BD = { DLTA: "control-almacen", GSM: "control-almacen-gsm" };

  /** Abre la herramienta en `inventario` y `hash` con los inventarios de `cargados` ya en el navegador. */
  async function abrir(inventario, hash, { cargados = ["DLTA", "GSM"], ancho = 1440 } = {}) {
    const preparados = {};
    for (const id of cargados) preparados[id] = await preparado(id);
    const context = await browser.newContext({ viewport: { width: ancho, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errores = [];
    const externas = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errores.push(m.text());
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(origen)) externas.push(r.url());
    });
    await page.goto(origen + "/blank");
    await page.evaluate(
      async ({ preparados, BD, inventario }) => {
        localStorage.setItem("control-almacen:inventario", inventario);
        for (const [id, f] of Object.entries(preparados)) {
          const db = await new Promise((resolve, reject) => {
            const q = indexedDB.open(BD[id], 1);
            q.onupgradeneeded = () => {
              for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined);
            };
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
        }
      },
      { preparados, BD, inventario },
    );
    await page.goto(origen + hash);
    await page.locator(".navegacion").waitFor();
    const terminar = async () => {
      assert.deepEqual(errores, []);
      assert.deepEqual(externas, []);
      await context.close();
    };
    return { page, preparados, terminar };
  }

  /** Pulsa el inventario `id` en el selector y espera a que abra. */
  const cambiarA = async (page, id) => {
    await page.locator(".selector-inventario").getByRole("radio", { name: id }).click();
    await page.locator(`html[data-inventario="${id}"]`).waitFor();
    await page.locator(".ocupado").waitFor({ state: "detached" });
  };
  const hash = (page) => page.evaluate(() => location.hash);
  const titulo = (page) => page.locator("main.contenido h1").innerText();

  await t.test("reporte del mismo día, vale → historial, borrador abierto en cada uno y el foco en el selector", async () => {
    const { page, preparados, terminar } = await abrir("GSM", `#reporte/${DIA}`);
    const fecha = page.getByLabel("Fecha del reporte");
    assert.equal(await fecha.inputValue(), DIA);

    // Reporte de GSM → el mismo día en DLTA.
    await cambiarA(page, "DLTA");
    assert.equal(await hash(page), `#reporte/${DIA}`);
    assert.equal(await titulo(page), "Reporte diario");
    assert.equal(await fecha.inputValue(), DIA);
    const enFoco = await page.evaluate(() => ({ texto: document.activeElement?.textContent.trim(), marcado: document.activeElement?.getAttribute("aria-checked") }));
    assert.deepEqual(enFoco, { texto: "DLTA", marcado: "true" });

    // Un vale de DLTA → el historial de salidas de GSM (ese vale no existe ahí).
    const vale = preparados.DLTA.estado.vales.find((v) => v.estado === "EMITIDO");
    await page.evaluate((id) => { location.hash = `#vale/${id}`; }, vale.id);
    await page.locator("main.contenido", { hasText: String(vale.folio) }).waitFor();
    await cambiarA(page, "GSM");
    assert.equal(await hash(page), "#historial/salidas");
    assert.equal(await titulo(page), "Historial de vales");

    // Vales de salida: el borrador que estaba abierto en DLTA se abre al volver.
    await cambiarA(page, "DLTA");
    await page.evaluate(() => { location.hash = "#vales"; });
    const pestanas = page.locator('.pestanas[aria-label="Vales en borrador"] [role="tab"]');
    await pestanas.nth(1).click();
    await page.locator('.pestanas [role="tab"][aria-selected="true"]').nth(0).waitFor();
    assert.equal(await pestanas.nth(1).getAttribute("aria-selected"), "true");
    await cambiarA(page, "GSM");
    assert.equal(await hash(page), "#vales");
    assert.equal(await titulo(page), "Vales de salida");
    await cambiarA(page, "DLTA");
    assert.equal(await hash(page), "#vales");
    await pestanas.nth(1).waitFor();
    assert.equal(await pestanas.nth(1).getAttribute("aria-selected"), "true");
    assert.equal(await pestanas.nth(0).getAttribute("aria-selected"), "false");

    // Inventario se queda en Inventario.
    await page.evaluate(() => { location.hash = "#inventario"; });
    await page.locator("main.contenido h1", { hasText: "Inventario" }).waitFor();
    await cambiarA(page, "GSM");
    assert.equal(await hash(page), "#inventario");
    assert.equal(await titulo(page), "Inventario");
    await terminar();
  });

  await t.test("con el menú de íconos y el otro inventario sin datos: a Inicio", async () => {
    const { page, terminar } = await abrir("DLTA", `#reporte/${DIA}`, { cargados: ["DLTA"], ancho: 1100 });
    assert.equal(await page.locator(".cabecera .selector-inventario").count(), 1);
    await cambiarA(page, "GSM");
    assert.equal(await hash(page), "#inicio");
    await page.locator(".bienvenida").waitFor();
    // De regreso a DLTA desde Inicio: Inicio.
    await cambiarA(page, "DLTA");
    assert.equal(await hash(page), "#inicio");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent.trim()), "DLTA");
    await terminar();
  });
});
