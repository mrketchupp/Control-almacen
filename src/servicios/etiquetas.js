// Etiquetas de almacén (Ronda 20): lo que hacía el generador de etiquetas aparte, ahora con los datos
// que ya tiene la herramienta. Se cargan desde el inventario, desde un vale de entrada (por su folio
// E-0001 o por el de la base), a mano o desde una lista .json exportada del generador.
//
// Estado (formato 10): `estado.etiquetas = { material: [...], ax: [...] }` = lo que está por imprimir
// (va en los respaldos) y `estado.impresiones_etiquetas` = cada vez que se imprimieron (y de qué
// entradas: así se sabe a cuáles les faltan). El diseño de la hoja y la identidad de cada inventario
// (logos y texto de almacén) van en `config.etiquetas`, compartido entre DLTA y GSM
// (almacen/compartidos.js): una etiqueta de GSM lleva el logo de GSM aunque se imprima desde DLTA.
//
// Ronda 21: la lista por imprimir y la bitácora son **una sola para DLTA y GSM** (también en
// `VALORES_COMPARTIDOS` de almacen/compartidos.js): se agrega material de los dos y se imprime junto.
// Por eso los ids llevan el inventario que los creó (`DLTA-12`), el origen dice de qué inventario es la
// partida o la entrada (`origen.inventario`), la bitácora marca `{ inventario, vale_id }` y la lista lleva
// `cambiado_en` (gana el último cambio; la bitácora se junta y nunca pierde una impresión).
//
// Ronda 22: los **diseños** de etiqueta (en el código, `modelos`: impresion/modelos.js) también van en
// `config.etiquetas` (`modelos` y `modelo_por_tipo`), compartidos entre DLTA y GSM: Material y Código AX
// pueden usar cada una el suyo; sin elegir (o si el elegido ya no existe), el de fábrica de la lista.
//
// Las etiquetas nunca cambian el inventario ni los vales.

import { dec } from "../nucleo/decimal.js";
import { Indices, auditar, dimensionMostrada, npMostrado, siguienteId } from "../nucleo/estado.js";
import { ahoraIso } from "../nucleo/fechas.js";
import { INVENTARIOS, inventarioDe, inventarioPorId } from "../nucleo/inventarios.js";
import { claveFolio, sinAcentos, sinDimension, unidad } from "../nucleo/normalizar.js";
import { normalizarDiseno } from "../impresion/etiquetas.js";
import { FABRICA_POR_TIPO, LARGOS, MAXIMO_MODELOS, MODELOS_FABRICA, esModeloDeFabrica, idValido, modeloDeFabrica, normalizarModelo } from "../impresion/modelos.js";
import { folioEntrada } from "./entradas.js";
import { MAXIMO_LOGO } from "./valeImpreso.js";

export class ErrorEtiquetas extends Error {}

export const TIPOS_ETIQUETA = { material: "Material", ax: "Código AX" };
/** Etiquetas de una partida como máximo (se escriben a mano; más es casi seguro un error). */
export const MAXIMO_POR_PARTIDA = 999;

const texto = (v) => (v === null || v === undefined ? "" : String(v).trim());
const hay = (v) => v !== null && v !== undefined;

// Unidades que no se cuentan por pieza: 12.5 M de cable o 20 LTS de aceite llevan una etiqueta.
const CONTINUAS =
  /^(M|MT|MTS|MTRS?|METROS?|CM|MM|KM|FT|PIES?|PULG|LTS?|L|LITROS?|ML|GAL|GALON(ES)?|GL|KGS?|KILOS?|KILOGRAMOS?|GRS?|G|GRAMOS?|LBS?|TONS?|M2|M3|MT2|MT3|MTS2|MTS3)$/;

/**
 * Cuántas etiquetas se proponen para una cantidad: una por pieza (como hacía el generador con la foto
 * del vale); 1 si es una unidad continua (metros, litros, kilos…) o si la cantidad no es entera.
 */
export function cantidadPropuesta(cantidad, um) {
  const d = dec(cantidad);
  if (!d || d.lte(0) || CONTINUAS.test(sinAcentos(unidad(um))) || !d.round(0, 0).eq(d)) return 1;
  return Math.min(Number(d.toFixed()), MAXIMO_POR_PARTIDA);
}

const entero = (v) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAXIMO_POR_PARTIDA) : 1;
};

// ---------------------------------------------------------------- configuración

/** Los modelos guardados tal como están en config (lo que no es lista se toma como vacío). */
const modelosCrudos = (guardada) => (Array.isArray(guardada?.modelos) ? guardada.modelos : []);

/** Los modelos guardados, limpios: sin los que no sirven, sin ids de fábrica y sin ids repetidos. */
function modelosGuardados(guardada) {
  const vistos = new Set();
  const modelos = [];
  for (const crudo of modelosCrudos(guardada)) {
    const m = normalizarModelo(crudo);
    if (!m?.id || esModeloDeFabrica(m.id) || vistos.has(m.id)) continue;
    vistos.add(m.id);
    modelos.push(m);
    if (modelos.length >= MAXIMO_MODELOS) break;
  }
  return modelos;
}

/**
 * Diseño de la hoja; por inventario, sus logos (izquierdo / derecho) y su texto de almacén; los modelos
 * guardados (limpios, sin los de fábrica) y el id del modelo de cada lista (el de fábrica si no se eligió
 * o si el elegido ya no existe).
 * @returns {{ diseno, identidad, modelos, modelo_por_tipo: { material, ax } }}
 */
export function configEtiquetas(estado) {
  const guardada = estado?.config?.etiquetas ?? {};
  const identidad = {};
  for (const { id } of INVENTARIOS) {
    const g = guardada.identidad?.[id] ?? {};
    identidad[id] = { logo_izq: g.logo_izq ?? null, logo_der: g.logo_der ?? null, texto: texto(g.texto) };
  }
  const modelos = modelosGuardados(guardada);
  const existe = new Set([...Object.keys(MODELOS_FABRICA), ...modelos.map((m) => m.id)]);
  const elegidos = elegidosDe(guardada);
  const modelo_por_tipo = {};
  for (const tipo of Object.keys(TIPOS_ETIQUETA)) modelo_por_tipo[tipo] = existe.has(elegidos[tipo]) ? elegidos[tipo] : FABRICA_POR_TIPO[tipo];
  return { diseno: normalizarDiseno(guardada.diseno), identidad, modelos, modelo_por_tipo };
}

function guardarConfig(estado, cambio) {
  estado.config ??= {};
  const actual = structuredClone(estado.config.etiquetas ?? {});
  cambio(actual);
  estado.config.etiquetas = actual;
}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Guarda el diseño de la hoja (vale para DLTA y GSM). @returns true si cambió */
export function fijarDiseno(estado, diseno, usuario = null) {
  const antes = configEtiquetas(estado).diseno;
  const nuevo = normalizarDiseno(diseno);
  if (igual(antes, nuevo) && estado.config?.etiquetas?.diseno) return false;
  guardarConfig(estado, (c) => (c.diseno = nuevo));
  auditar(estado, { usuario, entidad: "config", entidadId: "etiquetas.diseno", accion: "EDITAR", antes, despues: nuevo });
  return true;
}

const describirLogo = (logo) => (logo ? `imagen ${logo.nombre || "sin nombre"}` : "sin logo");

/**
 * Cambia la identidad de un inventario en sus etiquetas: { logo_izq, logo_der } = { src, nombre } o
 * null (sin logo); { texto } = texto de almacén bajo el título (vacío = no se imprime esa línea).
 */
export function fijarIdentidad(estado, inventario, cambios, usuario = null) {
  const id = inventarioPorId(inventario).id;
  const antes = configEtiquetas(estado).identidad[id];
  const despues = { ...antes };
  for (const lado of ["logo_izq", "logo_der"]) {
    if (!(lado in cambios)) continue;
    const logo = cambios[lado];
    if (logo) {
      if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(logo.src ?? "")) throw new ErrorEtiquetas("El logo debe ser una imagen PNG o JPG.");
      if (logo.src.length > MAXIMO_LOGO) throw new ErrorEtiquetas("El logo es muy grande: usa uno de menos de 300 KB.");
      despues[lado] = { src: logo.src, nombre: texto(logo.nombre) || null };
    } else despues[lado] = null;
  }
  if ("texto" in cambios) despues.texto = texto(cambios.texto);
  if (igual(antes, despues)) return false;
  guardarConfig(estado, (c) => {
    c.identidad ??= {};
    c.identidad[id] = despues;
  });
  const resumen = (x) => ({ logo_izq: describirLogo(x.logo_izq), logo_der: describirLogo(x.logo_der), texto: x.texto });
  auditar(estado, { usuario, entidad: "config", entidadId: `etiquetas.${id}`, accion: "EDITAR", antes: resumen(antes), despues: resumen(despues) });
  return true;
}

// ---------------------------------------------------------------- diseños de etiqueta (modelos)

/** Los de fábrica (de solo lectura, `fabrica: true`) y luego los guardados, limpios. */
export function modelosEtiqueta(estado) {
  return [...Object.values(MODELOS_FABRICA), ...configEtiquetas(estado).modelos];
}

/** El modelo con que se imprime la lista `tipo` ("material" | "ax"). */
export function modeloDe(estado, tipo) {
  const config = configEtiquetas(estado);
  const id = config.modelo_por_tipo[tipo];
  return MODELOS_FABRICA[id] ?? config.modelos.find((m) => m.id === id) ?? modeloDeFabrica(tipo);
}

/** Para comparar nombres: sin distinguir mayúsculas ni espacios repetidos. */
const claveNombre = (nombre) => texto(nombre).replace(/\s+/g, " ").toLocaleUpperCase("es");

function nombreOcupado(estado, nombre, salvo = null) {
  const clave = claveNombre(nombre);
  return modelosEtiqueta(estado).some((m) => m.id !== salvo && claveNombre(m.nombre) === clave);
}

/** Lo elegido por lista tal como se guarda: solo tipos conocidos con un id de texto. */
function elegidosDe(config) {
  const crudo = config?.modelo_por_tipo && typeof config.modelo_por_tipo === "object" ? config.modelo_por_tipo : {};
  return Object.fromEntries(Object.keys(TIPOS_ETIQUETA).filter((t) => Object.hasOwn(crudo, t) && typeof crudo[t] === "string").map((t) => [t, crudo[t]]));
}

/** Lo que va en la bitácora: nombre y cuántos elementos (sin los elementos ni imágenes). */
const resumenModelo = (m) => ({ nombre: m.nombre, elementos: m.elementos.length });

/** `modelo-<n>-<momento>`: no choca con los del otro inventario aunque la secuencia regrese al restaurar. */
function nuevoIdModelo(estado, usados) {
  const momento = Date.now().toString(36);
  let id;
  do id = `modelo-${siguienteId(estado, "modelo_etiqueta")}-${momento}`;
  while (usados.has(id));
  return id;
}

/** Un nombre libre para la copia de un modelo: «Material (copia)», «Material (copia 2)»… */
export function nombreParaCopia(estado, nombre) {
  const base = texto(nombre) || "Diseño";
  for (let n = 1; ; n++) {
    const sufijo = n === 1 ? " (copia)" : ` (copia ${n})`;
    const candidato = `${Array.from(base).slice(0, LARGOS.nombre - sufijo.length).join("").trim()}${sufijo}`;
    if (!nombreOcupado(estado, candidato)) return candidato;
  }
}

/**
 * Guarda un modelo: lo crea si no trae id (o si el suyo ya no existe: p. ej. se borró en el otro
 * inventario mientras se editaba) o lo actualiza. Se guarda limpio (normalizarModelo). Los de fábrica no
 * se cambian; el nombre es obligatorio y único (sin distinguir mayúsculas). Sin cambios no hace nada.
 * @returns el id del modelo
 */
export function guardarModeloEtiqueta(estado, modelo, usuario = null) {
  const limpio = normalizarModelo(modelo);
  if (!limpio) throw new ErrorEtiquetas("El diseño no es válido.");
  if (esModeloDeFabrica(limpio.id) || esModeloDeFabrica(modelo?.id)) throw new ErrorEtiquetas("Los diseños de fábrica no se cambian: duplícalo y edita la copia.");
  if (!limpio.nombre) throw new ErrorEtiquetas("Ponle un nombre al diseño.");
  const guardada = estado?.config?.etiquetas ?? {};
  const crudos = modelosCrudos(guardada);
  const actual = limpio.id ? modelosGuardados(guardada).find((m) => m.id === limpio.id) : null;
  if (nombreOcupado(estado, limpio.nombre, actual?.id ?? null)) throw new ErrorEtiquetas(`Ya hay un diseño llamado «${limpio.nombre}»: usa otro nombre.`);
  if (actual && igual([actual.nombre, actual.elementos], [limpio.nombre, limpio.elementos])) return actual.id;
  if (!actual && modelosGuardados(guardada).length >= MAXIMO_MODELOS) throw new ErrorEtiquetas(`Ya hay ${MAXIMO_MODELOS} diseños guardados: borra alguno antes de crear otro.`);
  const ahora = ahoraIso();
  const id = actual?.id ?? nuevoIdModelo(estado, new Set(crudos.map((m) => m?.id)));
  const guardado = { id, nombre: limpio.nombre, elementos: limpio.elementos, creado_en: actual?.creado_en ?? ahora, cambiado_en: ahora };
  guardarConfig(estado, (c) => {
    // Los demás se quedan como estaban (aunque esta versión no los entienda del todo).
    const otros = modelosCrudos(c);
    const i = otros.findIndex((m) => m?.id === id);
    c.modelos = i < 0 ? [...otros, guardado] : otros.map((m, j) => (j === i ? guardado : m)).filter((m, j) => j === i || m?.id !== id);
  });
  auditar(estado, { usuario, entidad: "config", entidadId: `etiquetas.modelo.${id}`, accion: actual ? "EDITAR" : "ALTA", antes: actual ? resumenModelo(actual) : null, despues: resumenModelo(guardado) });
  return id;
}

/**
 * Borra un modelo guardado. Las listas que lo usaban vuelven al de fábrica.
 * @returns {{ modelo, indice, tipos }} para reponerlo (Deshacer)
 */
export function borrarModeloEtiqueta(estado, id, usuario = null) {
  if (esModeloDeFabrica(id)) throw new ErrorEtiquetas("Los diseños de fábrica no se borran.");
  const guardada = estado?.config?.etiquetas ?? {};
  const crudos = modelosCrudos(guardada);
  const indice = crudos.findIndex((m) => m?.id === id && idValido(m.id));
  if (indice < 0) throw new ErrorEtiquetas("Ese diseño ya no existe.");
  const modelo = structuredClone(crudos[indice]);
  const elegidos = elegidosDe(guardada);
  const tipos = Object.keys(TIPOS_ETIQUETA).filter((t) => elegidos[t] === id);
  guardarConfig(estado, (c) => {
    c.modelos = modelosCrudos(c).filter((m) => m?.id !== id);
    if (tipos.length) {
      c.modelo_por_tipo = elegidosDe(c);
      for (const t of tipos) delete c.modelo_por_tipo[t];
    }
  });
  const limpio = normalizarModelo(modelo);
  auditar(estado, { usuario, entidad: "config", entidadId: `etiquetas.modelo.${id}`, accion: "BORRAR", antes: { ...resumenModelo(limpio), usado_en: tipos }, despues: null });
  return { modelo, indice, tipos };
}

/**
 * Vuelve a poner un modelo borrado en su lugar (Deshacer) y, en las listas que lo usaban y no se han
 * cambiado desde entonces, otra vez como el elegido. @returns false si ya estaba
 */
export function reponerModeloEtiqueta(estado, { modelo, indice = Infinity, tipos = [] } = {}, usuario = null) {
  const limpio = normalizarModelo(modelo);
  if (!limpio?.id || esModeloDeFabrica(limpio.id)) throw new ErrorEtiquetas("No hay diseño que reponer.");
  const guardada = estado?.config?.etiquetas ?? {};
  if (modelosCrudos(guardada).some((m) => m?.id === limpio.id)) return false;
  if (nombreOcupado(estado, limpio.nombre)) throw new ErrorEtiquetas(`Ya hay otro diseño llamado «${limpio.nombre}».`);
  const elegidos = elegidosDe(guardada);
  const devolver = (Array.isArray(tipos) ? tipos : []).filter((t) => Object.hasOwn(TIPOS_ETIQUETA, t) && !elegidos[t]);
  guardarConfig(estado, (c) => {
    const lista = [...modelosCrudos(c)];
    lista.splice(Math.min(Math.max(0, Number(indice) || 0), lista.length), 0, structuredClone(modelo));
    c.modelos = lista;
    if (devolver.length) c.modelo_por_tipo = { ...elegidosDe(c), ...Object.fromEntries(devolver.map((t) => [t, limpio.id])) };
  });
  auditar(estado, { usuario, entidad: "config", entidadId: `etiquetas.modelo.${limpio.id}`, accion: "REPONER", antes: null, despues: { ...resumenModelo(limpio), usado_en: devolver } });
  return true;
}

/** La lista `tipo` se imprime con el modelo `id` (de fábrica o guardado). @returns true si cambió */
export function usarModelo(estado, tipo, id, usuario = null) {
  if (!Object.hasOwn(TIPOS_ETIQUETA, tipo)) throw new ErrorEtiquetas(`Tipo de etiqueta desconocido: ${tipo}.`);
  const modelos = modelosEtiqueta(estado);
  const elegido = modelos.find((m) => m.id === id);
  if (!elegido) throw new ErrorEtiquetas("Ese diseño ya no existe.");
  const antes = configEtiquetas(estado).modelo_por_tipo[tipo];
  if (antes === id) return false;
  guardarConfig(estado, (c) => {
    c.modelo_por_tipo = { ...elegidosDe(c), [tipo]: id };
  });
  const nombre = (x) => modelos.find((m) => m.id === x)?.nombre ?? x;
  auditar(estado, { usuario, entidad: "config", entidadId: "etiquetas.modelo_por_tipo", accion: "EDITAR", antes: { tipo, modelo: nombre(antes) }, despues: { tipo, modelo: elegido.nombre } });
  return true;
}

// ---------------------------------------------------------------- datos de una etiqueta

/** Nombre de cada código en AX (del reporte más reciente que lo trae). */
export function nombresAx(estado) {
  const nombres = new Map();
  const cortes = [...(estado.cortes_ax ?? [])].sort((a, b) => texto(a.fecha).localeCompare(texto(b.fecha)) || a.id - b.id);
  for (const corte of cortes) for (const l of corte.lineas ?? []) if (Number.isInteger(l.codigo) && texto(l.nombre)) nombres.set(l.codigo, texto(l.nombre));
  return nombres;
}

/** NOMBRE de la etiqueta: el de AX si el código viene en un reporte; si no, la descripción del inventario. */
export function nombreDe(estado, codigo, { nombres = nombresAx(estado), respaldo = "" } = {}) {
  const n = Number(codigo);
  if (!Number.isInteger(n)) return texto(respaldo);
  return nombres.get(n) || texto(estado.articulos?.[n]?.descripcion) || texto(respaldo);
}

/** Una etiqueta limpia: textos recortados, cantidad entera (1–999) e inventario válido. */
export function etiquetaLimpia(datos, inventario) {
  const d = datos ?? {};
  return {
    cantidad: entero(d.cantidad),
    codigo: texto(d.codigo),
    nombre: texto(d.nombre),
    dimension: texto(d.dimension),
    np: texto(d.np),
    descripcion: texto(d.descripcion),
    area: texto(d.area),
    inventario: inventarioPorId(texto(d.inventario) || inventario).id,
    origen: d.origen ?? { tipo: "MANUAL" },
  };
}

/** Lo que lleva la etiqueta de código AX (código en grande y nombre). */
export function comoAx(etiqueta) {
  const { cantidad, codigo, nombre, inventario, origen } = etiqueta;
  return { cantidad, codigo, nombre, inventario, origen };
}

/** Etiqueta de una partida del inventario: una por partida (la etiqueta del lugar). */
export function etiquetaDeExistencia(estado, existenciaId, { indices = new Indices(estado), nombres = nombresAx(estado), inventario = inventarioDe(estado).id } = {}) {
  const e = indices.existencia(existenciaId);
  if (!e) throw new ErrorEtiquetas("Esa partida ya no está en el inventario.");
  const v = indices.variante(e.variante_id);
  const u = indices.ubicacion(e.ubicacion_id);
  return etiquetaLimpia(
    {
      cantidad: 1,
      codigo: v.codigo,
      nombre: nombreDe(estado, v.codigo, { nombres }),
      dimension: dimensionMostrada(e, v),
      np: npMostrado(e, v),
      inventario,
      origen: { tipo: "INVENTARIO", inventario: inventarioDe(estado).id, existencia_id: e.id, hoja: texto(u?.hoja_excel) },
    },
    inventario,
  );
}

const esEntrada = (v) => v.tipo === "ENTRADA" && v.estado !== "CANCELADO";
/** Ronda 46: las partidas que llevan etiqueta son las que llevan existencia (el diésel, los gases… no). */
const llevaExistencia = (linea) => hay(linea.existencia_id);
const ocDe = (oc) => (texto(oc) && !/^S\s*\/?\s*OC$/i.test(texto(oc)) ? `OC: ${texto(oc)}` : "");

/**
 * Entradas que coinciden con lo escrito: el folio interno ("E-0005", "E5" o "5") o el folio del vale
 * de la base ("B-100"; también la parte de él). Sin texto, las más recientes.
 * @returns [{ vale, por: "interno" | "base" | null, exacto }]
 */
export function buscarEntradas(estado, consulta, { limite = 12 } = {}) {
  const entradas = estado.vales.filter(esEntrada).sort((a, b) => (b.folio ?? 0) - (a.folio ?? 0));
  const q = texto(consulta);
  if (!q) return entradas.slice(0, limite).map((vale) => ({ vale, por: null, exacto: false }));
  const interno = /^E\s*-?\s*0*(\d+)$/i.exec(q);
  const numero = /^\d+$/.test(q) ? Number(q) : interno ? Number(interno[1]) : null;
  const clave = claveFolio(q);
  const hallados = [];
  for (const vale of entradas) {
    const base = claveFolio(vale.folio_externo);
    if (numero !== null && vale.folio === numero) hallados.push({ vale, por: "interno", exacto: true });
    else if (!interno && clave && base === clave) hallados.push({ vale, por: "base", exacto: true });
    else if (!interno && clave.length >= 2 && base.includes(clave)) hallados.push({ vale, por: "base", exacto: false });
  }
  return hallados.sort((a, b) => Number(b.exacto) - Number(a.exacto)).slice(0, limite);
}

/**
 * Lo que se propone imprimir de una entrada, partida por partida: una etiqueta por pieza (1 si es
 * metro, litro, etc.), NOMBRE de AX, DESCRIPCIÓN = «OC: …» si trae orden de compra, ÁREA vacía e
 * INVENTARIO = el abierto. Las partidas sin existencia (diésel, gases…) se proponen sin marcar. Con
 * `registro` (el estado con la lista y la bitácora al día) tampoco van marcadas las que ya se imprimieron
 * ni las que están en la lista: solo se ofrece lo que falta.
 * @returns [{ linea, sinExistencia, impresa, enLista, incluir, etiqueta }]
 */
export function etiquetasDeEntrada(estado, valeId, { indices = new Indices(estado), nombres = nombresAx(estado), inventario = inventarioDe(estado).id, registro = null } = {}) {
  const vale = estado.vales.find((v) => v.id === valeId && esEntrada(v));
  if (!vale) throw new ErrorEtiquetas("No se encontró esa entrada.");
  const marcas = registro ? estadoEtiquetas(registro, vale, { inventario: inventarioDe(estado).id }) : null;
  const origen = {
    tipo: "ENTRADA",
    inventario: inventarioDe(estado).id,
    vale_id: vale.id,
    emitido_en: huellaVale(vale),
    folio: folioEntrada(vale.folio),
    folio_externo: texto(vale.folio_externo) || null,
  };
  return vale.lineas.map((l) => {
    const e = hay(l.existencia_id) ? indices.existencia(l.existencia_id) : null;
    const v = e ? indices.variante(e.variante_id) : hay(l.variante_id) ? indices.variante(l.variante_id) : null;
    // Sin partida del inventario, la clave que se guardó ("S/D" o "SIN DIMENSIÓN" si no traía) no es una dimensión.
    const dimension = e && v ? dimensionMostrada(e, v) : v ? v.dimension : sinDimension(l.clave) ? "" : l.clave;
    const np = e && v ? npMostrado(e, v) : v?.np;
    const etiqueta = etiquetaLimpia(
      {
        cantidad: cantidadPropuesta(l.cantidad, l.um),
        codigo: l.codigo,
        nombre: nombreDe(estado, l.codigo, { nombres, respaldo: l.descripcion }),
        dimension,
        np,
        descripcion: ocDe(l.oc),
        inventario,
        origen: { ...origen, linea_id: l.id },
      },
      inventario,
    );
    const impresa = Boolean(marcas?.esImpresa(l));
    const enLista = Boolean(marcas?.estaEnLista(l));
    return { linea: l, sinExistencia: !llevaExistencia(l), impresa, enLista, incluir: llevaExistencia(l) && !impresa && !enLista, etiqueta };
  });
}

/**
 * Códigos para escribir a mano: por código (los que empiezan igual primero) o por nombre / descripción.
 * @returns [{ codigo, nombre, descripcion }]
 */
export function sugerenciasCodigo(estado, consulta, { nombres = nombresAx(estado), limite = 10 } = {}) {
  const q = sinAcentos(texto(consulta)).toUpperCase();
  if (!q) return [];
  const palabras = q.split(/\s+/).filter(Boolean);
  const codigos = new Set([...Object.keys(estado.articulos ?? {}).map(Number), ...nombres.keys()]);
  const hallados = [];
  for (const codigo of codigos) {
    if (!Number.isInteger(codigo)) continue;
    const c = String(codigo);
    const nombre = nombres.get(codigo) ?? "";
    const descripcion = texto(estado.articulos?.[codigo]?.descripcion);
    const enTexto = sinAcentos(`${nombre} ${descripcion}`).toUpperCase();
    let puntos;
    if (c === q) puntos = 0;
    else if (c.startsWith(q)) puntos = 1;
    else if (palabras.every((p) => enTexto.includes(p))) puntos = 2;
    else continue;
    hallados.push({ puntos, codigo, nombre: nombre || descripcion, descripcion });
  }
  return hallados
    .sort((a, b) => a.puntos - b.puntos || a.codigo - b.codigo)
    .slice(0, limite)
    .map(({ codigo, nombre, descripcion }) => ({ codigo, nombre, descripcion }));
}

/** Dimensiones y NP que tiene un código en el inventario (para sugerirlos al escribir a mano). */
export function clavesDeCodigo(estado, codigo) {
  const n = Number(codigo);
  const dimensiones = new Set();
  const nps = new Set();
  for (const v of estado.variantes) {
    if (v.codigo !== n || v.activo === false) continue;
    if (texto(v.dimension)) dimensiones.add(texto(v.dimension));
    if (texto(v.np)) nps.add(texto(v.np));
  }
  return { dimensiones: [...dimensiones].sort(), nps: [...nps].sort() };
}

// ---------------------------------------------------------------- lista por imprimir

function lista(estado, tipo) {
  if (!TIPOS_ETIQUETA[tipo]) throw new ErrorEtiquetas(`Tipo de etiqueta desconocido: ${tipo}.`);
  estado.etiquetas ??= { material: [], ax: [], cambiado_en: null };
  estado.etiquetas[tipo] ??= [];
  return estado.etiquetas[tipo];
}

/**
 * Marca de tiempo del último cambio de la lista (con milisegundos: decide cuál gana entre DLTA y GSM).
 * Nunca es anterior a las `previas`: si el reloj del equipo se atrasa, el orden sigue a los cambios.
 */
function marca(...previas) {
  let ms = Date.now();
  for (const p of previas) {
    const t = Date.parse(p ?? "");
    if (Number.isFinite(t) && t >= ms) ms = t + 1;
  }
  return new Date(ms).toISOString();
}

/** La lista cambió aquí: desde ahora es la más reciente. */
function tocar(estado) {
  estado.etiquetas.cambiado_en = marca(estado.etiquetas.cambiado_en);
}

/**
 * Qué distingue a una entrada aunque su id interno se repita (al restaurar un respaldo o empezar de
 * nuevo, las secuencias regresan): cuándo se registró.
 */
export const huellaVale = (vale) => vale?.emitido_en ?? vale?.creado_en ?? null;

/** Llave de una entrada en las marcas de etiquetas: id + huella. */
export const claveDeVale = (vale) => `${vale?.id}|${huellaVale(vale) ?? ""}`;
// Una marca sin huella conocida (`undefined`: del otro inventario que aún no se abre tras actualizar) se
// reconoce solo por el id; `null` = la entrada ya no existía al migrar (no es de ninguna).
const claveDeMarca = (m) => (m.emitido_en === undefined ? `${m.vale_id}|?` : `${m.vale_id}|${m.emitido_en ?? ""}`);

/** Lo que un mapa de `impresionesPorVale` / `entradasEnLista` tiene para la entrada `vale`. */
export const marcaDe = (mapa, vale) => (vale ? (mapa.get(claveDeVale(vale)) ?? mapa.get(`${vale.id}|?`)) : undefined);

/** De qué inventario es el origen de una etiqueta (las anteriores a la Ronda 21, del abierto). */
const inventarioDelOrigen = (estado, origen) => inventarioPorId(origen?.inventario ?? inventarioDe(estado).id).id;

/**
 * Id nuevo que no choca con los del otro inventario ni con uno ya usado: `DLTA-12-mg3k9x2a`. Lleva el
 * momento en que se creó porque la secuencia regresa al restaurar un respaldo y la lista y la bitácora
 * compartidas pueden traer ids que este estado ya no conoce.
 */
function nuevoId(estado, coleccion, usados) {
  const inventario = inventarioDe(estado).id;
  const momento = Date.now().toString(36);
  let id;
  do id = `${inventario}-${siguienteId(estado, coleccion)}-${momento}`;
  while (usados.has(id));
  usados.add(id);
  return id;
}

const idsDeLista = (estado) => new Set(Object.keys(TIPOS_ETIQUETA).flatMap((t) => etiquetasPorImprimir(estado, t).map((e) => e.id)));

export const etiquetasPorImprimir = (estado, tipo) => estado.etiquetas?.[tipo] ?? [];

/** Total de etiquetas (cada partida, tantas como su cantidad). */
export const totalEtiquetas = (etiquetas) => etiquetas.reduce((t, e) => t + entero(e.cantidad), 0);

/** Agrega etiquetas al final de la lista. @returns sus ids */
export function agregarEtiquetas(estado, tipo, etiquetas) {
  const inventario = inventarioDe(estado).id;
  const destino = lista(estado, tipo);
  const usados = idsDeLista(estado);
  const ids = [];
  for (const datos of etiquetas) {
    const limpia = etiquetaLimpia(datos, inventario);
    const etiqueta = { id: nuevoId(estado, "etiqueta", usados), ...(tipo === "ax" ? comoAx(limpia) : limpia), agregada_en: ahoraIso() };
    destino.push(etiqueta);
    ids.push(etiqueta.id);
  }
  if (ids.length) tocar(estado);
  return ids;
}

/** Cambia los datos de una etiqueta de la lista (solo los campos que trae `cambios`). */
export function cambiarEtiqueta(estado, tipo, id, cambios) {
  const etiqueta = lista(estado, tipo).find((e) => e.id === id);
  if (!etiqueta) throw new ErrorEtiquetas("Esa etiqueta ya no está en la lista.");
  const limpia = etiquetaLimpia({ ...etiqueta, ...cambios }, etiqueta.inventario);
  for (const campo of Object.keys(cambios)) if (campo in limpia && campo !== "origen") etiqueta[campo] = limpia[campo];
  tocar(estado);
  return etiqueta;
}

/** Copia una etiqueta justo debajo de ella. @returns el id de la copia */
export function duplicarEtiqueta(estado, tipo, id) {
  const destino = lista(estado, tipo);
  const i = destino.findIndex((e) => e.id === id);
  if (i < 0) throw new ErrorEtiquetas("Esa etiqueta ya no está en la lista.");
  const copia = { ...structuredClone(destino[i]), id: nuevoId(estado, "etiqueta", idsDeLista(estado)), agregada_en: ahoraIso() };
  destino.splice(i + 1, 0, copia);
  tocar(estado);
  return copia.id;
}

/** Quita etiquetas de la lista. @returns [{ etiqueta, indice }] para poder reponerlas (Deshacer) */
export function quitarEtiquetas(estado, tipo, ids) {
  const quitar = new Set(ids);
  const destino = lista(estado, tipo);
  const quitadas = destino.map((etiqueta, indice) => ({ etiqueta, indice })).filter((q) => quitar.has(q.etiqueta.id));
  estado.etiquetas[tipo] = destino.filter((e) => !quitar.has(e.id));
  if (quitadas.length) tocar(estado);
  return quitadas;
}

/** Vuelve a poner las etiquetas quitadas en su lugar (las que ya están no se repiten). */
export function reponerEtiquetas(estado, tipo, quitadas) {
  const destino = lista(estado, tipo);
  const presentes = idsDeLista(estado);
  let repuestas = 0;
  for (const { etiqueta, indice } of [...quitadas].sort((a, b) => a.indice - b.indice)) {
    if (presentes.has(etiqueta.id)) continue;
    destino.splice(Math.min(indice, destino.length), 0, structuredClone(etiqueta));
    presentes.add(etiqueta.id);
    repuestas += 1;
  }
  if (repuestas) tocar(estado);
}

// ---------------------------------------------------------------- impresiones

/**
 * Las etiquetas salieron bien: queda en la bitácora (cuántas, quién, de qué entradas) y, si `quitar`,
 * salen de la lista. @returns el registro
 */
export function registrarImpresion(estado, tipo, ids, { usuario = null, quitar = true } = {}) {
  const elegidas = new Set(ids);
  const impresas = lista(estado, tipo).filter((e) => elegidas.has(e.id));
  if (!impresas.length) throw new ErrorEtiquetas("No hay etiquetas que registrar.");
  // Cada entrada una vez, con su inventario (la de GSM se marca en GSM aunque se imprima desde DLTA) y con las
  // partidas que se imprimieron. Una etiqueta de antes, que no dice su partida, marca la entrada completa.
  const vales = [];
  const vistas = new Map();
  for (const e of impresas) {
    if (e.origen?.tipo !== "ENTRADA") continue;
    const marcaVale = { inventario: inventarioDelOrigen(estado, e.origen), vale_id: e.origen.vale_id, emitido_en: e.origen.emitido_en ?? null };
    const clave = `${marcaVale.inventario}:${claveDeMarca(marcaVale)}`;
    if (!vistas.has(clave)) {
      vistas.set(clave, { ...marcaVale, lineas: [] });
      vales.push(vistas.get(clave));
    }
    const marcada = vistas.get(clave);
    if (!hay(e.origen.linea_id)) delete marcada.lineas;
    else if (marcada.lineas && !marcada.lineas.includes(e.origen.linea_id)) marcada.lineas.push(e.origen.linea_id);
  }
  estado.impresiones_etiquetas ??= [];
  const registro = {
    id: nuevoId(estado, "impresion_etiquetas", new Set(estado.impresiones_etiquetas.map((r) => r.id))),
    fecha_hora: ahoraIso(),
    usuario,
    tipo,
    partidas: impresas.length,
    etiquetas: totalEtiquetas(impresas),
    vales,
  };
  estado.impresiones_etiquetas.push(registro);
  if (quitar) quitarEtiquetas(estado, tipo, ids);
  return registro;
}

/**
 * Impresiones de etiquetas de cada entrada del `inventario` (el del estado, si no se dice):
 * `claveDeVale(vale)` → [registros], del más reciente al más viejo, cada uno con `lineas` = las partidas de esa
 * entrada que se imprimieron (null = la entrada completa: lo de antes de la Ronda 46). La bitácora es la misma en
 * DLTA y GSM.
 * La llave lleva la huella de la entrada: una entrada nueva que reusa el id de otra (tras restaurar) no
 * hereda sus marcas.
 */
export function impresionesPorVale(estado, inventario = inventarioDe(estado).id) {
  const porVale = new Map();
  for (const r of [...(estado.impresiones_etiquetas ?? [])].reverse()) {
    for (const v of r.vales ?? []) {
      const deVale = typeof v === "object" && v !== null ? v : { inventario: inventarioDe(estado).id, vale_id: v };
      if (inventarioPorId(deVale.inventario).id !== inventario) continue;
      const clave = claveDeMarca(deVale);
      if (!porVale.has(clave)) porVale.set(clave, []);
      porVale.get(clave).push({ ...r, lineas: Array.isArray(deVale.lineas) ? deVale.lineas : null });
    }
  }
  return porVale;
}

/**
 * Entradas del `inventario` con etiquetas en la lista por imprimir: `claveDeVale(vale)` → la partida de cada
 * etiqueta (null = no lo dice: cuenta como la entrada completa).
 */
export function entradasEnLista(estado, inventario = inventarioDe(estado).id) {
  const enLista = new Map();
  for (const tipo of Object.keys(TIPOS_ETIQUETA)) {
    for (const e of etiquetasPorImprimir(estado, tipo)) {
      if (e.origen?.tipo !== "ENTRADA" || inventarioDelOrigen(estado, e.origen) !== inventario) continue;
      const clave = claveDeMarca(e.origen);
      if (!enLista.has(clave)) enLista.set(clave, []);
      enLista.get(clave).push(e.origen.linea_id ?? null);
    }
  }
  return enLista;
}

/**
 * Cómo van las etiquetas de la entrada `vale` (Ronda 46: por partida). Cuentan las partidas que llevan
 * existencia; si ninguna la lleva, basta una marca para que esté completa. Los mapas de `impresionesPorVale` y
 * `entradasEnLista` se pueden pasar ya hechos (al revisar muchas entradas).
 * @returns {{ impresas, enLista, total, completa, faltan, registros, esImpresa, estaEnLista }} impresas = partidas
 *   con etiqueta; enLista = las que no la tienen y están por imprimirse; faltan = ni una cosa ni la otra (si la
 *   entrada no tiene partidas con existencia, 1 mientras no haya nada); registros = sus impresiones, la más reciente
 *   primero; esImpresa / estaEnLista(linea)
 */
export function estadoEtiquetas(estado, vale, { inventario = inventarioDe(estado).id, impresas: porVale = impresionesPorVale(estado, inventario), enLista: porImprimir = entradasEnLista(estado, inventario) } = {}) {
  const registros = marcaDe(porVale, vale) ?? [];
  const pendientes = marcaDe(porImprimir, vale) ?? [];
  const todasImpresas = registros.some((r) => !r.lineas);
  const conEtiqueta = new Set(registros.flatMap((r) => r.lineas ?? []));
  const todasEnLista = pendientes.includes(null);
  const porSalir = new Set(pendientes);
  const esImpresa = (l) => todasImpresas || conEtiqueta.has(l.id);
  const estaEnLista = (l) => todasEnLista || porSalir.has(l.id);
  const cuentan = vale.lineas.filter(llevaExistencia);
  const total = cuentan.length;
  const impresas = cuentan.filter(esImpresa).length;
  const enLista = cuentan.filter((l) => !esImpresa(l) && estaEnLista(l)).length;
  return {
    impresas,
    enLista,
    total,
    completa: total ? impresas === total : registros.length > 0,
    faltan: total ? total - impresas - enLista : Number(!registros.length && !pendientes.length),
    registros,
    esImpresa,
    estaEnLista,
  };
}

/**
 * Con qué se revisan las marcas de las entradas de `copia` (el otro inventario, leído de su base): la
 * lista y la bitácora del abierto (`registro`) más lo que la copia trae y aún no se compartió (si el
 * otro no se ha abierto desde que se actualizó la herramienta). Si `copia` es el abierto, el registro.
 */
export function registroParaLeer(registro, copia) {
  if (!copia || copia === registro) return registro;
  const lista = copia.etiquetas?.juntar ? adoptarListaEtiquetas(copia.etiquetas, registro.etiquetas) : registro.etiquetas;
  return { ...registro, etiquetas: lista, impresiones_etiquetas: juntarImpresiones(registro.impresiones_etiquetas, copia.impresiones_etiquetas) };
}

/**
 * Las entradas más recientes de `estado` a las que les falta la etiqueta de alguna partida (ni impresa ni en la
 * lista): también las que están a medias. `registro`
 * es el estado con la lista y la bitácora al día (el del inventario abierto, si `estado` es una copia
 * del otro).
 */
export function entradasSinEtiquetas(estado, { limite = 6, registro = estado } = {}) {
  const inventario = inventarioDe(estado).id;
  const r = registroParaLeer(registro, estado);
  const impresas = impresionesPorVale(r, inventario);
  const enLista = entradasEnLista(r, inventario);
  return estado.vales
    .filter((v) => esEntrada(v) && estadoEtiquetas(r, v, { inventario, impresas, enLista }).faltan > 0)
    .sort((a, b) => (b.folio ?? 0) - (a.folio ?? 0))
    .slice(0, limite);
}

// ---------------------------------------------------------------- DLTA y GSM (Ronda 21)

const LISTA_VACIA = { material: [], ax: [], cambiado_en: null };

/** La lista como se comparte (sin la marca de «por juntar», que solo vale en el estado que la trae). */
export function listaPublicable(lista) {
  const l = lista ?? LISTA_VACIA;
  return { material: l.material ?? [], ax: l.ax ?? [], cambiado_en: l.cambiado_en ?? null };
}

/**
 * La lista por imprimir que queda al abrir un inventario, con la compartida (`otra`): gana la del último
 * cambio. Si la de este estado viene de antes de compartirse (`juntar`), se juntan las dos (sin repetir).
 */
export function adoptarListaEtiquetas(local, otra) {
  const aqui = local ?? LISTA_VACIA;
  const alla = listaPublicable(otra);
  if (aqui.juntar) {
    const ids = new Set([...alla.material, ...alla.ax].map((e) => e.id));
    const faltan = (tipo) => (aqui[tipo] ?? []).filter((e) => !ids.has(e.id));
    return { material: [...alla.material, ...faltan("material")], ax: [...alla.ax, ...faltan("ax")], cambiado_en: marca(aqui.cambiado_en, alla.cambiado_en) };
  }
  return (aqui.cambiado_en ?? "") > (alla.cambiado_en ?? "") ? listaPublicable(aqui) : alla;
}

/**
 * Las dos bitácoras de impresiones juntas, sin repetir y en orden: nunca se pierde una. Se reconoce la
 * misma por id y fecha (dos impresiones distintas con el mismo id —ids de antes de la Ronda 21 tras
 * restaurar— se conservan las dos).
 */
export function juntarImpresiones(a, b) {
  const porId = new Map();
  for (const r of [...(a ?? []), ...(b ?? [])]) {
    if (!r) continue;
    const clave = `${r.id}|${r.fecha_hora}`;
    const previo = porId.get(clave);
    if (!previo) porId.set(clave, r);
    else if ((r.vales ?? []).some((m) => m?.emitido_en !== undefined)) {
      // La misma impresión en las dos copias: se queda con las marcas que ya saben cuándo se registró su entrada.
      const conHuella = new Map((r.vales ?? []).filter((m) => m?.emitido_en !== undefined).map((m) => [`${m.inventario}:${m.vale_id}`, m]));
      // …y con las partidas que se imprimieron, si solo una de las copias las trae.
      const conLineas = new Map((r.vales ?? []).filter((m) => Array.isArray(m?.lineas)).map((m) => [`${m.inventario}:${claveDeMarca(m)}`, m.lineas]));
      const junta = (m) => {
        const marcaVale = m?.emitido_en === undefined ? (conHuella.get(`${m?.inventario}:${m?.vale_id}`) ?? m) : m;
        const lineas = marcaVale?.lineas ?? m?.lineas ?? (marcaVale && conLineas.get(`${marcaVale.inventario}:${claveDeMarca(marcaVale)}`));
        return lineas && marcaVale.lineas !== lineas ? { ...marcaVale, lineas } : marcaVale;
      };
      porId.set(clave, { ...previo, vales: (previo.vales ?? []).map(junta) });
    }
  }
  return [...porId.values()].sort((x, y) => String(x.fecha_hora).localeCompare(String(y.fecha_hora)) || String(x.id).localeCompare(String(y.id)));
}

// ---------------------------------------------------------------- lista del generador

/**
 * Lee una lista exportada del generador de etiquetas (formato "etiquetas-almacen"). La CONDICIÓN del
 * generador no se usa: el INVENTARIO es el abierto (se cambia por etiqueta). Se cuida cada campo.
 * @returns {{ material, ax, exportado }}
 */
export function leerListaGenerador(contenido, { inventario = "DLTA", archivo = null } = {}) {
  let datos;
  try {
    datos = JSON.parse(contenido);
  } catch {
    throw new ErrorEtiquetas("El archivo no es un .json válido.");
  }
  if (!datos || datos.format !== "etiquetas-almacen") throw new ErrorEtiquetas("El archivo no es una lista exportada del generador de etiquetas.");
  const origen = { tipo: "ARCHIVO", archivo: texto(archivo) || null };
  const comoObjeto = (x) => (x && typeof x === "object" ? x : {});
  const material = (Array.isArray(datos.materials) ? datos.materials : []).map(comoObjeto).map((m) =>
    etiquetaLimpia(
      { cantidad: m.cantidad, codigo: m.codigoAx, nombre: m.nombre, dimension: m.dimension, np: m.noParte, descripcion: m.descripcion, area: m.area ?? m.categoria, inventario, origen },
      inventario,
    ),
  );
  const ax = (Array.isArray(datos.axItems) ? datos.axItems : []).map(comoObjeto).map((m) => comoAx(etiquetaLimpia({ cantidad: m.cantidad, codigo: m.codigoAx, nombre: m.nombre, inventario, origen }, inventario)));
  if (!material.length && !ax.length) throw new ErrorEtiquetas("El archivo no trae partidas.");
  return { material, ax, exportado: texto(datos.exportedAt) || null };
}
