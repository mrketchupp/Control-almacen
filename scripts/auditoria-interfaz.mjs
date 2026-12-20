// Auditoría de interfaz del sistema de diseño (docs/sistema-de-diseno/auditoria.md). No cambia nada del proyecto.
// Recorre las secciones con datos sintéticos en teléfono (390×844), tableta (820×1180) y escritorio (1440×900), claro y
// oscuro; guarda capturas y mide zonas táctiles, foco con Tab, movimiento y (si se indica AXE) las reglas WCAG de axe-core.
// Uso (después de `npm run build`):
//   PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs [AXE=/ruta/axe.min.js] \
//     node scripts/auditoria-interfaz.mjs capturas/sistema-de-diseno/<carpeta>
// axe-core no es dependencia del proyecto: se instala aparte (p. ej. `npm i axe-core` en una carpeta temporal).
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

const REPO = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const { Almacen } = await import(`${REPO}/src/almacen/almacen.js`);
const { BackendMemoria } = await import(`${REPO}/src/almacen/bd.js`);
const { bytesInventario, bytesVales, cargaSintetica } = await import(`${REPO}/tests/ayuda.js`);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

const SALIDA = process.argv[2] || join(REPO, "capturas/sistema-de-diseno/auditoria");
const CAPTURAS = join(SALIDA, "capturas");
await mkdir(CAPTURAS, { recursive: true });
const AXE = process.env.AXE || null;

const PAGINAS = ["inicio", "vales", "entradas", "historial", "inventario", "conteo", "etiquetas", "reporte", "conciliacion", "exportar", "areas", "ajustes", "respaldos", "ayuda"];
const VISTAS = {
  telefono: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  tableta: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  escritorio: { viewport: { width: 1440, height: 900 } },
};
const TEMAS = ["light", "dark"];

const html = await readFile(`${REPO}/dist/ControlAlmacen.html`);
const carpeta = await mkdtemp(join(tmpdir(), "auditoria-"));
const server = createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" }); res.end(req.url === "/blank" ? "<html><body></body></html>" : html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origen = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });

const almacen = new Almacen(new BackendMemoria()); await almacen.iniciar();
const { estado } = cargaSintetica(); estado.config.usuario_en_turno = "ALMACENISTA UNO";
await almacen.cargarPrimeraVez(estado, [
  { tipo: "INVENTARIO", nombre: "INVENTARIO SINTETICO.xlsx", datos: bytesInventario() },
  { tipo: "VALES", nombre: "VALES SINTETICO.xlsm", datos: bytesVales() },
]);
const fixture = { estado: almacen.estado, archivos: [...almacen.backend.archivos.values()].map((a) => ({ ...a, datos: [...a.datos] })) };

async function sembrar(page, f) {
  await page.goto(origen + "/blank");
  if (!f) return;
  await page.evaluate(async (f) => {
    const db = await new Promise((resolve, reject) => { const q = indexedDB.open("control-almacen", 1);
      q.onupgradeneeded = () => { for (const s of ["estado", "archivos", "ajustes", "instantaneas"]) q.result.createObjectStore(s, s === "instantaneas" ? { autoIncrement: true } : undefined); };
      q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); });
    await new Promise((resolve, reject) => { const tx = db.transaction(["estado", "archivos"], "readwrite");
      tx.objectStore("estado").put(f.estado, "actual"); for (const a of f.archivos) tx.objectStore("archivos").put({ ...a, datos: new Uint8Array(a.datos) }, a.clave);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); db.close();
  }, f);
}

// Zonas táctiles: todo lo que se puede tocar o enfocar, visible.
const medirZonas = () => {
  const sel = 'a[href], button, input:not([type=hidden]), textarea, select, summary, [role=button], [role=tab], [role=option], [role=radio], [role=switch], [role=checkbox], [role=menuitem], [tabindex]:not([tabindex="-1"]), label.boton';
  const vistos = new Set(); const filas = [];
  for (const el of document.querySelectorAll(sel)) {
    if (vistos.has(el)) continue; vistos.add(el);
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight * 3) continue;
    if (el.closest("[inert],[aria-hidden=true]")) continue;
    // input dentro de label: cuenta la etiqueta
    const nombre = (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "") || el.getAttribute("role") || "";
    filas.push({ tag: el.tagName.toLowerCase(), clase: nombre, w: Math.round(r.width), h: Math.round(r.height), texto: (el.getAttribute("aria-label") || el.textContent || el.value || "").trim().slice(0, 30) });
  }
  return filas;
};

const resultados = { paginas: [], movimiento: {}, foco: {}, notas: [] };

for (const tema of TEMAS) {
  for (const [vista, opciones] of Object.entries(VISTAS)) {
    const context = await browser.newContext({ ...opciones, colorScheme: tema, bypassCSP: true, reducedMotion: "no-preference" });
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await sembrar(page, fixture);
    for (const p of PAGINAS) {
      await page.goto(`${origen}/#${p}`);
      await page.locator(".cuerpo > main.contenido").waitFor();
      await page.waitForTimeout(700);
      const nombre = `${p}-${vista}-${tema === "light" ? "claro" : "oscuro"}`;
      await page.screenshot({ path: join(CAPTURAS, `${nombre}.png`) });
      let axe = null;
      if (AXE) await page.addScriptTag({ path: AXE });
      if (AXE) axe = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations", "incomplete"] });
        const corto = (v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.length, ejemplos: v.nodes.slice(0, 6).map((n) => ({ sel: n.target.join(" "), datos: n.any?.[0]?.data ?? null })) });
        return { violaciones: r.violations.map(corto), incompletas: r.incomplete.filter((v) => v.id === "color-contrast").map(corto) };
      });
      const zonas = await page.evaluate(medirZonas);
      resultados.paginas.push({ pagina: p, vista, tema, axe, zonas });
    }
    if (errores.length) resultados.notas.push({ vista, tema, errores });
    await context.close();
  }
}

// Sin datos (bienvenida), los tres tamaños en claro.
for (const [vista, opciones] of Object.entries(VISTAS)) {
  const context = await browser.newContext({ ...opciones, colorScheme: "light", bypassCSP: true });
  const page = await context.newPage();
  await sembrar(page, null);
  await page.goto(`${origen}/#inicio`); await page.waitForTimeout(1200);
  await page.screenshot({ path: join(CAPTURAS, `bienvenida-${vista}-claro.png`) });
  const zonas = await page.evaluate(medirZonas);
  resultados.paginas.push({ pagina: "bienvenida", vista, tema: "light", axe: null, zonas });
  await context.close();
}

// Movimiento: abrir y cerrar una ventana (Ajustes y más), y la animación con «reducir movimiento».
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true });
  const page = await context.newPage();
  await sembrar(page, fixture);
  await page.goto(`${origen}/#inventario`); await page.locator(".cuerpo > main.contenido").waitFor(); await page.waitForTimeout(500);
  await page.locator(".nav-boton-mas").click();
  // El cambio de sección pasa por una View Transition: la ventana llega un momento después.
  await page.locator(".ventana").waitFor();
  const alAbrir = await page.evaluate(() => {
    const v = document.querySelector(".ventana"); const f = document.querySelector(".ventana-fondo");
    const an = (el) => el ? el.getAnimations().map((a) => ({ nombre: a.animationName ?? a.transitionProperty, dur: a.effect.getTiming().duration, curva: a.effect.getTiming().easing })) : null;
    return { ventana: an(v), fondo: an(f), estilos: v ? { animacion: getComputedStyle(v).animation } : null };
  });
  await page.keyboard.press("Escape");
  const alCerrar = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r({ sigueEnPantalla: !!document.querySelector(".ventana"), animaciones: document.querySelector(".ventana")?.getAnimations().length ?? 0 }))));
  resultados.movimiento.ventana = { alAbrir, alCerrar };
  // Atajo de teclado del menú (Ctrl+B): ¿anima el ancho?
  await page.waitForFunction(() => !document.querySelector(".ventana") && !document.documentElement.classList.contains("cambiando-pagina"));
  const anchoAntes = await page.evaluate(() => document.querySelector(".navegacion").getBoundingClientRect().width);
  await page.keyboard.press("Control+b");
  // La transición es de --ancho-menu en .marco: se muestrea el ancho del menú mientras cambia.
  const muestras = await page.evaluate(() => new Promise((r) => {
    const nav = document.querySelector(".navegacion"); const inicio = performance.now(); const lista = [];
    const tomar = () => {
      const t = performance.now() - inicio;
      lista.push({ ms: Math.round(t), ancho: Math.round(nav.getBoundingClientRect().width), animaciones: document.querySelector(".marco").getAnimations().length });
      if (t < 700) requestAnimationFrame(tomar); else r(lista);
    };
    requestAnimationFrame(tomar);
  }));
  const intermedios = muestras.filter((m) => m.ancho !== Math.round(anchoAntes) && m.ancho !== muestras.at(-1).ancho).length;
  resultados.movimiento.menu = { anchoAntes, anchoFinal: muestras.at(-1).ancho, cuadrosIntermedios: intermedios, muestras: muestras.filter((_, i) => i % 4 === 0) };
  await context.close();

  const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true, reducedMotion: "reduce" });
  const p2 = await rm.newPage();
  await sembrar(p2, fixture);
  await p2.goto(`${origen}/#inicio`); await p2.locator(".cuerpo > main.contenido").waitFor();
  resultados.movimiento.reducido = await p2.evaluate(() => {
    // La pieza de carga de Anaquel: con reducir movimiento late en lugar de girar.
    const d = document.createElement("div"); d.className = "ocupado"; d.innerHTML = '<span class="cargando"></span>'; document.body.append(d);
    const g = getComputedStyle(d.querySelector(".cargando"));
    const r = { cargando: { duracion: g.animationDuration, repeticiones: g.animationIterationCount, nombre: g.animationName } };
    d.remove(); return r;
  });
  await rm.close();
}

// Foco con teclado (escritorio, claro): ¿se ve dónde está?
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true });
  const page = await context.newPage();
  await sembrar(page, fixture);
  for (const p of ["inicio", "vales", "inventario", "historial"]) {
    await page.goto(`${origen}/#${p}`); await page.locator(".cuerpo > main.contenido").waitFor(); await page.waitForTimeout(500);
    await page.evaluate(() => document.activeElement?.blur());
    const sinIndicador = []; let total = 0;
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const anillo = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
        return { anillo, desc: `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` };
      });
      if (!info) continue; total++;
      if (!info.anillo) sinIndicador.push(info.desc);
    }
    resultados.foco[p] = { total, sinIndicador: [...new Set(sinIndicador)] };
  }
  await context.close();
}

await writeFile(join(SALIDA, "resultados.json"), JSON.stringify(resultados, null, 1));
await browser.close(); server.close(); await rm(carpeta, { recursive: true, force: true });
console.log("listo", resultados.paginas.length, "páginas");
