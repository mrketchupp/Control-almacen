// Crea el candado de la herramienta publicada (versiones/cerradura.json) con una frase.
//
//   FRASE="tres palabras cualquiera" node scripts/cerradura.mjs
//
// La frase no se guarda en ningún archivo y no hace falta para publicar versiones. Un candado nuevo hace que todas las
// computadoras pidan la frase nueva al actualizarse (mientras, pueden seguir con la versión que tienen).

import { writeFile } from "node:fs/promises";
import { abrirCerradura, crearCerradura } from "../src/llave/formato.js";

const frase = process.env.FRASE;
if (!frase) {
  console.error('Falta la frase: FRASE="…" node scripts/cerradura.mjs');
  process.exit(1);
}
const cerradura = await crearCerradura(frase);
if (!(await abrirCerradura(cerradura, frase))) throw new Error("El candado no abre con su propia frase.");
await writeFile(new URL("../versiones/cerradura.json", import.meta.url), `${JSON.stringify(cerradura, null, 2)}\n`);
console.log(`versiones/cerradura.json · candado ${cerradura.id}`);
