// Ronda 46 en Chromium: capturar en «Sin capturar» sin que la fila se vaya, mover material con un conteo abierto y
// resolver lo encontrado que ya estaba. CAPTURAS=<carpeta> guarda imágenes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { Indices } from "../src/nucleo/estado.js";
import { calcularSaldos } from "../src/nucleo/existencias.js";
import { guardarConteoEnCurso, iniciarConteo, nuevoSobrante } from "../src/servicios/conteos.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";

test("con un conteo abierto, en Chromium", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "conteo-abierto-"));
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

  /** Abre Conteo físico con un conteo total abierto y lo que `preparar` le ponga. */
  async function abrir(preparar = () => ({})) {
    const { estado } = cargaSintetica(); estado.config.usuario_en_turno = USUARIO;
    const indices = new Indices(estado);
    const lugar = (nombre) => estado.ubicaciones.find((u) => u.hoja_excel.trim() === nombre).id;
    const balero = (nombre) => estado.existencias.find((e) => e.ubicacion_id === lugar(nombre) && indices.variante(e.variante_id).dimension === "6309-2Z/C3").id;
    const ids = { c1: lugar("CONTENEDOR #1 INVENTARIABLE"), c2: lugar("CONTENEDOR #2 INVENTARIABLE") };
    ids.desde = balero("CONTENEDOR #1 INVENTARIABLE"); ids.hacia = balero("CONTENEDOR #2 INVENTARIABLE");
    iniciarConteo(estado, { usuario: USUARIO });
    guardarConteoEnCurso(estado, { ...estado.conteo_en_curso, ...preparar(ids) });
    const almacen = new Almacen(new BackendMemoria()); await almacen.iniciar();
    await almacen.cargarPrimeraVez(estado, [
      { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
      { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
    ]);
    const archivos = [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] }));
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errores = [], externas = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    page.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(origen)) externas.push(r.url()); });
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
    }, { estado: almacen.estado, archivos });
    const leer = () => page.evaluate(() => new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
      q.onsuccess = () => { const db = q.result, r = db.transaction("estado").objectStore("estado").get("actual");
        r.onsuccess = () => { resolve(r.result); db.close(); }; r.onerror = () => reject(r.error); };
    }));
    const esperar = async (condicion) => { for (let i = 0; i < 120; i++) { const e = await leer(); if (condicion(e)) return e; await new Promise((r) => setTimeout(r, 25)); } return assert.fail("No se guardó el cambio"); };
    const ir = (seccion) => page.locator(`.navegacion a[href="#${seccion}"]`).click();
    const foto = (nombre) => (process.env.CAPTURAS ? page.screenshot({ path: join(process.env.CAPTURAS, `${nombre}.png`) }) : null);
    const enfocado = (id) => page.waitForFunction((x) => document.activeElement?.id === x, id);
    const vista = async (nombre) => { await page.getByRole("combobox", { name: "Vista", exact: true }).or(page.getByRole("button", { name: "Vista" })).first().click(); await page.getByRole("option", { name: nombre }).click(); };
    const aplicar = async () => {
      await page.getByRole("button", { name: "Revisar y aplicar conteo", exact: true }).click();
      await page.getByRole("button", { name: "Confirmar conteo", exact: true }).click();
      return esperar((e) => e.conteo_en_curso === null);
    };
    const terminar = async () => { assert.deepEqual(errores, []); assert.deepEqual(externas, []); await context.close(); };
    await page.goto(origen + "/#conteo");
    await page.locator(`#cnt-${ids.desde}`).waitFor();
    return { page, ids, leer, esperar, ir, foto, enfocado, vista, aplicar, terminar };
  }
  const total = (estado, id) => calcularSaldos(estado, [id]).get(id).total.toFixed();

  await t.test("en «Sin capturar» la fila se queda mientras se escribe y Enter pasa a la siguiente", async () => {
    const { page, ids, esperar, foto, enfocado, vista, terminar } = await abrir(({ hacia }) => ({ capturas: { [hacia]: "3" } }));
    const filas = page.locator(".tabla-conteo tbody tr"), conteo = page.locator(".filtros .conteo");
    const todas = await filas.count();
    await vista("Sin capturar");
    assert.equal(await conteo.innerText(), `${todas - 1} de ${todas}`);
    assert.equal(await page.locator(`#cnt-${ids.hacia}`).count(), 0);
    const [primera, segunda] = await page.locator(".tabla-conteo input").evaluateAll((l) => l.slice(0, 2).map((x) => x.id));
    await page.locator(`#${primera}`).click();
    await page.keyboard.type("12", { delay: 30 });
    assert.equal(await page.locator(`#${primera}`).inputValue(), "12");
    assert.equal(await page.evaluate(() => document.activeElement.id), primera);
    await foto("sin-capturar");
    await page.keyboard.press("Enter");
    await enfocado(segunda);
    assert.deepEqual([await filas.count(), await conteo.innerText()], [todas - 1, `${todas - 1} de ${todas}`], "el contador dice lo que se ve");
    await esperar((e) => e.conteo_en_curso.capturas[primera.slice(4)] === "12");
    // Otra vista la vuelve a elegir: la capturada está en «Con diferencia» y ya no en «Sin capturar».
    await vista("Con diferencia");
    assert.deepEqual([await filas.count(), await conteo.innerText()], [1, `1 de ${todas}`]);
    await page.locator(`#${primera}`).fill("");
    await page.locator(`#${primera}`).pressSequentially("7", { delay: 30 }); // ya no difiere, pero sigue ahí
    assert.equal(await page.locator(`#${primera}`).inputValue(), "7");
    await vista("Sin capturar");
    assert.deepEqual([await page.locator(`#${primera}`).count(), await conteo.innerText()], [0, `${todas - 2} de ${todas}`]);
    await terminar();
  });

  const ANTES = "Antes de moverlo", MOVIDO = "Ya movido", quedan = ["5", "5"];
  for (const [nombre, capturas, respuestas] of [["antes", ["7", "3"], [ANTES, ANTES]], ["movido", ["5", "5"], [MOVIDO, MOVIDO]], ["uno-y-uno", ["7", "5"], [ANTES, MOVIDO]]]) {
    await t.test(`mover con las dos partidas contadas (${respuestas.join(" / ")}) y aplicar`, async () => {
      const { page, ids, leer, esperar, ir, foto, aplicar, terminar } = await abrir();
      // Se captura en la pantalla y se cambia de sección enseguida: lo último escrito también cuenta.
      await page.locator(`#cnt-${ids.desde}`).pressSequentially(capturas[0]);
      await page.locator(`#cnt-${ids.hacia}`).pressSequentially(capturas[1]);
      await ir("inventario");
      const fila = page.locator(".tabla tbody tr").filter({ hasText: "6309-2Z/C3" }).first();
      await fila.click({ button: "right" });
      await page.getByRole("menuitem", { name: "Mover a otro contenedor…" }).click();
      const ventana = page.getByRole("dialog", { name: "Mover a otro contenedor" });
      const mover = ventana.getByRole("button", { name: "Mover", exact: true });
      const pregunta = (i) => ventana.getByRole("radiogroup", { name: `Contaste ${capturas[i]} en #${i + 1} Inv.` });
      assert.deepEqual([await pregunta(0).getByRole("radio").count(), await ventana.getByRole("radiogroup").count()], [2, 1], "el origen ya está contado: se pregunta desde el principio");
      assert.deepEqual(await pregunta(0).getByRole("radio").evaluateAll((l) => l.map((x) => x.getAttribute("aria-checked"))), ["false", "false"]);
      await ventana.getByLabel("Cantidad").fill("2");
      await ventana.getByLabel("A qué contenedor").last().click();
      await page.getByRole("option", { name: /CONTENEDOR #2 INVENTARIABLE/ }).click();
      assert.equal(await mover.isDisabled(), true, "sin contestar no se mueve");
      await pregunta(0).getByRole("radio", { name: respuestas[0] }).click();
      assert.equal(await mover.isDisabled(), true, "falta decir cuándo se contó el otro contenedor");
      await foto(`mover-${nombre}`);
      await pregunta(1).getByRole("radio", { name: respuestas[1] }).click();
      await mover.click();
      await ventana.waitFor({ state: "detached" });
      const movido = await esperar((e) => e.reacomodos.length === 1);
      assert.deepEqual([movido.conteo_en_curso.capturas[ids.desde], movido.conteo_en_curso.capturas[ids.hacia]], quedan);
      await ir("conteo");
      assert.deepEqual([await page.locator(`#cnt-${ids.desde}`).inputValue(), await page.locator(`#cnt-${ids.hacia}`).inputValue()], quedan, "el conteo toma lo corregido");
      await page.waitForTimeout(800); // más que la espera para guardar: nada lo vuelve a pisar
      assert.deepEqual((await leer()).conteo_en_curso.capturas, movido.conteo_en_curso.capturas);
      const final = await aplicar();
      assert.deepEqual([total(final, ids.desde), total(final, ids.hacia)], quedan);
      await terminar();
    });
  }

  await t.test("mover a donde ya se anotó como encontrado: se pregunta, queda contado en su partida y el foco vuelve a la cantidad si no se puede", async () => {
    const { page, leer, esperar, ir, enfocado, foto, aplicar, terminar } = await abrir(({ c1 }) => ({ nuevos: [{ ...nuevoSobrante(c1 + 1), uid: "a", codigo: 701, descripcion: "BALEROS", dimension: "6309-2Z/C3", um: "PZA", cantidad: "4" }] }));
    const { ubicaciones, conteo_en_curso: abierto } = await leer();
    const donde = ubicaciones.find((u) => u.id === abierto.nuevos[0].ubicacion_id);
    const corto = `#${donde.contenedor} ${donde.clase === "INV" ? "Inv." : "Cons."}`;
    await ir("inventario");
    await page.locator(".tabla tbody tr").filter({ hasText: "6309-2Z/C3" }).first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Mover a otro contenedor…" }).click();
    const ventana = page.getByRole("dialog", { name: "Mover a otro contenedor" });
    const mover = ventana.getByRole("button", { name: "Mover", exact: true });
    await ventana.getByLabel("A qué contenedor").last().click();
    await page.getByRole("option", { name: donde.hoja_excel.trim() }).click();
    await ventana.getByRole("radiogroup", { name: `Contaste 4 en ${corto}` }).getByRole("radio", { name: ANTES }).click();
    await ventana.getByLabel("Cantidad").fill("999");
    await mover.click();
    await ventana.getByText(/no se puede mover 999/).waitFor();
    await enfocado("mover-cantidad");
    await ventana.getByLabel("Cantidad").fill("3");
    await foto("mover-encontrado");
    await mover.click();
    await ventana.waitFor({ state: "detached" });
    const movido = await esperar((e) => e.reacomodos.length === 1);
    const nueva = movido.reacomodos[0].hacia_existencia_id;
    assert.deepEqual([movido.conteo_en_curso.nuevos, movido.conteo_en_curso.capturas], [[], { [nueva]: "7" }]);
    await ir("conteo");
    assert.equal(await page.locator(`#cnt-${nueva}`).inputValue(), "7");
    assert.equal(total(await aplicar(), nueva), "7");
    await terminar();
  });

  await t.test("con una partida que el conteo va a quitar: no se mueve y lo encontrado la recupera", async () => {
    const { page, ids, ir, esperar, enfocado, foto, terminar } = await abrir(({ c1, desde }) => ({
      correcciones: [{ existencia_id: desde, quitar: true }],
      nuevos: [{ ...nuevoSobrante(c1), uid: "a", codigo: 701, descripcion: "BALEROS", dimension: "6309-2Z/C3", um: "PZA", cantidad: "2" }],
    }));
    await ir("inventario");
    await page.locator(".tabla tbody tr").filter({ hasText: "6309-2Z/C3" }).first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Mover a otro contenedor…" }).click();
    const ventana = page.getByRole("dialog", { name: "Mover a otro contenedor" });
    await ventana.getByText("En el conteo abierto vas a quitar esa partida.", { exact: true }).waitFor();
    assert.equal(await ventana.getByRole("radiogroup").count(), 0);
    await ventana.getByLabel("A qué contenedor").last().click();
    await page.getByRole("option", { name: /CONTENEDOR #2 INVENTARIABLE/ }).click();
    assert.equal(await ventana.getByRole("button", { name: "Mover", exact: true }).isDisabled(), true);
    await ventana.getByRole("button", { name: "Cancelar" }).click();
    await ir("conteo");
    await page.setViewportSize({ width: 820, height: 1000 });
    const boton = page.getByRole("button", { name: "No quitarla y contar 2", exact: true });
    await boton.scrollIntoViewIfNeeded();
    await foto("encontrado-820");
    await boton.click();
    await enfocado(`cnt-${ids.desde}`);
    const e = await esperar((x) => x.conteo_en_curso.nuevos.length === 0);
    assert.deepEqual([e.conteo_en_curso.correcciones, e.conteo_en_curso.capturas], [[], { [ids.desde]: "2" }]);
    await terminar();
  });

  await t.test("lo encontrado que ya estaba: contarlo en su partida, sumarlo a lo contado o a la otra encontrada", async () => {
    const nuevo = (ubicacion, uid, datos) => ({ ...nuevoSobrante(ubicacion), uid, codigo: 701, descripcion: "BALEROS", dimension: "6309-2Z/C3", um: "PZA", cantidad: "2", ...datos });
    const { page, ids, leer, esperar, foto, enfocado, vista, aplicar, terminar } = await abrir(({ c1, c2, desde }) => ({
      capturas: { [desde]: "20" },
      nuevos: [nuevo(c1, "a", {}), nuevo(c2, "b", { cantidad: "" }), nuevo(c1, "c", { dimension: "6400" }), nuevo(c1, "d", { dimension: "6400", cantidad: "3" })],
    }));
    const boton = (nombre) => page.getByRole("button", { name: nombre, exact: true });
    assert.equal(await page.getByText("Ya está en el inventario de ese contenedor.", { exact: true }).locator("visible=true").count() >= 1, true);
    // La cantidad que se escribe se ve en el botón; sin cantidad aún no se avisa.
    assert.equal(await page.locator(".aviso-repetida").count(), 2);
    await page.locator("#enc-b").pressSequentially("12", { delay: 30 });
    await boton("Contar 12 en su partida").waitFor();
    await page.locator(".aviso-repetida").first().scrollIntoViewIfNeeded();
    await foto("encontrados");
    // Así no se aplica.
    await boton("Revisar y aplicar conteo").click();
    await page.getByText("Falta completar").waitFor();
    assert.equal(await page.getByRole("dialog").count(), 0);
    await boton("Sumar a lo contado: 22").click();
    await enfocado(`cnt-${ids.desde}`);
    assert.equal(await page.locator(`#cnt-${ids.desde}`).inputValue(), "22");
    await boton("Sumar a la otra: 5").click();
    await enfocado("enc-d");
    assert.equal(await page.locator("#enc-d").inputValue(), "5");
    // Con su partida fuera de la vista: el foco queda en Añadir partida y se avisa cuánto quedó.
    await vista("Con diferencia");
    await boton("Contar 12 en su partida").click();
    await enfocado("anadir-encontrada");
    await page.getByText(/701 6309-2Z\/C3 quedó con 12 PZA/).waitFor();
    assert.equal(await page.locator(".aviso-repetida").count(), 0);
    assert.equal(await page.getByText("Falta completar").count(), 0);
    const guardado = await esperar((e) => e.conteo_en_curso.nuevos.length === 1);
    assert.deepEqual(guardado.conteo_en_curso.capturas, { [ids.desde]: "22", [ids.hacia]: "12" });
    const antes = (await leer()).existencias.length;
    const final = await aplicar();
    assert.equal(final.existencias.length, antes + 1, "solo la que no estaba");
    assert.deepEqual([total(final, ids.desde), total(final, ids.hacia), total(final, final.conteos.at(-1).nuevos[0])], ["22", "12", "5"]);
    await terminar();
  });
});
