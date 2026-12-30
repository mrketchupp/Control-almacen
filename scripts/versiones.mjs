// Deja en versiones/ lo recién compilado (npm run build): es la carpeta que leen las llaves en GitHub.
//
//   npm run versiones
//
// Cada versión que se sube lleva su número: si la herramienta cambió y el número ya está en GitHub, no copia nada. Si no
// cambió, conserva el motor.almacen que ya está (al cifrar sale distinto cada vez y las llaves lo tomarían como nuevo).

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const raiz = new URL("..", import.meta.url).pathname;
const leer = (...ruta) => readFile(join(raiz, ...ruta)).catch(() => null);
const huella = (datos) => createHash("sha256").update(datos).digest("hex");
const ARCHIVOS = ["AbrirAlmacen.html", "AbrirPruebas.html", "ControlAlmacen.html", "motor.almacen", "version.json"];

const deGit = (ref, archivo) => {
  try {
    return execFileSync("git", ["show", `${ref}:${archivo}`], { cwd: raiz, maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};
const candadoDe = (motor) => (motor ? JSON.parse(motor.subarray(0, motor.indexOf(10)).toString("utf8")).cerradura.id : null);

const nueva = JSON.parse(await leer("dist", "version.json"));
const herramienta = await leer("dist", "ControlAlmacen.html");
const motor = await leer("dist", "motor.almacen");
const igual = (html, otro) => html && huella(html) === huella(herramienta) && candadoDe(otro) === candadoDe(motor);

const subida = JSON.parse(deGit("origin/main", "versiones/version.json") ?? "null");
if (subida?.version === nueva.version && !igual(deGit("origin/main", "versiones/ControlAlmacen.html"), deGit("origin/main", "versiones/motor.almacen"))) {
  console.error(`La ${nueva.version} ya está en GitHub. Sube el número en package.json y agrega sus novedades en src/novedades.js.`);
  process.exit(1);
}
const mismo = igual(await leer("versiones", "ControlAlmacen.html"), await leer("versiones", "motor.almacen"));
for (const archivo of ARCHIVOS) {
  if (mismo && (archivo === "motor.almacen" || archivo === "version.json")) continue;
  await copyFile(join(raiz, "dist", archivo), join(raiz, "versiones", archivo));
}
const lineas = [];
for (const archivo of ARCHIVOS) lineas.push(`${huella(await leer("versiones", archivo))}  ${archivo}`);
await writeFile(join(raiz, "versiones", "SHA256.txt"), `${lineas.join("\n")}\n`);
console.log(`versiones/ · ${nueva.version}${mismo ? " (sin cambios en la herramienta)" : ""}`);
