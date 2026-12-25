import { createContext } from "preact";
import { createPortal } from "preact/compat";
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { conPunto, sinMiles } from "../nucleo/decimal.js";
import { html } from "./html.js";
import { Icono } from "./iconos.js";
import { useMenuContextual } from "./menuContextual.js";
import { Busqueda, Cargando, Desplegable, Vacio, dejarSalir } from "./piezas.js";

export { Busqueda, Cargando, Desplegable, Progreso, Vacio, dejarSalir } from "./piezas.js";

export const ContextoSesion = createContext(null);

/** La sesión y un contador que cambia cada vez que algo cambia (para volver a dibujar). */
export function useSesion() {
  const sesion = useContext(ContextoSesion);
  const [, setVersion] = useState(sesion.version);
  useEffect(() => sesion.suscribir(setVersion), [sesion]);
  return sesion;
}

export const formatoNumero = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 });
export const num = (v) => (v === null || v === undefined || v === "" ? "" : formatoNumero.format(v));

export function Tarjeta({ titulo, children, acciones, clase = "" }) {
  return html`<section class=${`tarjeta ${clase}`}>
    ${titulo || acciones
      ? html`<header class="tarjeta-cabeza">
          ${titulo ? html`<h2>${titulo}</h2>` : null}
          ${acciones ? html`<div class="acciones">${acciones}</div>` : null}
        </header>`
      : null}
    ${children}
  </section>`;
}

export function Aviso({ tipo = "info", titulo, children }) {
  return html`<div class=${`aviso aviso-${tipo}`} role=${tipo === "error" ? "alert" : "status"}>
    ${titulo ? html`<strong>${titulo}</strong>` : null}
    <div>${children}</div>
  </div>`;
}

export function Dato({ etiqueta, valor, detalle, tono }) {
  return html`<div class=${`dato ${tono ? `dato-${tono}` : ""}`}>
    <span class="dato-etiqueta">${etiqueta}</span>
    <span class="dato-valor">${valor ?? "—"}</span>
    ${detalle ? html`<span class="dato-detalle">${detalle}</span>` : null}
  </div>`;
}

export function Insignia({ tono = "neutro", children }) {
  return html`<span class=${`insignia insignia-${tono}`}>${children}</span>`;
}

/** Botón de Anaquel. `ocupado`: muestra la carga al principio, no recibe otro clic y lo anuncia (aria-busy). */
export function Boton({ tipo = "secundario", tamano = "", ocupado = false, children, ...props }) {
  return html`<button type="button" class=${`boton boton-${tipo} ${tamano ? `boton-${tamano}` : ""}`} aria-busy=${ocupado ? "true" : undefined} ...${props}>
    ${ocupado ? html`<${Cargando} tam="chica" />` : null}${children}
  </button>`;
}

/** Botón que abre el selector de archivos. Con `varios`, `alElegir` recibe la lista de archivos. */
export function ElegirArchivo({ etiqueta, acepta, alElegir, tipo = "secundario", deshabilitado, varios = false }) {
  return html`<label class=${`boton boton-${tipo} ${deshabilitado ? "deshabilitado" : ""}`}>
    ${etiqueta}
    <input
      type="file"
      accept=${acepta}
      multiple=${varios}
      disabled=${deshabilitado}
      onChange=${(e) => {
        const archivos = [...(e.currentTarget.files ?? [])];
        e.currentTarget.value = "";
        if (!archivos.length) return;
        if (varios) alElegir(archivos);
        else alElegir(archivos[0]);
      }}
      hidden
    />
  </label>`;
}

export function Detalles({ resumen, children, abierto = false }) {
  return html`<details class="detalles" open=${abierto}>
    <summary>${resumen}</summary>
    <div class="detalles-cuerpo">${children}</div>
  </details>`;
}

/**
 * Tabla con encabezado fijo (pieza «tabla» de Anaquel). columnas: [{ clave, titulo, numero, ancho, render, en, clase }];
 * `en` = desde qué ancho se ve la columna con `adaptable` ("ancha" ≥ 600, "amplia" ≥ 900, "angosta" < 600).
 * `menuFila` = menú de la fila (clic derecho, Mayús + F10); con `botonMenu`, también un botón ⋯ en cada fila.
 * `vacia` = texto (estado vacío compacto) o lo que se dibuja en su lugar.
 */
export function Tabla({
  columnas,
  filas,
  vacia = "Sin partidas.",
  limite = null,
  mostrarInicial = limite,
  alCambiarMostrar = null,
  claveFila = (f, i) => f.id ?? i,
  menuFila = null,
  botonMenu = false,
  adaptable = false,
  titulo,
}) {
  const menu = useMenuContextual();
  const [mostrar, setMostrar] = useState(mostrarInicial);
  const cambiarMostrar = (valor) => { setMostrar(valor); alCambiarMostrar?.(valor); };
  // Vuelve al límite solo si cambia el contenido (no en cada redibujo).
  const firma = `${filas.length}:${filas.length ? claveFila(filas[0], 0) : ""}:${filas.length ? claveFila(filas[filas.length - 1], filas.length - 1) : ""}`;
  const anterior = useRef({ firma, limite });
  useEffect(() => {
    if (anterior.current.firma !== firma || anterior.current.limite !== limite) cambiarMostrar(limite);
    anterior.current = { firma, limite };
  }, [firma, limite]);
  useEffect(() => setMostrar(mostrarInicial), [mostrarInicial]);
  const visibles = mostrar ? filas.slice(0, mostrar) : filas;
  if (!filas.length) return typeof vacia === "string" ? html`<${Vacio} compacto>${vacia}<//>` : vacia;
  // Con botón ⋯ (Anaquel), la fila no es una parada más del tabulador: el botón abre el mismo menú que el clic derecho.
  const conBoton = Boolean(menuFila && botonMenu);
  const clase = (c) => [c.numero ? "numero" : "", c.en ? `col-${c.en}` : "", c.clase ?? ""].filter(Boolean).join(" ");
  return html`<div class=${`tabla-contenedor ${adaptable ? "tabla-adaptable" : ""}`}>
      <table class="tabla" aria-label=${titulo}>
        <thead>
          <tr>
            ${columnas.map((c) => html`<th class=${clase(c)} style=${c.ancho ? `width:${c.ancho}` : ""}>${c.titulo}</th>`)}
            ${conBoton ? html`<th class="col-acciones"><span class="solo-lector">Acciones</span></th>` : null}
          </tr>
        </thead>
        <tbody>
          ${visibles.map((fila, i) => {
            const datos = menuFila ? () => menuFila(fila) : null;
            return html`<tr key=${claveFila(fila, i)} class=${fila._clase || ""} tabindex=${menuFila && !conBoton ? "0" : undefined}
              ...${datos ? menu(datos) : {}}>
              ${columnas.map((c) => html`<td class=${clase(c)}>${c.render ? c.render(fila) : fila[c.clave]}</td>`)}
              ${conBoton
                ? html`<td class="col-acciones">
                    <button type="button" class="boton-icono" ...${menu.desdeBoton(datos)}
                      aria-label=${`Acciones: ${menuFila(fila).titulo}`} title="Acciones (clic derecho en la fila)">
                      <${Icono} nombre="acciones" tam=${20} />
                    </button>
                  </td>`
                : null}
            </tr>`;
          })}
        </tbody>
      </table>
    </div>
    ${mostrar && filas.length > mostrar
      ? html`<div class="tabla-mas">
          <span>Se ven ${mostrar} de ${filas.length}</span>
          <${Boton} onClick=${() => cambiarMostrar(mostrar + limite)}>Ver ${Math.min(limite, filas.length - mostrar)} más<//>
          <${Boton} onClick=${() => cambiarMostrar(null)}>Ver todos<//>
        </div>`
      : null}`;
}

/** El buscador de las listas: la pieza Busqueda con el ancho de los filtros. */
export function Buscador({ valor, alCambiar, placeholder = "Buscar…" }) {
  return html`<${Busqueda} valor=${valor} alCambiar=${alCambiar} etiqueta=${placeholder} placeholder=${placeholder} clase="buscador" />`;
}

/** Filtro de texto: todas las palabras deben aparecer en alguno de los campos. */
export function useFiltroTexto(filas, texto, campos) {
  return useMemo(() => {
    const palabras = texto
      .toUpperCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .split(/\s+/)
      .filter(Boolean);
    if (!palabras.length) return filas;
    return filas.filter((f) => {
      const todo = campos
        .map((c) => f[c] ?? "")
        .join(" ")
        .toUpperCase()
        .normalize("NFKD")
        .replace(/\p{M}/gu, "");
      return palabras.every((p) => todo.includes(p));
    });
  }, [filas, texto]);
}

/**
 * Acomodo tipo masonry para una cuadrícula bento: cada celda ocupa las filas (de 4 px) que mide su
 * contenido, así las celdas bajas no dejan huecos. Se recalcula al cambiar el tamaño o las celdas.
 */
export function useMasonry(ref) {
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid || typeof ResizeObserver === "undefined") return undefined;
    let cuadro = 0;
    const acomodar = () => {
      cuadro = 0;
      const estilo = getComputedStyle(grid);
      const fila = parseFloat(estilo.gridAutoRows) || 4;
      const hueco = parseFloat(estilo.columnGap) || 0;
      for (const hijo of grid.children) {
        const alto = hijo.getBoundingClientRect().height;
        const filas = String(Math.max(1, Math.ceil((alto + hueco) / fila)));
        // Inicio automático: un "span" en el inicio (p. ej. .bento-ancha) anularía el del final y se enciman.
        if (hijo.dataset.filas !== filas) {
          hijo.dataset.filas = filas;
          hijo.style.gridRow = `auto / span ${filas}`;
        }
      }
    };
    const pedir = () => {
      if (!cuadro) cuadro = requestAnimationFrame(acomodar);
    };
    const ro = new ResizeObserver(pedir);
    const observar = () => {
      ro.disconnect();
      ro.observe(grid);
      for (const hijo of grid.children) ro.observe(hijo);
      pedir();
    };
    acomodar();
    observar();
    const mo = new MutationObserver(observar);
    mo.observe(grid, { childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      if (cuadro) cancelAnimationFrame(cuadro);
    };
  }, []);
}

/** Cuadrícula bento con acomodo masonry. */
export function Bento({ clase = "", etiqueta, children }) {
  const ref = useRef(null);
  useMasonry(ref);
  return html`<div ref=${ref} class=${`bento masonry ${clase}`} aria-label=${etiqueta}>${children}</div>`;
}

/**
 * Atajo de teclado mientras el componente está en pantalla. `codigo` es la tecla física
 * (`KeyN`), así funciona con cualquier distribución de teclado. Si hay una ventana encima de
 * `raiz`, el atajo no hace nada.
 */
export function useAtajo({ alt = false, ctrl = false, codigo }, accion, raiz = null) {
  const ultima = useRef(accion);
  ultima.current = accion;
  useEffect(() => {
    const tecla = (e) => {
      if (e.repeat || e.code !== codigo || e.altKey !== alt || (e.ctrlKey || e.metaKey) !== ctrl || e.shiftKey) return;
      const ventanas = [...document.querySelectorAll(".ventana")];
      if (ventanas.length && !ventanas.some((v) => raiz?.current && v.contains(raiz.current))) return;
      if (raiz && !raiz.current) return;
      e.preventDefault();
      ultima.current(e);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [alt, ctrl, codigo]);
}

/**
 * Una tecla dibujada como la del teclado (Ronda 35, pedido del usuario): `<${Tecla}>Enter ↵<//>`. Para las ayudas de
 * atajos, donde se lee qué hay que apretar; dentro de un botón sigue `Teclas`.
 */
export function Tecla({ children, titulo }) {
  return html`<kbd class="tecla" title=${titulo}>${children}</kbd>`;
}

/**
 * Ayuda de atajos: cada atajo con sus teclas dibujadas y lo que hace. `atajos`: [{ teclas, texto }], donde `teclas` es
 * lo que se dibuja (teclas, «o», «+», el botón ＋…).
 */
export function AyudaAtajos({ atajos, clase = "" }) {
  return html`<ul class=${`ayuda-atajos ${clase}`} aria-hidden="true">
    ${atajos.map((a, i) => html`<li key=${i}><span class="atajo-teclas">${a.teclas}</span><span class="atajo-texto">${a.texto}</span></li>`)}
  </ul>`;
}

/** <kbd>Alt</kbd>+<kbd>N</kbd> */
export function Teclas({ teclas }) {
  return html`<span class="teclas">${teclas.map((t, i) => html`${i ? "+" : ""}<kbd>${t}</kbd>`)}</span>`;
}

const ENFOCABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** Lo que se alcanza con Tab dentro de `raiz`: visible, habilitado y fuera de lo inerte. */
export function enfocables(raiz) {
  return [...raiz.querySelectorAll(ENFOCABLE)].filter((el) => !el.closest("[inert]") && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
}

/** Las ventanas abiertas (sin las copias que se están yendo), de abajo hacia arriba. */
function ventanasAbiertas() {
  return [...document.querySelectorAll(".ventana")].filter((v) => !v.closest(".saliendo"));
}

function dejarSalida(fondo) {
  if (!fondo?.isConnected || !fondo.classList.contains("ventana-fondo") || fondo.classList.contains("cerrando")) return;
  // Lo que se va con ella (una lista abierta adentro) no sale aparte: ya va en la copia.
  fondo.setAttribute("data-saliendo", "");
  dejarSalir(fondo);
}

/**
 * Ventana en primer plano sobre la página, con el fondo oscurecido (diálogo modal del APG). Se cierra con ✕, con
 * Escape o con un clic fuera de ella. El foco no se escapa: Tab y Mayús + Tab dan la vuelta adentro, y al cerrarse
 * vuelve a quien la abrió. Por debajo de 600 px es hoja inferior (solo CSS).
 */
export function Ventana({ titulo, alCerrar, children, clase = "", etiqueta, cabeza = null, cerrando = false }) {
  const caja = useRef(null);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  // Antes de pintar: un Esc o un Tab apenas aparece la ventana ya le toca a ella.
  useLayoutEffect(() => {
    const previo = document.activeElement;
    const esLaDeArriba = () => ventanasAbiertas().at(-1) === caja.current;
    const tecla = (e) => {
      if (!caja.current || !esLaDeArriba()) return;
      if (e.key === "Tab") {
        // Atrapa el foco (APG): del último al primero y al revés.
        const lista = enfocables(caja.current);
        const activo = document.activeElement;
        const adentro = caja.current.contains(activo);
        if (!lista.length) {
          e.preventDefault();
          caja.current.focus();
        } else if (e.shiftKey && (!adentro || activo === lista[0] || activo === caja.current)) {
          e.preventDefault();
          lista.at(-1).focus();
        } else if (!e.shiftKey && (!adentro || activo === lista.at(-1))) {
          e.preventDefault();
          lista[0].focus();
        }
        return;
      }
      // Escape primero cierra la lista abierta de un campo; la ventana, después (solo la de arriba).
      if (e.key !== "Escape" || caja.current.querySelector(".resultados")) return;
      e.stopPropagation();
      cerrar.current();
    };
    // Si el foco cae en la página de atrás (un clic de programa, un lector de pantalla), vuelve a la ventana.
    const foco = (e) => {
      if (!caja.current || !esLaDeArriba() || caja.current.contains(e.target)) return;
      if (e.target.closest?.('.avisos, .menu-contextual, [role="dialog"], .ventana-fondo')) return;
      caja.current.focus();
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("focusin", foco);
    document.body.classList.add("con-ventana");
    if (!caja.current?.contains(document.activeElement)) caja.current?.focus();
    const fondo = caja.current?.parentElement;
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("focusin", foco);
      const quedan = ventanasAbiertas().filter((v) => v !== caja.current);
      if (!quedan.length) document.body.classList.remove("con-ventana");
      dejarSalida(fondo);
      if (previo && document.contains(previo)) previo.focus?.({ preventScroll: true });
    };
  }, []);
  // Siempre sobre toda la página (aunque se abra dentro de otra ventana o de un contenedor).
  return createPortal(
    html`<div
    class=${`ventana-fondo ${cerrando ? "cerrando" : ""}`}
    onMouseDown=${(e) => {
      if (e.target === e.currentTarget) alCerrar();
    }}
  >
    <div class=${`ventana ${clase}`} role="dialog" aria-modal="true" aria-label=${etiqueta ?? titulo} tabindex="-1" ref=${caja}>
      <header class="ventana-cabeza">
        ${cabeza ?? html`<h2>${titulo}</h2>`}
        <button type="button" class="ventana-cerrar" onClick=${alCerrar} title="Cerrar (Esc)" aria-label="Cerrar"><${Icono} nombre="cerrar" tam=${20} /></button>
      </header>
      <div class="ventana-cuerpo">${children}</div>
    </div>
  </div>`,
    document.body,
  );
}

/**
 * Botones de opción en fila (un solo valor elegido): grupo de radio del APG. Tab entra a la opción elegida; las
 * flechas cambian la opción (y la eligen), Inicio y Fin van a la primera y a la última.
 */
export function Segmentos({ etiqueta, valor, opciones, alCambiar }) {
  const claves = Object.keys(opciones);
  const elegida = claves.includes(String(valor)) ? String(valor) : claves[0];
  const tecla = (e, i) => {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const j = paso ? (i + paso + claves.length) % claves.length : e.key === "Home" ? 0 : e.key === "End" ? claves.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    const grupo = e.currentTarget.parentElement;
    alCambiar(claves[j]);
    grupo.children[j]?.focus();
  };
  return html`<div class="segmentos-campo">
    ${etiqueta ? html`<span class="segmentos-etiqueta">${etiqueta}</span>` : null}
    <div class="segmentos" role="radiogroup" aria-label=${etiqueta}>
      ${claves.map(
        (clave, i) => html`<button
          type="button"
          role="radio"
          aria-checked=${String(valor) === clave}
          tabindex=${clave === elegida ? "0" : "-1"}
          class=${`segmento ${String(valor) === clave ? "activo" : ""}`}
          onClick=${() => alCambiar(clave)}
          onKeyDown=${(e) => tecla(e, i)}
        >
          ${opciones[clave]}
        </button>`,
      )}
    </div>
  </div>`;
}

export function confirmar(texto) {
  return window.confirm(texto);
}

/**
 * Lo escrito en un campo, en mayúsculas, sin que el cursor se vaya al final al corregir a media palabra. Va en el mismo
 * `onInput`: si las mayúsculas las pone el siguiente dibujo, el navegador manda el cursor al final en cada letra.
 */
export function enMayusculas(campo) {
  const { value, selectionStart, selectionEnd } = campo;
  const mayusculas = value.toUpperCase();
  if (mayusculas !== value) {
    campo.value = mayusculas;
    campo.setSelectionRange(selectionStart, selectionEnd);
  }
  return mayusculas;
}

/**
 * Campo de texto con lista de opciones (combobox). El padre calcula las opciones a partir
 * del texto. Flechas para moverse, Enter elige, Escape cierra.
 *   extra: { etiqueta, alElegir } → última opción fija (p. ej. "Otra clave…")
 *   alEnter(e): Enter con la lista cerrada o vacía
 *   alSalir(): al perder el foco (sin haber elegido de la lista)
 *   mayusculas: lo escrito pasa a mayúsculas en el momento
 */
export function Combo({
  id,
  valor,
  alEscribir,
  opciones,
  render,
  alElegir,
  clave = (o, i) => i,
  extra = null,
  placeholder = "",
  clase = "",
  ariaLabel,
  deshabilitado = false,
  alEnter = null,
  alSalir = null,
  abrirAlEnfocar = true,
  autoMarcar = true,
  mayusculas = false,
}) {
  const inicial = autoMarcar ? 0 : -1;
  const [abierto, setAbierto] = useState(false);
  const [marcado, setMarcado] = useState(inicial);
  const lista = useRef(null);
  useEffect(() => {
    lista.current?.querySelector("li.marcado")?.scrollIntoView?.({ block: "nearest" });
  }, [marcado, abierto]);
  const total = opciones.length + (extra ? 1 : 0);
  const elegir = (i) => {
    setAbierto(false);
    if (i < opciones.length) alElegir(opciones[i]);
    else extra?.alElegir();
  };
  const tecla = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!abierto) setAbierto(true);
      else setMarcado(Math.min(marcado + 1, total - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMarcado(Math.max(marcado - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (abierto && total && marcado >= 0) elegir(Math.min(marcado, total - 1));
      else {
        setAbierto(false);
        alEnter?.(e);
      }
    } else if (e.key === "Escape") {
      // Escape cierra primero la lista; la ventana de encima, con el siguiente Escape.
      if (abierto && total) e.stopPropagation();
      setAbierto(false);
    }
  };
  return html`<div class=${`combo ${clase}`}>
    <input
      id=${id}
      value=${valor}
      placeholder=${placeholder}
      disabled=${deshabilitado}
      autocomplete="off"
      role="combobox"
      aria-expanded=${abierto && total > 0}
      aria-label=${ariaLabel || placeholder}
      onInput=${(e) => {
        alEscribir(mayusculas ? enMayusculas(e.currentTarget) : e.currentTarget.value);
        setAbierto(true);
        setMarcado(inicial);
      }}
      onFocus=${() => {
        if (abrirAlEnfocar) setAbierto(true);
        setMarcado(inicial);
      }}
      onBlur=${() => {
        setAbierto(false);
        alSalir?.();
      }}
      onKeyDown=${tecla}
    />
    ${abierto && total
      ? html`<${Desplegable} refLista=${lista}>
          ${opciones.map(
            (o, i) => html`<li
              key=${clave(o, i)}
              role="option"
              aria-selected=${i === marcado}
              class=${i === marcado ? "marcado" : ""}
              onMouseDown=${(e) => {
                e.preventDefault();
                elegir(i);
              }}
            >
              ${render(o)}
            </li>`,
          )}
          ${extra
            ? html`<li
                class=${`manual ${marcado === opciones.length ? "marcado" : ""}`}
                role="option"
                onMouseDown=${(e) => {
                  e.preventDefault();
                  elegir(opciones.length);
                }}
              >
                ${extra.etiqueta}
              </li>`
            : null}
        <//>`
      : null}
  </div>`;
}

/** Pastilla de información (secundaria al dato principal). */
export function Pastilla({ tono = "neutro", titulo, children }) {
  return html`<span class=${`pastilla pastilla-${tono}`} title=${titulo}>${children}</span>`;
}

const sinAcentos = (t) =>
  String(t ?? "")
    .toUpperCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "");

/**
 * Lista desplegable con el estilo de la herramienta (sustituye a <select>, cuya lista la
 * dibuja el navegador y no se puede estilizar). opciones: [{ valor, etiqueta, detalle? }]
 */
/**
 * Lista desplegable (sustituye a <select>). mostrar(actual): contenido del botón (si no, la
 * etiqueta de la opción elegida); cada opción puede traer render() para dibujarse distinto.
 */
export function Lista({ id, valor, opciones, alCambiar, ariaLabel, placeholder = "— Elige —", clase = "", deshabilitado = false, mostrar = null, titulo }) {
  const [abierta, setAbierta] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const lista = useRef(null);
  const igual = (o) => String(o.valor ?? "") === String(valor ?? "");
  const actual = opciones.find(igual);
  useEffect(() => {
    lista.current?.querySelector("li.marcado")?.scrollIntoView?.({ block: "nearest" });
  }, [marcado, abierta]);
  const abrir = () => {
    setMarcado(Math.max(0, opciones.findIndex(igual)));
    setAbierta(true);
  };
  const elegir = (o) => {
    setAbierta(false);
    if (!igual(o)) alCambiar(o.valor);
  };
  const tecla = (e) => {
    if (!abierta) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        abrir();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setMarcado(Math.min(marcado + 1, opciones.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMarcado(Math.max(marcado - 1, 0));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (opciones[marcado]) elegir(opciones[marcado]);
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.stopPropagation(); // solo cierra la lista, no la ventana de encima
      setAbierta(false);
    } else if (e.key.length === 1) {
      // Salta a la siguiente opción que empieza con esa letra.
      const letra = sinAcentos(e.key);
      const orden = [...opciones.keys()].map((i) => (marcado + 1 + i) % opciones.length);
      const i = orden.find((j) => sinAcentos(opciones[j].etiqueta).trim().startsWith(letra));
      if (i !== undefined) setMarcado(i);
    }
  };
  // El nombre incluye lo que se ve en el botón (WCAG 2.5.3): «Contenedor: #2», no solo «Contenedor».
  return html`<div class=${`lista ${clase}`}>
    <button
      type="button"
      id=${id}
      class="lista-boton"
      aria-haspopup="listbox"
      aria-expanded=${abierta}
      aria-label=${ariaLabel && !mostrar ? `${ariaLabel}: ${actual ? actual.etiqueta : placeholder}` : ariaLabel}
      title=${titulo}
      disabled=${deshabilitado}
      onClick=${() => (abierta ? setAbierta(false) : abrir())}
      onKeyDown=${tecla}
      onBlur=${() => setAbierta(false)}
    >
      ${mostrar ? mostrar(actual) : html`<span class=${`lista-valor ${actual ? "" : "lista-sin-valor"}`}>${actual ? actual.etiqueta : placeholder}</span>`}
      <span class="lista-flecha" aria-hidden="true">▾</span>
    </button>
    ${abierta && opciones.length
      ? html`<${Desplegable} refLista=${lista}>
          ${opciones.map(
            (o, i) => html`<li
              key=${String(o.valor ?? "")}
              role="option"
              aria-selected=${igual(o)}
              class=${`${i === marcado ? "marcado" : ""} ${igual(o) ? "elegida" : ""}`}
              onMouseDown=${(e) => {
                e.preventDefault();
                elegir(o);
              }}
            >
              ${o.render ? o.render() : html`<span>${o.etiqueta}</span>${o.detalle ? html`<span class="res-detalle">${o.detalle}</span>` : null}`}
            </li>`,
          )}
        <//>`
      : null}
  </div>`;
}

/**
 * Campo de una cantidad (Ronda 46). Muestra lo tecleado tal cual y entrega con `alCambiar(valor)` la cantidad con punto
 * decimal («1,5» → «1.5»). «1,250» no se adivina: se entrega igual (la validación lo para) y junto al campo aparece
 * «Sin coma: 1250», que lo pone y regresa el foco. Lo demás (`disabled`, `placeholder`, `onKeyDown`…) va al `<input>`.
 */
export function CampoCantidad({ id, valor, alCambiar, clase = "", ariaLabel, invalido = false, ...props }) {
  const propio = useId();
  const campo = useRef(null);
  const [escrito, setEscrito] = useState(null); // { texto, valor }: lo tecleado y lo que se entregó
  const deFuera = String(valor ?? "");
  // Si el valor ya no es el que se entregó (Deshacer, Copilot, otro borrador), se ve el de fuera.
  const mostrado = escrito !== null && escrito.valor.trim() === deFuera.trim() ? escrito.texto : deFuera;
  const corregida = sinMiles(mostrado);
  const aviso = `${id || propio}-sin-coma`;
  // Con poca altura el botón puede salir debajo de lo que se ve de la lista.
  useEffect(() => {
    if (corregida !== null) document.getElementById(aviso)?.scrollIntoView({ block: "nearest" });
  }, [corregida === null]);
  const entregar = (texto) => {
    const nuevo = conPunto(texto);
    setEscrito({ texto, valor: nuevo });
    alCambiar(nuevo);
  };
  return html`<div class="campo-cantidad">
    <input
      ...${props}
      ref=${campo}
      id=${id}
      class=${clase}
      inputmode="decimal"
      autocomplete="off"
      value=${mostrado}
      aria-label=${ariaLabel}
      aria-invalid=${invalido || corregida !== null ? "true" : undefined}
      aria-describedby=${corregida !== null ? aviso : undefined}
      onInput=${(e) => entregar(e.currentTarget.value)}
    />
    <span class="campo-cantidad-aviso" aria-live="polite">
      ${corregida !== null
        ? html`<button
            type="button"
            id=${aviso}
            class="boton-sin-coma"
            disabled=${props.disabled}
            onClick=${() => {
              entregar(corregida);
              campo.current?.focus();
            }}
          >Sin coma: ${corregida}</button>`
        : null}
    </span>
  </div>`;
}

/** Campo de texto libre con sugerencias (sustituye a <input list> + <datalist>). */
export function CampoSugerido({ id, valor, alCambiar, sugerencias, placeholder = "", ariaLabel, clase = "", limite = 12, mayusculas = false }) {
  const texto = valor ?? "";
  const opciones = useMemo(() => {
    const palabras = sinAcentos(texto).split(/\s+/).filter(Boolean);
    const exacto = sinAcentos(texto).trim();
    return sugerencias
      .filter((x) => sinAcentos(x).trim() !== exacto && palabras.every((w) => sinAcentos(x).includes(w)))
      .slice(0, limite);
  }, [texto, sugerencias, limite]);
  return html`<${Combo}
    id=${id}
    clase=${clase}
    valor=${texto}
    alEscribir=${alCambiar}
    opciones=${opciones}
    clave=${(x) => x}
    render=${(x) => x}
    alElegir=${alCambiar}
    placeholder=${placeholder}
    ariaLabel=${ariaLabel || placeholder}
    autoMarcar=${false}
    mayusculas=${mayusculas}
  />`;
}
