// Editar una partida del vale de entrada (paso 2), en Chromium: «Listo» y «Cancelar · Esc» van en la cabeza del panel,
// que no se va al desplazar una lista larga de claves (también en ventana angosta, donde se desplaza la página), y al
// corregir el código la partida toma la descripción del código nuevo (Copilot había recorrido los códigos).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { Indices } from "../src/nucleo/estado.js";
import { conRenglonExistente, lineaEntradaVacia, nuevoBorradorEntrada } from "../src/servicios/entradas.js";
import { crearRenglon } from "../src/servicios/inventario.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

test("editar una partida de entrada: botones arriba y la descripción del código nuevo", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "editar-partida-entrada-"));
  await Promise.all([mkdir(join(carpeta, "cache")), mkdir(join(carpeta, "config"))]);
  const server = createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" }); res.end(req.url === "/blank" ? "<html><body></body></html>" : html); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origen = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
    env: { ...process.env, XDG_CACHE_HOME: join(carpeta, "cache"), XDG_CONFIG_HOME: join(carpeta, "config") },
    args: ["--disable-dev-shm-usage", "--disable-crash-reporter", "--disable-breakpad"],
  });
  t.after(async () => { await browser.close(); await new Promise((resolve) => server.close(resolve)); await rm(carpeta, { recursive: true, force: true }); });

  // El 701 (BALEROS) con muchas claves, como un código real; el borrador trae lo que dejó Copilot: un 706 (SELLOS) que en
  // realidad son tornillos y un 701 que se quedó con la descripción de otro código (lo que pasaba antes al corregirlo).
  const almacen = new Almacen(new BackendMemoria()); await almacen.iniciar();
  const { estado } = cargaSintetica(); estado.config.usuario_en_turno = "ALMACENISTA UNO";
  const indices = new Indices(estado);
  const de = (codigo, dimension) => estado.existencias.find((e) => { const v = indices.variante(e.variante_id); return v.codigo === codigo && (dimension === undefined || v.dimension === dimension); });
  const ubicacion = de(701, "6205-2Z").ubicacion_id;
  for (let i = 1; i <= 14; i++) {
    const v = indices.obtenerOCrearVariante(701, `SINT-${String(i).padStart(2, "0")}`, "", "PZA");
    crearRenglon(estado, indices, { varianteId: v.id, ubicacionId: ubicacion, cantidad: "1", origen: "PRUEBA" });
  }
  const b = nuevoBorradorEntrada(estado, { usuario: "ALMACENISTA UNO", fecha: "2026-10-02" });
  Object.assign(b, { folio_externo: "B-901", origen: "BASE PRUEBA", entrego_nombre: "CHOFER UNO", paso: 2 });
  b.lineas = [
    { ...conRenglonExistente(estado, lineaEntradaVacia(), de(706).id, indices), cantidad: "4", lote: "J. PEREZ", oc: "OC-71" },
    { ...conRenglonExistente(estado, lineaEntradaVacia(), de(701, "6205-2Z").id, indices), descripcion: "SELLOS", cantidad: "2", lote: "J. PEREZ", oc: "OC-72" },
  ];
  await almacen.cargarPrimeraVez(estado, [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  const fixture = { estado: structuredClone(almacen.estado), archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errores = [], externas = [];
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
  const leer = () => page.evaluate(() => new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
    q.onsuccess = () => { const db = q.result, r = db.transaction("estado").objectStore("estado").get("actual");
      r.onsuccess = () => { resolve(r.result); db.close(); }; r.onerror = () => reject(r.error);
    };
  }));
  const esperar = async (condicion, mensaje) => {
    for (let i = 0; i < 100; i++) { const e = await leer(); if (condicion(e)) return e; await new Promise((r) => setTimeout(r, 25)); }
    assert.fail(mensaje);
  };
  const lineas = (e) => e.borradores_entrada[0].lineas;
  const codigoDe = (n) => page.locator(".tarjeta-entrada").nth(n - 1).locator(".codigo-entrada").innerText();
  const editar = async (n) => {
    await page.getByRole("button", { name: `Editar la partida ${n}`, exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.id === "editar-dimension");
    return page.getByRole("region", { name: new RegExp(`^Editando la partida ${n}`) });
  };
  // ¿Se ve el botón? Dentro de lo visible del panel y sin nada encima.
  const aLaVista = (boton) => boton.evaluate((el) => {
    const panel = el.closest(".panel-editar-entrada").getBoundingClientRect(), r = el.getBoundingClientRect();
    const arriba = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.top >= panel.top && r.bottom <= panel.bottom && r.top >= 0 && r.bottom <= innerHeight && el.contains(arriba);
  });

  // Con CAPTURAS=<carpeta>, guarda cómo se ve (para revisarlo a ojo; la carpeta no se sube).
  const capturas = process.env.CAPTURAS || null;
  if (capturas) await mkdir(capturas, { recursive: true });
  const capturar = async (nombre) => { if (capturas) await page.screenshot({ path: join(capturas, `${nombre}.png`) }); };

  await page.goto(origen + "/#entradas");
  await page.locator(".tarjeta-entrada").first().waitFor();

  await t.test("«Listo» y «Cancelar · Esc» arriba: a la vista aunque se baje hasta la última clave", async () => {
    const panel = await editar(2);
    const cabeza = panel.locator(".panel-editar-cabeza");
    const listo = cabeza.getByRole("button", { name: "Listo", exact: true });
    const cancelar = cabeza.getByRole("button", { name: "Cancelar · Esc", exact: true });
    assert.equal(await panel.getByRole("button", { name: "Listo", exact: true }).count(), 1, "un solo «Listo», el de arriba");
    assert.equal(await panel.locator(".claves-lista li").count(), 17);
    const medidas = await panel.evaluate((el) => ({ alto: el.clientHeight, total: el.scrollHeight }));
    assert.ok(medidas.total > medidas.alto + 200, "la lista de claves es más larga que el panel");
    await capturar("editar-arriba-1440");
    await panel.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await panel.getByText("SINT-14").waitFor();
    await capturar("editar-abajo-1440");
    if (capturas) {
      // Como la ventana del almacén (menú de íconos): el panel más angosto.
      await page.setViewportSize({ width: 1147, height: 1032 });
      await panel.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await capturar("editar-abajo-1147");
      await page.setViewportSize({ width: 1440, height: 900 });
      await panel.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    }
    // La cabeza queda pegada a la orilla del panel (sin dejar ver lo que pasa por detrás).
    const orilla = await panel.evaluate((el) => el.querySelector(".panel-editar-cabeza").getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop);
    assert.ok(Math.abs(orilla) <= 1, `la cabeza quedó a ${orilla} px de la orilla del panel`);
    assert.equal(await aLaVista(listo), true, "«Listo» se ve con el panel hasta abajo");
    assert.equal(await aLaVista(cancelar), true, "«Cancelar · Esc» se ve con el panel hasta abajo");
    // «No lleva existencia» va antes de la lista de claves.
    assert.equal(await panel.evaluate((el) => {
      const casilla = el.querySelector(".casilla"), claves = el.querySelector(".claves-codigo");
      return Boolean(casilla.compareDocumentPosition(claves) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), true);
    // La partida que traía la descripción de otro código: con solo «Listo» toma la de su código.
    assert.equal(await codigoDe(2), "701 · SELLOS");
    await listo.click();
    await panel.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.querySelectorAll(".tarjeta-entrada .codigo-entrada")[1]?.textContent === "701 · BALEROS");
    await esperar((e) => lineas(e)[1].descripcion === "BALEROS", "No se guardó la descripción del 701");
  });

  await t.test("corregir el código: la tarjeta dice la descripción del código nuevo; Cancelar no cambia nada", async () => {
    assert.equal(await codigoDe(1), "706 · SELLOS");
    let panel = await editar(1);
    await panel.getByLabel("Código", { exact: true }).fill("703");
    await panel.locator(".claves-codigo-titulo", { hasText: "703 · TORNILLOS" }).waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    assert.equal(await codigoDe(1), "706 · SELLOS", "Cancelar · Esc deja la partida como estaba");
    panel = await editar(1);
    await panel.getByLabel("Código", { exact: true }).fill("703");
    await panel.locator(".claves-codigo-titulo", { hasText: "703 · TORNILLOS" }).waitFor();
    // El código nuevo para el catálogo no se ofrece con la descripción del anterior.
    assert.equal(await panel.locator("#editar-descripcion").count(), 0);
    await panel.locator(".panel-editar-cabeza").getByRole("button", { name: "Listo", exact: true }).click();
    await panel.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.querySelector(".tarjeta-entrada .codigo-entrada")?.textContent === "703 · TORNILLOS");
    const e = await esperar((x) => lineas(x)[0].codigo === 703, "No se guardó el código 703");
    assert.deepEqual([lineas(e)[0].descripcion, lineas(e)[0].cantidad, lineas(e)[0].lote, lineas(e)[0].oc], ["TORNILLOS", "4", "J. PEREZ", "OC-71"]);
    // Otra vez, ahora a otro código eligiendo una de sus claves («Usar esta»).
    panel = await editar(1);
    await panel.getByLabel("Código", { exact: true }).fill("701");
    await panel.getByRole("button", { name: /^Usar SINT-07 de / }).click();
    await page.keyboard.press("Enter");
    await panel.waitFor({ state: "detached" }).catch(async () => {
      await panel.locator(".panel-editar-cabeza").getByRole("button", { name: "Listo", exact: true }).click();
      await panel.waitFor({ state: "detached" });
    });
    await page.waitForFunction(() => document.querySelector(".tarjeta-entrada .codigo-entrada")?.textContent === "701 · BALEROS");
    assert.match(await page.locator(".tarjeta-entrada").first().locator(".clave-entrada").innerText(), /SINT-07/);
  });

  // Ronda 46: estos campos pasan lo escrito a mayúsculas; al corregir a media palabra el cursor se iba al final y las
  // letras quedaban en desorden («ABCDEF» con «xyz» en medio daba «ABXCDEFYZ»).
  await t.test("corregir a media palabra: el cursor se queda donde iba", async () => {
    const enMedio = async (campo, texto, posicion, tecleado) => {
      await campo.fill(texto);
      await campo.evaluate((el, i) => { el.focus(); el.setSelectionRange(i, i); }, posicion);
      await page.keyboard.type(tecleado, { delay: 15 });
      return { valor: await campo.inputValue(), cursor: await campo.evaluate((el) => el.selectionStart) };
    };
    const lote = page.locator(".tarjeta-entrada").nth(1).getByRole("combobox");
    const oc = page.getByLabel("O.C. de la partida 2", { exact: true });
    assert.deepEqual(await enMedio(lote, "J. PEREZ", 3, "lopez "), { valor: "J. LOPEZ PEREZ", cursor: 9 });
    assert.deepEqual(await enMedio(oc, "OC-72", 3, "a1-"), { valor: "OC-A1-72", cursor: 6 });
    const panel = await editar(2);
    assert.deepEqual(await enMedio(panel.locator("#editar-dimension"), "ABCDEF", 2, "xyz"), { valor: "ABXYZCDEF", cursor: 5 });
    assert.deepEqual(await enMedio(panel.locator("#editar-np"), "SKF 7", 4, "n "), { valor: "SKF N 7", cursor: 6 });
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    await esperar((e) => lineas(e)[1].lote === "J. LOPEZ PEREZ" && lineas(e)[1].oc === "OC-A1-72", "No se guardó lo corregido a media palabra");
  });

  await t.test("ventana angosta: la cabeza del panel se queda arriba al desplazar la página", async () => {
    await page.setViewportSize({ width: 820, height: 700 });
    const panel = await editar(2);
    const cabeza = panel.locator(".panel-editar-cabeza");
    const area = page.locator("main.contenido");
    // Se baja hasta la última clave: la página se desplaza (el panel ya no tiene alto propio).
    await panel.getByText("SINT-14").scrollIntoViewIfNeeded();
    const pos = await page.evaluate(() => {
      const main = document.querySelector("main.contenido"), cabeza = document.querySelector(".panel-editar-cabeza");
      const panel = document.querySelector(".panel-editar-entrada");
      return { desplazado: main.scrollTop, arribaMain: main.getBoundingClientRect().top, cabeza: cabeza.getBoundingClientRect().top, panel: panel.getBoundingClientRect().top };
    });
    await capturar("editar-abajo-820");
    assert.ok(pos.desplazado > 0, "la página se desplazó");
    assert.ok(pos.panel < pos.arribaMain, "el principio del panel ya pasó");
    assert.ok(Math.abs(pos.cabeza - pos.arribaMain) <= 1, `la cabeza se quedó arriba (${pos.cabeza} vs ${pos.arribaMain})`);
    assert.equal(await aLaVista(cabeza.getByRole("button", { name: "Listo", exact: true })), true);
    await area.evaluate((el) => { el.scrollTop = 0; });
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  assert.deepEqual(errores, []);
  assert.deepEqual(externas, []);
  await context.close();
});
