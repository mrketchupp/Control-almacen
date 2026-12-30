import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { SIN_RESPUESTA } from "../almacen/archivos.js";
import { hoyIso, fmtFechaHora } from "../nucleo/fechas.js";
import { agregarAlmacenista, almacenistas, fijarUsuarioEnTurno, lineasPorUbicar } from "../servicios/consultas.js";
import { esPruebas } from "../almacen/llave.js";
import { BannerActualizacion } from "./actualizacion.js";
import { Boton, Cargando, ContextoSesion, Lista, Ventana, dejarSalir, useSesion } from "./componentes.js";
import { html } from "./html.js";
import { MenusContextuales } from "./menuContextual.js";
import { Icono } from "./iconos.js";
import { AvisoNoGuardado } from "./avisoGuardado.js";
import { irArriba } from "./desplazamiento.js";
import { SeccionSegura } from "./seccionSegura.js";
import { SelectorInventario } from "./inventario.js";
import { PaginaAyuda } from "./paginas/ayuda.js";
import { PaginaExportar } from "./paginas/exportar.js";
import { PaginaHistorial } from "./paginas/historial.js";
import { capturarHistorialAntesDeNavegar } from "./memoriaHistorial.js";
import { PaginaInicio } from "./paginas/inicio.js";
import { PaginaInventario } from "./paginas/inventario.js";
import { PaginaPendientes } from "./paginas/pendientes.js";
import { PaginaPrimeraCarga } from "./paginas/primeraCarga.js";
import { PaginaRespaldos } from "./paginas/respaldos.js";
import { PaginaAjustes } from "./paginas/ajustes.js";
import { PaginaAreas } from "./paginas/areas.js";
import { PaginaConciliacion } from "./paginas/conciliacion.js";
import { PaginaConteo } from "./paginas/conteo.js";
import { PaginaEntrada } from "./paginas/entrada.js";
import { PaginaValesEntrada } from "./paginas/entradas.js";
import { PaginaEtiquetas } from "./paginas/etiquetas.js";
import { PaginaReporte } from "./paginas/reporte.js";
import { PaginaVale } from "./paginas/vale.js";
import { PaginaValesSalida } from "./paginas/vales.js";
import { valesPorEnviar } from "../servicios/vales.js";
import { personalizacion } from "../servicios/preferencias.js";
import { aplicarPersonalizacion } from "./tema.js";

// grupo "mas": se abren en la vista "Ajustes y más" (en primer plano, sobre la página en la que
// estabas) para que el menú sea corto.
const PAGINAS = {
  inicio: { titulo: "Inicio", componente: PaginaInicio, icono: "inicio" },
  carga: { titulo: "Primera carga", componente: PaginaPrimeraCarga, soloVacia: true, icono: "carga" },
  vales: { titulo: "Vales de salida", componente: PaginaValesSalida, requiereDatos: true, icono: "salida" },
  entradas: { titulo: "Vales de entrada", componente: PaginaValesEntrada, requiereDatos: true, icono: "entrada" },
  historial: { titulo: "Historial de vales", componente: PaginaHistorial, requiereDatos: true, icono: "historial" },
  vale: { titulo: "Vale", componente: PaginaVale, requiereDatos: true, oculta: true },
  entrada: { titulo: "Entrada", componente: PaginaEntrada, requiereDatos: true, oculta: true },
  inventario: { titulo: "Inventario", componente: PaginaInventario, requiereDatos: true, icono: "inventario" },
  conteo: { titulo: "Conteo físico", componente: PaginaConteo, requiereDatos: true, icono: "conteo" },
  etiquetas: { titulo: "Etiquetas", componente: PaginaEtiquetas, requiereDatos: true, icono: "etiqueta" },
  reporte: { titulo: "Reporte diario", componente: PaginaReporte, requiereDatos: true, icono: "reporte" },
  conciliacion: { titulo: "Conciliación AX", componente: PaginaConciliacion, requiereDatos: true, icono: "balanza" },
  pendientes: { titulo: "Pendientes", componente: PaginaPendientes, requiereDatos: true, icono: "pendientes", soloConAviso: true },
  exportar: { titulo: "Exportar y enviar", componente: PaginaExportar, requiereDatos: true, grupo: "mas", icono: "exportar", detalle: "Libros de Excel y SharePoint" },
  areas: { titulo: "Áreas y personas", componente: PaginaAreas, requiereDatos: true, grupo: "mas", icono: "personas", detalle: "Plantillas del vale y personal" },
  ajustes: { titulo: "Ajustes", componente: PaginaAjustes, requiereDatos: true, grupo: "mas", icono: "ajustes", detalle: "Personalización, vale impreso, carpetas y versión" },
  respaldos: { titulo: "Respaldos", componente: PaginaRespaldos, grupo: "mas", icono: "respaldos", detalle: "Copias en tu carpeta de OneDrive" },
  ayuda: { titulo: "Ayuda", componente: PaginaAyuda, grupo: "mas", icono: "ayuda", detalle: "Preguntas y dónde quedan los datos" },
};

function paginaDeHash(hash = location.hash) {
  const clave = hash.replace(/^#\/?/, "").split("/")[0];
  return PAGINAS[clave] ? clave : "inicio";
}

const esDeMas = (hash) => PAGINAS[paginaDeHash(hash)].grupo === "mas";

/**
 * Ronda 43 (pedido del usuario): al cambiar de inventario se queda en la misma sección (el reporte del mismo día, los
 * vales, el historial…). Un vale o una entrada de este inventario (`#vale/12`, `#entrada/3/corregir`) no existe en el
 * otro: va a su pestaña del historial. Si el otro aún no tiene datos, a Inicio (y lo que solo es sin datos, al revés).
 * @param vacio  el otro inventario no tiene datos (sin primera carga)
 */
export function rutaEnOtroInventario(hash, { vacio = false } = {}) {
  const [clave] = String(hash ?? "").replace(/^#\/?/, "").split("/");
  const ruta = clave === "vale" ? "#historial/salidas" : clave === "entrada" ? "#historial/entradas" : PAGINAS[clave] ? hash : "#inicio";
  const pagina = PAGINAS[paginaDeHash(ruta)];
  if (vacio ? pagina.requiereDatos : pagina.soloVacia) return "#inicio";
  // `#inicio/cero` y `#inicio/respaldo` son caminos de la bienvenida: con datos no se usan.
  if (!vacio && clave === "inicio") return "#inicio";
  return ruta;
}

export function irA(pagina) {
  location.hash = `#${pagina}`;
}

function SelectorUsuario() {
  const sesion = useSesion();
  const estado = sesion.estado;
  if (!estado) return null;
  const actual = sesion.usuario;
  const opciones = almacenistas(estado);
  if (actual && !opciones.includes(actual)) opciones.unshift(actual);
  const cambiar = async (valor) => {
    if (valor === "__nuevo__") {
      const nombre = (window.prompt("Nombre del almacenista (como firma los vales):") || "").trim().toUpperCase();
      if (!nombre) return;
      await sesion.tarea("Guardando…", () =>
        sesion.almacen.modificar((e) => {
          agregarAlmacenista(e, nombre);
          fijarUsuarioEnTurno(e, nombre);
        }),
      );
      return;
    }
    await sesion.tarea("Guardando…", () => sesion.almacen.modificar((e) => fijarUsuarioEnTurno(e, valor || null)));
  };
  return html`<label class="usuario">
    <span>En turno</span>
    <${Lista}
      clase="lista-usuario"
      valor=${actual || ""}
      alCambiar=${cambiar}
      ariaLabel="Almacenista en turno"
      placeholder="— Elige —"
      opciones=${[...opciones.map((n) => ({ valor: n, etiqueta: n })), { valor: "__nuevo__", etiqueta: "＋ Agregar almacenista…" }]}
    />
  </label>`;
}

function EstadoGuardado() {
  const sesion = useSesion();
  if (!sesion.estado) return null;
  const ultimo = sesion.ultimoRespaldo;
  let tono = "ok";
  let texto = ultimo ? `Respaldo: ${fmtFechaHora(ultimo.fecha_hora)}` : "Sin respaldos";
  if (!ultimo || ultimo.fecha_hora.slice(0, 10) !== hoyIso()) tono = "alerta";
  if (sesion.carpeta && sesion.permiso !== "granted") {
    tono = "alerta";
    texto = "Carpeta de respaldos sin permiso";
  }
  return html`<a class=${`estado-guardado estado-${tono}`} href="#respaldos" title="Ver respaldos">
    <span class="punto"></span>${texto}
  </a>`;
}

// Como las notificaciones de iOS y Android: ícono del tipo, título corto que se entiende de un vistazo, el
// detalle debajo y las acciones como botones. El tiempo se ve en una barra y se detiene mientras se lee.
const TIPOS_AVISO = {
  exito: { titulo: "Listo", icono: "ok" },
  info: { titulo: "Aviso", icono: "info" },
  advertencia: { titulo: "Atención", icono: "alerta" },
  error: { titulo: "No se pudo", icono: "error" },
};

/** "Listo: marcado como subido." con título "Listo" → "Marcado como subido." (sin repetir el título). */
export function cuerpoDeAviso(titulo, texto) {
  const sin = String(texto ?? "").replace(new RegExp(`^${titulo}\\s*[:.,!]\\s*`, "i"), "");
  return sin ? sin[0].toUpperCase() + sin.slice(1) : String(texto ?? "");
}

/**
 * Un aviso dentro de su hueco (Ronda 35): al quitarse (`aviso.saliendo`), el aviso se desvanece y el hueco se cierra, así
 * los demás se recorren suave. Mientras sale ya no se puede tocar ni lo leen los lectores de pantalla.
 */
function Aviso({ aviso }) {
  const sesion = useSesion();
  const tipo = TIPOS_AVISO[aviso.tipo] ?? TIPOS_AVISO.info;
  const pausar = () => sesion.pausarAviso(aviso.id);
  const reanudar = (e) => {
    if (e.type === "focusout" && e.currentTarget.contains(e.relatedTarget)) return;
    sesion.reanudarAviso(aviso.id);
  };
  return html`<div class=${`toast-hueco ${aviso.saliendo ? "saliendo" : ""}`} aria-hidden=${aviso.saliendo ? "true" : undefined} inert=${aviso.saliendo || undefined}>
  <div class="toast-hueco-dentro">
  <div
    class=${`toast toast-${aviso.tipo}`}
    role=${aviso.tipo === "error" ? "alert" : "status"}
    onMouseEnter=${pausar}
    onMouseLeave=${reanudar}
    onFocusIn=${pausar}
    onFocusOut=${reanudar}
  >
    <span class="toast-icono"><${Icono} nombre=${tipo.icono} tam=${22} /></span>
    <div class="toast-texto">
      <strong class="toast-titulo">${tipo.titulo}</strong>
      <span class="toast-cuerpo">${cuerpoDeAviso(tipo.titulo, aviso.texto)}</span>
      ${aviso.accion
        ? html`<div class="toast-acciones">
            <button
              type="button"
              class="boton boton-secundario toast-accion"
              onClick=${() => {
                sesion.quitarAviso(aviso.id);
                // Una acción con su propio «ocupado» (p. ej. «Guardar en Descargas») no lleva otro encima.
                if (aviso.accion.ocupado) aviso.accion.alHacer();
                else sesion.tarea("Recuperando…", () => aviso.accion.alHacer());
              }}
            >
              ${aviso.accion.etiqueta}
            </button>
          </div>`
        : null}
    </div>
    <button type="button" class="toast-cerrar" aria-label="Cerrar aviso" title="Cerrar aviso" onClick=${() => sesion.quitarAviso(aviso.id)}>
      <${Icono} nombre="cerrar" tam=${20} />
    </button>
    ${aviso.duracion ? html`<span class="toast-tiempo" style=${`animation-duration: ${aviso.duracion}ms`} aria-hidden="true"></span>` : null}
  </div>
  </div>
  </div>`;
}

function Avisos() {
  const sesion = useSesion();
  return html`<div class="avisos" aria-live="polite">
    ${sesion.avisos.map((a) => html`<${Aviso} key=${a.id} aviso=${a} />`)}
  </div>`;
}

function Insignia({ clave, valor, titulos }) {
  if (!valor) return null;
  const suaves = new Set(["vales", "entradas", "conteo", "etiquetas"]);
  return html`<span class=${`contador ${suaves.has(clave) ? "contador-suave" : ""}`} title=${titulos[clave]}>${valor}</span>`;
}

// Última sección abierta de "Ajustes y más" (al volver a abrir, aparece esa).
let ultimaSeccion = null;

/** Botón "Ajustes y más": abre la vista en primer plano. */
function BotonMas({ enlaces, abierta, insignia }) {
  const avisos = enlaces.reduce((t, [clave]) => t + (Number(insignia[clave]) || 0), 0);
  const destino = enlaces.some(([clave]) => clave === ultimaSeccion) ? ultimaSeccion : enlaces[0]?.[0];
  return html`<div class="nav-mas">
    <a class=${`nav-boton-mas ${abierta ? "activo" : ""}`} href=${`#${destino}`} title="Ajustes y más"
      aria-label=${avisos ? `Ajustes y más, ${avisos} pendientes adentro` : "Ajustes y más"} aria-haspopup="dialog" aria-expanded=${abierta}>
      <${Icono} nombre="ajustes" />
      <span class="nav-texto">Ajustes y más</span>
      ${avisos ? html`<span class="contador" title="Hay pendientes adentro">${avisos}</span>` : null}
    </a>
  </div>`;
}

/** "Ajustes y más" en primer plano: secciones a la izquierda y su contenido a la derecha. */
function VistaMas({ seccion, enlaces, insignia, titulos, alCerrar }) {
  const sesion = useSesion();
  const pagina = PAGINAS[seccion];
  const Componente = pagina.componente;
  ultimaSeccion = seccion;
  return html`<${Ventana}
    clase="ventana-mas"
    etiqueta="Ajustes y más"
    alCerrar=${alCerrar}
    cabeza=${html`<div class="mas-cabeza">
      <span class="logo-mini" aria-hidden="true">▦</span>
      <span>
        <strong>Ajustes y más</strong>
        <small>Inventario ${sesion.inventario.id} · ${sesion.usuario ? `En turno: ${sesion.usuario}` : "Nadie en turno"}</small>
      </span>
    </div>`}
  >
    <div class="mas-cuerpo">
      <nav class="mas-secciones" aria-label="Secciones">
        ${enlaces.map(
          ([clave, p]) => html`<a href=${`#${clave}`} class=${`mas-item ${clave === seccion ? "activo" : ""}`} aria-current=${clave === seccion ? "page" : null}>
            <${Icono} nombre=${p.icono} tam=${20} />
            <span class="menu-texto"><strong>${p.titulo}</strong>${p.detalle ? html`<small>${p.detalle}</small>` : null}</span>
            <${Insignia} clave=${clave} valor=${insignia[clave]} titulos=${titulos} />
          </a>`,
        )}
      </nav>
      <section class="mas-contenido" key=${seccion} aria-label=${pagina.titulo}>
        <header class="mas-contenido-cabeza">
          <h2>${pagina.titulo}</h2>
          ${pagina.detalle ? html`<p class="nota">${pagina.detalle}</p>` : null}
        </header>
        <${SeccionSegura} nombre=${seccion} inventario=${sesion.inventario}><${Componente} /><//>
      </section>
    </div>
  <//>`;
}

/** Enlaces del menú y sus insignias (lo comparten la barra lateral y "Ajustes y más"). */
function useEnlaces(actual) {
  const sesion = useSesion();
  const vacia = sesion.almacen.vacio;
  const pendientes = useMemo(() => (sesion.estado && !vacia ? lineasPorUbicar(sesion.estado).length : 0), [sesion.estado]);
  const porEnviar = useMemo(() => (sesion.estado && !vacia ? valesPorEnviar(sesion.estado).length : 0), [sesion.estado]);
  const borradores = sesion.estado?.borradores?.length ?? 0;
  const borradoresEntrada = sesion.estado?.borradores_entrada?.length ?? 0;
  const enlaces = Object.entries(PAGINAS).filter(([, p]) => !p.oculta && (vacia ? !p.requiereDatos : !p.soloVacia));
  const etiquetas = (sesion.estado?.etiquetas?.material?.length ?? 0) + (sesion.estado?.etiquetas?.ax?.length ?? 0);
  const insignia = { pendientes, exportar: porEnviar, vales: borradores, entradas: borradoresEntrada, conteo: sesion.estado?.conteo_en_curso ? "•" : 0, etiquetas };
  const titulos = {
    vales: "Borradores en captura",
    entradas: "Entradas en captura",
    conteo: "Conteo en captura",
    exportar: "Vales por subir al SharePoint",
    pendientes: "Partidas por ubicar",
    etiquetas: "Etiquetas por imprimir",
  };
  // Sin datos, el menú solo lleva a Inicio (Ronda 35): la bienvenida guía la carpeta y la primera carga sin saltarse pasos.
  const principales = enlaces.filter(([clave, p]) => p.grupo !== "mas" && (vacia ? clave === "inicio" : !p.soloConAviso || insignia[clave] || clave === actual));
  const mas = enlaces.filter(([, p]) => p.grupo === "mas");
  return { principales, mas, insignia, titulos };
}

const CLAVE_MENU = "control-almacen:menu-compacto";

function menuRecordado() {
  try { return localStorage.getItem(CLAVE_MENU) === "1"; } catch { return false; }
}

/** Ancho desde el que el menú puede ir completo (§7 de docs/13): por debajo, siempre de íconos. */
export const ANCHO_MENU_COMPLETO = 1280;

/** ¿La ventana es angosta para el menú completo? Entonces va de íconos y expandirlo lo abre encima del contenido. */
function useMenuEstrecho() {
  const consulta = `(max-width: ${ANCHO_MENU_COMPLETO - 1}px)`;
  const [estrecho, setEstrecho] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const media = window.matchMedia(consulta), cambiar = () => setEstrecho(media.matches);
    media.addEventListener("change", cambiar);
    return () => media.removeEventListener("change", cambiar);
  }, []);
  return estrecho;
}

/** "Vales de salida, 2 borradores en captura": el pendiente también para quien no ve el punto. */
function etiquetaEnlace(clave, p, insignia, titulos) {
  const valor = insignia[clave];
  if (!valor) return p.titulo;
  const que = (titulos[clave] ?? "pendientes").toLowerCase();
  return valor === "•" ? `${p.titulo}, ${que}` : `${p.titulo}, ${valor} ${que}`;
}

/**
 * Menú lateral (§7 de docs/13-rediseno-vale-salida.md): completo (236 px, ícono y nombre) o de íconos (64 px, botones de
 * 44 × 44 con el pendiente como punto ámbar). Nunca se abre ni se cierra solo; en ventana angosta, expandirlo lo abre
 * encima del contenido (Esc o clic fuera lo cierran). Ya no hay barra inferior ni menú de hamburguesa.
 */
function Navegacion({ actual, masAbierta, iconos, encima, conInventario, alAlternar, alCerrarEncima }) {
  const vacia = useSesion().almacen.vacio;
  const { principales, mas, insignia, titulos } = useEnlaces(actual);
  const textoAlternar = iconos ? "Expandir menú" : "Contraer menú";
  const enlace = ([clave, p]) => html`<a href=${`#${clave}`} class=${clave === actual ? "activo" : ""}
      title=${p.titulo} aria-label=${etiquetaEnlace(clave, p, insignia, titulos)} aria-current=${clave === actual ? "page" : null}
      onClick=${alCerrarEncima}>
    <${Icono} nombre=${p.icono} />
    <span class="nav-texto">${p.titulo}</span>${" "}
    <${Insignia} clave=${clave} valor=${insignia[clave]} titulos=${titulos} />
  </a>`;
  return html`${encima ? html`<div class="nav-fondo" aria-hidden="true" onClick=${alCerrarEncima}></div>` : null}
    <nav class=${`navegacion menu-lateral ${iconos ? "nav-iconos" : ""} ${encima ? "encima" : ""}`} aria-label="Secciones">
      <div class="nav-cabeza">
        ${conInventario ? html`<${SelectorInventario} conEtiqueta=${false} />` : null}
        <button class="nav-alternar boton-icono" type="button" title=${`${textoAlternar} (Ctrl + B)`} aria-label=${textoAlternar}
          aria-expanded=${!iconos} aria-controls="menu-principal" onClick=${alAlternar}>
          <${Icono} nombre=${iconos ? "panelAbrir" : "panelCerrar"} />
        </button>
      </div>
      <div class="nav-principal" id="menu-principal">${principales.map(enlace)}</div>
      ${vacia ? null : html`<${BotonMas} enlaces=${mas} abierta=${masAbierta} insignia=${insignia} />`}
    </nav>`;
}

/** La vista "Ajustes y más" con sus enlaces. */
function AjustesYMas({ seccion, alCerrar }) {
  const { mas, insignia, titulos } = useEnlaces(seccion);
  return html`<${VistaMas} seccion=${seccion} enlaces=${mas} insignia=${insignia} titulos=${titulos} alCerrar=${alCerrar} />`;
}

function BannerPermiso() {
  const sesion = useSesion();
  if (!sesion.carpeta || sesion.permiso === "granted" || sesion.almacen.vacio) return null;
  // Ronda 36: corto y con una sola acción. Si Edge no dio acceso (no preguntó o lo negó), se elige la carpeta otra vez
  // en el explorador de Windows; mientras, el respaldo del día va a Descargas.
  const sinAcceso = sesion.permiso === SIN_RESPUESTA || sesion.permiso === "denied";
  const enDescargas = sesion.respaldoDeHoyEnDescargas;
  return html`<div class=${`banner ${sinAcceso ? "banner-alerta" : ""}`}>
    <span>
      ${sinAcceso ? html`Edge no dio acceso a <strong>${sesion.carpeta.name}</strong>.` : html`Respaldos: falta permiso para <strong>${sesion.carpeta.name}</strong>.`}
      ${enDescargas ? html` <span class="banner-ok">Respaldo de hoy en Descargas ✓</span>` : null}
    </span>
    ${sinAcceso
      ? html`<${Boton} tipo="primario" onClick=${() => sesion.tarea("Eligiendo carpeta…", () => sesion.elegirCarpeta())}>Elegir carpeta…<//>`
      : html`<${Boton} tipo="primario" onClick=${() => sesion.tarea("Pidiendo permiso…", () => sesion.activarCarpeta())}>Permitir<//>`}
  </div>`;
}

/**
 * Cambio de página (M27): la anterior se desvanece del todo y luego entra la nueva, solo en el área de trabajo; la
 * cabecera y el menú no se mueven. Los tiempos están en el CSS (`::view-transition-*(contenido)`).
 */
let paginasCambiando = 0;
function cambiarDePagina(cambiar) {
  if (!document.startViewTransition || document.hidden) return cambiar();
  // Solo mientras cambia, el área de trabajo lleva nombre de transición: un nombre fijo la haría capa aparte y lo que
  // flota adentro (la vista ampliada del vale) quedaría debajo de la cabecera.
  const raiz = document.documentElement;
  paginasCambiando += 1;
  raiz.classList.add("cambiando-pagina");
  // Preact dibuja en una microtarea: el setTimeout espera a que la página nueva ya esté en el DOM.
  const transicion = document.startViewTransition(() => {
    cambiar();
    return new Promise((listo) => setTimeout(listo));
  });
  // Si se salta (otra navegación, la ventana cambió de tamaño), la página ya cambió: no es un error.
  transicion.ready.catch(() => {});
  transicion.updateCallbackDone.catch(() => {});
  transicion.finished.catch(() => {}).finally(() => {
    paginasCambiando -= 1;
    if (!paginasCambiando) raiz.classList.remove("cambiando-pagina");
  });
}

function Marco() {
  const sesion = useSesion();
  const [ruta, setRuta] = useState(location.hash);
  const [menuCompacto, setMenuCompacto] = useState(menuRecordado);
  // El ancho del menú se anima solo cuando la persona lo cambia; al cambiar el tamaño de la ventana, no.
  const [menuAnimado, setMenuAnimado] = useState(false);
  useEffect(() => {
    if (!menuAnimado) return undefined;
    const reloj = setTimeout(() => setMenuAnimado(false), 1000);
    return () => clearTimeout(reloj);
  }, [menuAnimado, menuCompacto]);
  const [encimaAbierto, setEncima] = useState(false);
  const estrecho = useMenuEstrecho(), compacto = estrecho || menuCompacto;
  const encima = estrecho && encimaAbierto;
  const cabecera = useRef(null), [altoCabecera, setAltoCabecera] = useState(57);
  useEffect(() => {
    const actualizar = () => setAltoCabecera(Math.ceil(cabecera.current?.getBoundingClientRect().height ?? 57));
    actualizar();
    const observador = new ResizeObserver(actualizar);
    if (cabecera.current) observador.observe(cabecera.current);
    return () => observador.disconnect();
  }, []);
  // Ancho: lo que eligió el usuario (se queda aunque la ventana crezca). Angosta: abre o cierra el menú encima.
  const alternarMenu = () => {
    if (estrecho) return encima ? cerrarEncima() : setEncima(true);
    setMenuAnimado(true);
    setMenuCompacto((antes) => {
      try { localStorage.setItem(CLAVE_MENU, antes ? "0" : "1"); } catch { /* La preferencia sigue funcionando en esta sesión. */ }
      return !antes;
    });
  };
  // El cajón se va deslizándose: una copia sale encima mientras el menú vuelve a ser riel (o se oculta).
  const cerrarEncima = () => {
    dejarSalir(document.querySelector(".nav-fondo"), { copiarEstilo: ["top"] });
    dejarSalir(document.querySelector(".navegacion.encima"), { copiarEstilo: ["top"], sinClases: ["navegacion"] });
    setEncima(false);
  };
  const alternar = useRef(alternarMenu);
  alternar.current = alternarMenu;
  useEffect(() => {
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        alternar.current();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  // Esc cierra el cajón. El oyente se pone antes de pintar (useLayoutEffect): un Esc justo después de abrirlo también
  // lo cierra.
  useLayoutEffect(() => {
    if (!encima) return undefined;
    const tecla = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      cerrarEncima();
      // Sin riel (teléfono), el foco vuelve al botón de la cabecera; con riel, al de «Expandir menú».
      const enCabecera = document.querySelector(".cabecera-menu");
      (enCabecera?.checkVisibility() ? enCabecera : document.querySelector(".nav-alternar"))?.focus();
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [encima]);
  const gusto = personalizacion(sesion.estado, sesion.usuario);
  useEffect(() => aplicarPersonalizacion(gusto), [gusto.tema, gusto.avisos, gusto.animaciones]);
  // Página de fondo: la última que no es de "Ajustes y más" (esa se abre encima).
  const fondo = useRef(esDeMas(location.hash) ? "#inicio" : location.hash);
  if (!esDeMas(ruta)) fondo.current = ruta;
  useEffect(() => {
    const alCambiar = () => {
      const nueva = location.hash;
      capturarHistorialAntesDeNavegar();
      const otraRuta = !esDeMas(nueva) && nueva !== fondo.current;
      const cambiar = () => {
        if (otraRuta) irArriba();
        setRuta(nueva);
      };
      if (otraRuta && paginaDeHash(nueva) !== paginaDeHash(fondo.current)) cambiarDePagina(cambiar);
      else cambiar();
    };
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);
  const rutaFondo = esDeMas(ruta) ? fondo.current : ruta;
  let clave = paginaDeHash(rutaFondo);
  const definicion = PAGINAS[clave];
  const activa = clave === "vale" || clave === "entrada" ? "historial" : clave === "carga" ? "inicio" : clave;
  if (definicion.requiereDatos && sesion.almacen.vacio) clave = "inicio";
  if (definicion.soloVacia && !sesion.almacen.vacio) clave = "inicio";
  const Componente = PAGINAS[clave].componente;
  let seccion = esDeMas(ruta) ? paginaDeHash(ruta) : null;
  if (seccion && PAGINAS[seccion].requiereDatos && sesion.almacen.vacio) seccion = null;
  const cerrarMas = () => {
    location.hash = fondo.current || "#inicio";
  };
  return html`<div class=${`marco ${compacto ? "menu-compacto" : ""} ${menuAnimado ? "menu-animado" : ""}`} style=${{ "--alto-cabecera": `${altoCabecera}px` }}
    onTransitionEnd=${(e) => e.target === e.currentTarget && setMenuAnimado(false)}>
    <header class="cabecera" ref=${cabecera}>
      <div class="cabecera-izquierda">
        <button class="cabecera-menu boton-icono" type="button" title="Menú (Ctrl + B)" aria-label="Menú"
          aria-expanded=${encima} aria-controls="menu-principal" onClick=${alternarMenu}><${Icono} nombre="menu" /></button>
        <a class="marca" href="#inicio">
          <span class="logo" aria-hidden="true">▦</span>
          <span><strong>Control de Almacén</strong><small>${esPruebas() ? html`<span class="marca-pruebas">PRUEBAS</span>` : "RIG 91"}</small></span>
        </a>
        ${compacto ? html`<${SelectorInventario} />` : null}
      </div>
      <div class="cabecera-derecha">
        <${EstadoGuardado} />
        <${SelectorUsuario} />
      </div>
    </header>
    <${BannerActualizacion} />
    <${BannerPermiso} />
    <div class="cuerpo">
      <${Navegacion} actual=${activa} masAbierta=${Boolean(seccion)} iconos=${compacto && !encima} encima=${encima}
        conInventario=${!compacto} alAlternar=${alternarMenu} alCerrarEncima=${cerrarEncima} />
      <main class="contenido" key=${clave}>
        ${["vale", "entrada", "inicio", "inventario"].includes(clave) ? null : html`<h1>${PAGINAS[clave].titulo}</h1>`}
        <${SeccionSegura} nombre=${clave} inventario=${sesion.inventario} key=${["vale", "entrada", "reporte"].includes(clave) ? rutaFondo : clave}>
          <${Componente} />
        <//>
      </main>
    </div>
    ${seccion ? html`<${AjustesYMas} seccion=${seccion} alCerrar=${cerrarMas} />` : null}
    ${sesion.ocupado ? html`<div class="ocupado" role="status"><${Cargando} tam="grande" />${sesion.ocupado}</div>` : null}
    <${Avisos} />
    ${sesion.dialogo?.tipo === "no-guardado" ? html`<${AvisoNoGuardado} dialogo=${sesion.dialogo} />` : null}
  </div>`;
}

export function App({ sesion }) {
  return html`<${ContextoSesion.Provider} value=${sesion}><${MenusContextuales} sesion=${sesion}><${Marco} /><//><//>`;
}
