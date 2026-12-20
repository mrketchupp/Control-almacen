// Inventario abierto (DLTA o GSM): el selector de la cabecera y el aviso cuando un archivo
// parece del otro. Cada inventario tiene su propia base en el navegador; cambiar no mezcla nada.

import { INVENTARIOS, deOtroInventario } from "../nucleo/inventarios.js";
import { confirmar, useSesion } from "./componentes.js";
import { html } from "./html.js";

/**
 * DLTA | GSM: el activo va en su color; el otro se abre en esta misma pestaña. Con el menú lateral completo va arriba
 * del menú, junto a «Contraer menú» (Ronda 35, sin la palabra «Inventario»); con el menú de íconos, en la cabecera.
 * Ronda 43: el otro se abre en la misma sección (`rutaEnOtroInventario` en app.js) y el foco vuelve al selector.
 */
export function SelectorInventario({ conEtiqueta = true }) {
  const sesion = useSesion();
  if (!sesion.cambiarInventario) return null;
  const actual = sesion.inventario.id;
  const cambiar = async (id) => {
    if (id === actual || sesion.ocupado) return;
    const conFoco = Boolean(document.activeElement?.closest?.(".selector-inventario"));
    await sesion.tarea(`Abriendo el inventario ${id}…`, () => sesion.cambiarInventario(id));
    // La herramienta se dibujó de nuevo: el foco seguía en un botón que ya no existe.
    if (conFoco) document.querySelector('.selector-inventario [aria-checked="true"]')?.focus();
  };
  return html`<div class="selector-inventario" role="radiogroup" aria-label="Inventario">
    ${conEtiqueta ? html`<span class="selector-inventario-etiqueta">Inventario</span>` : null}
    ${INVENTARIOS.map(
      (i) => html`<button
        type="button"
        role="radio"
        aria-checked=${i.id === actual}
        class=${`inventario-opcion ${i.id === actual ? "activo" : ""}`}
        title=${i.id === actual ? `Estás en ${i.id}: vales, inventario, respaldos y conciliación de ${i.id}` : `Abrir ${i.id} (sus datos van por separado)`}
        onClick=${() => cambiar(i.id)}
      >
        ${i.id}
      </button>`,
    )}
  </div>`;
}

/**
 * Antes de leer un archivo: si su nombre dice que es del otro inventario (p. ej. "…DLTA…" estando en
 * GSM), pide confirmar. @returns true si se sigue
 */
export function seguirConArchivo(sesion, nombre) {
  const aqui = sesion.inventario.id;
  const otro = deOtroInventario(nombre, aqui);
  if (!otro) return true;
  return confirmar(
    `«${nombre}» parece del inventario ${otro} y estás en ${aqui}.\n\n¿Seguro que es de ${aqui}? Si no, cancela y cámbiate a ${otro} (DLTA | GSM, arriba a la izquierda).`,
  );
}
