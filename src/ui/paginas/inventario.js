import { useMemo, useState } from "preact/hooks";
import { fmtFecha, hoyIso } from "../../nucleo/fechas.js";
import { DUENO_FX, duenoDe } from "../../nucleo/inventarios.js";
import { pareceFecha } from "../../nucleo/normalizar.js";
import { npAnteriores } from "../../servicios/baseOficial.js";
import { filasInventario } from "../../servicios/consultas.js";
import { corregirDimensionNp, lugarCorto, renglonDe, sugerenciasClave, ubicacionesOrdenadas } from "../../servicios/inventario.js";
import { ErrorReacomodo, historialReacomodos, movimientoEnConteo, reacomodar } from "../../servicios/reacomodos.js";
import { Aviso, Boton, Busqueda, CampoCantidad, CampoSugerido, Lista, Pastilla, Segmentos, Tabla, Vacio, Ventana, num, useFiltroTexto, useSesion } from "../componentes.js";
import { html } from "../html.js";
import { EditorClave, useCorreccion } from "./clave.js";
import { EditorDescripcion } from "./descripcion.js";

/** Qué partida es, arriba de cada ventana: código, descripción, contenedor y cuánto hay. */
function QuePartida({ fila, conClave = false }) {
  const clave = [fila.dimension || "S/D", fila.np && `NP ${fila.np}`].filter(Boolean).join(" · ");
  return html`<p class="que-partida">
    <strong>${fila.codigo}</strong> ${fila.descripcion}${conClave ? ` · ${clave}` : ""}${" "}
    <${Pastilla} tono="lugar" titulo=${fila.hoja}>${lugarDe(fila)}<//>${" "}
    <${Pastilla} tono=${fila.total > 0 ? "ok" : "alerta"}>hay ${num(fila.total)} ${fila.um}<//>
  </p>`;
}

const lugarDe = (fila) => lugarCorto({ contenedor: fila.contenedor, clase: fila.clase === "Inventariable" ? "INV" : "CONS" });

/** Corregir la dimensión y el NP de una partida del inventario (o de todas las de su variante), con sugerencias de AX. */
function CorregirClave({ fila, alTerminar }) {
  const sesion = useSesion();
  const corregir = useCorreccion();
  return html`<${Ventana} titulo="Corregir dimensión y NP" alCerrar=${alTerminar}>
    <${QuePartida} fila=${fila} />
    <p class="campo-nota">Sugerencias: cómo lo escribe AX y cómo está en otras partidas.</p>
    <${EditorClave}
      cual=${{ existenciaId: fila.id }}
      codigo=${fila.codigo}
      actual=${{ dimension: fila.dimension, np: fila.np, um: fila.um }}
      conMotivo=${true}
      textoAplicar="Guardar"
      alAplicar=${({ dimension, np, motivo, cual }) =>
        corregir(
          (e) => corregirDimensionNp(e, cual, { dimension, np }, { usuario: sesion.usuario, motivo }),
          (r) => `Listo: ${fila.codigo} quedó como ${r.despues}${r.renglones > 1 ? ` en ${r.renglones} partidas` : ""}${r.unida ? " (se juntó con la variante igual)" : ""}.`,
        ).then((r) => r && alTerminar())}
      alCancelar=${alTerminar}
    />
  <//>`;
}

/**
 * Anotar o cambiar solo el NP de una partida (Ronda 24): el NP es una ayuda para identificar el material.
 * Sugiere los NP que tenía el código antes del conteo de auditoría y los de sus otras partidas.
 */
function EditarNp({ fila, alTerminar }) {
  const sesion = useSesion();
  const corregir = useCorreccion();
  const [np, setNp] = useState(fila.np ?? "");
  const anteriores = useMemo(() => npAnteriores(sesion.estado, fila.codigo), [sesion.estado, fila.codigo]);
  const sugerencias = useMemo(() => {
    const otros = sugerenciasClave(sesion.estado, fila.codigo).nps.map((x) => x.valor);
    return [...new Set([...anteriores.map((x) => x.np), ...otros])].filter((x) => x && x !== fila.np);
  }, [sesion.estado, anteriores, fila.codigo, fila.np]);
  const guardar = () =>
    corregir(
      (e) => corregirDimensionNp(e, { existenciaId: fila.id }, { dimension: fila.dimension, np: np.trim() }, { usuario: sesion.usuario, motivo: "NP anotado en el inventario" }),
      (r) => `Listo: ${fila.codigo} quedó como ${r.despues}.`,
    ).then((r) => r && alTerminar());
  const cambia = np.trim() !== (fila.np ?? "");
  return html`<${Ventana} titulo=${fila.np ? "Cambiar el NP" : "Anotar el NP"} alCerrar=${alTerminar}>
    <${QuePartida} fila=${fila} conClave />
    <label class="campo">
      <span>NP (número de parte)</span>
      <${CampoSugerido} id="np-rapido" valor=${np} alCambiar=${setNp} sugerencias=${sugerencias} placeholder="Vacío = sin NP" ariaLabel="NP" />
    </label>
    ${anteriores.length
      ? html`<div class="np-anteriores">
          <p class="campo-nota">Antes de la auditoría tenía:</p>
          <ul>
            ${anteriores.map((a) => html`<li key=${a.np}><button type="button" class="boton boton-texto" onClick=${() => setNp(a.np)}>${a.np}</button> <span class="nota">${a.detalle}</span></li>`)}
          </ul>
        </div>`
      : null}
    <p class="campo-nota">Solo cambia el NP de esta partida.</p>
    <div class="ventana-acciones">
      <${Boton} onClick=${alTerminar}>Cancelar<//>
      <${Boton} tipo="primario" disabled=${!cambia || sesion.ocupado} onClick=${guardar}>Guardar<//>
    </div>
  <//>`;
}

/** Mover material de un renglón a otro contenedor sin cambiar el total (RF-42). */
function MoverRenglon({ fila, alTerminar }) {
  const sesion = useSesion();
  const estado = sesion.estado;
  const existencia = estado.existencias.find((e) => e.id === fila.id);
  const [cantidad, setCantidad] = useState(String(Math.max(0, fila.total)));
  const [destino, setDestino] = useState("");
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState(hoyIso());
  const [error, setError] = useState(null);
  const [contado, setContado] = useState({});
  // Con un conteo abierto que ya tiene contado ese material en alguno de los dos contenedores: cuándo se contó cada uno (Ronda 46).
  const enConteo = movimientoEnConteo(estado, { desdeId: fila.id, ubicacionId: destino ? Number(destino) : null });
  const preguntas = enConteo.impide ? [] : enConteo.contadas;
  const opciones = ubicacionesOrdenadas(estado)
    .filter((u) => u.id !== fila.ubicacion_id)
    .map((u) => ({
      valor: String(u.id),
      etiqueta: u.hoja_excel.trim(),
      detalle: `${renglonDe(estado, existencia.variante_id, u.id, duenoDe(existencia)) ? "ya tiene su partida" : "partida nueva"}${duenoDe(existencia) === DUENO_FX ? " de FX" : ""}`,
    }));
  const mover = () =>
    sesion.tarea("Moviendo…", async () => {
      try {
        const r = await sesion.almacen.modificar((e) => reacomodar(e, { desdeId: fila.id, ubicacionId: Number(destino), cantidad, motivo, usuario: sesion.usuario, fecha, contado }));
        sesion.avisar("exito", `Se movieron ${r.cantidad} ${r.um} a ${r.hacia_hoja}.`);
        alTerminar();
      } catch (e) {
        if (!(e instanceof ErrorReacomodo)) throw e;
        setError(e.message);
        requestAnimationFrame(() => document.getElementById("mover-cantidad")?.focus());
      }
    });
  return html`<${Ventana} titulo="Mover a otro contenedor" alCerrar=${alTerminar}>
    <${QuePartida} fila=${fila} conClave />
    <div class="ventana-campos campos-mover">
      <div class="campo"><label for="mover-cantidad">Cantidad</label><${CampoCantidad} id="mover-cantidad" clase="entrada-cantidad" valor=${cantidad} alCambiar=${setCantidad} /></div>
      <div class="campo">
        <span>A qué contenedor</span>
        <${Lista}
          valor=${destino}
          alCambiar=${(v) => {
            setDestino(v);
            setContado({ desde: contado.desde });
          }}
          ariaLabel="A qué contenedor"
          placeholder="Elige uno"
          opciones=${opciones}
        />
      </div>
      <label class="campo"><span>Fecha</span><input type="date" value=${fecha} onChange=${(e) => setFecha(e.currentTarget.value)} /></label>
      <label class="campo ventana-campo-ancho"><span>Motivo (opcional)</span><input value=${motivo} onInput=${(e) => setMotivo(e.currentTarget.value)} placeholder="Ej. se reacomodó el contenedor 2" /></label>
    </div>
    <p class="campo-nota">El total no cambia. Si no tiene partida en ese contenedor, se agrega una.</p>
    <div class="mover-conteo" aria-live="polite">
      ${enConteo.impide ? html`<p class="alerta">${enConteo.impide}</p>` : null}
      ${preguntas.map(
        (c) => html`<${Segmentos}
          key=${c.lado}
          etiqueta=${`Contaste ${c.cantidad} en ${c.lugar}`}
          valor=${contado[c.lado]}
          opciones=${{ antes: "Antes de moverlo", movido: "Ya movido" }}
          alCambiar=${(v) => {
            setContado({ ...contado, [c.lado]: v });
            setError(null);
          }}
        />`,
      )}
    </div>
    ${error ? html`<${Aviso} tipo="error">${error}<//>` : null}
    <div class="ventana-acciones">
      <${Boton} onClick=${alTerminar}>Cancelar<//>
      <${Boton} tipo="primario" disabled=${!destino || Boolean(enConteo.impide) || preguntas.some((c) => !contado[c.lado]) || sesion.ocupado} onClick=${mover}>Mover<//>
    </div>
  <//>`;
}

/** Movimientos entre contenedores: los más recientes primero, en una ventana. */
function Reacomodos({ filas, alCerrar }) {
  return html`<${Ventana} titulo="Movimientos entre contenedores" clase="ventana-ancha" alCerrar=${alCerrar}>
    <${Tabla}
      titulo="Movimientos entre contenedores"
      limite=${50}
      filas=${filas}
      columnas=${[
        { clave: "fecha_texto", titulo: "Fecha" },
        { clave: "codigo", titulo: "Código", numero: true },
        { clave: "descripcion", titulo: "Descripción" },
        { clave: "clave", titulo: "Clave" },
        { titulo: "Cantidad", numero: true, render: (r) => `${num(r.cantidad_numero)} ${r.um}` },
        { titulo: "De → a", render: (r) => html`<span class="sin-corte">${r.desde_hoja} → ${r.hacia_hoja}</span>${r.renglon_nuevo ? html` <${Pastilla} tono="info">partida nueva<//>` : null}` },
        { titulo: "Quién / motivo", render: (r) => [r.usuario, r.motivo].filter(Boolean).join(" · ") },
      ]}
    />
  <//>`;
}

/** Qué partidas se ven (Lista «Mostrar»). */
const VISTAS = [
  { valor: "todos", etiqueta: "Todas las partidas" },
  { valor: "movimiento", etiqueta: "Con movimiento hoy" },
  { valor: "agotado", etiqueta: "En cero o negativas" },
  { valor: "notas", etiqueta: "Con nota" },
  { valor: "nuevos", etiqueta: "Agregadas en la herramienta" },
  { valor: "fecha", etiqueta: "Parecen fecha", detalle: "Excel cambió el NP o la dimensión" },
];

const pastillaFx = (f) => (f.dueno === DUENO_FX ? html` <${Pastilla} tono="fx" titulo="Material de FX (se descuenta en los vales de GSM)">FX<//>` : null);
const pastillaNueva = (f) => (f.origen ? html` <${Pastilla} tono="info" titulo=${`Agregada por ${f.origen.toLowerCase()}`}>Nueva<//>` : null);

export function PaginaInventario() {
  const sesion = useSesion();
  // Como el Excel diario: CANTIDAD = lo que había al empezar hoy; CONSUMO e INGRESO = los vales de hoy.
  const dia = hoyIso();
  const filas = useMemo(() => filasInventario(sesion.estado, { dia }), [sesion.estado, dia]);
  const movimientos = useMemo(() => historialReacomodos(sesion.estado), [sesion.estado.reacomodos]);
  const [texto, setTexto] = useState("");
  const [hoja, setHoja] = useState("");
  const [vista, setVista] = useState("todos");
  // En GSM, las partidas de FX (las marcó el conteo de auditoría).
  const conFx = useMemo(() => filas.some((f) => f.dueno === DUENO_FX), [filas]);
  const [dueno, setDueno] = useState("todo");
  const [moviendo, setMoviendo] = useState(null);
  const [corrigiendo, setCorrigiendo] = useState(null);
  const [describiendo, setDescribiendo] = useState(null);
  const [anotandoNp, setAnotandoNp] = useState(null);
  const [verMovimientos, setVerMovimientos] = useState(false);
  const hojas = useMemo(() => {
    const porHoja = new Map();
    for (const f of filas) if (!porHoja.has(f.hoja)) porHoja.set(f.hoja, `#${f.contenedor} ${f.clase}`);
    return [...porHoja];
  }, [filas]);
  const porTexto = useFiltroTexto(filas, texto, ["codigo", "descripcion", "dimension", "np", "nota"]);
  const visibles = porTexto.filter((f) => {
    if (hoja && f.hoja !== hoja) return false;
    if (conFx && dueno !== "todo" && (dueno === DUENO_FX) !== (f.dueno === DUENO_FX)) return false;
    if (vista === "movimiento") return f.consumo || f.ingreso;
    if (vista === "agotado") return f.total <= 0;
    if (vista === "notas") return Boolean(f.nota);
    if (vista === "nuevos") return Boolean(f.origen);
    if (vista === "fecha") return pareceFecha(f.np) || pareceFecha(f.dimension);
    return true;
  });
  const conFiltros = Boolean(texto || hoja || vista !== "todos" || dueno !== "todo");
  const quitarFiltros = () => { setTexto(""); setHoja(""); setVista("todos"); setDueno("todo"); };
  const fila = moviendo ? filas.find((f) => f.id === moviendo) : null;
  const aCorregir = corrigiendo ? filas.find((f) => f.id === corrigiendo) : null;
  const conNp = anotandoNp ? filas.find((f) => f.id === anotandoNp) : null;
  return html`<div class="pagina-llena pagina-inventario">
    ${fila ? html`<${MoverRenglon} key=${fila.id} fila=${fila} alTerminar=${() => setMoviendo(null)} />` : null}
    ${aCorregir ? html`<${CorregirClave} key=${aCorregir.id} fila=${aCorregir} alTerminar=${() => setCorrigiendo(null)} />` : null}
    ${conNp ? html`<${EditarNp} key=${conNp.id} fila=${conNp} alTerminar=${() => setAnotandoNp(null)} />` : null}
    ${describiendo !== null ? html`<${EditorDescripcion} key=${describiendo} codigo=${describiendo} alTerminar=${() => setDescribiendo(null)} />` : null}
    ${verMovimientos ? html`<${Reacomodos} filas=${movimientos} alCerrar=${() => setVerMovimientos(false)} />` : null}
    <header class="encabezado-pagina">
      <div>
        <h1>Inventario</h1>
        <p class="encabezado-pagina-apoyo">
          <span role="status">${visibles.length === filas.length ? `${num(filas.length)} partidas` : `${num(visibles.length)} de ${num(filas.length)} partidas`}</span>${" "}
          · Cantidad al empezar el ${fmtFecha(dia)} · Consumo e ingreso de hoy
        </p>
      </div>
      ${movimientos.length
        ? html`<div class="encabezado-pagina-acciones">
            <${Boton} onClick=${() => setVerMovimientos(true)}>Movimientos · ${num(movimientos.length)}<//>
          </div>`
        : null}
    </header>
    <div class="barra-filtros">
      <${Busqueda} valor=${texto} alCambiar=${setTexto} etiqueta="Buscar en el inventario" placeholder="Código, descripción, dimensión o NP" clase="buscador" />
      <${Lista}
        valor=${hoja}
        alCambiar=${setHoja}
        ariaLabel="Contenedor"
        opciones=${[{ valor: "", etiqueta: "Todos los contenedores" }, ...hojas.map(([h, nombre]) => ({ valor: h, etiqueta: nombre }))]}
      />
      <${Lista} valor=${vista} alCambiar=${setVista} ariaLabel="Mostrar" opciones=${VISTAS} />
      ${conFx ? html`<${Segmentos} etiqueta="Material" valor=${dueno} alCambiar=${setDueno} opciones=${{ todo: "Todo", propio: sesion.inventario.id, [DUENO_FX]: "FX" }} />` : null}
    </div>
    <${Tabla}
      titulo="Partidas del inventario"
      adaptable
      botonMenu
      limite=${300}
      filas=${visibles.map((f) => ({ ...f, _clase: f.total < 0 ? "fila-negativa" : "" }))}
      vacia=${conFiltros
        ? html`<${Vacio} icono="buscar" accion=${html`<${Boton} onClick=${quitarFiltros}>Quitar filtros<//>`}>Ninguna partida coincide.<//>`
        : html`<${Vacio}>El inventario no tiene partidas.<//>`}
      menuFila=${(f) => ({
        titulo: [f.codigo, f.dimension || "S/D", f.np && `NP ${f.np}`].filter(Boolean).join(" · "),
        opciones: [
          { texto: f.np ? "Cambiar el NP…" : "Anotar el NP…", accion: () => setAnotandoNp(f.id), deshabilitado: Boolean(sesion.ocupado) },
          { texto: "Editar dimensión y NP…", accion: () => setCorrigiendo(f.id), deshabilitado: Boolean(sesion.ocupado) },
          { texto: "Editar la descripción…", accion: () => setDescribiendo(f.codigo), deshabilitado: Boolean(sesion.ocupado) },
          { texto: "Mover a otro contenedor…", accion: () => setMoviendo(f.id), deshabilitado: Boolean(sesion.ocupado) },
        ],
      })}
      columnas=${[
        { titulo: "Cont.", en: "ancha", render: (f) => html`<span class="sin-corte" title=${f.hoja}>${lugarDe(f)}</span>` },
        { clave: "codigo", titulo: "Código", numero: true, en: "ancha" },
        {
          titulo: "Descripción",
          en: "ancha",
          render: (f) => html`<span class="celda-titulo">${f.descripcion}${pastillaFx(f)}${pastillaNueva(f)}</span>${f.nota ? html`<span class="celda-detalle">${f.nota}</span>` : null}`,
        },
        { clave: "dimension", titulo: "Dimensión", en: "ancha" },
        { clave: "np", titulo: "NP", en: "ancha" },
        { clave: "um", titulo: "UM", en: "ancha" },
        { titulo: html`<span title="Lo que había al empezar el día">Cantidad</span>`, numero: true, en: "amplia", render: (f) => num(f.cantidad) },
        { titulo: html`<span title="Vales de salida de hoy">Consumo</span>`, numero: true, en: "amplia", render: (f) => num(f.consumo) },
        { titulo: html`<span title="Vales de entrada de hoy (por el día en que se recibieron)">Ingreso</span>`, numero: true, en: "amplia", render: (f) => num(f.ingreso) },
        { titulo: "Total", numero: true, en: "ancha", render: (f) => html`<strong>${num(f.total)}</strong>` },
        {
          titulo: "Partida",
          en: "angosta",
          render: (f) => html`<span class="celda-titulo">${f.descripcion}${pastillaFx(f)}${pastillaNueva(f)}</span>
            <span class="celda-detalle">${[f.codigo, f.dimension || "S/D", f.np && `NP ${f.np}`, lugarDe(f)].filter(Boolean).join(" · ")}</span>
            ${f.nota ? html`<span class="celda-detalle">${f.nota}</span>` : null}`,
        },
        {
          titulo: "Hay",
          numero: true,
          en: "angosta",
          render: (f) => html`<strong class="celda-titulo">${num(f.total)}</strong><span class="celda-detalle">${f.um}</span>`,
        },
      ]}
    />
  </div>`;
}
