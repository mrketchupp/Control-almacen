// Modelo de datos: un solo objeto JSON (el "estado") que se guarda completo en el
// navegador (IndexedDB) y en los respaldos. Reemplaza a la base SQLite de la versión
// de escritorio conservando las mismas entidades (docs/04-modelo-de-datos.md).
//
// Cantidades como texto decimal ("12.5"); fechas como texto ISO.

import { esInterna, etapaDe, normalizarArea, tieneDatosFijos } from "./areas.js";
import { ahoraIso, hoyIso } from "./fechas.js";
import { INVENTARIO_DEFECTO, inventarioPorId } from "./inventarios.js";
import { claveEstricta } from "./normalizar.js";
import { fechaMinimaPropuesta } from "./justificantes.js";

// Formato 2 (Fase 2): borradores de vales y envíos a la base.
// Formato 3: tipo de área (interna / externa / transferencia) y etapa de perforación.
// Formato 4: sin cancelación ni folio mínimo; puesto de quien autoriza, segunda fila de
// firmas (NOV) y fotos de los vales.
// Formato 5 (Fase 3): vales de entrada en borrador, conteo en curso y reacomodos entre
// contenedores. Cada conteo guarda su alcance y sus renglones contados.
// Formato 9: dos inventarios (DLTA y GSM), cada uno con su estado; `config.inventario` dice de cuál es.
// Formato 10 (Ronda 20): etiquetas por imprimir y la bitácora de las impresas.
// Formato 11 (Ronda 21): esa lista y esa bitácora son las mismas en DLTA y GSM: ids con el inventario.
// Formato 12 (revisión de la Ronda 21): cada marca de etiquetas guarda cuándo se registró su entrada.
// Formato 13 (Ronda 22): los vales de entrada (y sus borradores) traen `fecha_recibido`, el día en que entra al
// inventario y al reporte diario; `fecha` sigue siendo la del vale (cuando la base lo envió).
// Formato 14: fusiona las correcciones de vales y etiquetas; agrega el límite anual de justificantes AX.
// Formato 15: vínculos por corte entre una partida de AX y varias variantes físicas.
// Formato 16: conversiones de unidad por partida y factores de los vales, sin reescribirlos.
// Formato 17: correcciones del inventario capturadas en el borrador de un conteo físico.
// Formato 18 (base oficial): conteo de auditoría (`tipo: "AUDITORIA"`), partidas de FX dentro de GSM
// (`existencia.dueno = "FX"`) y partidas dadas de baja (`activo: false` + `baja`).
// Formato 19 (Ronda 46): las claves de dimensión y NP distinguen 1.5" de 15" y 1 3/16" de 13/16" (`claveEstricta`).
export const FORMATO_ESTADO = 19;
export const ALMACEN_AX_DEFECTO = "RIG91-IX25";

export function estadoVacio(inventario = INVENTARIO_DEFECTO) {
  return {
    formato: FORMATO_ESTADO,
    creado_en: ahoraIso(),
    secuencias: {},
    articulos: {}, // código → artículo
    variantes: [],
    ubicaciones: [],
    conteos: [],
    existencias: [],
    personas: [],
    alias: {}, // variante escrita → id de persona
    plantillas_area: [],
    vales: [],
    plantillas_excel: [],
    exportaciones: [],
    auditoria: [],
    borradores: [], // vales en captura: no tienen folio
    envios: [], // cada vez que el DIARIO exportado se envió a la base
    borradores_entrada: [], // vales de entrada en captura: no tienen folio
    conteo_en_curso: null, // conteo físico capturándose (aún no cambia el inventario)
    reacomodos: [], // movimientos entre contenedores (no cambian el total)
    cortes_ax: [], // reportes de inventario de AX importados (conciliación)
    equivalencias_ax: {}, // renglón de AX (código|tamaño|color) → variante, confirmado por el usuario
    seguimientos_base: [], // archivos de vales de la base (qué partidas ya aplicó en AX, con IN / TR)
    etiquetas: { material: [], ax: [], cambiado_en: null }, // etiquetas por imprimir, de DLTA y GSM (servicios/etiquetas.js)
    impresiones_etiquetas: [], // cada vez que se imprimieron etiquetas (y de qué entradas)
    config: { inventario: inventarioPorId(inventario).id }, // DLTA o GSM: nunca se mezclan
  };
}

/**
 * Lleva un estado guardado con un formato anterior al actual. Se aplica al abrir la
 * herramienta, al restaurar un respaldo y al volver a una copia interna.
 */
export function migrarEstado(estado) {
  if (!estado) return estado;
  if (estado.formato < 2) {
    estado.borradores ??= [];
    estado.envios ??= [];
    estado.formato = 2;
  }
  if (estado.formato < 3) {
    // Los vales internos salen de RIG 91 · ALMACEN y llegan al mismo equipo.
    for (const area of estado.plantillas_area) normalizarArea(area);
    estado.config ??= {};
    const interna = estado.plantillas_area.find((a) => esInterna(a) && etapaDe(a.observaciones) !== null);
    estado.config.etapa_perforacion ??= interna ? etapaDe(interna.observaciones) : "";
    for (const b of estado.borradores) {
      b.etapa_perforacion ??= etapaDe(b.observaciones) ?? estado.config.etapa_perforacion;
      const area = estado.plantillas_area.find((a) => a.id === b.plantilla_area_id);
      if (esInterna(area)) Object.assign(b, { origen: area.origen, depto_origen: area.depto_origen, destino: area.destino });
    }
    estado.formato = 3;
  }
  if (estado.formato < 4) {
    // NOV (externa) también lleva datos fijos; los folios ya no se saltan.
    for (const area of estado.plantillas_area) normalizarArea(area);
    delete estado.config.folio_minimo_salida;
    // El puesto de quien autoriza y las firmas de NOV se leen otra vez de la hoja-formulario
    // (lo hace el almacén al abrir, porque necesita la plantilla guardada).
    estado.config.completar_areas = true;
    for (const b of estado.borradores) {
      b.fotos ??= [];
      const area = estado.plantillas_area.find((a) => a.id === b.plantilla_area_id);
      if (tieneDatosFijos(area)) Object.assign(b, { origen: area.origen, depto_origen: area.depto_origen, destino: area.destino, depto_destino: area.depto_destino });
    }
    estado.formato = 4;
  }
  if (estado.formato < 5) {
    estado.borradores_entrada ??= [];
    estado.conteo_en_curso ??= null;
    estado.reacomodos ??= [];
    // Los conteos anteriores (la primera carga) abarcaban todo el inventario.
    for (const conteo of estado.conteos) conteo.alcance ??= "TOTAL";
    estado.formato = 5;
  }
  if (estado.formato < 6) {
    // Conciliación contra AX (F4): cortes importados y memoria de equivalencias.
    estado.cortes_ax ??= [];
    estado.equivalencias_ax ??= {};
    estado.config ??= {};
    estado.config.almacen_ax ??= ALMACEN_AX_DEFECTO;
    estado.formato = 6;
  }
  if (estado.formato < 7) {
    // Archivo de vales de la base: qué partidas ya se aplicaron en AX (IN / TR).
    estado.seguimientos_base ??= [];
    estado.formato = 7;
  }
  if (estado.formato < 8) {
    // Vales asignados a mano (o por sugerencia aprobada) para justificar faltantes de cada corte de AX.
    for (const corte of estado.cortes_ax ?? []) corte.asignaciones ??= [];
    estado.formato = 8;
  }
  if (estado.formato < 9) {
    // Antes solo había un inventario: el de DLTA.
    estado.config ??= {};
    estado.config.inventario ??= INVENTARIO_DEFECTO;
    estado.formato = 9;
  }
  if (estado.formato < 10) {
    // Etiquetas de almacén (antes en el generador aparte): lista por imprimir y bitácora.
    estado.etiquetas ??= { material: [], ax: [] };
    estado.impresiones_etiquetas ??= [];
    estado.formato = 10;
  }
  if (estado.formato < 11) {
    // La lista y la bitácora de etiquetas se comparten con el otro inventario: los ids llevan el de este
    // (no chocan), el origen dice de cuál es, y una lista que ya traía etiquetas se junta con la del otro.
    // Cada marca lleva además cuándo se registró su entrada (el id se repite si se restaura un respaldo).
    // Aquí todavía es la entrada correcta: en el formato 10 la lista y la bitácora iban en este estado.
    const inventario = inventarioPorId(estado.config?.inventario).id;
    const huella = (id) => {
      const vale = (estado.vales ?? []).find((v) => v.id === id && v.tipo === "ENTRADA");
      return vale ? (vale.emitido_en ?? vale.creado_en ?? null) : null;
    };
    const etiquetas = estado.etiquetas ?? { material: [], ax: [] };
    for (const tipo of ["material", "ax"]) {
      etiquetas[tipo] ??= [];
      for (const e of etiquetas[tipo]) {
        if (typeof e.id === "number") e.id = `${inventario}-${e.id}`;
        if (e.origen?.tipo === "ENTRADA" || e.origen?.tipo === "INVENTARIO") e.origen.inventario ??= inventario;
        if (e.origen?.tipo === "ENTRADA" && e.origen.emitido_en === undefined) e.origen.emitido_en = huella(e.origen.vale_id);
      }
    }
    etiquetas.cambiado_en ??= null;
    if (etiquetas.material.length || etiquetas.ax.length) etiquetas.juntar = true;
    estado.etiquetas = etiquetas;
    for (const r of estado.impresiones_etiquetas ?? []) {
      if (typeof r.id === "number") r.id = `${inventario}-${r.id}`;
      r.vales = (r.vales ?? []).map((v) => {
        const marca = typeof v === "object" && v !== null ? v : { inventario, vale_id: v };
        if (marca.emitido_en === undefined) marca.emitido_en = inventarioPorId(marca.inventario).id === inventario ? huella(marca.vale_id) : null;
        return marca;
      });
    }
    estado.impresiones_etiquetas ??= [];
    estado.formato = 11;
  }
  if (estado.formato < 12) {
    // Los estados que ya estaban en el formato 11 (sin esta revisión) no traían `emitido_en` en las marcas de
    // sus propias entradas: se completa con la entrada de este estado. Las del otro inventario las completa
    // el otro al abrirse (mientras tanto se reconocen solo por el id).
    const inventario = inventarioPorId(estado.config?.inventario).id;
    const huella = (id) => {
      const vale = (estado.vales ?? []).find((v) => v.id === id && v.tipo === "ENTRADA");
      return vale ? (vale.emitido_en ?? vale.creado_en ?? null) : null;
    };
    const propio = (inv) => inventarioPorId(inv ?? inventario).id === inventario;
    for (const tipo of ["material", "ax"]) {
      for (const e of estado.etiquetas?.[tipo] ?? []) {
        if (e.origen?.tipo === "ENTRADA" && e.origen.emitido_en === undefined && propio(e.origen.inventario)) e.origen.emitido_en = huella(e.origen.vale_id);
      }
    }
    for (const r of estado.impresiones_etiquetas ?? []) {
      for (const m of r.vales ?? []) if (m && typeof m === "object" && m.emitido_en === undefined && propio(m.inventario)) m.emitido_en = huella(m.vale_id);
    }
    estado.formato = 12;
  }
  if (estado.formato < 13) {
    // Fecha de recibido de las entradas. Las ya registradas se recibieron el día que dicen (así no cambia ningún
    // reporte diario ya subido). Los borradores, hoy: un día pasado podría cambiar un reporte que ya se subió, y
    // queda a la vista para cambiarlo antes de registrar (no se toma su fecha: puede ser la del vale, que puso
    // Copilot).
    for (const v of estado.vales ?? []) if (v.tipo === "ENTRADA" && v.fecha_recibido === undefined) v.fecha_recibido = v.fecha ?? null;
    const hoy = hoyIso();
    for (const b of estado.borradores_entrada ?? []) b.fecha_recibido ??= hoy;
    estado.formato = 13;
  }
  if (estado.formato < 14) {
    // El formato 10 existió en ambas ramas: se conservan los campos de cada una.
    estado.etiquetas ??= { material: [], ax: [], cambiado_en: null };
    estado.impresiones_etiquetas ??= [];
    for (const vale of estado.vales ?? []) vale.campos_encabezado_corregidos ??= [];
    for (const corte of estado.cortes_ax ?? []) corte.fecha_minima_vales ??= fechaMinimaPropuesta(corte.fecha);
    estado.formato = 14;
  }
  if (estado.formato < 15) {
    for (const corte of estado.cortes_ax ?? []) corte.vinculos_fisicos ??= [];
    estado.formato = 15;
  }
  if (estado.formato < 16) {
    for (const e of estado.existencias ?? []) { e.conversiones_um ??= []; e.factores_um_vales ??= {}; }
    estado.formato = 16;
  }
  if (estado.formato < 17) {
    if (estado.conteo_en_curso) estado.conteo_en_curso.correcciones ??= [];
    estado.formato = 17;
  }
  if (estado.formato < 18) {
    // Nada que convertir: antes no había partidas de FX ni dadas de baja con motivo (todas son del inventario).
    estado.formato = 18;
  }
  if (estado.formato < 19) {
    recalcularClaves(estado);
    recalcularParejasAx(estado);
    // Corregir una clave y regresarla dejaba de baja a la variante que volvía a tener sus partidas.
    const variantes = new Map((estado.variantes ?? []).map((v) => [v.id, v]));
    for (const e of estado.existencias ?? []) if (e.activo !== false) enUso(variantes.get(e.variante_id));
    estado.formato = 19;
  }
  if (clavesDeOtraVersion(estado)) recalcularClaves(estado);
  // Ronda 34 (§11 de docs/13): se quitaron «Mi pantalla de vales» y la «Captura de partidas» de Ajustes. Sus
  // valores guardados ya no sirven; se borran al cargar (sin subir el formato: eran opcionales).
  if (estado.config) {
    delete estado.config.preferencias_vale;
    delete estado.config.captura_rapida;
  }
  return estado;
}

/**
 * ¿Trae claves que no son las de la regla vigente? Pasa si después de esta versión se abre una anterior (todas las copias
 * del HTML comparten la base del navegador): al volver a esta se corrigen y se guardan (`Almacen.iniciar`).
 */
export function clavesDeOtraVersion(estado) {
  return (estado?.variantes ?? []).some((v) => v.dimension_clave !== claveEstricta(v.dimension) || v.np_clave !== claveEstricta(v.np));
}

/**
 * Formato 19: vuelve a calcular las claves guardadas. La clave nueva solo separa (nunca junta dos que antes eran
 * distintas), así que ninguna variante choca con otra. Una partida que se había quedado en la variante de otra medida (en
 * su hoja decía 1.5" y se tomó por 15") pasa a la suya, escrita como en su hoja.
 */
function recalcularClaves(estado) {
  for (const v of estado.variantes ?? []) Object.assign(v, { dimension_clave: claveEstricta(v.dimension), np_clave: claveEstricta(v.np) });
  const indices = new Indices(estado);
  for (const e of estado.existencias ?? []) {
    const v = indices.variante(e.variante_id);
    if (!v) continue;
    const dimension = dimensionMostrada(e, v);
    const np = npMostrado(e, v);
    if (claveEstricta(dimension) === v.dimension_clave && claveEstricta(np) === v.np_clave) continue;
    const suya = indices.obtenerOCrearVariante(v.codigo, dimension, np, v.um);
    e.variante_id = suya.id;
    e.dimension_hoja = dimension !== suya.dimension ? dimension : null;
    e.np_hoja = np !== suya.np ? np : null;
    const escrita = (d, n) => [d, n].filter(Boolean).join(" · ");
    auditar(estado, {
      entidad: "existencia",
      entidadId: e.id,
      accion: "SEPARAR_MEDIDA",
      antes: { variante_id: v.id, clave: escrita(v.dimension, v.np) },
      despues: { variante_id: suya.id, clave: escrita(dimension, np) },
    });
    seguirEnCortes(estado, e.id, v.id, suya);
  }
}

/** Lo que cada corte de AX guardó de la variante sigue a la partida que se separó: los vales asignados y los vínculos. */
function seguirEnCortes(estado, existenciaId, anteriorId, suya) {
  for (const corte of estado.cortes_ax ?? []) {
    for (const vinculo of corte.vinculos_fisicos ?? []) {
      if (vinculo.variante_ids?.includes(anteriorId) && !vinculo.variante_ids.includes(suya.id)) vinculo.variante_ids.push(suya.id);
    }
    const suyas = (corte.asignaciones ?? []).filter((a) => a.variante_id === anteriorId);
    if (!suyas.length) continue;
    const lineas = new Map(estado.vales.flatMap((v) => v.lineas ?? []).map((l) => [l.id, l]));
    for (const a of suyas) {
      const l = lineas.get(a.partida_id);
      const sinLigar = l && !Number.isInteger(l.existencia_id);
      if (l?.existencia_id === existenciaId || (sinLigar && claveEstricta(l.clave) === suya.dimension_clave)) a.variante_id = suya.id;
    }
  }
}

/**
 * Formato 19: las parejas de AX confirmadas antes de la Ronda 9 se guardan por clave (`claveAx`); la de antes = la nueva
 * sin sus separadores. Si dos partidas de AX compartían la clave no se sabe cuál se confirmó: se vuelve a proponer.
 */
function recalcularParejasAx(estado) {
  const parejas = estado.equivalencias_ax ?? {};
  const porAnterior = new Map();
  for (const l of (estado.cortes_ax ?? []).flatMap((c) => c.lineas ?? [])) {
    const nueva = `${l.codigo}|${claveEstricta(l.tamano)}|${claveEstricta(l.color)}`;
    const anterior = nueva.replace(/[-.]/g, "");
    if (parejas[anterior]) porAnterior.set(anterior, (porAnterior.get(anterior) ?? new Set()).add(nueva));
  }
  for (const [anterior, nuevas] of porAnterior) {
    const pareja = parejas[anterior];
    delete parejas[anterior];
    if (nuevas.size === 1 || pareja.variante_id === null) for (const nueva of nuevas) parejas[nueva] = { ...pareja };
  }
}

// Dónde vive el id que da cada secuencia (ver `siguienteId`).
const IDS_DE_SECUENCIA = {
  vale: (e) => e.vales,
  vale_linea: (e) => (e.vales ?? []).flatMap((v) => v?.lineas ?? []),
  variante: (e) => e.variantes,
  ubicacion: (e) => e.ubicaciones,
  conteo: (e) => e.conteos,
  existencia: (e) => e.existencias,
  persona: (e) => e.personas,
  plantilla_area: (e) => e.plantillas_area,
  borrador: (e) => e.borradores,
  borrador_entrada: (e) => e.borradores_entrada,
  reacomodo: (e) => e.reacomodos,
  corte_ax: (e) => e.cortes_ax,
  auditoria: (e) => e.auditoria,
  seguimiento_base: (e) => e.seguimientos_base,
  envio: (e) => e.envios,
  asignacion_ax: (e) => (e.cortes_ax ?? []).flatMap((c) => c?.asignaciones ?? []),
  cambio: (e) => (e.vales ?? []).map((v) => ({ id: v?.cambio })),
};

/**
 * Ronda 37: ninguna secuencia queda por debajo del id más alto que ya existe. Un respaldo con `secuencias = {}`
 * (o dañado) hacía que los ids nuevos volvieran a empezar en 1 y chocaran con los que había. Lo usa
 * `leerRespaldo`: lo que la herramienta guarda ya es coherente.
 */
export function repararSecuencias(estado) {
  if (!estado.secuencias || typeof estado.secuencias !== "object" || Array.isArray(estado.secuencias)) estado.secuencias = {};
  for (const [nombre, deDonde] of Object.entries(IDS_DE_SECUENCIA)) {
    const actual = estado.secuencias[nombre];
    let maximo = Number.isInteger(actual) && actual > 0 ? actual : 0;
    for (const x of deDonde(estado) ?? []) if (Number.isInteger(x?.id) && x.id > maximo) maximo = x.id;
    if (maximo || actual !== undefined) estado.secuencias[nombre] = maximo;
  }
  return estado;
}

export function siguienteId(estado, coleccion) {
  const actual = estado.secuencias[coleccion] || 0;
  estado.secuencias[coleccion] = actual + 1;
  return actual + 1;
}

export function estaVacio(estado) {
  return !estado || (!estado.existencias.length && !estado.vales.length);
}

export function auditar(estado, { usuario = null, entidad, entidadId = null, accion, antes = null, despues = null }) {
  estado.auditoria.push({
    id: siguienteId(estado, "auditoria"),
    fecha_hora: ahoraIso(),
    usuario,
    entidad,
    entidad_id: entidadId === null ? null : String(entidadId),
    accion,
    antes,
    despues,
  });
}

/** La variante que vuelve a tener partidas: si quedó de baja al juntarse con otra, ya no lo está (Ronda 46). */
export function enUso(variante) {
  if (variante?.activo === false) {
    variante.activo = true;
    delete variante.unida_a;
  }
  return variante;
}

/**
 * Índices para búsquedas rápidas. Se construyen al vuelo a partir del estado y se
 * actualizan cuando se agrega algo por medio de estas funciones.
 */
export class Indices {
  constructor(estado) {
    this.estado = estado;
    this.variantes = new Map(estado.variantes.map((v) => [v.id, v]));
    this.porClave = new Map(estado.variantes.map((v) => [claveVariante(v.codigo, v.dimension_clave, v.np_clave, v.um), v]));
    this.ubicaciones = new Map(estado.ubicaciones.map((u) => [u.id, u]));
    this.conteos = new Map(estado.conteos.map((c) => [c.id, c]));
    this.existencias = new Map(estado.existencias.map((e) => [e.id, e]));
    this.personas = new Map(estado.personas.map((p) => [p.nombre, p]));
    // Un nombre unificado con otra persona (alias) lleva a esa persona: no se vuelve a crear repetida.
    const porId = new Map(estado.personas.map((p) => [p.id, p]));
    for (const [nombre, id] of Object.entries(estado.alias ?? {})) if (!this.personas.has(nombre) && porId.has(id)) this.personas.set(nombre, porId.get(id));
  }

  variante(id) {
    return this.variantes.get(id);
  }

  ubicacion(id) {
    return this.ubicaciones.get(id);
  }

  existencia(id) {
    return this.existencias.get(id);
  }

  articulo(codigo) {
    return this.estado.articulos[codigo] ?? null;
  }

  obtenerOCrearArticulo(codigo, descripcion, origen) {
    let articulo = this.estado.articulos[codigo];
    if (!articulo) {
      articulo = {
        codigo,
        descripcion: descripcion || `CÓDIGO ${codigo}`,
        clase: null,
        modelo_ax: null,
        origen,
        por_confirmar: true,
        activo: true,
      };
      this.estado.articulos[codigo] = articulo;
    }
    return articulo;
  }

  obtenerOCrearVariante(codigo, dimension, np, um) {
    const dimensionClave = claveEstricta(dimension);
    const npClave = claveEstricta(np);
    const clave = claveVariante(codigo, dimensionClave, npClave, um);
    let variante = this.porClave.get(clave);
    if (!variante) {
      variante = {
        id: siguienteId(this.estado, "variante"),
        codigo,
        dimension: dimension ?? null,
        np: np ?? null,
        um,
        dimension_clave: dimensionClave,
        np_clave: npClave,
        activo: true,
      };
      this.estado.variantes.push(variante);
      this.variantes.set(variante.id, variante);
      this.porClave.set(clave, variante);
    }
    return enUso(variante);
  }

  agregarUbicacion(datos) {
    const ubicacion = { id: siguienteId(this.estado, "ubicacion"), ...datos };
    this.estado.ubicaciones.push(ubicacion);
    this.ubicaciones.set(ubicacion.id, ubicacion);
    return ubicacion;
  }

  agregarConteo(datos) {
    const conteo = { id: siguienteId(this.estado, "conteo"), creado_en: ahoraIso(), ...datos };
    this.estado.conteos.push(conteo);
    this.conteos.set(conteo.id, conteo);
    return conteo;
  }

  agregarExistencia(datos) {
    const existencia = { id: siguienteId(this.estado, "existencia"), activo: true, ...datos };
    this.estado.existencias.push(existencia);
    this.existencias.set(existencia.id, existencia);
    return existencia;
  }

  /** Persona por nombre; si existe, completa los datos que le falten. */
  persona(nombre, datos = {}) {
    if (!nombre) return null;
    let persona = this.personas.get(nombre);
    if (!persona) {
      persona = {
        id: siguienteId(this.estado, "persona"),
        nombre,
        puesto: null,
        area: null,
        es_almacenista: false,
        activo: true,
        ...datos,
      };
      for (const [k, v] of Object.entries(datos)) if (v === undefined) persona[k] = null;
      this.estado.personas.push(persona);
      this.personas.set(nombre, persona);
    } else {
      for (const [clave, valor] of Object.entries(datos)) if (valor && !persona[clave]) persona[clave] = valor;
    }
    return persona;
  }
}

export function claveVariante(codigo, dimensionClave, npClave, um) {
  return `${codigo}\u0000${dimensionClave}\u0000${npClave}\u0000${um}`;
}

// Lo que se muestra y exporta de un renglón: la escritura de la hoja si difiere de la variante.
export const dimensionMostrada = (e, v) => (e.dimension_hoja ?? v.dimension) ?? null;
export const npMostrado = (e, v) => (e.np_hoja ?? v.np) ?? null;
export const umMostrada = (e, v) => (e.um_hoja ?? v.um) ?? null;

/** Todas las líneas de vale con su vale: [{ vale, linea }]. */
export function* lineasDeVales(estado) {
  for (const vale of estado.vales) for (const linea of vale.lineas) yield { vale, linea };
}

export function ultimoConteo(estado) {
  return estado.conteos.length ? estado.conteos[estado.conteos.length - 1] : null;
}
