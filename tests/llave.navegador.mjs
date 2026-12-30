// La llave en Chromium (Ronda 48), abierta como ARCHIVO (file://) como en el almacén y con GitHub de mentira: primera vez
// con y sin internet, la frase, actualizar con respaldo y con los datos intactos, volver a la anterior, una versión que no
// enciende, publicación a medias, el archivo a mano, el cambio de frase y la llave de pruebas con sus datos aparte.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { Almacen } from "../src/almacen/almacen.js";
import { BackendMemoria } from "../src/almacen/bd.js";
import { cerrarMotor, crearCerradura } from "../src/llave/formato.js";
import { bytesInventario, bytesVales, cargaSintetica } from "./ayuda.js";

const FRASE = "Frase de la prueba";
const CAPTURAS = process.env.CAPTURAS;
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const deDist = (n) => new URL(`../dist/${n}`, import.meta.url);
const original = await readFile(deDist("ControlAlmacen.html"), "utf8");
const VIEJA = /(\d+\.\d+\.\d+) \(\d{4}-\d\d-\d\d\)/.exec(original)[1];
const cerradura = await crearCerradura(FRASE);

/** Una versión publicada: la herramienta de dist con otro número (y, si se pide, con el programa roto). */
async function version(numero, { rota = false, candado = cerradura, formato = 19 } = {}) {
  let html = original.replaceAll(`${VIEJA} (`, `${numero} (`);
  if (rota) html = html.replace(/(<body>[\s\S]*?<script>)/, '$1throw new Error("rota de prueba");');
  const datos = { version: numero, fecha: "2026-12-30", formato, novedades: [`Cambio de la ${numero}.`] };
  const motor = Buffer.from(await cerrarMotor(html, candado, datos));
  return { motor, ficha: JSON.stringify({ llave: 1, ...datos, bytes: motor.length, sha256: createHash("sha256").update(motor).digest("hex") }) };
}

async function datosSinteticos() {
  const almacen = new Almacen(new BackendMemoria());
  await almacen.iniciar();
  const { estado } = cargaSintetica();
  estado.config.usuario_en_turno = "ALMACENISTA UNO";
  await almacen.cargarPrimeraVez(estado, [
    { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
    { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
  ]);
  return { estado: almacen.estado, archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };
}

/** Un navegador nuevo (otra computadora) con GitHub de mentira. */
async function computadora(t) {
  const carpeta = await mkdtemp(join(tmpdir(), "almacen-llave-"));
  const context = await chromium.launchPersistentContext(join(carpeta, "perfil"), {
    headless: true,
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
    args: ["--disable-dev-shm-usage"],
    ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}),
  });
  t.after(async () => {
    await context.close();
    await rm(carpeta, { recursive: true, force: true });
  });
  for (const n of ["AbrirAlmacen.html", "AbrirPruebas.html"]) await copyFile(deDist(n), join(carpeta, n));
  const github = { red: true, produccion: null, main: null, pedidos: [] };
  await context.route(/^https?:/, async (ruta) => {
    const url = ruta.request().url();
    github.pedidos.push(url);
    const m = /^https:\/\/raw\.githubusercontent\.com\/mrketchupp\/Control-almacen\/(\w+)\/versiones\/([\w.]+)$/.exec(url);
    if (!github.red || !m) return ruta.abort();
    const publicada = github[m[1]];
    if (!publicada) return ruta.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" } });
    return ruta.fulfill({ headers: { "access-control-allow-origin": "*" }, body: m[2] === "version.json" ? publicada.ficha : publicada.motor });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const abrir = async (archivo = "AbrirAlmacen.html", p = page) => p.goto(pathToFileURL(join(carpeta, archivo)).href);
  const titulo = (texto) => page.getByRole("heading", { name: texto }).waitFor();
  const encendida = (numero, p = page) => p.waitForFunction((n) => document.documentElement.dataset.version?.startsWith(`${n} (`) && document.querySelector(".marco"), numero);
  const frase = async (texto) => {
    await page.getByLabel("Frase").fill(texto);
    await page.getByRole("button", { name: "Abrir" }).click();
  };
  const captura = async (nombre) => CAPTURAS && page.screenshot({ path: join(CAPTURAS, `${nombre}.png`) });
  return { carpeta, context, page, github, errores, abrir, titulo, encendida, frase, captura };
}

const enBase = (page, bd, hacer, dato) =>
  page.evaluate(
    async ({ bd, hacer, dato }) => {
      const base = await new Promise((r, no) => {
        const q = indexedDB.open(bd, 1);
        q.onupgradeneeded = () => {
          for (const n of ["estado", "archivos", "ajustes"]) q.result.createObjectStore(n);
          q.result.createObjectStore("instantaneas", { autoIncrement: true });
        };
        q.onsuccess = () => r(q.result);
        q.onerror = () => no(q.error);
      });
      const tx = base.transaction(["estado", "archivos", "instantaneas"], "readwrite");
      const pedir = (q) => new Promise((r) => (q.onsuccess = () => r(q.result)));
      let salida;
      if (hacer === "poner") {
        tx.objectStore("estado").put(dato.estado, "actual");
        for (const a of dato.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
      } else {
        const estado = await pedir(tx.objectStore("estado").get("actual"));
        const copias = await pedir(tx.objectStore("instantaneas").getAll());
        salida = { vales: estado?.vales.length ?? 0, existencias: estado?.existencias.length ?? 0, copias: copias.map((c) => c.motivo) };
      }
      await new Promise((r) => (tx.oncomplete = r));
      base.close();
      return salida;
    },
    { bd, hacer, dato },
  );

test("primera vez, frase, actualizar con respaldo, volver y «Después»", async (t) => {
  const pc = await computadora(t);
  const { page, github, abrir, titulo, encendida, frase, captura } = pc;
  github.produccion = await version("5.0.0");

  // Sin internet la primera vez: se dice y se reintenta.
  github.red = false;
  await abrir();
  await titulo("Sin conexión con GitHub");
  await captura("1-sin-conexion");
  github.red = true;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await page.getByText("Escribe la frase").waitFor();
  await captura("2-frase");
  await frase("otra cosa");
  await page.getByText("Esa no es la frase").waitFor();
  await frase("FRASE de la  prúeba");
  await encendida("5.0.0");
  assert.equal(await page.evaluate(() => document.getElementById("estilo-llave")), null);

  // Los datos de siempre: la base es la misma que usa el ControlAlmacen.html suelto.
  const datos = await datosSinteticos();
  await page.goto("about:blank");
  await abrir();
  await encendida("5.0.0"); // la segunda vez ya no pide la frase
  await enBase(page, "control-almacen", "poner", datos);
  const antes = await enBase(page, "control-almacen", "leer");
  assert.ok(antes.vales > 0 && antes.existencias > 0);

  // Sin internet abre igual y no molesta.
  github.red = false;
  await page.reload();
  await encendida("5.0.0");
  await page.getByRole("link", { name: "Vales de salida", exact: true }).waitFor();

  // Se publica otra: aparece el aviso; «Actualizar» respalda y la estrena.
  github.produccion = await version("5.1.0");
  github.red = true;
  await page.reload();
  await encendida("5.0.0");
  const aviso = page.locator(".banner-version");
  await aviso.getByText("Versión 5.1.0 lista.").waitFor();
  await aviso.getByText("Cambio de la 5.1.0.").waitFor();
  await captura("3-aviso");
  const descarga = page.waitForEvent("download");
  await aviso.getByRole("button", { name: "Actualizar" }).click();
  assert.match((await descarga).suggestedFilename(), /^almacen_.*_antes-de-actualizar\.zip$/);
  await encendida("5.1.0");
  await page.locator(".toast").getByText("Ya tienes la versión 5.1.0.").waitFor();
  await captura("4-actualizada");
  const despues = await enBase(page, "control-almacen", "leer");
  assert.deepEqual([despues.vales, despues.existencias], [antes.vales, antes.existencias]);
  assert.ok(despues.copias.includes("antes de actualizar"));

  // En Ajustes: es la más nueva; volver a la anterior y que no se ponga sola otra vez.
  await page.evaluate(() => (location.hash = "#ajustes"));
  const tarjeta = page.locator(".tarjeta", { has: page.getByRole("heading", { name: "Versión", exact: true }) });
  await tarjeta.getByText("Es la más nueva · revisado").waitFor();
  await tarjeta.scrollIntoViewIfNeeded();
  await captura("5-ajustes");
  page.once("dialog", (d) => d.accept());
  await tarjeta.getByRole("button", { name: "Volver a la 5.0.0" }).click();
  await encendida("5.0.0");
  await tarjeta.getByText("Regresaste de la 5.1.0.").waitFor();
  assert.equal(await aviso.count(), 0);
  await page.reload();
  await encendida("5.0.0");
  await tarjeta.getByText("Regresaste de la 5.1.0.").waitFor();
  // Si la busca la persona, sí vuelve (sin bajarla otra vez: sigue guardada).
  const pedidos = github.pedidos.filter((u) => u.endsWith("motor.almacen")).length;
  await tarjeta.getByRole("button", { name: "Buscar versión nueva" }).click();
  await tarjeta.getByText("La 5.1.0 está lista.").waitFor();
  assert.equal(github.pedidos.filter((u) => u.endsWith("motor.almacen")).length, pedidos);

  // «Después»: el aviso se va y la versión se estrena sola al volver a abrir.
  await page.evaluate(() => (location.hash = "#inicio"));
  await aviso.getByRole("button", { name: "Después" }).click();
  await aviso.waitFor({ state: "detached" });
  await page.reload();
  await encendida("5.1.0");

  // Solo se leyó la carpeta de producción.
  assert.ok(github.pedidos.every((u) => u.startsWith("https://raw.githubusercontent.com/mrketchupp/Control-almacen/produccion/versiones/")), github.pedidos.join("\n"));
  const otro = (u) => page.evaluate((x) => fetch(x).then(() => "pasa", () => "bloqueado"), u);
  const cuantos = github.pedidos.length;
  assert.equal(await otro("https://example.com/"), "bloqueado");
  assert.equal(await otro("https://raw.githubusercontent.com/mrketchupp/Control-almacen/produccion/README.md"), "bloqueado");
  assert.equal(github.pedidos.length, cuantos);
  assert.deepEqual(pc.errores, []);
});

test("una versión que no enciende, publicación a medias, frase nueva y datos más nuevos", async (t) => {
  const pc = await computadora(t);
  const { page, github, abrir, titulo, encendida, frase, captura } = pc;
  github.produccion = await version("6.0.0");
  await abrir();
  await frase(FRASE);
  await encendida("6.0.0");
  const actualizarA = async (numero) => {
    await page.reload();
    await page.locator(".banner-version").getByText(`Versión ${numero} lista.`).waitFor();
    await page.reload();
  };

  // No enciende: se ofrece volver o buscar una corregida, y los dos caminos funcionan.
  github.produccion = await version("6.1.0", { rota: true });
  await actualizarA("6.1.0");
  await titulo("La versión 6.1.0 no abrió");
  await captura("6-no-abrio");
  await page.getByRole("button", { name: "Buscar versión corregida" }).click();
  await page.getByText("Todavía no hay otra versión.").waitFor();
  await page.getByRole("button", { name: "Volver a la 6.0.0" }).click();
  await encendida("6.0.0");
  await page.reload();
  await encendida("6.0.0"); // la rota no vuelve sola
  github.produccion = await version("6.1.1");
  await actualizarA("6.1.1");
  await encendida("6.1.1");

  // Recién publicada, GitHub entrega la ficha nueva con el archivo viejo: no se toca nada.
  const nueva = await version("6.2.0");
  github.produccion = { ficha: nueva.ficha, motor: github.produccion.motor };
  await page.reload();
  await encendida("6.1.1");
  assert.equal(await page.evaluate(() => controlAlmacenLlave.buscar().then(() => "bien", (e) => e.codigo)), "a-medias");
  await page.reload();
  await encendida("6.1.1");

  // Una publicación con un formato de datos anterior no se pone.
  github.produccion = await version("6.0.5", { formato: 18 });
  assert.deepEqual(await page.evaluate(() => controlAlmacenLlave.buscar()), { estado: "al-dia", nueva: null });

  // Cambia la frase: se puede seguir con la de ahora, o escribir la nueva.
  github.produccion = await version("7.0.0", { candado: await crearCerradura("la segunda frase") });
  await actualizarA("7.0.0");
  await page.getByText("La 7.0.0 pide una frase nueva.").waitFor();
  await page.getByRole("button", { name: "Ahora no" }).click();
  await encendida("6.1.1");
  await page.reload();
  await frase("la segunda frase");
  await encendida("7.0.0");
  await page.reload();
  await encendida("7.0.0");
  // La anterior llevaba la frase de antes: se vuelve sin pedirla otra vez.
  await page.evaluate(() => controlAlmacenLlave.volver());
  await page.reload();
  await encendida("6.1.1");
  assert.deepEqual(pc.errores.filter((e) => !e.includes("rota de prueba")), []);
});

test("sin GitHub: el archivo motor.almacen a mano; la llave de pruebas lleva sus datos aparte", async (t) => {
  const pc = await computadora(t);
  const { page, github, abrir, titulo, encendida, frase, captura } = pc;
  await abrir();
  await titulo("No se pudo descargar"); // la rama aún no existe: 404
  await page.getByText("GitHub no la entregó (404).").waitFor();
  const elegir = async (archivo) => {
    const selector = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Usar un archivo…" }).click();
    await (await selector).setFiles(archivo);
  };
  const malo = join(pc.carpeta, "otro.almacen");
  await writeFile(malo, "hola\nmundo");
  await elegir(malo);
  await titulo("Ese archivo no sirve");
  const bueno = join(pc.carpeta, "motor.almacen");
  await writeFile(bueno, (await version("8.0.0")).motor);
  await elegir(bueno);
  await frase(FRASE);
  await encendida("8.0.0");
  await enBase(page, "control-almacen", "poner", await datosSinteticos());
  const reales = await enBase(page, "control-almacen", "leer");

  // La de pruebas, en el mismo navegador y a la vez: otra rama, vacía, marcada, y no estorba a la de verdad.
  github.main = await version("9.0.0");
  const otra = await pc.context.newPage();
  await abrir("AbrirPruebas.html", otra);
  await otra.getByLabel("Frase").fill(FRASE);
  await otra.getByRole("button", { name: "Abrir" }).click();
  await encendida("9.0.0", otra);
  await otra.locator(".marca-pruebas").waitFor();
  assert.match(await otra.title(), /^PRUEBAS · /);
  await otra.getByRole("heading", { name: /Bienvenid/ }).waitFor();
  assert.deepEqual(await enBase(otra, "control-almacen", "leer"), reales);
  const bases = await otra.evaluate(async () => (await indexedDB.databases()).map((b) => b.name).sort());
  assert.ok(["control-almacen-pruebas", "control-almacen-comun-pruebas", "control-almacen-motor-pruebas"].every((b) => bases.includes(b)), bases.join());
  if (CAPTURAS) await otra.screenshot({ path: join(CAPTURAS, "7-pruebas.png") });
  await page.reload();
  await encendida("8.0.0");
  await page.getByRole("link", { name: "Vales de salida", exact: true }).waitFor();
  assert.deepEqual(pc.errores, []);
});
