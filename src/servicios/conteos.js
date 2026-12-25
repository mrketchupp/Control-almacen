// Conteo físico (Fase 3, RF-40): total o por contenedor. Mientras se captura vive en
// `conteo_en_curso` y no cambia el inventario. Al aplicarlo, en cada renglón contado
// CANTIDAD = contado y CONSUMO / INGRESO vuelven a empezar (el renglón apunta al conteo
// nuevo, con su folio de corte). Los renglones no contados conservan su conteo anterior.
// El conteo guarda, por renglón, lo que había antes, para el historial.
//
// Ver docs/05-flujos.md §4.

import { CERO, cantidadEscrita, dec, decTexto, problemaDeCantidad, sinMiles, textoCantidadNoNumero } from "../nucleo/decimal.js";
import { Indices, auditar, claveVariante, dimensionMostrada, npMostrado, siguienteId } from "../nucleo/estado.js";
import { calcularSaldos, cuentaParaSaldo } from "../nucleo/existencias.js";
import { ahoraIso, esFechaIso, fmtFecha, hoyIso } from "../nucleo/fechas.js";
import { claveEstricta, claveLaxa, unidad } from "../nucleo/normalizar.js";
import { DUENO_FX, duenoDe, inventarioDe, soloConsumible } from "../nucleo/inventarios.js";
import { corregirDimensionNp, crearRenglon, describirRenglon, lugarCorto, renglonDe, ubicacionesOrdenadas } from "./inventario.js";
import { siguienteFolio } from "./vales.js";

export class ErrorConteo extends Error {
  constructor(mensaje, errores = []) {
    super(mensaje);
    this.errores = errores;
  }
}

const texto = (v) => (v === null || v === undefined ? "" : String(v).trim());
const mayus = (v) => texto(v).toUpperCase() || null;

/** Último folio emitido de cada tipo: el corte que queda en el conteo. */
export function foliosActuales(estado) {
  return { salida: siguienteFolio(estado, "SALIDA") - 1, entrada: siguienteFolio(estado, "ENTRADA") - 1 };
}

/** Inicia la captura de un conteo. `ubicaciones` = ids (null o vacío = todo el inventario). */
export function iniciarConteo(estado, { ubicaciones = null, usuario = null, fecha = hoyIso() } = {}) {
  if (estado.conteo_en_curso) throw new ErrorConteo("Ya hay un conteo en captura: aplícalo o descártalo antes de empezar otro.");
  const todas = ubicacionesOrdenadas(estado).map((u) => u.id);
  const elegidas = Array.isArray(ubicaciones) && ubicaciones.length ? todas.filter((id) => ubicaciones.includes(id)) : todas;
  if (!elegidas.length) throw new ErrorConteo("Elige al menos un contenedor para contar.");
  estado.conteo_en_curso = {
    id: siguienteId(estado, "conteo_en_curso"),
    iniciado_en: ahoraIso(),
    iniciado_por: usuario,
    fecha,
    total: elegidas.length === todas.length,
    ubicaciones: elegidas,
    corte: foliosActuales(estado),
    capturas: {},
    correcciones: [],
    nuevos: [],
    observaciones: "",
  };
  auditar(estado, { usuario, entidad: "conteo", accion: "INICIAR", despues: { ubicaciones: elegidas.length, total: elegidas.length === todas.length } });
  return estado.conteo_en_curso;
}

export function descartarConteo(estado, usuario = null) {
  if (!estado.conteo_en_curso) return;
  const contados = Object.keys(estado.conteo_en_curso.capturas ?? {}).length;
  estado.conteo_en_curso = null;
  auditar(estado, { usuario, entidad: "conteo", accion: "DESCARTAR", despues: { contados } });
}

/** Guarda lo capturado (lo llama la pantalla mientras se escribe). */
export function guardarConteoEnCurso(estado, datos) {
  if (!estado.conteo_en_curso) throw new ErrorConteo("No hay un conteo en captura.");
  const actual = estado.conteo_en_curso;
  estado.conteo_en_curso = {
    ...actual,
    fecha: texto(datos.fecha) || actual.fecha,
    capturas: Object.fromEntries(Object.entries(datos.capturas ?? {}).filter(([, v]) => texto(v) !== "")),
    nuevos: (datos.nuevos ?? []).map((n) => ({ ...n })),
    correcciones: (datos.correcciones ?? actual.correcciones ?? []).map((c) => ({ ...c })),
    observaciones: texto(datos.observaciones),
  };
}

/** ¿La partida ya tiene cantidad capturada en el conteo abierto? */
export function capturadaEnConteo(estado, existenciaId) {
  return texto(estado.conteo_en_curso?.capturas?.[existenciaId]) !== "";
}

/** ¿El conteo abierto ya cuenta ese material ahí: en su partida o anotado como encontrado? (Ronda 46) */
export function contadaEnConteo(estado, existencia, { indices = new Indices(estado) } = {}) {
  if (capturadaEnConteo(estado, existencia.id)) return true;
  return duenoDe(existencia) === null && encontradasDe(estado, indices.variante(existencia.variante_id), existencia.ubicacion_id, { indices }).length > 0;
}

/** ¿La partida está marcada para quitarse en el conteo abierto? */
export function porQuitarEnConteo(estado, existenciaId) {
  return (estado.conteo_en_curso?.correcciones ?? []).some((c) => c.quitar && c.existencia_id === existenciaId);
}

/** Renglón encontrado que no está en la lista (sobrante): se captura con su contenedor. */
export function nuevoSobrante(ubicacionId = null) {
  return {
    uid: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    ubicacion_id: ubicacionId,
    codigo: null,
    descripcion: "",
    variante_id: null,
    dimension: "",
    np: "",
    um: "",
    cantidad: "",
  };
}

/**
 * Renglones del conteo con su teórico (TOTAL actual), lo contado y la diferencia.
 * @returns [{ id, ubicacion_id, hoja, lugar, codigo, descripcion, dimension, np, um, teorico, contado, diferencia }]
 */
export function renglonesDelConteo(estado, datos = estado.conteo_en_curso, { indices = new Indices(estado), saldos = null } = {}) {
  if (!datos) return [];
  const dentro = new Set(datos.ubicaciones);
  const totales = saldos ?? calcularSaldos(estado);
  const orden = new Map(datos.ubicaciones.map((id, i) => [id, i]));
  return estado.existencias
    .filter((e) => e.activo !== false && dentro.has(e.ubicacion_id))
    .sort((a, b) => orden.get(a.ubicacion_id) - orden.get(b.ubicacion_id) || a.orden - b.orden)
    .map((e) => {
      const r = describirRenglon(estado, e.id, { indices, saldos: totales });
      const correccion = (datos.correcciones ?? []).find((c) => c.existencia_id === e.id);
      const capturado = correccion?.quitar ? "0" : datos.capturas?.[e.id];
      const contado = texto(capturado) === "" ? null : cantidadEscrita(capturado);
      return {
        id: e.id,
        ubicacion_id: e.ubicacion_id,
        hoja: r.hoja,
        lugar: r.lugar,
        codigo: r.codigo,
        descripcion: r.descripcion,
        fx: duenoDe(e) === DUENO_FX, // material de FX (GSM): se cuenta aparte
        dimension: r.dimension,
        np: r.np,
        um: r.um,
        teorico: r.total,
        capturado: texto(capturado),
        contado,
        diferencia: contado === null ? null : contado.minus(r.total),
        correccion,
        quitar: Boolean(correccion?.quitar),
        dimension_nueva: correccion?.dimension ?? r.dimension,
        np_nuevo: correccion?.np ?? r.np,
      };
    });
}

/** Correcciones del borrador: la revisión usa los datos actuales, sin tocar el inventario. */
export function correccionesDelConteo(estado, datos = estado.conteo_en_curso) {
  return renglonesDelConteo(estado, datos).filter((f) => f.correccion && (f.quitar || texto(f.dimension_nueva) !== texto(f.dimension) || texto(f.np_nuevo) !== texto(f.np)))
    .map((f) => ({ existencia_id: f.id, codigo: f.codigo, descripcion: f.descripcion, lugar: f.lugar,
      dimension_antes: f.dimension, np_antes: f.np, dimension: texto(f.dimension_nueva), np: texto(f.np_nuevo),
      quitar: f.quitar, motivo: texto(f.correccion.motivo) || "Corrección durante el conteo físico" }));
}

/** Vales emitidos después de empezar el conteo que tocan renglones contados (pueden contarse doble). */
export function valesDuranteConteo(estado, datos = estado.conteo_en_curso) {
  if (!datos) return [];
  const contados = new Set([...Object.keys(datos.capturas ?? {}).map(Number), ...(datos.correcciones ?? []).filter((c) => c.quitar).map((c) => c.existencia_id)]);
  const salida = [];
  for (const v of estado.vales) {
    if (v.estado !== "EMITIDO") continue;
    const corte = v.tipo === "ENTRADA" ? datos.corte.entrada : datos.corte.salida;
    if (!(v.folio > corte)) continue;
    const renglones = v.lineas.filter((l) => contados.has(l.existencia_id)).length;
    if (renglones) salida.push({ vale_id: v.id, tipo: v.tipo, folio: v.folio, renglones });
  }
  return salida.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.folio - b.folio);
}

/** Resumen para la pantalla: cuántos se contaron, cuántos faltan y cuántos difieren. */
export function resumenConteo(estado, datos = estado.conteo_en_curso) {
  const filas = renglonesDelConteo(estado, datos);
  const contados = filas.filter((f) => f.contado !== null);
  const correcciones = correccionesDelConteo(estado, datos);
  return {
    renglones: filas.length,
    contados: contados.length,
    faltan: filas.length - contados.length,
    con_diferencia: contados.filter((f) => !f.diferencia.eq(0)).length,
    sobrantes: (datos?.nuevos ?? []).filter((n) => Number.isInteger(n.codigo)).length,
    corregidas: correcciones.filter((c) => !c.quitar).length,
    retiradas: correcciones.filter((c) => c.quitar).length,
  };
}

/** Clave (código + dimensión + NP + UM) de una partida encontrada; null si aún no se sabe cuál es. */
function claveDeEncontrado(indices, s) {
  if (!Number.isInteger(s.codigo)) return null;
  const v = Number.isInteger(s.variante_id) ? indices.variante(s.variante_id) : null;
  if (v) return v.codigo === s.codigo ? claveVariante(v.codigo, v.dimension_clave, v.np_clave, v.um) : null;
  const um = unidad(s.um);
  return um ? claveVariante(s.codigo, claveEstricta(mayus(s.dimension)), claveEstricta(mayus(s.np)), um) : null;
}

/** Lo encontrado (con su cantidad escrita) de una variante en un contenedor del conteo abierto. */
export function encontradasDe(estado, variante, ubicacionId, { indices = new Indices(estado) } = {}) {
  const clave = claveVariante(variante.codigo, variante.dimension_clave, variante.np_clave, variante.um);
  return (estado.conteo_en_curso?.nuevos ?? []).filter((s) => s.ubicacion_id === ubicacionId && texto(s.cantidad) !== "" && claveDeEncontrado(indices, s) === clave);
}

/**
 * Partidas encontradas que no se pueden añadir así (Ronda 46): su material ya tiene partida del inventario en ese
 * contenedor (la de FX es otra partida) o está repetido más abajo entre lo encontrado. No crea ni cambia nada. Las
 * partidas con la dimensión o el NP por corregir se comparan como van a quedar.
 * @returns Map uid → { existencia_id, quitar, contada, cantidad } o { otra, cantidad }. `cantidad` es lo que queda al
 *   resolverlo (en la partida, sumado a lo ya contado; o en la otra encontrada); null si alguna cantidad no es válida.
 */
export function repetidosDelConteo(estado, datos = estado.conteo_en_curso, { indices = new Indices(estado) } = {}) {
  const salida = new Map();
  const nuevos = (datos?.nuevos ?? []).filter((s) => Number.isInteger(s.codigo));
  if (!nuevos.length) return salida;
  const correcciones = new Map((datos.correcciones ?? []).map((c) => [c.existencia_id, c]));
  const partidas = new Map();
  // Si ese contenedor ya trae dos partidas iguales: la que falta por capturar; si no, la primera de la hoja.
  const ocupada = (e) => Number(Boolean(correcciones.get(e.id)?.quitar) || texto(datos.capturas?.[e.id]) !== "");
  const antes = (a, b) => (ocupada(a) - ocupada(b) || a.orden - b.orden) < 0;
  for (const e of estado.existencias) {
    if (e.activo === false || duenoDe(e) !== null || !datos.ubicaciones.includes(e.ubicacion_id)) continue;
    const v = indices.variante(e.variante_id);
    const c = correcciones.get(e.id);
    const clave = c && !c.quitar
      ? claveVariante(v.codigo, claveEstricta(c.dimension ?? dimensionMostrada(e, v)), claveEstricta(c.np ?? npMostrado(e, v)), v.um)
      : claveVariante(v.codigo, v.dimension_clave, v.np_clave, v.um);
    const llave = `${e.ubicacion_id}|${clave}`;
    if (!partidas.has(llave) || antes(e, partidas.get(llave))) partidas.set(llave, e);
  }
  const suma = (a, b) => (a !== null && b !== null && b.gt(0) ? decTexto(a.plus(b)) : null);
  const masAbajo = new Map();
  for (const s of [...nuevos].reverse()) {
    const clave = claveDeEncontrado(indices, s);
    if (clave === null || !Number.isInteger(s.ubicacion_id)) continue;
    const llave = `${s.ubicacion_id}|${clave}`;
    const cantidad = cantidadEscrita(s.cantidad);
    const partida = partidas.get(llave);
    const otra = masAbajo.get(llave);
    if (partida) {
      const quitar = Boolean(correcciones.get(partida.id)?.quitar);
      const capturado = quitar ? "" : texto(datos.capturas?.[partida.id]);
      salida.set(s.uid, { existencia_id: partida.id, quitar, contada: capturado !== "", cantidad: suma(capturado === "" ? CERO : cantidadEscrita(capturado), cantidad) });
    } else if (otra) salida.set(s.uid, { otra: otra.uid, cantidad: suma(cantidadEscrita(otra.cantidad), cantidad) });
    else masAbajo.set(llave, s);
  }
  return salida;
}

export const YA_EN_INVENTARIO = "Ya está en el inventario de ese contenedor.";
export const YA_ENCONTRADA = "Repetida: ya está abajo como encontrada.";

export function validarConteo(estado, datos = estado.conteo_en_curso) {
  const errores = [];
  const error = (id, campo, mensaje) => errores.push({ id, campo, mensaje });
  if (!datos) return [{ id: null, campo: "conteo", mensaje: "No hay un conteo en captura." }];
  if (!esFechaIso(texto(datos.fecha))) error(null, "fecha", "Falta la fecha del conteo.");
  else if (texto(datos.fecha) > hoyIso()) error(null, "fecha", "La fecha del conteo no puede ser después de hoy.");
  const dentro = new Set(estado.existencias.filter((e) => e.activo !== false && datos.ubicaciones.includes(e.ubicacion_id)).map((e) => e.id));
  const quitar = new Set((datos.correcciones ?? []).filter((c) => c.quitar).map((c) => c.existencia_id));
  for (const [id, valor] of Object.entries(datos.capturas ?? {})) {
    if (!dentro.has(Number(id)) || quitar.has(Number(id))) continue;
    if (problemaDeCantidad(valor, { ceroValido: true })) {
      error(Number(id), "contado", sinMiles(valor) ? `Lo contado: ${textoCantidadNoNumero(valor)}.` : `Lo contado debe ser un número (0 o más): "${valor}".`);
    }
  }
  const corregidas = new Set();
  for (const c of datos.correcciones ?? []) {
    if (!dentro.has(c.existencia_id)) error(c.existencia_id, "correccion", "La partida a corregir ya no está activa dentro de este conteo.");
    if (corregidas.has(c.existencia_id)) error(c.existencia_id, "correccion", "Revisa la corrección repetida de esta partida.");
    corregidas.add(c.existencia_id);
    if (c.dimension !== undefined && typeof c.dimension !== "string") error(c.existencia_id, "dimension", "La dimensión debe ser texto.");
    if (c.np !== undefined && typeof c.np !== "string") error(c.existencia_id, "np", "El NP debe ser texto o quedar vacío.");
  }
  const sobrantes = (datos.nuevos ?? []).filter((s) => Number.isInteger(s.codigo) || texto(s.cantidad));
  const repetidos = repetidosDelConteo(estado, datos);
  sobrantes.forEach((s, i) => {
    const n = i + 1;
    const repetido = repetidos.get(s.uid);
    if (repetido) error(s.uid, "repetida", repetido.otra ? YA_ENCONTRADA : YA_EN_INVENTARIO);
    if (!Number.isInteger(s.codigo)) error(s.uid, "codigo", `Partida encontrada ${n}: falta el código.`);
    if (!datos.ubicaciones.includes(s.ubicacion_id)) error(s.uid, "ubicacion", `Partida encontrada ${n}: elige el contenedor donde está.`);
    else if (estado.ubicaciones.find((u) => u.id === s.ubicacion_id)?.clase === "INV" && soloConsumible(inventarioDe(estado).id, s.codigo)) {
      error(s.uid, "ubicacion", `Partida encontrada ${n}: en ${inventarioDe(estado).id} los códigos de 3 dígitos son consumibles; elige una hoja de consumible.`);
    }
    const problema = problemaDeCantidad(s.cantidad);
    if (problema === "numero") error(s.uid, "cantidad", `Partida encontrada ${n}: ${textoCantidadNoNumero(s.cantidad)}.`);
    else if (problema) error(s.uid, "cantidad", `Partida encontrada ${n}: la cantidad debe ser mayor que 0.`);
    if (!unidad(s.um)) error(s.uid, "um", `Partida encontrada ${n}: falta la unidad (UM).`);
    if (Number.isInteger(s.variante_id) && !estado.variantes.some((v) => v.id === s.variante_id && v.activo !== false && v.codigo === s.codigo)) error(s.uid, "variante", `Partida encontrada ${n}: revisa la variante de ese código.`);
  });
  const contados = Object.keys(datos.capturas ?? {}).filter((id) => dentro.has(Number(id))).length;
  if (!contados && !sobrantes.length && !correccionesDelConteo(estado, datos).length) error(null, "capturas", "No se ha capturado ninguna partida.");
  return errores;
}

/**
 * Aplica el conteo. El corte (último folio de salida y de entrada ya reflejados en lo contado) es
 * el del momento en que empezó el conteo; con `corteAlAplicar` se toma el de ahora (cuando los
 * vales emitidos mientras se contaba ya estaban descontados de lo que se contó).
 * @returns el conteo guardado
 */
export function aplicarConteo(estado, { usuario = null, corteAlAplicar = false } = {}) {
  const datos = estado.conteo_en_curso;
  const errores = validarConteo(estado, datos);
  if (errores.length) throw new ErrorConteo("El conteo tiene datos pendientes.", errores);
  const correcciones = correccionesDelConteo(estado, datos);
  if (!corteAlAplicar && valesDuranteConteo(estado, datos).some((v) => {
    const vale = estado.vales.find((x) => x.id === v.vale_id);
    return vale.lineas.some((l) => correcciones.some((c) => c.quitar && c.existencia_id === l.existencia_id));
  })) throw new ErrorConteo("Hay movimientos posteriores en una partida que se quitará. Indica que lo contado ya refleja esos vales antes de aplicar.", [{ id: null, campo: "corte", mensaje: "Para quitar esa partida, selecciona que lo contado ya refleja los vales emitidos durante el conteo." }]);
  // Lo encontrado se da de alta como se eligió, aunque una corrección de este conteo cambie el nombre de su variante.
  const indicesAntes = new Indices(estado);
  const elegidas = new Map((datos.nuevos ?? []).filter((s) => Number.isInteger(s.codigo) && Number.isInteger(s.variante_id)).map((s) => {
    const v = indicesAntes.variante(s.variante_id);
    return [s.uid, { dimension: v.dimension, np: v.np, clave: claveDeEncontrado(indicesAntes, s) }];
  }));
  // Revisar todas las uniones antes de guardar una sola corrección.
  const comprobar = structuredClone(estado);
  for (const c of correcciones.filter((c) => !c.quitar)) corregirDimensionNp(comprobar, { existenciaId: c.existencia_id }, c, { motivo: c.motivo });
  for (const c of correcciones.filter((c) => !c.quitar)) corregirDimensionNp(estado, { existenciaId: c.existencia_id }, c, { usuario, motivo: c.motivo });
  const indices = new Indices(estado);
  const saldos = calcularSaldos(estado);
  const corte = corteAlAplicar ? foliosActuales(estado) : datos.corte;
  const nombres = datos.ubicaciones.map((id) => lugarCorto(indices.ubicacion(id)));
  const conteo = indices.agregarConteo({
    fecha: datos.fecha,
    descripcion: datos.total ? "Conteo físico total" : `Conteo físico parcial (${nombres.join(", ")})`,
    alcance: datos.total ? "TOTAL" : "PARCIAL",
    ubicaciones: [...datos.ubicaciones],
    usuario,
    ultimo_folio_salida: corte.salida,
    ultimo_folio_entrada: corte.entrada,
    aplicado_en: ahoraIso(),
    observaciones: texto(datos.observaciones) || null,
    lineas: [],
    nuevos: [],
    correcciones,
  });
  const dentro = new Set(datos.ubicaciones);
  const capturas = { ...datos.capturas, ...Object.fromEntries(correcciones.filter((c) => c.quitar).map((c) => [c.existencia_id, "0"])) };
  for (const [id, valor] of Object.entries(capturas)) {
    const existencia = indices.existencia(Number(id));
    if (!existencia || existencia.activo === false || !dentro.has(existencia.ubicacion_id)) continue;
    const saldo = saldos.get(existencia.id);
    const retirada = correcciones.some((c) => c.quitar && c.existencia_id === existencia.id);
    conteo.lineas.push({
      existencia_id: existencia.id,
      contado: decTexto(dec(valor)),
      teorico: decTexto(saldo ? saldo.total : CERO),
      cantidad_anterior: existencia.cantidad_conteo,
      conteo_anterior_id: existencia.conteo_id ?? null,
      ...(retirada ? { activo_anterior: existencia.activo ?? null } : {}),
    });
    existencia.cantidad_conteo = decTexto(dec(valor));
    existencia.conteo_id = conteo.id;
    if (retirada) existencia.activo = false;
  }
  for (const s of (datos.nuevos ?? []).filter((n) => Number.isInteger(n.codigo))) {
    indices.obtenerOCrearArticulo(s.codigo, texto(s.descripcion).toUpperCase(), "CONTEO");
    const elegida = elegidas.get(s.uid);
    let variante = elegida
      ? indices.variante(s.variante_id)
      : indices.obtenerOCrearVariante(s.codigo, mayus(s.dimension), mayus(s.np), unidad(s.um));
    if (elegida && claveDeEncontrado(indices, s) !== elegida.clave) variante = indices.obtenerOCrearVariante(s.codigo, elegida.dimension, elegida.np, variante.um);
    const cantidad = decTexto(dec(s.cantidad));
    // Nunca una segunda partida igual ni reemplazar lo que ya hay (`validarConteo` lo señala antes).
    if (renglonDe(estado, variante.id, s.ubicacion_id)) throw new ErrorConteo("El conteo tiene datos pendientes.", [{ id: s.uid, campo: "repetida", mensaje: YA_EN_INVENTARIO }]);
    const renglon = crearRenglon(estado, indices, {
      varianteId: variante.id,
      ubicacionId: s.ubicacion_id,
      cantidad,
      conteoId: conteo.id,
      origen: `CONTEO ${fmtFecha(datos.fecha)}`,
    });
    conteo.nuevos.push(renglon.id);
    conteo.lineas.push({ existencia_id: renglon.id, contado: cantidad, teorico: "0", cantidad_anterior: null, conteo_anterior_id: null });
  }
  estado.conteo_en_curso = null;
  const diferencias = conteo.lineas.filter((l) => !dec(l.contado).eq(dec(l.teorico))).length;
  auditar(estado, {
    usuario,
    entidad: "conteo",
    entidadId: conteo.id,
    accion: "APLICAR",
    despues: { alcance: conteo.alcance, renglones: conteo.lineas.length, diferencias, nuevos: conteo.nuevos.length, correcciones, corte },
  });
  return conteo;
}

/** Historial de conteos, del más reciente al más antiguo. */
export function historialConteos(estado) {
  const indices = new Indices(estado);
  const vigentes = new Map();
  for (const e of estado.existencias) if (e.activo !== false && e.conteo_id != null) vigentes.set(e.conteo_id, (vigentes.get(e.conteo_id) ?? 0) + 1);
  return [...estado.conteos]
    .filter((c) => c.tipo !== "REACOMODO")
    .reverse()
    .map((c) => {
      const lineas = c.lineas ?? [];
      const diferencias = lineas
        .filter((l) => !dec(l.contado).eq(dec(l.teorico) ?? CERO))
        .map((l) => {
          const r = describirRenglon(estado, l.existencia_id, { indices, saldos: new Map() });
          return {
            existencia_id: l.existencia_id,
            lugar: r?.lugar ?? "",
            codigo: r?.codigo ?? null,
            descripcion: r?.descripcion ?? "",
            clave: r ? [r.dimension, r.np ? `NP ${r.np}` : ""].filter(Boolean).join(" · ") : "",
            um: r?.um ?? "",
            teorico: dec(l.teorico),
            contado: dec(l.contado),
            diferencia: dec(l.contado).minus(dec(l.teorico) ?? CERO),
            nuevo: (c.nuevos ?? []).includes(l.existencia_id),
          };
        });
      return {
        id: c.id,
        fecha: c.fecha,
        descripcion: c.descripcion ?? (c.alcance === "PARCIAL" ? "Conteo parcial" : "Conteo total"),
        alcance: c.alcance ?? "TOTAL",
        usuario: c.usuario ?? null,
        renglones: lineas.length,
        vigentes: vigentes.get(c.id) ?? 0,
        corte_salida: c.ultimo_folio_salida,
        corte_entrada: c.ultimo_folio_entrada ?? 0,
        diferencias,
        correcciones: c.correcciones ?? [],
        inicial: !c.lineas,
      };
    });
}

/** ¿El renglón de vale descuenta / suma en su renglón del inventario? (por el corte de su conteo) */
export function lineaCuenta(estado, vale, linea) {
  if (linea.existencia_id === null || linea.existencia_id === undefined) return false;
  const e = estado.existencias.find((x) => x.id === linea.existencia_id);
  if (!e) return false;
  return cuentaParaSaldo(estado.conteos.find((c) => c.id === e.conteo_id), vale);
}

/** Para buscar sobrantes: variantes de un código (clave, UM y dónde está). */
export function variantesDeCodigo(estado, codigo, { indices = new Indices(estado) } = {}) {
  if (!Number.isInteger(codigo)) return [];
  return estado.variantes
    .filter((v) => v.codigo === codigo && v.activo !== false)
    .map((v) => ({
      id: v.id,
      dimension: v.dimension ?? "",
      np: v.np ?? "",
      um: v.um ?? "",
      lugares: estado.existencias.filter((e) => e.variante_id === v.id && e.activo !== false).map((e) => lugarCorto(indices.ubicacion(e.ubicacion_id))),
      clave: claveLaxa(`${v.dimension ?? ""}${v.np ?? ""}`) || claveEstricta(v.dimension),
    }));
}
