// Publica en producción lo que ya está en main: la rama `produccion` avanza hasta este commit y las computadoras con
// AbrirAlmacen.html lo reciben (GitHub tarda hasta 5 minutos). Nunca retrocede ni reescribe la rama: para quitar una
// versión mala se publica otra más nueva.
//
//   npm run publicar             revisa y publica
//   npm run publicar -- --revisar   solo revisa

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { leerMotor, leerVersion } from "../src/llave/formato.js";

const raiz = new URL("..", import.meta.url).pathname;
const git = (...args) => execFileSync("git", args, { cwd: raiz, encoding: "utf8", maxBuffer: 1 << 26 }).trim();
const detener = (motivo) => {
  console.error(`No se publicó: ${motivo}`);
  process.exit(1);
};
const orden = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

git("fetch", "--quiet", "origin", "main");
if (git("status", "--porcelain")) detener("hay cambios sin subir.");
if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) detener("primero sube este commit a main.");

const version = leerVersion(await readFile(join(raiz, "versiones/version.json"), "utf8"));
const motor = await readFile(join(raiz, "versiones/motor.almacen"));
if (motor.length !== version.bytes || createHash("sha256").update(motor).digest("hex") !== version.sha256) detener("motor.almacen no es el de version.json.");
if (leerMotor(motor).ficha.version !== version.version) detener("motor.almacen es de otra versión.");
const paquete = JSON.parse(await readFile(join(raiz, "package.json"), "utf8"));
if (paquete.version !== version.version) detener(`falta compilar la ${paquete.version} (npm run build && npm run versiones).`);
if (!version.novedades.length) detener("la versión no dice qué cambió (src/novedades.js).");

let antes = null;
if (git("ls-remote", "--heads", "origin", "produccion")) {
  git("fetch", "--quiet", "origin", "+refs/heads/produccion:refs/remotes/origin/produccion");
  antes = leerVersion(git("show", "origin/produccion:versiones/version.json"));
  if (orden(version.version, antes.version) <= 0) detener(`producción ya tiene la ${antes.version}.`);
  if (version.formato < antes.formato) detener(`la ${version.version} no lee los datos de la ${antes.version}.`);
}
console.log(`${antes ? antes.version : "(nada)"} → ${version.version} · ${version.novedades.join(" ")}`);
if (process.argv.includes("--revisar")) process.exit(0);
git("push", "origin", "HEAD:refs/heads/produccion");
console.log("Publicada. GitHub tarda hasta 5 minutos en entregarla.");
