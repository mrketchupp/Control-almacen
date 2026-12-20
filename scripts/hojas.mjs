// Hojas de estilo de la herramienta, en el orden en que se pegan en el HTML (Ronda 44, docs/sistema-de-diseno):
// las tres capas de Anaquel (base, carácter, piezas) y después las pantallas. Lo usan el build y las pruebas.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const HOJAS = ["src/anaquel/base.css", "src/anaquel/caracter.css", "src/anaquel/piezas.css", "src/estilos.css", "src/pantallas/inventario.css"];

/** La página de muestra del sistema (dist/Anaquel.html): lo de la herramienta más su propio acomodo. */
export const HOJAS_MUESTRA = [...HOJAS, "src/muestra/muestra.css"];

/** Todo el CSS, en orden, con una marca de dónde empieza cada hoja. */
export function cssCompleto(raiz, hojas = HOJAS) {
  return hojas.map((hoja) => `/* ==== ${hoja} ==== */\n${readFileSync(join(raiz, hoja), "utf8")}`).join("\n");
}
