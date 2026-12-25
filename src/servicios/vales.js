// Vales de salida (Fase 2): borradores, validación, emisión con folio, corrección,
// cancelación y envíos a la base. Funciones puras sobre el estado: la interfaz las
// ejecuta dentro de Almacen.modificar(), que las vuelve atómicas (todo o nada).
//
// Ver docs/05-flujos.md §1 y §3 y los requerimientos RF-10 a RF-21.

import { conEtapa, conUsoEn, etapaDe, etiquetasFirmasExtra, tieneDatosFijos, tieneEtapa, tipoDeArea } from "../nucleo/areas.js";
import { CERO, aNumero, cantidadEscrita, dec, decTexto, problemaDeCantidad, textoCantidadNoNumero } from "../nucleo/decimal.js";
import { Indices, auditar, dimensionMostrada, npMostrado, siguienteId, umMostrada } from "../nucleo/estado.js";
import { calcularSaldos, corteDe, cortesVigentes, cuentaParaSaldo } from "../nucleo/existencias.js";
import { ahoraIso, esFechaIso, fechaDelDia, fmtFecha, hoyIso } from "../nucleo/fechas.js";
import { claveEstricta, nombrePersona, unidad } from "../nucleo/normalizar.js";
import { DUENO_FX, duenoDe } from "../nucleo/inventarios.js";
import { cantidadEnInventario } from "../nucleo/unidades.js";

export const CAPACIDAD_DEFECTO = 21;
export const CAMPOS_ENCABEZADO = [
  "fecha", "origen", "depto_origen", "destino", "depto_destino",
  "entrego_nombre", "entrego_puesto", "recibio_nombre", "recibio_puesto", "autorizo_nombre", "autorizo_puesto",
  "firma_extra_izq_nombre", "firma_extra_izq_puesto", "firma_extra_der_nombre", "firma_extra_der_puesto",
  "observaciones",
];

export class ErrorVale extends Error {
  constructor(mensaje, errores = []) {
    super(mensaje);
    this.errores = errores;
  }
}

const texto = (v) => (v === null || v === undefined ? "" : String(v).trim());
const textoONulo = (v) => texto(v) || null;
const mayus = (v) => textoONulo(v)?.toUpperCase() ?? null;

// ---------------------------------------------------------------- consultas

/** Siguiente folio: el último + 1. Los folios no se saltan ni se cancelan: todos se usan. */
export function siguienteFolio(estado, tipo = "SALIDA") {
  let maximo = 0;
  for (const v of estado.vales) if (v.tipo === tipo && v.folio > maximo) maximo = v.folio;
  return maximo + 1;
}

export function plantillaArea(estado, id) {
  return estado.plantillas_area.find((p) => p.id === id) ?? null;
}

function puestoDe(estado, nombre) {
  return estado.personas.find((p) => p.nombre === nombre)?.puesto ?? null;
}

export const SIN_DIMENSION = "SIN DIMENSIÓN";

/**
 * CLAVE ALMACÉN de un renglón del inventario: su dimensión tal cual está escrita ("S/D",
 * "SIN DIMENSION"…); si no tiene, SIN DIMENSIÓN. El NP no va aquí: va en el LOTE (loteDeRenglon).
 */
export function claveDeRenglon(dimension) {
  return texto(dimension) || SIN_DIMENSION;
}

/** LOTE de un renglón del inventario: su NP tal cual (vacío si no tiene). */
export function loteDeRenglon(np) {
  return texto(np);
}

/**
 * Forma anterior de la CLAVE (dimensión + "NP:…"), como venía en el DIARIO de las versiones
 * anteriores. Se conserva para leer y comparar vales viejos.
 */
export function claveParaVale(dimension, np) {
  const dim = texto(dimension);
  const numero = texto(np).replace(/^N\.?P\.?\s*:?\s*/i, "");
  const conDim = claveEstricta(dim) !== "";
  const conNp = claveEstricta(numero) !== "";
  if (conDim && conNp) return `${dim} NP:${numero}`;
  if (conDim) return dim;
  if (conNp) return `NP:${numero}`;
  return dim || "S/D";
}

// ---------------------------------------------------------------- borradores

function lineaBase() {
  return {
    uid: `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    codigo: null,
    descripcion: "",
    existencia_id: null,
    variante_id: null,
    no_inventariado: false,
    clave: "",
    um: "",
    cantidad: "",
    oc: "",
    lote: "",
    justificacion: "",
  };
}

/** Renglón a partir de un renglón del inventario (sale de ese contenedor). */
export function lineaDesdeExistencia(estado, existenciaId, indices = new Indices(estado)) {
  const existencia = indices.existencia(existenciaId);
  const variante = indices.variante(existencia.variante_id);
  return {
    ...lineaBase(),
    codigo: variante.codigo,
    descripcion: indices.articulo(variante.codigo)?.descripcion ?? "",
    existencia_id: existencia.id,
    variante_id: variante.id,
    clave: claveDeRenglon(dimensionMostrada(existencia, variante)),
    lote: loteDeRenglon(npMostrado(existencia, variante)),
    um: umMostrada(existencia, variante) || "",
  };
}

/** ¿Renglón sin capturar? (la fila vacía lista para escribir el siguiente código) */
export const lineaEnBlanco = (l) => !Number.isInteger(l.codigo) && !texto(l.cantidad) && !texto(l.clave);

/** Renglones capturados (sin las filas vacías). */
export const lineasCapturadas = (lineas) => (lineas ?? []).filter((l) => !lineaEnBlanco(l));

/** Renglón en blanco para capturar código → clave → cantidad. */
export function lineaVacia(lote = "") {
  return { ...lineaBase(), lote: lote ?? "" };
}

/**
 * Renglones del inventario de un código, para elegir la CLAVE ALMACÉN (y con ella de qué
 * contenedor sale). Cada opción trae su lugar y la existencia actual.
 */
export function opcionesDeClave(estado, codigo, { indices = new Indices(estado), saldos = null } = {}) {
  if (!Number.isInteger(codigo)) return [];
  const existencias = estado.existencias.filter((e) => e.activo !== false && indices.variante(e.variante_id).codigo === codigo);
  const totales = saldos ?? calcularSaldos(estado, existencias.map((e) => e.id));
  return existencias
    .map((e) => {
      const v = indices.variante(e.variante_id);
      const u = indices.ubicacion(e.ubicacion_id);
      return {
        id: e.id,
        clave: claveDeRenglon(dimensionMostrada(e, v)),
        np: loteDeRenglon(npMostrado(e, v)),
        lugar: `#${u.contenedor} ${u.clase === "INV" ? "Inv." : "Cons."}`,
        hoja: u.hoja_excel.trim(),
        total: aNumero(totales.get(e.id)?.total ?? CERO),
        um: umMostrada(e, v) || "",
        fx: duenoDe(e) === DUENO_FX, // material de FX (GSM): se ve en la lista para no confundirlo
        orden: u.orden * 100000 + e.orden,
      };
    })
    .sort((a, b) => a.orden - b.orden);
}

/** El renglón con el artículo elegido. Si solo está en un renglón del inventario, se asigna solo (RF-12). */
export function conArticulo(estado, linea, codigo, { indices = new Indices(estado), descripcion = null } = {}) {
  const opciones = opcionesDeClave(estado, codigo, { indices });
  const base = {
    ...linea,
    codigo,
    descripcion: estado.articulos[codigo]?.descripcion ?? descripcion ?? linea.descripcion ?? "",
    existencia_id: null,
    variante_id: null,
    clave: "",
    um: "",
    no_inventariado: opciones.length === 0,
    justificacion: "",
  };
  return opciones.length === 1 ? conExistencia(estado, base, opciones[0].id, indices) : base;
}

/**
 * ¿El NP de la partida del inventario se pone solo en el LOTE? Ronda 34: por omisión no (el NP se muestra como
 * referencia); se activa en *Ajustes* (`np_en_lote`, igual en los dos inventarios).
 */
export const npEnLote = (estado) => Boolean(estado.config?.np_en_lote);

/**
 * El renglón saliendo de un renglón del inventario: fija clave (dimensión), UM, contenedor y, si
 * el renglón tiene NP y `npEnLote`, el LOTE. Un lote que se había puesto solo desde otro NP se reemplaza (o se quita).
 */
export function conExistencia(estado, linea, existenciaId, indices = new Indices(estado)) {
  const d = lineaDesdeExistencia(estado, existenciaId, indices);
  return conLoteDeFx(estado, existenciaId, indices, conLoteDeNp(
    {
      ...linea,
      codigo: d.codigo,
      descripcion: d.descripcion,
      existencia_id: d.existencia_id,
      variante_id: d.variante_id,
      clave: d.clave,
      um: d.um || linea.um,
      no_inventariado: false,
    },
    npEnLote(estado) ? d.lote : null,
  ));
}

/**
 * Material de FX (Ronda 34, decisión del usuario): su LOTE es «FX» por omisión, como lo anota la base; manda sobre el NP
 * puesto solo. Al cambiar a una partida que no es de FX, el «FX» puesto solo se quita. Lo escrito a mano no se toca.
 */
function conLoteDeFx(estado, existenciaId, indices, linea) {
  const fx = duenoDe(indices.existencia(existenciaId)) === DUENO_FX;
  const automatico = !texto(linea.lote) || (linea.lote_np && texto(linea.lote) === linea.lote_np);
  if (fx && automatico) return { ...linea, lote: DUENO_FX, lote_np: null, lote_fx: true };
  if (!fx && linea.lote_fx && texto(linea.lote) === DUENO_FX) return { ...linea, lote: "", lote_fx: null };
  return linea;
}

/** Pone el NP como LOTE (y recuerda que se puso solo, para cambiarlo si cambia el renglón). */
export function conLoteDeNp(linea, np) {
  if (np) return { ...linea, lote: np, lote_np: np };
  const automatico = linea.lote_np && texto(linea.lote) === linea.lote_np;
  return { ...linea, lote: automatico ? "" : (linea.lote ?? ""), lote_np: null };
}

/** Renglón de un artículo del catálogo que no lleva existencia (diésel, gases, servicios). */
export function lineaNoInventariada(estado, codigo, descripcion = null) {
  return {
    ...lineaBase(),
    codigo,
    descripcion: descripcion ?? estado.articulos[codigo]?.descripcion ?? "",
    no_inventariado: true,
    clave: "S/D",
  };
}

/** Aplica al borrador los datos de la plantilla del área (RF-11). */
export function aplicarPlantilla(estado, borrador, plantillaId) {
  const p = plantillaArea(estado, plantillaId);
  borrador.plantilla_area_id = p ? p.id : null;
  if (!p) return borrador;
  Object.assign(borrador, {
    origen: p.origen ?? "",
    depto_origen: p.depto_origen ?? "",
    destino: p.destino ?? "",
    depto_destino: p.depto_destino ?? "",
    recibio_nombre: p.recibe_nombre ?? "",
    recibio_puesto: p.recibe_puesto ?? "",
    autorizo_nombre: p.autoriza_nombre ?? "",
    autorizo_puesto: p.autoriza_puesto ?? "",
    firma_extra_izq_nombre: p.firmas_extra?.izq?.nombre ?? "",
    firma_extra_izq_puesto: p.firmas_extra?.izq?.puesto ?? "",
    firma_extra_der_nombre: p.firmas_extra?.der?.nombre ?? "",
    firma_extra_der_puesto: p.firmas_extra?.der?.puesto ?? "",
    observaciones: p.observaciones ?? "",
    naturaleza: p.naturaleza || "CONSUMO",
  });
  firmasDelUltimoVale(estado, p, borrador);
  // Externas (NOV): se parte también de las partidas del último vale del área (sin cantidades).
  const ultimo = tipoDeArea(p) === "EXTERNO" ? ultimoValeDeArea(estado, p) : null;
  if (ultimo && !lineasCapturadas(borrador.lineas).length) {
    const indices = new Indices(estado);
    borrador.lineas = ultimo.lineas.filter((l) => Number.isInteger(l.codigo)).map((l) => {
      const base = conArticulo(estado, lineaVacia(p.lote_defecto ?? ""), l.codigo, { indices, descripcion: l.descripcion });
      const misma = opcionesDeClave(estado, l.codigo, { indices }).find((o) => o.id === l.existencia_id || o.clave === l.clave);
      if (misma) return conExistencia(estado, base, misma.id, indices);
      return { ...base, clave: base.clave || l.clave || "", um: base.um || l.um || "" };
    });
  }
  // Transferencia (Ronda 35): «… PARA USO EN …» dice el destino que trae el formato (en el vale se cambia al elegir otro).
  if (tipoDeArea(p) === "TRANSFERENCIA") borrador.observaciones = conUsoEn(borrador.observaciones, borrador.destino, { agregar: false });
  borrador.observaciones = observacionesDelVale(estado, borrador) ?? "";
  if (p.lote_defecto) for (const l of borrador.lineas) if (!l.lote) l.lote = p.lote_defecto;
  return borrador;
}

// Las firmas que se recuerdan del último vale del área (nombre y puesto).
const FIRMAS_RECORDADAS = [
  ["recibio_nombre", "recibio_puesto"],
  ["autorizo_nombre", "autorizo_puesto"],
  ["firma_extra_izq_nombre", "firma_extra_izq_puesto"],
  ["firma_extra_der_nombre", "firma_extra_der_puesto"],
];

/** El nombre con que sigue la persona en la lista (si se unificó, el que se quedó). */
function nombreVigente(estado, nombre) {
  const id = estado.alias?.[nombre];
  return (id !== undefined && estado.personas.find((x) => x.id === id)?.nombre) || nombre;
}

/**
 * Ronda 35 (pedido del usuario): quien recibe, quien autoriza y las firmas extra salen del vale emitido más reciente del
 * área — si en el último cambiaste a Pedro, el siguiente ya sugiere a Pedro —; sin vales, quedan las de la plantilla.
 * El puesto, el que tiene hoy la persona en la lista (o el del vale). Autoriza y firmas extra, solo si el área las
 * pide; una persona desactivada no se sugiere. En NOV, solo de vales hechos aquí: en los migrados del DIARIO las firmas
 * van por posición.
 */
function firmasDelUltimoVale(estado, area, borrador) {
  const ultimo = ultimoValeDeArea(estado, area, { migrados: tipoDeArea(area) !== "EXTERNO" });
  if (!ultimo) return;
  const vale = conFirmasPorPapel(estado, ultimo);
  const pide = { autorizo_nombre: requiereAutoriza(estado, borrador), firma_extra_izq_nombre: Boolean(area.firmas_extra), firma_extra_der_nombre: Boolean(area.firmas_extra) };
  for (const [campo, campoPuesto] of FIRMAS_RECORDADAS) {
    if (pide[campo] === false || !texto(vale[campo])) continue;
    const nombre = nombreVigente(estado, texto(vale[campo]));
    const persona = estado.personas.find((x) => x.nombre === nombre);
    if (persona?.activo === false) continue;
    borrador[campo] = nombre;
    borrador[campoPuesto] = persona?.puesto ?? vale[campoPuesto] ?? "";
  }
}

/** Área de un vale: la de su plantilla o, en los migrados, la de su departamento. */
export function areaDeVale(estado, vale) {
  const propia = plantillaArea(estado, vale.plantilla_area_id);
  if (propia) return propia;
  const depto = texto(vale.depto_destino).toUpperCase();
  return depto ? (estado.plantillas_area.find((a) => texto(a.depto_destino).toUpperCase() === depto) ?? null) : null;
}

/**
 * ¿El vale guarda las firmas por posición? Los migrados del DIARIO de áreas con el almacenista a
 * la derecha (NOV) traen en "entregó" a quien firma a la izquierda (el químico).
 */
export function firmasPorPosicion(estado, vale) {
  if (!vale?.migrado) return false;
  if (typeof vale.firmas_por_posicion === "boolean") return vale.firmas_por_posicion;
  const depto = texto(vale.depto_destino).toUpperCase();
  // La impresión también reconoce el nombre de la hoja cuando no hay un área por
  // plantilla o departamento: "NOV" puede usar la hoja NOV aunque el área diga NOV ENERGY.
  const area = areaDeVale(estado, vale) ?? (depto
    ? estado.plantillas_area.find((a) => texto(a.hoja_excel).toUpperCase() === depto)
    : null);
  return Boolean(area?.almacenista_derecha);
}

/** El vale con entregó/recibió según su papel (no por posición). */
export function conFirmasPorPapel(estado, vale) {
  if (!firmasPorPosicion(estado, vale)) return vale;
  return { ...vale, entrego_nombre: vale.recibio_nombre, entrego_puesto: vale.recibio_puesto, recibio_nombre: vale.entrego_nombre, recibio_puesto: vale.entrego_puesto };
}

/** El vale emitido más reciente de un área (por su plantilla o, en los migrados, por el departamento). */
export function ultimoValeDeArea(estado, area, { migrados = true } = {}) {
  const depto = texto(area.depto_destino).toUpperCase();
  let ultimo = null;
  for (const v of estado.vales) {
    if (v.tipo !== "SALIDA" || v.estado !== "EMITIDO" || (!migrados && v.migrado)) continue;
    const deEsta = v.plantilla_area_id === area.id || (v.plantilla_area_id == null && depto && texto(v.depto_destino).toUpperCase() === depto);
    if (deEsta && (!ultimo || v.folio > ultimo.folio)) ultimo = v;
  }
  return ultimo;
}

export function nuevoBorrador(estado, { usuario = null, plantillaId = null, fecha = hoyIso() } = {}) {
  const borrador = {
    id: siguienteId(estado, "borrador"),
    tipo: "SALIDA",
    creado_en: ahoraIso(),
    actualizado_en: ahoraIso(),
    creado_por: usuario,
    plantilla_area_id: null,
    fecha,
    // Ronda 37: si nadie eligió la fecha, el vale sale con la del día en que se emite (ver fechaDelBorrador).
    fecha_elegida: fecha !== hoyIso(),
    origen: "",
    depto_origen: "",
    destino: "",
    depto_destino: "",
    entrego_nombre: usuario ?? "",
    entrego_puesto: usuario ? (puestoDe(estado, usuario) ?? "ALMACENISTA") : "",
    recibio_nombre: "",
    recibio_puesto: "",
    autorizo_nombre: "",
    autorizo_puesto: "",
    firma_extra_izq_nombre: "",
    firma_extra_izq_puesto: "",
    firma_extra_der_nombre: "",
    firma_extra_der_puesto: "",
    observaciones: "",
    etapa_perforacion: estado.config?.etapa_perforacion ?? "",
    naturaleza: "CONSUMO",
    fotos: [],
    lineas: [],
    // Ronda 34: en qué paso se quedó (1 · Para quién, 2 · Material, 3 · Revisar y emitir); no pasa al vale emitido.
    paso: 1,
  };
  if (plantillaId) aplicarPlantilla(estado, borrador, plantillaId);
  estado.borradores.push(borrador);
  return borrador;
}

export function borrador(estado, id) {
  return estado.borradores.find((b) => b.id === id) ?? null;
}

/**
 * ¿Alguien eligió la fecha del borrador? Los de antes de la Ronda 37 no traen `fecha_elegida`: la eligieron si es
 * otra que la del día en que se crearon.
 */
export function fechaElegida(datos) {
  if (typeof datos?.fecha_elegida === "boolean") return datos.fecha_elegida;
  return Boolean(texto(datos?.fecha)) && texto(datos.fecha) !== String(datos?.creado_en ?? "").slice(0, 10);
}

/**
 * Fecha con la que sale el vale: la elegida o, si nadie la eligió, la de hoy (Ronda 37, reporte de pruebas
 * externas: un borrador que quedaba abierto de un día para otro salía con la fecha de ayer y un folio mayor que
 * los de hoy, y el cierre del día no cuadraba).
 */
export const fechaDelBorrador = (datos, hoy = hoyIso()) => (fechaElegida(datos) ? texto(datos.fecha) : hoy);

/** El cambio del borrador al elegir la fecha en el calendario: elegir hoy es como no elegirla. */
export const conFechaElegida = (fecha, hoy = hoyIso()) => ({ fecha, fecha_elegida: fecha !== hoy });

export function descartarBorrador(estado, id) {
  estado.borradores = estado.borradores.filter((b) => b.id !== id);
}

/**
 * Observaciones con las que sale el vale. En las áreas internas el texto es el del área y
 * solo cambia la etapa de perforación. En transferencias se conserva el texto propio del vale
 * y se cambia únicamente su línea de etapa cuando la tiene.
 */
export function observacionesDelVale(estado, datos) {
  const area = plantillaArea(estado, datos.plantilla_area_id);
  const etapa = texto(datos.etapa_perforacion);
  if (tieneDatosFijos(area) && tieneEtapa(area.observaciones) && etapa) return conEtapa(area.observaciones, etapa);
  if ((area ? tipoDeArea(area) === "TRANSFERENCIA" : datos.naturaleza === "TRANSFERENCIA") && tieneEtapa(datos.observaciones) && etapa) return conEtapa(datos.observaciones, etapa);
  return datos.observaciones;
}

/**
 * En áreas internas y externas (NOV), origen y destino son siempre los del área
 * (RIG 91 · ALMACEN → RIG 91 · depto, o → la compañía).
 */
export function conDatosFijos(estado, datos) {
  const area = plantillaArea(estado, datos.plantilla_area_id);
  if (!tieneDatosFijos(area)) return datos;
  return { ...datos, origen: area.origen ?? "", depto_origen: area.depto_origen ?? "", destino: area.destino ?? "", depto_destino: area.depto_destino ?? "" };
}

/** ¿Este vale lleva una línea de etapa editable por separado? */
export function pideEtapa(estado, datos) {
  const area = plantillaArea(estado, datos.plantilla_area_id);
  return tieneDatosFijos(area) ? tieneEtapa(area.observaciones)
    : Boolean((area ? tipoDeArea(area) === "TRANSFERENCIA" : datos.naturaleza === "TRANSFERENCIA") && tieneEtapa(datos.observaciones));
}

/** Firmas de la segunda fila del formato del área (NOV), con su nombre para mostrar. */
export function firmasExtraDe(estado, datos) {
  const area = plantillaArea(estado, datos.plantilla_area_id);
  return etiquetasFirmasExtra(area);
}

/** Entregó: siempre el almacenista en turno, con su puesto. */
export function conEntregaEnTurno(estado, datos, usuario) {
  if (!texto(usuario)) return datos;
  return { ...datos, entrego_nombre: usuario, entrego_puesto: puestoDe(estado, usuario) || "ALMACENISTA" };
}

// ---------------------------------------------------------------- validación

/** ¿Requiere "Autorizó"? Solo transferencias o áreas marcadas así (P-14). */
export function requiereAutoriza(estado, datos) {
  const p = plantillaArea(estado, datos.plantilla_area_id);
  return Boolean(p?.requiere_autoriza) || datos.naturaleza === "TRANSFERENCIA";
}

/**
 * Existencia disponible por renglón de inventario. Con `excluirValeId`, se devuelve
 * lo que ese vale consumía (para validar una corrección).
 */
export function disponibles(estado, ids, excluirValeId = null) {
  const saldos = calcularSaldos(estado, ids);
  const salida = new Map();
  for (const [id, saldo] of saldos) salida.set(id, saldo.total);
  if (excluirValeId !== null) {
    const vale = estado.vales.find((v) => v.id === excluirValeId);
    if (vale && vale.estado === "EMITIDO") {
      const conteos = new Map(estado.conteos.map((c) => [c.id, c]));
      const existencias = new Map(estado.existencias.map((e) => [e.id, e]));
      for (const l of vale.lineas) {
        if (l.existencia_id === null || !salida.has(l.existencia_id)) continue;
        // Solo lo que ese vale movía en el renglón (si es anterior a su conteo, no movía nada).
        if (!cuentaParaSaldo(conteos.get(existencias.get(l.existencia_id)?.conteo_id), vale)) continue;
        // En la unidad de hoy: la partida pudo cambiar de unidad después de ese vale (Ronda 46).
        const cantidad = cantidadEnInventario(existencias.get(l.existencia_id), l) ?? CERO;
        const actual = salida.get(l.existencia_id);
        salida.set(l.existencia_id, vale.tipo === "ENTRADA" ? actual.minus(cantidad) : actual.plus(cantidad));
      }
    }
  }
  return salida;
}

/**
 * @returns {{ errores: [{renglon, campo, mensaje}], avisos: [{renglon, disponible, pedido}] }}
 * renglon es 1..n (null = encabezado). Los avisos de existencia se vuelven error si el
 * renglón no trae justificación.
 */
export function validarVale(estado, datos, { excluirValeId = null, historial = false } = {}) {
  const errores = [];
  const avisos = [];
  const error = (renglon, campo, mensaje) => errores.push({ renglon, campo, mensaje });
  const fecha = texto(datos.fecha);
  if (!fecha) error(null, "fecha", "Falta la fecha.");
  else if (!esFechaIso(fecha)) error(null, "fecha", "Revisa la fecha: no existe en el calendario.");
  else if (fecha > hoyIso()) error(null, "fecha", "La fecha no puede ser después de hoy.");
  if (historial) {
    // Vale anterior al conteo: solo es historial (no descuenta), se corrige con lo mínimo.
    lineasCapturadas(datos.lineas).forEach((l, i) => {
      if (!Number.isInteger(l.codigo) || l.codigo <= 0) error(i + 1, "codigo", `Partida ${i + 1}: falta el código.`);
    });
    return { errores, avisos };
  }
  if (!texto(datos.depto_destino) && !texto(datos.destino)) error(null, "depto_destino", "Falta el destino o departamento que recibe.");
  if (!texto(datos.entrego_nombre)) error(null, "entrego_nombre", "Falta quién entrega: elige quién está en turno (arriba a la derecha).");
  if (!texto(datos.recibio_nombre)) error(null, "recibio_nombre", "Falta quién recibe.");
  if (excluirValeId === null && pideEtapa(estado, datos) && !texto(datos.etapa_perforacion)) {
    error(null, "etapa_perforacion", "Falta la etapa de perforación.");
  }
  if (requiereAutoriza(estado, datos) && !texto(datos.autorizo_nombre)) {
    error(null, "autorizo_nombre", "Esta área requiere que alguien autorice.");
  }
  const lineas = lineasCapturadas(datos.lineas);
  if (!lineas.length) error(null, "lineas", "El vale no tiene partidas.");
  const indices = new Indices(estado);
  const pedidos = new Map();
  // Al corregir un vale, sus partidas de siempre se aceptan aunque un conteo las haya quitado después.
  const previas = new Set(excluirValeId === null ? [] : (estado.vales.find((v) => v.id === excluirValeId)?.lineas ?? []).map((l) => l.existencia_id));
  lineas.forEach((l, i) => {
    const n = i + 1;
    if (!Number.isInteger(l.codigo) || l.codigo <= 0) error(n, "codigo", `Partida ${n}: falta el código.`);
    if (!texto(l.descripcion)) error(n, "descripcion", `Partida ${n}: falta la descripción.`);
    const problema = problemaDeCantidad(l.cantidad);
    const cantidad = problema ? null : cantidadEscrita(l.cantidad);
    if (problema === "numero") error(n, "cantidad", `Partida ${n}: ${textoCantidadNoNumero(l.cantidad)}.`);
    else if (problema) error(n, "cantidad", `Partida ${n}: la cantidad debe ser mayor que 0.`);
    if (!texto(l.um)) error(n, "um", `Partida ${n}: falta la unidad (UM).`);
    if (l.existencia_id !== null && l.existencia_id !== undefined) {
      const existencia = indices.existencia(l.existencia_id);
      if (!existencia) error(n, "existencia_id", `Partida ${n}: la partida de inventario ya no existe.`);
      // Ronda 37: un conteo (o la base oficial) la quitó mientras el borrador esperaba; su consumo no se vería en ningún lado.
      else if (existencia.activo === false && !previas.has(l.existencia_id)) error(n, "existencia_id", `Partida ${n}: esa partida ya no está en el inventario; elige otra clave.`);
      else if (cantidad !== null) pedidos.set(l.existencia_id, (pedidos.get(l.existencia_id) ?? CERO).plus(cantidadEnInventario(existencia, l, cantidad)));
    } else if (!l.no_inventariado) {
      error(n, "existencia_id", `Partida ${n}: elige la clave de la lista (o "Otra clave" si no sale del inventario).`);
    }
  });
  if (pedidos.size) {
    const disponible = disponibles(estado, [...pedidos.keys()], excluirValeId);
    lineas.forEach((l, i) => {
      if (l.existencia_id === null || l.existencia_id === undefined || !pedidos.has(l.existencia_id)) return;
      const hay = disponible.get(l.existencia_id) ?? CERO;
      const pedido = pedidos.get(l.existencia_id);
      if (pedido.gt(hay)) {
        avisos.push({ renglon: i + 1, disponible: hay, pedido });
        if (!texto(l.justificacion)) {
          error(i + 1, "justificacion", `Partida ${i + 1}: la existencia es ${decTexto(hay)} y pides ${decTexto(pedido)}; escribe una justificación.`);
        }
      }
    });
  }
  return { errores, avisos };
}

// ---------------------------------------------------------------- emisión

function encabezadoLimpio(datos) {
  return {
    fecha: texto(datos.fecha),
    origen: mayus(datos.origen),
    depto_origen: mayus(datos.depto_origen),
    destino: mayus(datos.destino),
    depto_destino: mayus(datos.depto_destino),
    entrego_nombre: nombrePersona(datos.entrego_nombre),
    entrego_puesto: mayus(datos.entrego_puesto),
    recibio_nombre: nombrePersona(datos.recibio_nombre),
    recibio_puesto: mayus(datos.recibio_puesto),
    autorizo_nombre: nombrePersona(datos.autorizo_nombre),
    autorizo_puesto: nombrePersona(datos.autorizo_nombre) ? mayus(datos.autorizo_puesto) : null,
    firma_extra_izq_nombre: nombrePersona(datos.firma_extra_izq_nombre),
    firma_extra_izq_puesto: mayus(datos.firma_extra_izq_puesto),
    firma_extra_der_nombre: nombrePersona(datos.firma_extra_der_nombre),
    firma_extra_der_puesto: mayus(datos.firma_extra_der_puesto),
    observaciones: textoONulo(datos.observaciones),
  };
}

/** Fotos del vale: claves de archivo por espacio del formato (null = espacio vacío). */
const fotosLimpias = (fotos) => (Array.isArray(fotos) ? fotos.map((f) => (typeof f === "string" && f ? f : null)) : []);

function lineaLimpia(estado, l, renglon, id) {
  return {
    id,
    renglon,
    oc: mayus(l.oc),
    cantidad: decTexto(dec(l.cantidad)),
    codigo: l.codigo,
    descripcion: texto(l.descripcion).toUpperCase(),
    clave: textoONulo(l.clave) ?? (l.no_inventariado ? "S/D" : null),
    um: unidad(l.um) || null,
    lote: mayus(l.lote),
    variante_id: l.existencia_id !== null && l.existencia_id !== undefined ? (l.variante_id ?? null) : null,
    existencia_id: l.existencia_id ?? null,
    no_inventariado: Boolean(l.no_inventariado) && (l.existencia_id === null || l.existencia_id === undefined),
    familia: l.familia ?? null,
    transferencia_consumo: l.transferencia_consumo ?? null,
    encabezado_original: l.encabezado_original ?? null,
    fila_diario_origen: l.fila_diario_origen ?? null,
    notas: l.notas ?? null,
    justificacion: textoONulo(l.justificacion),
  };
}

/** Da de alta (por confirmar) los códigos que no están en el catálogo. */
function asegurarArticulos(estado, lineas) {
  const indices = new Indices(estado);
  for (const l of lineas) if (Number.isInteger(l.codigo)) indices.obtenerOCrearArticulo(l.codigo, texto(l.descripcion).toUpperCase(), "VALE");
}

function registrarPersonas(estado, encabezado) {
  const indices = new Indices(estado);
  indices.persona(encabezado.entrego_nombre, { puesto: encabezado.entrego_puesto ?? undefined });
  indices.persona(encabezado.recibio_nombre, { puesto: encabezado.recibio_puesto ?? undefined });
  indices.persona(encabezado.autorizo_nombre, { puesto: encabezado.autorizo_puesto ?? undefined });
  indices.persona(encabezado.firma_extra_izq_nombre, { puesto: encabezado.firma_extra_izq_puesto ?? undefined });
  indices.persona(encabezado.firma_extra_der_nombre, { puesto: encabezado.firma_extra_der_puesto ?? undefined });
}

/**
 * Emite un borrador: valida, asigna el siguiente folio y lo agrega al historial.
 * Si tiene más renglones que el formato impreso, se divide en folios consecutivos
 * (solo con `dividir: true`, P-16).
 * @returns los vales emitidos
 */
export function emitirBorrador(estado, borradorId, { usuario = null, capacidad = CAPACIDAD_DEFECTO, dividir = false } = {}) {
  const guardado = borrador(estado, borradorId);
  if (!guardado) throw new ErrorVale("El borrador ya no existe (¿se emitió en otra ventana?).");
  const datos = conDatosFijos(estado, conEntregaEnTurno(estado, guardado, usuario));
  datos.fecha = fechaDelBorrador(guardado);
  datos.observaciones = observacionesDelVale(estado, datos);
  datos.lineas = lineasCapturadas(datos.lineas);
  const { errores } = validarVale(estado, datos);
  if (errores.length) throw new ErrorVale("El vale tiene datos pendientes.", errores);
  const grupos = [];
  for (let i = 0; i < datos.lineas.length; i += capacidad) grupos.push(datos.lineas.slice(i, i + capacidad));
  if (grupos.length > 1 && !dividir) {
    throw new ErrorVale(
      `El vale tiene ${datos.lineas.length} partidas y el formato impreso admite ${capacidad}. Se puede dividir en ${grupos.length} folios consecutivos.`,
      [{ renglon: null, campo: "lineas", mensaje: "Demasiadas partidas para un solo formato." }],
    );
  }
  const encabezado = encabezadoLimpio(datos);
  asegurarArticulos(estado, datos.lineas);
  registrarPersonas(estado, encabezado);
  const ahora = ahoraIso();
  const emitidos = [];
  let folio = siguienteFolio(estado, "SALIDA");
  for (const grupo of grupos) {
    if (estado.vales.some((v) => v.tipo === "SALIDA" && v.folio === folio)) {
      throw new ErrorVale(`El folio ${folio} ya existe. No se emitió nada.`);
    }
    const vale = {
      id: siguienteId(estado, "vale"),
      tipo: "SALIDA",
      folio,
      folio_externo: null,
      estado: "EMITIDO",
      ...encabezado,
      plantilla_area_id: datos.plantilla_area_id ?? null,
      naturaleza: datos.naturaleza || "CONSUMO",
      almacenista_derecha: Boolean(plantillaArea(estado, datos.plantilla_area_id)?.almacenista_derecha),
      creado_por: usuario,
      creado_en: datos.creado_en,
      emitido_en: ahora,
      enviado_en: null,
      cambio: siguienteId(estado, "cambio"),
      modificado_en: null,
      cancelado_en: null,
      motivo_cancelacion: null,
      migrado: false,
      fotos: emitidos.length === 0 ? fotosLimpias(datos.fotos) : [],
      notas: grupos.length > 1 ? `Dividido en ${grupos.length} folios consecutivos por límite del formato.` : null,
      lineas: grupo.map((l, i) => lineaLimpia(estado, l, i + 1, siguienteId(estado, "vale_linea"))),
    };
    estado.vales.push(vale);
    emitidos.push(vale);
    folio += 1;
  }
  descartarBorrador(estado, borradorId);
  // La etapa usada queda como la actual para los siguientes vales.
  if (pideEtapa(estado, datos)) estado.config.etapa_perforacion = texto(datos.etapa_perforacion);
  auditar(estado, {
    usuario,
    entidad: "vale",
    entidadId: emitidos.map((v) => v.id).join(","),
    accion: "EMITIR",
    despues: {
      folios: emitidos.map((v) => v.folio),
      renglones: datos.lineas.length,
      // Partidas copiadas de otro vale (Ronda 33): queda de cuál, solo en la bitácora.
      ...(guardado.copia_de ? { copia_de: { tipo: guardado.copia_de.tipo, folio: guardado.copia_de.folio } } : {}),
    },
  });
  return emitidos;
}

// ---------------------------------------------------------------- corrección

function foto(vale) {
  const { lineas, ...resto } = vale;
  return {
    ...resto,
    lineas: lineas.map(({ id, renglon, oc, cantidad, codigo, descripcion, clave, um, lote, existencia_id, no_inventariado }) => ({
      id, renglon, oc, cantidad, codigo, descripcion, clave, um, lote, existencia_id, no_inventariado,
    })),
  };
}

/**
 * ¿El vale es anterior a todos los conteos vigentes? Entonces ya está reflejado en la CANTIDAD
 * de cada renglón y no descuenta en ninguno (con conteos parciales, uno posterior al conteo
 * más antiguo puede descontar en unos renglones y en otros no).
 */
export function esHistorial(estado, vale) {
  if (!estado.conteos.length || vale.folio === null || vale.folio === undefined) return false;
  return vale.folio <= corteDe(cortesVigentes(estado), vale.tipo);
}

/** Datos editables de un vale emitido (para abrirlo en el editor de corrección). */
/**
 * Partidas que parecen duplicadas dentro de un vale: mismo código, clave (normalizada: 15-1010-52 =
 * 15101052) y cantidad que una partida anterior del mismo vale. Pasa cuando el formulario de Excel
 * guardaba el vale dos veces.
 * @returns Map(id de la partida duplicada → número de la partida que repite)
 */
export function partidasDuplicadas(vale) {
  const vistas = new Map();
  const duplicadas = new Map();
  vale.lineas.forEach((l, i) => {
    if (!Number.isInteger(l.codigo)) return;
    const clave = `${l.codigo}|${claveEstricta(l.clave)}|${dec(l.cantidad)?.toFixed() ?? texto(l.cantidad)}`;
    if (vistas.has(clave)) duplicadas.set(l.id, vistas.get(clave));
    else vistas.set(clave, l.renglon ?? i + 1);
  });
  return duplicadas;
}

/**
 * Partidas de un vale en captura que repiten una anterior (Ronda 46): la misma partida del inventario o, si no lleva
 * existencia, el mismo código y clave. El mismo material de dos contenedores no es repetido. A diferencia de
 * `partidasDuplicadas`, la cantidad no cuenta: al capturar todavía falta o cambia. Las vacías (sin código) tampoco.
 * @returns Map(uid de la partida repetida → número de la partida que repite)
 */
export function partidasRepetidas(lineas) {
  const vistas = new Map();
  const repetidas = new Map();
  lineas.forEach((l, i) => {
    if (!Number.isInteger(l.codigo)) return;
    const conExistencia = l.existencia_id !== null && l.existencia_id !== undefined;
    const clave = conExistencia ? `partida ${l.existencia_id}` : `${l.codigo}|${claveEstricta(l.clave)}`;
    if (vistas.has(clave)) repetidas.set(l.uid, vistas.get(clave));
    else vistas.set(clave, i + 1);
  });
  return repetidas;
}

/** Las partidas duplicadas de todos los vales (de un tipo): Map(id de la partida → número de la que repite). */
export function duplicadasEnVales(estado, tipo = "SALIDA") {
  const todas = new Map();
  for (const vale of estado.vales) {
    if (vale.tipo !== tipo) continue;
    for (const [id, de] of partidasDuplicadas(vale)) todas.set(id, de);
  }
  return todas;
}

export function datosParaCorregir(estado, valeId) {
  const original = estado.vales.find((v) => v.id === valeId);
  if (!original) throw new ErrorVale("No existe el vale.");
  const vale = conFirmasPorPapel(estado, original);
  return {
    ...Object.fromEntries(CAMPOS_ENCABEZADO.map((c) => [c, vale[c] ?? ""])),
    plantilla_area_id: vale.plantilla_area_id ?? null,
    naturaleza: vale.naturaleza || "CONSUMO",
    etapa_perforacion: etapaDe(vale.observaciones) ?? "",
    fotos: fotosLimpias(vale.fotos),
    lineas: vale.lineas.map((l) => ({
      ...lineaBase(),
      ...l,
      uid: `v${l.id}`,
      oc: l.oc ?? "",
      cantidad: l.cantidad ?? "",
      clave: l.clave ?? "",
      um: l.um ?? "",
      lote: l.lote ?? "",
      justificacion: l.justificacion ?? "",
      descripcion: l.descripcion ?? "",
    })),
  };
}

const ETIQUETAS_ENCABEZADO = {
  fecha: "Fecha",
  origen: "Origen",
  depto_origen: "Depto. origen",
  destino: "Destino",
  depto_destino: "Depto. destino",
  entrego_nombre: "Entregó",
  entrego_puesto: "Puesto de quien entrega",
  recibio_nombre: "Recibió",
  recibio_puesto: "Puesto de quien recibe",
  autorizo_nombre: "Autorizó",
  autorizo_puesto: "Puesto de quien autoriza",
  observaciones: "Observaciones",
};

const describirLinea = (l) =>
  `${l.codigo ?? "?"} ${texto(l.descripcion).toUpperCase()}${texto(l.clave) ? ` ${texto(l.clave)}` : ""}`.trim();
const cantidadConUm = (l) => `${decTexto(dec(l.cantidad)) ?? texto(l.cantidad)} ${texto(l.um).toUpperCase()}`.trim();

/**
 * Qué cambió en una corrección, en frases para la bitácora: partidas agregadas, quitadas o
 * modificadas y datos del encabezado. Sirve para prellenar el motivo.
 */
export function resumenCambios(estado, valeGuardado, datos) {
  const vale = conFirmasPorPapel(estado, valeGuardado);
  const cambios = [];
  const valor = (campo, v) => {
    if (campo === "fecha") return v ? fmtFecha(v) : "";
    return texto(v).toUpperCase();
  };
  // Etapa de perforación: se dice así en lugar de "observaciones".
  const etapaAntes = etapaDe(vale.observaciones);
  const obsNuevas = observacionesDelVale(estado, datos);
  const etapaDespues = etapaDe(obsNuevas);
  const soloEtapa = etapaAntes !== null && etapaDespues !== null && conEtapa(vale.observaciones, etapaDespues) === texto(obsNuevas);
  const encabezado = { ...conDatosFijos(estado, datos), observaciones: obsNuevas };
  for (const [campo, etiqueta] of Object.entries(ETIQUETAS_ENCABEZADO)) {
    const a = valor(campo, vale[campo]);
    const b = valor(campo, encabezado[campo]);
    if (a === b) continue;
    if (campo === "observaciones") {
      if (soloEtapa) cambios.push(`Etapa de perforación: ${etapaAntes || "—"} → ${etapaDespues || "—"}`);
      else cambios.push("Se cambiaron las observaciones");
      continue;
    }
    cambios.push(`${etiqueta}: ${a || "—"} → ${b || "—"}`);
  }
  const etiquetas = firmasExtraDe(estado, datos) ?? { izq: "Firma abajo a la izquierda", der: "Firma abajo a la derecha" };
  for (const lado of ["izq", "der"]) {
    for (const parte of ["nombre", "puesto"]) {
      const campo = `firma_extra_${lado}_${parte}`;
      const a = valor(campo, vale[campo]);
      const b = valor(campo, datos[campo]);
      if (a !== b) cambios.push(`${etiquetas[lado]}${parte === "puesto" ? " (puesto)" : ""}: ${a || "—"} → ${b || "—"}`);
    }
  }
  if (texto(datos.plantilla_area_id) !== texto(vale.plantilla_area_id) && datos.plantilla_area_id !== undefined) {
    const nombre = (id) => plantillaArea(estado, id)?.nombre ?? "—";
    cambios.push(`Área: ${nombre(vale.plantilla_area_id)} → ${nombre(datos.plantilla_area_id)}`);
  }

  // Partidas: se reconocen por su id (las nuevas no traen).
  const nuevas = lineasCapturadas(datos.lineas);
  const previas = new Map(vale.lineas.map((l) => [l.id, l]));
  const siguen = new Set();
  nuevas.forEach((l, i) => {
    const previa = Number.isInteger(l.id) ? previas.get(l.id) : null;
    if (!previa) {
      cambios.push(`Se agregó la partida ${i + 1}: ${describirLinea(l)}, ${cantidadConUm(l)}`);
      return;
    }
    siguen.add(previa.id);
    const detalle = [];
    if (previa.codigo !== l.codigo) detalle.push(`código ${previa.codigo} → ${l.codigo}`);
    // Con otro código la descripción cambia sola: no se repite.
    else if (texto(previa.descripcion).toUpperCase() !== texto(l.descripcion).toUpperCase()) detalle.push(`descripción ${texto(previa.descripcion).toUpperCase() || "—"} → ${texto(l.descripcion).toUpperCase() || "—"}`);
    const ca = dec(previa.cantidad);
    const cb = dec(l.cantidad);
    if (!(ca && cb ? ca.eq(cb) : texto(previa.cantidad) === texto(l.cantidad))) detalle.push(`cantidad ${cantidadConUm(previa)} → ${cantidadConUm(l)}`);
    if (texto(previa.clave).toUpperCase() !== texto(l.clave).toUpperCase()) detalle.push(`clave ${texto(previa.clave) || "—"} → ${texto(l.clave) || "—"}`);
    else if ((previa.existencia_id ?? null) !== (l.existencia_id ?? null)) detalle.push("sale de otro contenedor");
    if (unidad(previa.um) !== unidad(l.um) && !detalle.some((d) => d.startsWith("cantidad"))) detalle.push(`UM ${texto(previa.um) || "—"} → ${texto(l.um) || "—"}`);
    if (texto(previa.oc).toUpperCase() !== texto(l.oc).toUpperCase()) detalle.push(`O.C. ${texto(previa.oc) || "S/OC"} → ${texto(l.oc) || "S/OC"}`);
    if (texto(previa.lote).toUpperCase() !== texto(l.lote).toUpperCase()) detalle.push(`lote ${texto(previa.lote) || "—"} → ${texto(l.lote) || "—"}`);
    if (detalle.length) cambios.push(`Partida ${i + 1} (${describirLinea(previa)}): ${detalle.join("; ")}`);
  });
  vale.lineas.forEach((l) => {
    if (!siguen.has(l.id)) cambios.push(`Se quitó la partida ${l.renglon}: ${describirLinea(l)}, ${cantidadConUm(l)}`);
  });

  const fotosAntes = fotosLimpias(vale.fotos);
  const fotosDespues = fotosLimpias(datos.fotos ?? vale.fotos);
  const n = Math.max(fotosAntes.length, fotosDespues.length);
  for (let i = 0; i < n; i++) {
    const a = fotosAntes[i] ?? null;
    const b = fotosDespues[i] ?? null;
    if (a === b) continue;
    cambios.push(!a ? `Se agregó la foto ${i + 1}` : !b ? `Se quitó la foto ${i + 1}` : `Se cambió la foto ${i + 1}`);
  }
  return cambios;
}

/**
 * Corrige un vale emitido (RF-19): motivo obligatorio, el folio no cambia y la bitácora
 * guarda antes → después. La existencia se recalcula sola.
 */
export function corregirVale(estado, valeId, datos, motivo, usuario = null) {
  const vale = estado.vales.find((v) => v.id === valeId);
  if (!vale) throw new ErrorVale("No existe el vale.");
  if (vale.estado === "CANCELADO") throw new ErrorVale("Un vale cancelado no se corrige.");
  if (!texto(motivo)) throw new ErrorVale("Escribe el motivo de la corrección.", [{ renglon: null, campo: "motivo", mensaje: "Falta el motivo." }]);
  const { errores } = validarVale(estado, datos, { excluirValeId: valeId, historial: esHistorial(estado, vale) });
  if (errores.length) throw new ErrorVale("La corrección tiene datos pendientes.", errores);
  datos = { ...datos, lineas: lineasCapturadas(datos.lineas) };
  const cambios = resumenCambios(estado, vale, datos);
  if (!cambios.length) throw new ErrorVale("No hay cambios que guardar.", [{ renglon: null, campo: "vale", mensaje: "No cambiaste nada del vale." }]);
  const antes = foto(vale);
  const encabezado = encabezadoLimpio({ ...datos, observaciones: observacionesDelVale(estado, datos) });
  if (firmasPorPosicion(estado, vale)) {
    // Se guarda igual que en el DIARIO (por posición) para que la exportación no cambie de orden.
    [encabezado.entrego_nombre, encabezado.recibio_nombre] = [encabezado.recibio_nombre, encabezado.entrego_nombre];
    [encabezado.entrego_puesto, encabezado.recibio_puesto] = [encabezado.recibio_puesto, encabezado.entrego_puesto];
  }
  // Se recuerdan también los vacíos elegidos: la impresión no debe recuperar el puesto de la plantilla.
  const puestosCorregidos = Object.keys(encabezado).filter((campo) => campo.endsWith("_puesto") && texto(vale[campo]) !== texto(encabezado[campo]));
  if (puestosCorregidos.length) vale.campos_encabezado_corregidos = [...new Set([...(vale.campos_encabezado_corregidos ?? []), ...puestosCorregidos])];
  asegurarArticulos(estado, datos.lineas);
  registrarPersonas(estado, encabezado);
  const previas = new Map(vale.lineas.map((l) => [l.id, l]));
  Object.assign(vale, encabezado, {
    plantilla_area_id: datos.plantilla_area_id ?? vale.plantilla_area_id ?? null,
    naturaleza: datos.naturaleza || vale.naturaleza,
    modificado_en: ahoraIso(),
    cambio: siguienteId(estado, "cambio"),
    fotos: fotosLimpias(datos.fotos ?? vale.fotos),
  });
  const lineasCorregidas = datos.lineas.map((l, i) => {
    const previa = Number.isInteger(l.id) ? previas.get(l.id) : null;
    const nueva = lineaLimpia(estado, { ...previa, ...l }, i + 1, previa ? previa.id : siguienteId(estado, "vale_linea"));
    if (previa && previa.renglon === i + 1 && JSON.stringify(lineaLimpia(estado, previa, i + 1, previa.id)) === JSON.stringify(nueva)) return previa;
    // Si el renglón cambió, el encabezado propio de la migración ya no aplica.
    if (previa && JSON.stringify(foto({ lineas: [previa] }).lineas[0]) !== JSON.stringify(foto({ lineas: [nueva] }).lineas[0])) {
      nueva.encabezado_original = null;
    }
    return nueva;
  });
  if (lineasCorregidas.length !== vale.lineas.length || lineasCorregidas.some((l, i) => l !== vale.lineas[i])) vale.lineas = lineasCorregidas;
  auditar(estado, { usuario, entidad: "vale", entidadId: vale.id, accion: "CORREGIR", antes: { motivo: texto(motivo), cambios, ...antes }, despues: foto(vale) });
  return vale;
}

export function bitacoraDeVale(estado, valeId) {
  return estado.auditoria.filter(
    (a) => a.entidad === "vale" && String(a.entidad_id ?? "").split(",").includes(String(valeId)),
  );
}

// ---------------------------------------------------------------- envíos a la base

export function ultimoEnvio(estado) {
  return estado.envios.length ? estado.envios[estado.envios.length - 1] : null;
}

/**
 * Vales nuevos, corregidos o cancelados desde el último envío (RF-21). Cada cambio a un
 * vale toma un número de un contador; el envío recuerda hasta qué número incluyó.
 * Los vales migrados del Excel ya se habían enviado.
 */
export function valesPorEnviar(estado, { hastaFolio = null, hastaFecha = null } = {}) {
  const desde = ultimoEnvio(estado)?.hasta_cambio ?? 0;
  // Un vale también queda al día si se subió en un envío parcial (reporte de un día) con ese cambio.
  // Con `hastaFecha` (reporte de un día, Ronda 37) solo los de ese día o antes, como el libro del reporte: un vale de
  // otro día con folio menor que `hastaFolio` no va en el libro y sigue pendiente.
  return estado.vales
    .filter((v) => v.tipo === "SALIDA" && (v.cambio ?? 0) > Math.max(desde, v.subido_cambio ?? 0))
    .filter((v) => hastaFolio === null || v.folio <= hastaFolio)
    .filter((v) => hastaFecha === null || !fechaDelDia(v) || fechaDelDia(v) <= hastaFecha)
    .map((v) => ({
      vale: v,
      motivo: v.estado === "CANCELADO" ? "cancelado" : v.migrado || v.enviado_en ? "corregido" : "nuevo",
    }))
    .sort((a, b) => a.vale.folio - b.vale.folio);
}

/**
 * Marca como subidos al SharePoint los vales pendientes. Con `hastaFolio` (reporte de un día) solo
 * los de ese folio o anteriores: los posteriores siguen pendientes.
 */
export function registrarEnvio(estado, usuario = null, { hastaFolio = null, hastaFecha = null } = {}) {
  const pendientes = valesPorEnviar(estado, { hastaFolio, hastaFecha });
  const ahora = ahoraIso();
  for (const { vale } of pendientes) {
    if (!vale.enviado_en) vale.enviado_en = ahora;
    vale.subido_cambio = vale.cambio ?? 0;
  }
  const parcial = (hastaFolio !== null || hastaFecha !== null) && valesPorEnviar(estado).length > 0;
  const envio = {
    id: siguienteId(estado, "envio"),
    fecha_hora: ahora,
    usuario,
    // Un envío parcial no adelanta el contador general (los vales posteriores siguen pendientes).
    hasta_cambio: parcial ? (ultimoEnvio(estado)?.hasta_cambio ?? 0) : (estado.secuencias.cambio ?? 0),
    ultimo_folio: hastaFolio ?? estado.vales.filter((v) => v.tipo === "SALIDA").reduce((m, v) => Math.max(m, v.folio ?? 0), 0),
    folios: pendientes.map((p) => p.vale.folio),
    parcial,
  };
  estado.envios.push(envio);
  auditar(estado, { usuario, entidad: "envio", entidadId: envio.id, accion: "ENVIAR", despues: { folios: envio.folios } });
  return envio;
}
