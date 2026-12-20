// Piezas de Anaquel que no existían (Ronda 44, docs/sistema-de-diseno/README.md §5): búsqueda, progreso, carga y
// estado vacío. Solo interfaz: reciben valores y avisan cambios, no saben nada del almacén.

import { useLayoutEffect, useRef } from "preact/hooks";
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

/**
 * Al quitarse algo que flota (una ventana, el cajón del menú), una copia se queda encima con la clase `saliendo` y se
 * va con su animación (--mov-sale, más corta que la de entrada): nada se quita de golpe y quien lo usa no espera a que
 * termine. La copia no recibe foco ni clics. `copiarEstilo`: propiedades que dependen de dónde estaba (su `top`);
 * `sinClases`: las que la harían pasar por el original (el menú que sale no es `.navegacion`); `fija`: en el mismo
 * lugar de la pantalla (una lista que se acomodaba bajo su campo).
 */
export function dejarSalir(nodo, { copiarEstilo = [], sinClases = [], fija = false } = {}) {
  if (!nodo?.isConnected) return;
  const caja = fija ? nodo.getBoundingClientRect() : null;
  const copia = nodo.cloneNode(true);
  copia.classList.remove(...sinClases);
  copia.classList.add("saliendo");
  copia.setAttribute("aria-hidden", "true");
  copia.inert = true;
  const antes = nodo.querySelectorAll("*"), despues = copia.querySelectorAll("*");
  const desplazados = [];
  antes.forEach((el, i) => {
    if (el.scrollTop || el.scrollLeft) desplazados.push([despues[i], el.scrollTop, el.scrollLeft]);
    if ("value" in el && el.value !== undefined && despues[i] && "value" in despues[i]) {
      try { despues[i].value = el.value; } catch { /* un input de archivo no deja poner valor */ }
    }
    if (el.checked !== undefined && despues[i]) despues[i].checked = el.checked;
  });
  // Sin ids ni nombres: que nadie encuentre la copia en lugar de lo que se abra después.
  for (const el of copia.querySelectorAll("[id], [name]")) {
    el.removeAttribute("id");
    el.removeAttribute("name");
  }
  const calculado = getComputedStyle(nodo);
  for (const propiedad of copiarEstilo) copia.style.setProperty(propiedad, calculado.getPropertyValue(propiedad));
  // `fija`: la copia va en el mismo lugar de la pantalla aunque el original se acomodaba dentro de otra cosa.
  if (caja) Object.assign(copia.style, { position: "fixed", top: `${caja.top}px`, left: `${caja.left}px`, right: "auto", bottom: "auto",
    width: `${caja.width}px`, height: `${caja.height}px`, margin: "0" });
  document.body.append(copia);
  for (const [el, arriba, izquierda] of desplazados) el.scrollTo?.(izquierda, arriba);
  let quitada = false;
  const quitar = () => {
    if (quitada) return;
    quitada = true;
    copia.remove();
  };
  copia.addEventListener("animationend", (e) => e.target === copia && quitar());
  setTimeout(quitar, 600);
}

/**
 * Lista desplegable (`ul.resultados`, APG listbox) de `Lista` y `Combo`: aparece con un fundido rápido y, al cerrarse,
 * se va en 100 ms (una copia en su lugar). `refLista` recibe el elemento, para desplazar la opción marcada.
 */
export function Desplegable({ refLista, children }) {
  const propio = useRef(null);
  useLayoutEffect(() => () => {
    const nodo = propio.current;
    if (nodo?.isConnected && !nodo.closest("[data-saliendo]")) dejarSalir(nodo, { fija: true });
  }, []);
  const poner = (nodo) => {
    propio.current = nodo;
    if (refLista) refLista.current = nodo;
  };
  return html`<ul class="resultados" role="listbox" ref=${poner}>${children}</ul>`;
}
