// Hojas de estilo de la herramienta, en el orden en que se pegan en el HTML (Ronda 44, docs/sistema-de-diseno):
// las tres capas de Anaquel (base, carácter, piezas) y después las pantallas. Lo usan el build y las pruebas.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const HOJAS = ["src/anaquel/base.css", "src/anaquel/caracter.css", "src/anaquel/piezas.css", "src/estilos.css"];

/** Todo el CSS, en orden, con una marca de dónde empieza cada hoja. */
export function cssCompleto(raiz) {
  return HOJAS.map((hoja) => `/* ==== ${hoja} ==== */\n${readFileSync(join(raiz, hoja), "utf8")}`).join("\n");
}
