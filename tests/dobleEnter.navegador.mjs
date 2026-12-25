// Ronda 46 en Chromium: Enter dos veces en el buscador del paso 2 (salida y entrada) no repite la partida, lleva a su
// cantidad; la que repite otra lleva la pastilla «Repetida». En el mismo recorrido: una entrada con una sola etiqueta
// impresa queda a medias, y el folio de corte del conteo de auditoría que no existe se marca y no deja aplicar.
// Datos SINTÉTICOS. Con CAPTURAS=<carpeta> guarda las imágenes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { Indices } from "../src/nucleo/estado.js";
import { foliosActuales } from "../src/servicios/conteos.js";
import * as en from "../src/servicios/entradas.js";
import * as et from "../src/servicios/etiquetas.js";
import { nuevoBorrador } from "../src/servicios/vales.js";
import { bytesInventario, bytesVales, cargaSintetica, fixtures } from "./ayuda.js";

const USUARIO = "ALMACENISTA UNO";

test("doble Enter, etiquetas a medias y folio de corte, en Chromium", async (t) => {
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const html = await readFile(new URL("../dist/ControlAlmacen.html", import.meta.url));
  const carpeta = await mkdtemp(join(tmpdir(), "doble-enter-"));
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

  const almacen = new Almacen(new BackendMemoria()); await almacen.iniciar();
  const { estado } = cargaSintetica(); estado.config.usuario_en_turno = USUARIO;
  const indices = new Indices(estado);
  const partidaDe = (dimension) => estado.existencias.find((e) => indices.variante(e.variante_id).dimension === dimension);
  // Una entrada de tres partidas con la etiqueta de la primera ya impresa y la de la segunda en la lista.
  const b = en.nuevoBorradorEntrada(estado, { usuario: USUARIO, fecha: "2026-10-02" });
  Object.assign(b, { folio_externo: "B-100", origen: "BASE PRUEBA", depto_origen: "ALMACEN GENERAL" });
  b.lineas = ["6309-2Z/C3", '1/2"', "ISOFLEX"].map((d) => ({ ...en.conRenglonExistente(estado, en.lineaEntradaVacia(), partidaDe(d).id, indices), cantidad: "2" }));
  const entrada = en.confirmarEntrada(estado, b.id, { usuario: USUARIO });
  const etiquetas = et.etiquetasDeEntrada(estado, entrada.id).map((p) => p.etiqueta);
  et.registrarImpresion(estado, "material", et.agregarEtiquetas(estado, "material", [etiquetas[0]]), { usuario: USUARIO });
  et.agregarEtiquetas(estado, "material", [etiquetas[1]]);
  // Un vale de salida y uno de entrada en captura, los dos en el paso 2 y sin partidas.
  const mecanico = estado.plantillas_area.find((p) => p.nombre === "MECANICO");
  Object.assign(nuevoBorrador(estado, { usuario: USUARIO, plantillaId: mecanico.id }), { recibio_nombre: "PERSONA SINTETICA", recibio_puesto: "MECANICO", paso: 2 });
  Object.assign(en.nuevoBorradorEntrada(estado, { usuario: USUARIO }), { folio_externo: "B-101", origen: "BASE PRUEBA", depto_origen: "ALMACEN GENERAL", entrego_nombre: "PERSONA SINTETICA", paso: 2 });
  await almacen.cargarPrimeraVez(estado, [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  const archivos = [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] }));

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errores = [];
  const externas = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  page.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(origen)) externas.push(r.url()); });
  page.on("dialog", (d) => d.accept());
  const capturar = async (nombre) => process.env.CAPTURAS && page.screenshot({ path: join(process.env.CAPTURAS, `${nombre}.png`) });
  const sembrar = async (valor) => {
    await page.goto(origen + "/blank");
    await page.evaluate(async (f) => {
      await new Promise((resolve) => { const q = indexedDB.deleteDatabase("control-almacen"); q.onsuccess = q.onerror = q.onblocked = resolve; });
      const db = await new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
        q.onupgradeneeded = () => { for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined); };
        q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error);
      });
      await new Promise((resolve, reject) => { const tx = db.transaction(["estado", "archivos"], "readwrite");
        tx.objectStore("estado").put(f.estado, "actual"); for (const a of f.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      }); db.close();
    }, { estado: valor, archivos });
  };
  const enfocado = (inicio) => page.waitForFunction((x) => document.activeElement?.id?.startsWith(x), inicio);
  /** Dos cuadros: lo que el Enter anterior tenga que hacer (foco, partida nueva) ya se hizo. */
  const asentar = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))));
  const enter = async (tecla = "Enter") => { await page.keyboard.press(tecla); await asentar(); };

  for (const [nombre, ruta, clase] of [["salida", "#vales", ".partida-vale"], ["entrada", "#entradas", ".tarjeta-entrada"]]) {
    await t.test(`${nombre}: Enter agrega; otro Enter va a la cantidad; escribir o mover el resaltado vuelve a agregar`, async () => {
      if (nombre === "salida") await sembrar(almacen.estado);
      await page.goto(`${origen}/${ruta}`);
      const partidas = page.locator(clase);
      const cuantas = () => partidas.count();
      const buscador = page.locator("#buscar-material");
      await buscador.waitFor();
      await buscador.click();
      await buscador.pressSequentially("701");
      await enter();
      assert.equal(await cuantas(), 1);
      await enfocado("buscar-material");
      await enter();
      assert.equal(await cuantas(), 1, "el segundo Enter no repite la partida");
      await enfocado("cant-");
      assert.equal(await page.evaluate(() => document.activeElement.closest("[data-partida]") === document.querySelector("[data-partida]")), true);
      await page.keyboard.type("5");
      assert.equal(await partidas.first().locator("input").first().inputValue(), "5");
      if (nombre === "salida") assert.equal(await page.getByText("Repetida", { exact: true }).count(), 0);
      // De vuelta en el buscador: escribir otra vez el código sí la agrega.
      await enter();
      await enfocado("buscar-material");
      await buscador.pressSequentially("701");
      await enter();
      assert.equal(await cuantas(), 2);
      // La flecha mueve el resaltado: agrega la otra clave.
      await enter("ArrowDown");
      await enter();
      assert.equal(await cuantas(), 3);
      // Shift + Enter siempre agrega y va a la cantidad.
      await enter("Shift+Enter");
      assert.equal(await cuantas(), 4);
      await enfocado("cant-");
      // Sostenido: solo la primera vez.
      await buscador.click();
      await buscador.press("End");
      await buscador.pressSequentially(" ");
      for (let i = 0; i < 4; i += 1) { await page.keyboard.down("Enter"); await asentar(); }
      await page.keyboard.up("Enter");
      assert.equal(await cuantas(), 5);
      await enfocado("buscar-material");
      // Desde «Dimensión o NP», dos Enter muy seguidos (el foco aún no regresa al código).
      await page.locator("#buscar-material-dimension").click();
      await page.keyboard.type("63");
      await page.evaluate(() => { for (let i = 0; i < 2; i += 1) document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
      await asentar();
      assert.equal(await cuantas(), 6);
      await enfocado("cant-");
      // Cambiar de campo cuenta como otra búsqueda; ＋ agrega siempre.
      await buscador.click();
      await enter();
      assert.equal(await cuantas(), 7);
      await enter("Tab"); // la ✕ de limpiar
      await enter("Tab");
      await enfocado("buscar-material-dimension");
      await enter();
      assert.equal(await cuantas(), 8);
      await page.locator(".res-agregar").first().click();
      await page.locator(".res-agregar").first().click();
      await asentar();
      assert.equal(await cuantas(), 10);
      // Quitar la recién agregada: Enter la agrega otra vez.
      await enter();
      assert.equal(await cuantas(), 11);
      await page.getByRole("button", { name: "Quitar la partida 11", exact: true }).click();
      await asentar();
      assert.equal(await cuantas(), 10);
      await enter();
      assert.equal(await cuantas(), 11);
      await capturar(`doble-enter-${nombre}`);
      if (nombre === "salida") {
        const repetida = partidas.nth(1).getByText("Repetida", { exact: true });
        assert.equal(await repetida.getAttribute("title"), "Es la misma que la partida 1");
        assert.equal(await partidas.first().getByText("Repetida", { exact: true }).count(), 0);
      }
      assert.match(await page.locator(".ayuda-atajos").innerText(), /dos veces\s*agrega y vas a su cantidad/);
      assert.deepEqual(errores, []);
    });
  }

  await t.test("salida en ventana angosta: el segundo Enter abre la lista y llega a la cantidad", async () => {
    await page.setViewportSize({ width: 640, height: 800 });
    await page.goto(`${origen}/#vales`);
    const buscador = page.locator("#buscar-material");
    await buscador.click();
    await buscador.fill("");
    await buscador.pressSequentially("705");
    await enter();
    await enter();
    await enfocado("cant-");
    const barra = page.locator(".barra-lista");
    assert.equal(await barra.getAttribute("aria-expanded"), "true");
    await capturar("doble-enter-angosta");
    // Con la cantidad puesta, Enter cierra la lista (tapaba el buscador) y deja escribir el siguiente código.
    const antes = await page.locator(".partida-vale").count();
    await page.keyboard.type("5");
    await enter();
    assert.equal(await barra.getAttribute("aria-expanded"), "false");
    await enfocado("buscar-material");
    await page.keyboard.type("701");
    assert.equal(await buscador.inputValue(), "701");
    await enter();
    assert.equal(await page.locator(".partida-vale").count(), antes + 1);
    // Quitar una con la lista abierta: sigue abierta y el foco se queda en su barra.
    await barra.click();
    await page.getByRole("button", { name: `Quitar la partida ${antes + 1}`, exact: true }).click();
    await asentar();
    assert.equal(await barra.getAttribute("aria-expanded"), "true");
    assert.equal(await page.evaluate(() => document.activeElement.className), "barra-lista");
    // Esc la cierra.
    await enter("Escape");
    assert.equal(await barra.getAttribute("aria-expanded"), "false");
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await t.test("etiquetas: la entrada a medias dice «1 de 3», sale en «Sin imprimir» y solo ofrece lo que falta", async () => {
    await page.goto(`${origen}/#historial/entradas`);
    await page.locator("tbody").getByText("1 de 3", { exact: true }).first().waitFor();
    const filtrar = async (opcion) => {
      await page.locator(".filtro", { hasText: "Etiquetas" }).locator(".lista-boton").click();
      await page.locator(".lista .resultados li", { hasText: opcion }).first().click();
      await asentar();
      return page.locator("tbody").innerText().catch(() => "");
    };
    assert.match(await filtrar("Sin imprimir"), /E-0001/);
    assert.doesNotMatch(await filtrar("Impresas"), /E-0001/);
    await page.goto(`${origen}/#etiquetas`);
    const sugerida = page.locator(".etq-sugeridas .etq-entrada", { hasText: "E-0001" });
    assert.match(await sugerida.innerText(), /1 de 3 con etiqueta/);
    await capturar("etiquetas-sugeridas");
    await sugerida.click();
    const ventana = page.locator(".ventana-etq-entrada");
    assert.deepEqual(await ventana.locator("tbody input[type=checkbox]").evaluateAll((xs) => xs.map((x) => x.checked)), [false, false, true]);
    assert.match(await ventana.innerText(), /1 partida ya con etiqueta y 1 partida en la lista: márcalas solo si las quieres otra vez\./);
    assert.match(await ventana.locator("tbody tr").nth(0).innerText(), /Impresa/);
    assert.match(await ventana.locator("tbody tr").nth(1).innerText(), /En la lista/);
    await capturar("etiquetas-de-entrada");
    await ventana.getByRole("button", { name: "Agregar a la lista", exact: true }).click();
    await ventana.waitFor({ state: "detached" });
    // Lo que falta ya está en la lista: deja de sugerirse.
    await page.waitForFunction(() => ![...document.querySelectorAll(".etq-sugeridas .etq-entrada")].some((x) => x.textContent.includes("E-0001")));
    await page.goto(`${origen}/#entrada/${entrada.id}`);
    await page.getByText("1 de 3 con etiqueta", { exact: true }).waitFor();
    assert.deepEqual(errores, []);
  });

  await t.test("conteo de auditoría: un folio de corte que no existe se marca y no deja aplicar", async () => {
    const ultimo = foliosActuales(almacen.estado).salida;
    const mensaje = `Escribe un folio de salida hasta el ${ultimo}.`;
    await page.goto(`${origen}/#conteo`);
    await page.locator(".tarjeta", { hasText: "Conteo de auditoría (Kardex)" }).locator("input[type=file]").setInputFiles(fixtures.kardex);
    const ventana = page.locator(".ventana-concilia");
    await ventana.locator('.relacionar-item[data-id="DLTA"]').click();
    await ventana.locator('.relacionar-item[data-lado="der"]', { hasText: "PRINCIPAL" }).click();
    await ventana.locator(".cifras-auditoria").waitFor();
    const campo = ventana.getByLabel(/Último vale de salida/);
    const aplicar = ventana.getByRole("button", { name: /^Reemplazar lo inventariable/ });
    const cifras = await ventana.locator(".cifras-auditoria").innerText();
    await campo.pressSequentially("99999");
    assert.equal(await campo.getAttribute("aria-invalid"), "true");
    assert.equal(await page.locator(`#${await campo.getAttribute("aria-describedby")}`).innerText(), mensaje);
    assert.equal(await aplicar.isDisabled(), true);
    assert.equal(await ventana.locator(".cifras-auditoria").innerText(), cifras, "la vista previa no usa ese folio");
    await capturar("folio-corte");
    await campo.fill("");
    await campo.pressSequentially("abc");
    assert.equal(await campo.getAttribute("aria-invalid"), "true");
    await campo.fill("");
    await campo.pressSequentially(String(ultimo));
    assert.equal(await campo.getAttribute("aria-invalid"), null);
    assert.equal(await ventana.getByText(mensaje).count(), 0);
    assert.deepEqual(errores, []);
    assert.deepEqual(externas, []);
  });
});
