// Ronda 46 en Chromium: «1,250» se guardaba como 1.25 mientras se escribía. En los campos de cantidad se ve lo tecleado:
// «1,5» vale 1.5; «1,250» se queda igual, no pasa, y «Sin coma: 1250» lo pone y regresa el foco. Enter y Tab van a donde
// iban. Con CAPTURAS=<carpeta> guarda cada campo a 1440 y 820 px.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { Indices } from "../src/nucleo/estado.js";
import { iniciarConteo, nuevoSobrante } from "../src/servicios/conteos.js";
import { conRenglonExistente, lineaEntradaVacia, nuevoBorradorEntrada } from "../src/servicios/entradas.js";
import { lineaDesdeExistencia, nuevoBorrador } from "../src/servicios/vales.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";
import { escenarioGruposAx } from "./ayudaGruposAx.js";

const USUARIO = "ALMACENISTA UNO";
const CAPTURAS = process.env.CAPTURAS || null;

test("cantidades con coma en Chromium", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "comas-"));
  await Promise.all([mkdir(join(carpeta, "cache")), mkdir(join(carpeta, "config"))]);
  if (CAPTURAS) await mkdir(CAPTURAS, { recursive: true });
  const server = createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" }); res.end(req.url === "/blank" ? "<html><body></body></html>" : html); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origen = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
    env: { ...process.env, XDG_CACHE_HOME: join(carpeta, "cache"), XDG_CONFIG_HOME: join(carpeta, "config") },
    args: ["--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad"],
  });
  t.after(async () => { await browser.close(); await new Promise((resolve) => server.close(resolve)); await rm(carpeta, { recursive: true, force: true }); });

  // Un vale y una entrada en el paso 2 con dos partidas, un conteo en captura y un reporte de AX en otra unidad.
  const almacen = new Almacen(new BackendMemoria()); await almacen.iniciar();
  const { estado, dos } = escenarioGruposAx(cargaSintetica().estado, { segundaDimension: "MODELO SINTETICO", segundaUm: "CJA", lineas: (l) => [l("150VA", "26"), l("100VA", "4")] });
  estado.config.usuario_en_turno = USUARIO;
  const indices = new Indices(estado);
  const [uno, otro] = estado.existencias.filter((e) => e.activo !== false && indices.variante(e.variante_id).codigo === 701);
  const vale = nuevoBorrador(estado, { usuario: USUARIO, plantillaId: estado.plantillas_area.find((p) => p.nombre === "MECANICO").id });
  Object.assign(vale, { recibio_nombre: "PERSONA SINTETICA", recibio_puesto: "MECANICO", paso: 2 });
  vale.lineas = [uno, otro].map((e, i) => ({ ...lineaDesdeExistencia(estado, e.id), cantidad: "", uid: `s${i + 1}` }));
  const entrada = nuevoBorradorEntrada(estado, { usuario: USUARIO });
  Object.assign(entrada, { folio_externo: "B-1", origen: "BASE PRUEBA", entrego_nombre: "CHOFER UNO", entrego_puesto: "CHOFER", paso: 2 });
  entrada.lineas = [uno, otro].map((e, i) => ({ ...conRenglonExistente(estado, lineaEntradaVacia(), e.id, indices), cantidad: "", uid: `e${i + 1}` }));
  estado.conteo_en_curso = { ...iniciarConteo(estado, { ubicaciones: [uno.ubicacion_id] }) };
  estado.conteo_en_curso.nuevos = [{ ...nuevoSobrante(uno.ubicacion_id), uid: "n1", codigo: 701, descripcion: "BALEROS", dimension: "NUEVA", um: "PZA" }];
  await almacen.cargarPrimeraVez(estado, [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  const fixture = { estado: structuredClone(almacen.estado), archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errores = [];
  const externas = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  page.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(origen)) externas.push(r.url()); });
  page.on("dialog", (d) => d.accept());
  await page.goto(origen + "/blank");
  await page.evaluate(async (f) => {
    const db = await new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
      q.onupgradeneeded = () => { for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined); };
      q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error);
    });
    await new Promise((resolve, reject) => { const tx = db.transaction(["estado", "archivos"], "readwrite");
      tx.objectStore("estado").put(f.estado, "actual"); for (const a of f.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    }); db.close();
  }, fixture);

  const guardado = async (condicion, que) => {
    for (let i = 0; i < 120; i++) {
      const e = await page.evaluate(() => new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
        q.onsuccess = () => { const db = q.result, r = db.transaction("estado").objectStore("estado").get("actual");
          r.onsuccess = () => { resolve(r.result); db.close(); }; r.onerror = () => reject(r.error); }; }));
      if (condicion(e)) return e;
      await page.waitForTimeout(50);
    }
    return assert.fail(`No se guardó: ${que}`);
  };
  const enfocado = (id) => page.waitForFunction((x) => document.activeElement?.id === x, id);
  const caja = (l) => l.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, ancho: r.width, alto: r.height }; });
  /** Dos fotos del campo con el botón a la vista. */
  const capturar = async (nombre, campo) => {
    if (!CAPTURAS) return;
    for (const width of [1440, 820]) {
      await page.setViewportSize({ width, height: 900 });
      await campo.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(CAPTURAS, `${nombre}-${width}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  /** Lo común: letra por letra, «1,5» y «1,250», y el botón. */
  const revisar = async (nombre, campo) => {
    await campo.fill("");
    let escrito = "";
    for (const letra of "1,5") {
      await campo.pressSequentially(letra);
      escrito += letra;
      assert.equal(await campo.inputValue(), escrito, `${nombre}: se ve lo tecleado`);
    }
    const boton = page.getByRole("button", { name: /^Sin coma: / });
    assert.equal(await boton.count(), 0);
    assert.equal(await campo.getAttribute("aria-invalid"), null);
    await campo.fill("");
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))); // la ventana ya abrió
    const antes = await caja(campo);
    escrito = "";
    for (const letra of "1,250") {
      await campo.pressSequentially(letra);
      escrito += letra;
      assert.equal(await campo.inputValue(), escrito, `${nombre}: se ve lo tecleado`);
    }
    await boton.waitFor();
    assert.equal(await boton.innerText(), "Sin coma: 1250");
    assert.equal(await campo.getAttribute("aria-invalid"), "true");
    assert.equal(await campo.getAttribute("aria-describedby"), await boton.getAttribute("id"));
    assert.equal(await boton.evaluate((el) => Boolean(el.closest('[aria-live="polite"]'))), true);
    // El aviso va debajo: no tapa el campo ni lo cambia de tamaño.
    const [despues, b] = [await caja(campo), await caja(boton)];
    assert.ok(Math.abs(despues.ancho - antes.ancho) < 1 && Math.abs(despues.x - antes.x) < 1, `${nombre}: el campo no se mueve de lado (${JSON.stringify([antes, despues])})`);
    assert.ok(b.y >= despues.y + despues.alto - 1, `${nombre}: el aviso no tapa el campo`);
    assert.equal(await boton.evaluate((el) => el.scrollWidth <= el.clientWidth), true, `${nombre}: el aviso cabe en su botón`);
    await capturar(nombre, campo);
    return boton;
  };
  const usar = async (campo, boton) => {
    await boton.click();
    assert.equal(await campo.inputValue(), "1250");
    assert.equal(await campo.evaluate((el) => el === document.activeElement), true);
    assert.equal(await boton.count(), 0);
    assert.equal(await campo.getAttribute("aria-invalid"), null);
  };

  await t.test("vale de salida: no pasa con coma; el botón la quita; Tab y Enter siguen igual", async () => {
    await page.goto(`${origen}/#vales`);
    const campo = page.locator("#cant-s1");
    await campo.waitFor();
    const boton = await revisar("vale", campo);
    await guardado((e) => e.borradores[0].lineas[0].cantidad === "1,250", "«1,250» tal cual en el borrador");
    assert.equal(await page.locator('[data-partida="s1"].falta-cantidad').count(), 1);
    // Con el aviso a la vista, Tab va primero a su botón; sin él, a la cantidad que sigue.
    await campo.press("Tab");
    await enfocado("cant-s1-sin-coma");
    await page.keyboard.press("Shift+Tab");
    await enfocado("cant-s1");
    await campo.press("Enter");
    await enfocado("buscar-material");
    // El paso 3 no deja emitir y dice cómo escribirla.
    await page.getByRole("button", { name: /^Revisar y emitir/ }).click();
    await page.getByText("Escribe la cantidad sin coma: 1250.").waitFor();
    await page.locator(".pendiente-linea").filter({ hasText: "sin coma" }).getByRole("button").click();
    await enfocado("cant-s1");
    assert.equal(await campo.inputValue(), "1,250");
    await usar(campo, boton);
    await campo.fill("1");
    await campo.press("Tab");
    await enfocado("cant-s2");
    await campo.fill("");
    await campo.pressSequentially("1,5");
    await campo.press("Tab");
    await enfocado("just-s1").catch(() => enfocado("cant-s2"));
    assert.equal(await campo.inputValue(), "1,5");
    await guardado((e) => e.borradores[0].lineas[0].cantidad === "1.5", "«1,5» = 1.5");
  });

  await t.test("Deshacer y lo que cambia por otra vía se ve en el campo", async () => {
    await page.getByRole("button", { name: "Quitar la partida 1", exact: true }).click();
    await page.getByRole("button", { name: /Deshacer/ }).click();
    assert.equal(await page.locator("#cant-s1").inputValue(), "1.5");
    await page.reload();
    await page.locator("#cant-s1").waitFor();
    assert.equal(await page.locator("#cant-s1").inputValue(), "1.5");
  });

  await t.test("vale de entrada: mismo campo; Enter va a la cantidad que sigue", async () => {
    await page.goto(`${origen}/#entradas`);
    const campo = page.locator("#cant-e1");
    await campo.waitFor();
    const boton = await revisar("entrada", campo);
    await guardado((e) => e.borradores_entrada[0].lineas[0].cantidad === "1,250", "«1,250» tal cual en la entrada");
    await usar(campo, boton);
    await campo.press("Enter");
    await enfocado("cant-e2");
    await guardado((e) => e.borradores_entrada[0].lineas[0].cantidad === "1250", "1250 en la entrada");
  });

  await t.test("conteo: lo contado y lo encontrado; no se puede aplicar con coma", async () => {
    await page.goto(`${origen}/#conteo`);
    const campo = page.locator(`#cnt-${uno.id}`);
    await campo.waitFor();
    const boton = await revisar("conteo", campo);
    await page.getByRole("button", { name: "Revisar y aplicar conteo", exact: true }).click();
    await page.getByText("Lo contado: escribe la cantidad sin coma: 1250.", { exact: true }).waitFor();
    assert.equal(await page.getByRole("dialog").count(), 0);
    await usar(campo, boton);
    const siguiente = await page.locator('input[id^="cnt-"]').evaluateAll((l, id) => l[l.findIndex((x) => x.id === id) + 1]?.id, `cnt-${uno.id}`);
    await campo.press("Enter");
    await enfocado(siguiente);
    const encontrada = page.getByLabel("Cantidad contada", { exact: true });
    await usar(encontrada, await revisar("conteo-encontrada", encontrada));
    await guardado((e) => e.conteo_en_curso.capturas[uno.id] === "1250" && e.conteo_en_curso.nuevos[0].cantidad === "1250", "1250 en el conteo");
  });

  await t.test("Mover en Inventario", async () => {
    await page.goto(`${origen}/#inventario`);
    await page.locator("tbody tr").filter({ hasText: "701" }).first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Mover a otro contenedor…" }).click();
    const campo = page.getByRole("dialog").getByRole("textbox", { name: "Cantidad", exact: true });
    const boton = await revisar("mover", campo);
    await usar(campo, boton);
    await page.keyboard.press("Escape");
  });

  await t.test("equivalencia de unidades en la conciliación", async () => {
    await page.goto(`${origen}/#conciliacion`);
    await page.getByRole("button", { name: "Justificar", exact: true }).click();
    await page.locator(".item-justificar").filter({ hasText: "8426" }).getByRole("button", { name: "Elegir del inventario…", exact: true }).click();
    const modal = page.getByRole("dialog", { name: "Elegir partidas del inventario", exact: true });
    await modal.getByRole("checkbox", { name: "Corregir la unidad del inventario a la de AX", exact: true }).check();
    await modal.getByRole("checkbox", { name: /Incluir MODELO SINTETICO/ }).check();
    const campo = modal.getByRole("textbox", { name: /Equivalencia destino MODELO SINTETICO/ });
    const boton = await revisar("equivalencia", campo);
    assert.equal(await modal.getByRole("button", { name: "Revisar vínculo", exact: true }).isDisabled(), true);
    await usar(campo, boton);
    assert.equal(await modal.getByRole("button", { name: "Revisar vínculo", exact: true }).isDisabled(), false);
    assert.ok(dos.e.id);
  });

  assert.deepEqual(errores, []);
  assert.deepEqual(externas, []);
});
