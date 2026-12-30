// Compila la herramienta en UN solo archivo HTML autocontenido (sin red, sin instalar nada):
//   dist/ControlAlmacen.html  → para abrir con doble clic en Edge
//   dist/index.html           → la misma página, para publicarla en un sitio estático
//   dist/Anaquel.html         → la muestra del sistema de diseño (cada pieza con sus estados; sin datos)
// Y lo que se publica en GitHub para que se actualice sola (Ronda 48, docs/18-llave-y-actualizaciones.md):
//   dist/AbrirAlmacen.html    → la llave: baja la herramienta de la rama `produccion` y la abre
//   dist/AbrirPruebas.html    → la llave de pruebas: la rama `main`, con sus propios datos
//   dist/motor.almacen        → la herramienta comprimida y cifrada con el candado de versiones/cerradura.json
//   dist/version.json         → qué versión es (número, huella, novedades)
//
// Uso: npm run build

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { HOJAS_MUESTRA, cssCompleto } from "./hojas.mjs";
import { LLAVE, cerrarMotor } from "../src/llave/formato.js";
import { FORMATO_ESTADO } from "../src/nucleo/estado.js";
import { novedadesDe } from "../src/novedades.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const paquete = JSON.parse(await readFile(join(raiz, "package.json"), "utf8"));
const fecha = new Date().toISOString().slice(0, 10);
const version = `${paquete.version} (${fecha})`;

const resultado = await build({
  entryPoints: [join(raiz, "src/main.js")],
  bundle: true,
  format: "iife",
  minify: true,
  target: ["chrome110", "edge110", "firefox115", "safari16"],
  charset: "utf8",
  legalComments: "none",
  write: false,
  define: { __VERSION__: JSON.stringify(version) },
});

// Un <script> en línea no puede contener "</script" ni "<!--".
const js = resultado.outputFiles[0].text.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const hash = `sha256-${createHash("sha256").update(js, "utf8").digest("base64")}`;
const css = cssCompleto(raiz);

const licencias = [];
for (const [nombre, archivo] of [
  ["preact", "LICENSE"],
  ["htm", "LICENSE"],
  ["fflate", "LICENSE"],
  ["big.js", "LICENCE.md"],
]) {
  const datos = JSON.parse(await readFile(join(raiz, "node_modules", nombre, "package.json"), "utf8"));
  const texto = await readFile(join(raiz, "node_modules", nombre, archivo), "utf8");
  licencias.push(`== ${nombre} ${datos.version} (${datos.license}) ==\n${texto.replace(/--/g, "- -").trim()}`);
}

const plantilla = await readFile(join(raiz, "src/index.html"), "utf8");
const html =
  plantilla
    .replace("%HASH_SCRIPT%", hash)
    .replace("%VERSION%", version)
    .replace("%FORMATO%", String(FORMATO_ESTADO))
    .replace("%CSS%", () => css)
    .replace("%JS%", () => js) +
  `<!--\nControl de Almacén ${version}\nComponentes de terceros incluidos en este archivo:\n\n${licencias.join("\n\n")}\n-->\n`;

// La muestra de Anaquel: mismo HTML (CSP incluida) con su propio código y su CSS.
const muestra = await build({
  entryPoints: [join(raiz, "src/muestra/muestra.js")],
  bundle: true,
  format: "iife",
  minify: true,
  target: ["chrome110", "edge110", "firefox115", "safari16"],
  charset: "utf8",
  legalComments: "none",
  write: false,
});
const jsMuestra = muestra.outputFiles[0].text.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const htmlMuestra = plantilla
  .replace("%HASH_SCRIPT%", `sha256-${createHash("sha256").update(jsMuestra, "utf8").digest("base64")}`)
  .replace("%VERSION%", version)
  .replace("%FORMATO%", String(FORMATO_ESTADO))
  .replace("<title>Control de Almacén</title>", "<title>Anaquel · sistema de diseño</title>")
  .replace("Cargando Control de Almacén…", "Cargando la muestra…")
  .replace("%CSS%", () => cssCompleto(raiz, HOJAS_MUESTRA))
  .replace("%JS%", () => jsMuestra);

// ---------------------------------------------------------------- la llave y lo que se publica (Ronda 48)

/** De dónde lee cada llave. El repositorio es público: no hace falta cuenta. */
const GITHUB = "https://raw.githubusercontent.com/mrketchupp/Control-almacen";
const LLAVES = [
  { archivo: "AbrirAlmacen.html", canal: "produccion", rama: "produccion" },
  { archivo: "AbrirPruebas.html", canal: "pruebas", rama: "main" },
];
const icono = plantilla.match(/<link\s+rel="icon"[^>]*>/)[0];

async function compilarLlave({ canal, rama }) {
  const base = `${GITHUB}/${rama}/versiones/`;
  const compilada = await build({
    entryPoints: [join(raiz, "src/llave/llave.js")],
    bundle: true,
    format: "iife",
    minify: true,
    target: ["chrome110", "edge110", "firefox115", "safari16.4"],
    charset: "utf8",
    legalComments: "none",
    write: false,
    define: { __CANAL__: JSON.stringify(canal), __BASE__: JSON.stringify(base) },
  });
  const programa = compilada.outputFiles[0].text.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
  return (await readFile(join(raiz, "src/llave/llave.html"), "utf8"))
    .replace("%CANAL%", canal)
    .replace("%HASH_SCRIPT%", `sha256-${createHash("sha256").update(programa, "utf8").digest("base64")}`)
    .replace("%BASE%", base)
    .replace("%ICONO%", () => icono)
    .replace("%CSS%", await readFile(join(raiz, "src/llave/llave.css"), "utf8"))
    .replace("%JS%", () => programa);
}

const cerradura = JSON.parse(await readFile(join(raiz, "versiones/cerradura.json"), "utf8"));
const datosVersion = { version: paquete.version, fecha, formato: FORMATO_ESTADO, novedades: novedadesDe(paquete.version) };
const motor = await cerrarMotor(html, cerradura, datosVersion);
const publicada = { llave: LLAVE, ...datosVersion, bytes: motor.length, sha256: createHash("sha256").update(motor).digest("hex") };

await mkdir(join(raiz, "dist"), { recursive: true });
await writeFile(join(raiz, "dist/ControlAlmacen.html"), html);
await writeFile(join(raiz, "dist/index.html"), html);
await writeFile(join(raiz, "dist/Anaquel.html"), htmlMuestra);
console.log(`dist/ControlAlmacen.html · ${(html.length / 1024).toFixed(0)} KB · versión ${version}`);
await writeFile(join(raiz, "dist/motor.almacen"), motor);
await writeFile(join(raiz, "dist/version.json"), `${JSON.stringify(publicada, null, 2)}\n`);
for (const llave of LLAVES) {
  const pagina = await compilarLlave(llave);
  await writeFile(join(raiz, "dist", llave.archivo), pagina);
  console.log(`dist/${llave.archivo} · ${(pagina.length / 1024).toFixed(0)} KB · lee la rama ${llave.rama}`);
}
console.log(`dist/motor.almacen · ${(motor.length / 1024).toFixed(0)} KB · versión ${paquete.version}, datos con formato ${FORMATO_ESTADO}`);
console.log(`dist/Anaquel.html · ${(htmlMuestra.length / 1024).toFixed(0)} KB · muestra del sistema de diseño`);
