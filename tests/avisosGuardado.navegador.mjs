// Ronda 46, en Chromium: el reporte recuerda lo que ya se guardó (por día y con su hora), en «No se guardó donde
// elegiste» lo principal es volver a guardar, y una ventana abierta de un día para otro respalda sola.
// «Guardar como» se simula sobre el sistema de archivos privado del navegador (como guardarComo.navegador.mjs).
// Con CAPTURAS=<carpeta> guarda la ventana en claro y oscuro a 1440 y 820 px.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { inventarioPorId } from "../src/nucleo/inventarios.js";
import { almacenReporteGsm, FECHA_REPORTE_GSM } from "./ayudaReporteGsm.js";

const TARJETA = "Descargar Libro de vales de salida";
const CAPTURAS = process.env.CAPTURAS;

test("avisos al guardar y respaldo del día", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "almacen-avisos-"));
  await Promise.all([mkdir(join(carpeta, "cache")), mkdir(join(carpeta, "config"))]);
  const server = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
    res.end(req.url === "/blank" ? "<html><body></body></html>" : html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origen = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
    env: { ...process.env, XDG_CACHE_HOME: join(carpeta, "cache"), XDG_CONFIG_HOME: join(carpeta, "config") },
    args: ["--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad"],
  });
  t.after(async () => { await browser.close(); await new Promise((resolve) => server.close(resolve)); await rm(carpeta, { recursive: true, force: true }); });
  const { almacen } = await almacenReporteGsm({ inventario: "GSM", conTabla: true });
  const fixture = { bd: inventarioPorId("GSM").bd, estado: structuredClone(almacen.estado),
    archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };

  async function abrir({ viewport = { width: 1440, height: 1000 }, colorScheme = "light", reloj = null, ruta = `#reporte/${FECHA_REPORTE_GSM}` } = {}) {
    const context = await browser.newContext({ viewport, colorScheme, acceptDownloads: true, timezoneId: "America/Mexico_City" });
    t.after(() => context.close());
    await context.addInitScript(() => {
      window.__modo = "ok"; // "ok" | "ocupado" (como un archivo abierto en Excel)
      window.__pedidos = 0;
      window.showSaveFilePicker = async (opciones) => {
        window.__pedidos++;
        if (window.__modo === "ocupado") throw new DOMException("Failed to create or truncate file", "AbortError");
        return (await navigator.storage.getDirectory()).getFileHandle(opciones.suggestedName, { create: true });
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errores = [], descargas = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    page.on("download", (d) => descargas.push(d.suggestedFilename()));
    await page.goto(origen + "/blank");
    await page.evaluate(async (f) => {
      localStorage.setItem("control-almacen:inventario", "GSM");
      const db = await new Promise((resolve, reject) => {
        const q = indexedDB.open(f.bd, 1);
        q.onupgradeneeded = () => { for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined); };
        q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction(["estado", "archivos"], "readwrite");
        tx.objectStore("estado").put(f.estado, "actual");
        for (const a of f.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      });
      db.close();
    }, fixture);
    if (reloj) await page.clock.install({ time: new Date(reloj) });
    await page.goto(`${origen}/${ruta}`);
    const boton = page.getByRole("button", { name: TARJETA, exact: true });
    const pulsar = async (modo) => {
      await page.evaluate((m) => { window.__modo = m; }, modo);
      await boton.click();
    };
    return { page, boton, pulsar, errores, descargas, ventana: page.getByRole("dialog", { name: "No se guardó donde elegiste" }) };
  }
  const ir = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); };

  await t.test("el reporte recuerda lo guardado, con su hora, al ir a otra página, a otro día o al otro inventario", async () => {
    const r = await abrir();
    const { page, boton } = r;
    const guardado = /✓ Guardado: VALES DE SALIDA GSM\.xlsm · \d{2}:\d{2}/;
    await r.pulsar("ok");
    await page.waitForFunction(() => /✓ Guardado/.test(document.querySelector(".archivos-dia")?.innerText ?? ""));
    assert.match(await boton.innerText(), guardado);
    await ir(page, "#inventario");
    await boton.waitFor({ state: "detached" });
    await ir(page, `#reporte/${FECHA_REPORTE_GSM}`);
    await boton.waitFor();
    assert.match(await boton.innerText(), guardado);
    await page.getByRole("button", { name: "Día anterior", exact: true }).click();
    assert.doesNotMatch(await page.locator(".archivos-dia").innerText(), /Guardado/, "cada día lo suyo");
    await page.getByRole("button", { name: "Día siguiente", exact: true }).click();
    assert.match(await boton.innerText(), guardado);
    // El otro inventario (sin datos) y de vuelta.
    const selector = page.getByRole("radiogroup", { name: /inventario/i }).first();
    await selector.getByRole("radio", { name: /DLTA/ }).click();
    await page.waitForFunction(() => document.documentElement.dataset.inventario === "DLTA");
    await selector.getByRole("radio", { name: /GSM/ }).click();
    await page.waitForFunction(() => document.documentElement.dataset.inventario === "GSM");
    await ir(page, `#reporte/${FECHA_REPORTE_GSM}`);
    await boton.waitFor();
    assert.match(await boton.innerText(), guardado);
    assert.deepEqual(r.errores, []);
  });

  await t.test("si se guardó otro día, la tarjeta dice la fecha", async () => {
    const r = await abrir({ reloj: "2026-11-24T23:50:00-06:00" });
    await r.boton.waitFor();
    await r.pulsar("ok");
    await r.page.clock.runFor(2000);
    await r.page.waitForFunction(() => /✓ Guardado: .* · 23:\d\d/.test(document.querySelector(".archivos-dia")?.innerText ?? ""));
    await r.page.clock.fastForward("00:30:00");
    await r.page.waitForFunction(() => /✓ Guardado: .* · 24\/11\/2026 23:\d\d/.test(document.querySelector(".archivos-dia")?.innerText ?? ""));
    assert.deepEqual(r.errores, []);
  });

  await t.test("«No se guardó donde elegiste»: lo principal es volver a guardar; Escape cierra y Enter no reintenta solo", async () => {
    const r = await abrir();
    const { page, ventana, boton } = r;
    await page.evaluate(() => { window.__modo = "ocupado"; });
    // Con el teclado: el Enter que abre la descarga (y su repetición) no debe llegar al botón de la ventana.
    await boton.focus();
    await page.keyboard.press("Enter");
    await ventana.waitFor();
    const botones = ventana.locator(".no-guardado-acciones button");
    assert.deepEqual((await botones.allInnerTexts()).map((x) => x.trim()), ["Ya lo cerré: guardar otra vez", "Cerrar aviso"]);
    assert.match(await botones.nth(0).getAttribute("class"), /boton-primario/);
    assert.match(await botones.nth(1).getAttribute("class"), /boton-secundario/);
    const [guardar, cerrar] = [await botones.nth(0).boundingBox(), await botones.nth(1).boundingBox()];
    assert.ok(guardar.y < cerrar.y && guardar.height > cerrar.height, "el principal arriba y más grande");
    assert.equal(await ventana.evaluate((v) => v === document.activeElement), true, "el foco en la ventana, no en un botón");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    assert.equal(await ventana.count(), 1);
    assert.equal(await page.evaluate(() => window.__pedidos), 1);
    await page.keyboard.press("Escape");
    await ventana.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => window.__pedidos), 1);
    assert.equal(await boton.evaluate((b) => b === document.activeElement), true, "el foco vuelve a la tarjeta");
    // Tab llega primero a guardar otra vez.
    await page.keyboard.press("Enter");
    await ventana.waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await botones.nth(0).evaluate((b) => b === document.activeElement), true);
    await page.evaluate(() => { window.__modo = "ok"; });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /✓ Guardado/.test(document.querySelector(".archivos-dia").innerText));
    assert.equal(await page.evaluate(() => window.__pedidos), 3);
    assert.equal(await ventana.count(), 0);
    assert.deepEqual(r.errores, []);
  });

  await t.test("sin reintento, cerrar es lo principal", async () => {
    const r = await abrir();
    await r.boton.waitFor();
    // Hoy todo lo que abre la ventana trae reintento: se quita para ver el otro caso.
    const pudo = await r.page.evaluate(() => {
      const buscar = (nodo) => {
        if (!nodo || typeof nodo !== "object") return null;
        if (nodo.props?.sesion?.mostrarDialogo) return nodo.props.sesion;
        for (const hijo of nodo.__k ?? []) { const s = buscar(hijo); if (s) return s; }
        return null;
      };
      const sesion = buscar(document.getElementById("app").__k);
      sesion?.mostrarDialogo({ tipo: "no-guardado", nombre: "LIBRO.xlsx", destino: "Descargas/LIBRO.xlsx", motivo: "x", causa: "espacio" });
      return Boolean(sesion);
    });
    assert.ok(pudo);
    await r.ventana.waitFor();
    const botones = r.ventana.locator(".no-guardado-acciones button");
    assert.deepEqual((await botones.allInnerTexts()).map((x) => x.trim()), ["Cerrar aviso"]);
    assert.match(await botones.first().getAttribute("class"), /boton-primario/);
    await botones.first().click();
    await r.ventana.waitFor({ state: "detached" });
    assert.deepEqual(r.errores, []);
  });

  await t.test("la ventana abierta de un día para otro respalda sola, y «hoy» cambia", async () => {
    const r = await abrir({ reloj: "2026-11-24T09:00:00-06:00", ruta: "#inicio" });
    const { page } = r;
    await page.locator(".saludo").waitFor();
    assert.match(await page.locator(".saludo").innerText(), /martes 24/);
    const deDia = (dia) => r.descargas.filter((n) => n.includes(`_${dia}_`)).length;
    // El reloj sigue avanzando mientras se espera: con la máquina ocupada, el temporizador puede ponerse tarde.
    const esperar = async (dia) => { for (let i = 0; i < 60 && !deDia(dia); i++) { await page.waitForTimeout(100); await page.clock.runFor("00:00:05"); } };
    // Sin carpeta: a los 2 min, a Descargas (como al abrir).
    await page.clock.runFor("00:03:00");
    await esperar("2026-11-24");
    assert.equal(deDia("2026-11-24"), 1);
    // Como al despertar la computadora: cada temporizador vencido corre a lo más una vez.
    await page.clock.fastForward("23:30:00");
    await page.waitForFunction(() => /miércoles 25/.test(document.querySelector(".saludo").innerText));
    await page.clock.runFor("00:01:00");
    await page.waitForTimeout(300);
    await page.clock.runFor("00:03:00");
    await esperar("2026-11-25");
    assert.equal(deDia("2026-11-25"), 1);
    await page.clock.runFor("02:00:00");
    await page.waitForTimeout(300);
    assert.equal(r.descargas.length, 2, "uno al día");
    const copias = await page.evaluate(async (bd) => {
      const db = await new Promise((resolve) => { const q = indexedDB.open(bd); q.onsuccess = () => resolve(q.result); });
      const todas = await new Promise((resolve) => { const q = db.transaction("instantaneas").objectStore("instantaneas").getAll(); q.onsuccess = () => resolve(q.result); });
      db.close();
      return todas.map((c) => `${c.motivo} ${c.fecha_hora.slice(0, 10)}`);
    }, fixture.bd);
    assert.deepEqual(copias, ["inicio del día 2026-11-24", "inicio del día 2026-11-25"]);
    assert.deepEqual(r.errores, []);
  });

  if (CAPTURAS)
    await t.test("capturas", async () => {
      await mkdir(CAPTURAS, { recursive: true });
      for (const colorScheme of ["light", "dark"])
        for (const width of [1440, 820]) {
          const r = await abrir({ viewport: { width, height: 900 }, colorScheme });
          await r.pulsar("ocupado");
          await r.ventana.waitFor();
          await r.page.waitForTimeout(500);
          await r.page.screenshot({ path: join(CAPTURAS, `no-guardado-${colorScheme === "light" ? "claro" : "oscuro"}-${width}.png`) });
          await r.page.keyboard.press("Escape");
          await r.page.waitForTimeout(500);
          await r.page.screenshot({ path: join(CAPTURAS, `reporte-${colorScheme === "light" ? "claro" : "oscuro"}-${width}.png`) });
        }
    });
});
