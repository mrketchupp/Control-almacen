// Piezas de Anaquel que no existían (Ronda 44, docs/sistema-de-diseno/README.md §5): búsqueda, progreso, carga y
// estado vacío. Solo interfaz: reciben valores y avisan cambios, no saben nada del almacén.

import { html } from "./html.js";
import { Icono } from "./iconos.js";

/**
 * Búsqueda: lupa, campo y ✕ para borrar. Esc borra lo escrito; si ya está vacío, Esc sigue su camino (cierra la
 * ventana, por ejemplo).
 */
export function Busqueda({ valor, alCambiar, etiqueta = "Buscar", placeholder = etiqueta, id, clase = "", alEnter }) {
  const borrar = (e) => {
    alCambiar("");
    e.currentTarget.closest(".busqueda")?.querySelector("input")?.focus();
  };
  return html`<div class=${`busqueda ${clase}`}>
    <${Icono} nombre="buscar" tam=${20} />
    <input
      type="search"
      id=${id}
      value=${valor}
      placeholder=${placeholder}
      aria-label=${etiqueta}
      autocomplete="off"
      spellcheck=${false}
      onInput=${(e) => alCambiar(e.currentTarget.value)}
      onKeyDown=${(e) => {
        if (e.key === "Escape" && valor) {
          e.preventDefault();
          e.stopPropagation();
          alCambiar("");
        } else if (e.key === "Enter") alEnter?.(e);
      }}
    />
    ${valor ? html`<button type="button" class="busqueda-borrar" aria-label="Borrar búsqueda" title="Borrar (Esc)" onClick=${borrar}><${Icono} nombre="cerrar" tam=${18} /></button>` : null}
  </div>`;
}

/**
 * Progreso lineal de M3. Con `valor` (0…`max`) avanza continuo; sin valor, indeterminado. Lo anuncia el lector de
 * pantalla (role="progressbar" con su valor y una etiqueta que dice qué avanza).
 */
export function Progreso({ valor = null, max = 100, etiqueta, clase = "" }) {
  const indeterminado = valor === null || valor === undefined || !Number.isFinite(Number(valor));
  const avance = indeterminado ? 0 : Math.max(0, Math.min(100, (Number(valor) / (Number(max) || 1)) * 100));
  return html`<div
    class=${`progreso ${indeterminado ? "indeterminado" : ""} ${clase}`}
    role="progressbar"
    aria-label=${etiqueta}
    aria-valuemin=${indeterminado ? undefined : 0}
    aria-valuemax=${indeterminado ? undefined : max}
    aria-valuenow=${indeterminado ? undefined : valor}
    style=${{ "--avance": avance.toFixed(2) }}
  >
    <span class="progreso-valor"></span>
    <span class="progreso-pista"></span>
  </div>`;
}

/** Carga: un giro (con reducir movimiento, late). `texto` lo lee el lector de pantalla; corto («Guardando»). */
export function Cargando({ tam = "", texto, clase = "" }) {
  const giro = html`<span class=${`cargando ${tam ? `cargando-${tam}` : ""} ${clase}`} aria-hidden="true"></span>`;
  return texto ? html`<span role="status" class="cargando-con-texto">${giro}<span class="solo-lector">${texto}</span></span>` : giro;
}

/** Estado vacío: una línea que dice qué falta y, si hay, el botón con qué hacer. */
export function Vacio({ icono = "caja", children, accion = null, compacto = false }) {
  return html`<div class=${`vacio-pieza ${compacto ? "compacto" : ""}`}>
    ${compacto ? null : html`<${Icono} nombre=${icono} tam=${40} />`}
    <p>${children}</p>
    ${accion}
  </div>`;
}
