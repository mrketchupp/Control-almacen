// Reacomodo entre contenedores (Fase 3, RF-42): mover material de un renglón del inventario a
// otro contenedor sin cambiar el total. Los dos renglones quedan como recién contados: su
// CANTIDAD pasa a ser lo que queda en cada uno y CONSUMO / INGRESO vuelven a empezar (un
// "conteo" de tipo REACOMODO guarda el corte de folios). Así CONSUMO e INGRESO siguen siendo
// solo vales y la CANTIDAD nunca queda negativa. Si la variante no está en el contenedor de
// destino, se crea su renglón al final de esa hoja. Queda en el historial y en la bitácora.

import { cantidadEscrita, dec, decTexto, textoCantidadNoNumero } from "../nucleo/decimal.js";
import { Indices, auditar, siguienteId } from "../nucleo/estado.js";
import { calcularSaldos } from "../nucleo/existencias.js";
import { ahoraIso, fmtFecha, hoyIso } from "../nucleo/fechas.js";
import { duenoDe } from "../nucleo/inventarios.js";
import { capturadaEnConteo, encontradasDe, porQuitarEnConteo, repetidosDelConteo } from "./conteos.js";
import { crearRenglon, describirRenglon, lugarCorto, renglonDe } from "./inventario.js";
import { siguienteFolio } from "./vales.js";

export class ErrorReacomodo extends Error {}

const texto = (v) => (v === null || v === undefined ? "" : String(v).trim());

// Por qué el conteo abierto no deja mover (Ronda 46).
export const PARTIDA_POR_QUITAR = "En el conteo abierto vas a quitar esa partida.";
export const ENCONTRADA_POR_RESOLVER = "En el conteo abierto anotaste ese material como encontrado y ya tenía partida: resuélvelo ahí primero.";

/**
 * Qué tiene que ver el conteo abierto con un movimiento (Ronda 46). `contadas`: lo ya contado de ese material en el
 * origen y en el destino, `[{ lado: "desde" | "hacia", existencia_id | uid, cantidad, lugar }]`: hay que decir cuándo
 * se contó cada uno. Con `uid`, el destino no tiene partida y se anotó como encontrado: al mover pasa a contarse en la
 * partida nueva. `impide`: por qué no se puede mover (una partida por quitar o un encontrado sin resolver), o null.
 */
export function movimientoEnConteo(estado, { desdeId, ubicacionId = null }, { indices = new Indices(estado) } = {}) {
  const desde = indices.existencia(desdeId);
  const contadas = [];
  if (!desde || !estado.conteo_en_curso) return { contadas, impide: null };
  const dueno = duenoDe(desde);
  const hacia = ubicacionId !== null ? renglonDe(estado, desde.variante_id, ubicacionId, dueno) : null;
  let impide = [desde, hacia].some((e) => e && porQuitarEnConteo(estado, e.id)) ? PARTIDA_POR_QUITAR : null;
  // Los que el conteo señala («Ya está en el inventario…»): de ahí se resuelven.
  const porResolver = new Set(dueno === null ? [...repetidosDelConteo(estado, estado.conteo_en_curso, { indices }).values()].map((r) => r.existencia_id) : []);
  for (const [lado, partida, donde] of [["desde", desde, desde.ubicacion_id], ["hacia", hacia, ubicacionId]]) {
    const ubicacion = indices.ubicacion(donde);
    if (!ubicacion) continue;
    const lugar = lugarCorto(ubicacion);
    const encontradas = dueno === null ? encontradasDe(estado, indices.variante(desde.variante_id), donde, { indices }) : [];
    if (partida ? porResolver.has(partida.id) : encontradas.length > 1) impide ??= ENCONTRADA_POR_RESOLVER;
    if (partida && capturadaEnConteo(estado, partida.id)) contadas.push({ lado, existencia_id: partida.id, cantidad: texto(estado.conteo_en_curso.capturas[partida.id]), lugar });
    else if (!partida && encontradas.length) contadas.push({ lado, uid: encontradas[0].uid, cantidad: texto(encontradas[0].cantidad), lugar });
  }
  return { contadas, impide };
}

/**
 * @param desdeId      renglón de donde sale
 * @param ubicacionId  contenedor a donde va
 * @param contado      con un conteo abierto que ya tiene contado el material en alguno de los dos contenedores: "antes"
 *                     (se contó antes de moverlo: lo contado se corrige con el movimiento) o "movido" (lo contado ya lo
 *                     refleja). Si cada uno se contó en un momento distinto, `{ desde, hacia }`
 * @returns el registro del reacomodo
 */
export function reacomodar(estado, { desdeId, ubicacionId, cantidad, motivo = "", usuario = null, fecha = hoyIso(), contado = null }) {
  const indices = new Indices(estado);
  const desde = indices.existencia(desdeId);
  if (!desde || desde.activo === false) throw new ErrorReacomodo("La partida de origen ya no existe.");
  const destino = indices.ubicacion(ubicacionId);
  if (!destino) throw new ErrorReacomodo("Elige el contenedor de destino.");
  if (destino.id === desde.ubicacion_id) throw new ErrorReacomodo("El material ya está en ese contenedor: elige otro.");
  const n = cantidadEscrita(cantidad);
  if (n === null && String(cantidad ?? "").trim()) throw new ErrorReacomodo(`Cantidad a mover: ${textoCantidadNoNumero(cantidad)}.`);
  if (n === null || n.lte(0)) throw new ErrorReacomodo("La cantidad a mover debe ser mayor que 0.");
  const saldos = calcularSaldos(estado);
  const total = saldos.get(desde.id).total;
  if (n.gt(total)) throw new ErrorReacomodo(`Solo hay ${decTexto(total)} en esa partida; no se puede mover ${decTexto(n)}.`);
  const enConteo = movimientoEnConteo(estado, { desdeId: desde.id, ubicacionId: destino.id }, { indices });
  if (enConteo.impide) throw new ErrorReacomodo(enConteo.impide);
  const ajustes = [];
  const respuestas = Object.fromEntries(enConteo.contadas.map((c) => [c.lado, contado && typeof contado === "object" ? contado[c.lado] : contado]));
  for (const { lado, cantidad: escrito, lugar, existencia_id = null, uid = null } of enConteo.contadas) {
    if (respuestas[lado] !== "antes" && respuestas[lado] !== "movido") throw new ErrorReacomodo("Elige cuándo lo contaste: antes de moverlo o ya movido.");
    if (respuestas[lado] === "movido") {
      if (uid) ajustes.push({ existencia_id, uid, antes: escrito, despues: escrito });
      continue;
    }
    const capturado = cantidadEscrita(escrito);
    if (capturado === null) throw new ErrorReacomodo(`Lo contado en ${lugar} no es un número: corrígelo en Conteo físico.`);
    if (lado === "desde" && n.gt(capturado)) throw new ErrorReacomodo(`Contaste ${decTexto(capturado)} en ${lugar}; no puedes mover ${decTexto(n)}.`);
    ajustes.push({ existencia_id, ...(uid ? { uid } : {}), antes: decTexto(capturado), despues: decTexto(lado === "desde" ? capturado.minus(n) : capturado.plus(n)) });
  }
  const antes = describirRenglon(estado, desde.id, { indices, saldos });
  // Lo de FX se queda de FX: va a la partida de FX del destino o a una nueva con la misma marca.
  const dueno = duenoDe(desde);
  let hacia = renglonDe(estado, desde.variante_id, destino.id, dueno);
  const nuevo = !hacia;
  if (nuevo) {
    hacia = crearRenglon(estado, indices, { varianteId: desde.variante_id, ubicacionId: destino.id, cantidad: "0", origen: `REACOMODO desde ${lugarCorto(antes.ubicacion)}`, dueno });
  }
  const totalHacia = nuevo ? dec(0) : saldos.get(hacia.id).total;
  const conteo = indices.agregarConteo({
    fecha,
    tipo: "REACOMODO",
    descripcion: `Reacomodo ${lugarCorto(antes.ubicacion)} → ${lugarCorto(destino)}`,
    alcance: "PARCIAL",
    ubicaciones: [desde.ubicacion_id, destino.id],
    usuario,
    ultimo_folio_salida: siguienteFolio(estado, "SALIDA") - 1,
    ultimo_folio_entrada: siguienteFolio(estado, "ENTRADA") - 1,
    aplicado_en: ahoraIso(),
    lineas: [],
    nuevos: nuevo ? [hacia.id] : [],
  });
  for (const [renglon, queda, teorico] of [
    [desde, total.minus(n), total],
    [hacia, totalHacia.plus(n), totalHacia],
  ]) {
    conteo.lineas.push({
      existencia_id: renglon.id,
      contado: decTexto(queda),
      teorico: decTexto(teorico),
      cantidad_anterior: renglon.cantidad_conteo,
      conteo_anterior_id: renglon.conteo_id ?? null,
    });
    renglon.cantidad_conteo = decTexto(queda);
    renglon.conteo_id = conteo.id;
  }
  for (const a of ajustes) {
    // Lo encontrado ahí ya tiene su partida: se cuenta en ella.
    if (a.uid) {
      a.existencia_id = hacia.id;
      estado.conteo_en_curso.nuevos = estado.conteo_en_curso.nuevos.filter((s) => s.uid !== a.uid);
    }
    estado.conteo_en_curso.capturas = { ...estado.conteo_en_curso.capturas, [a.existencia_id]: a.despues };
  }
  const registro = {
    id: siguienteId(estado, "reacomodo"),
    fecha,
    registrado_en: ahoraIso(),
    usuario,
    desde_existencia_id: desde.id,
    hacia_existencia_id: hacia.id,
    renglon_nuevo: nuevo,
    codigo: antes.codigo,
    descripcion: antes.descripcion,
    clave: [antes.dimension, antes.np ? `NP ${antes.np}` : ""].filter(Boolean).join(" · "),
    um: antes.um,
    cantidad: decTexto(n),
    desde_hoja: antes.hoja,
    hacia_hoja: destino.hoja_excel.trim(),
    conteo_id: conteo.id,
    motivo: texto(motivo) || null,
    ...(enConteo.contadas.length ? { contado: respuestas } : {}),
  };
  estado.reacomodos.push(registro);
  auditar(estado, {
    usuario,
    entidad: "reacomodo",
    entidadId: registro.id,
    accion: "MOVER",
    despues: { codigo: registro.codigo, cantidad: registro.cantidad, desde: registro.desde_hoja, hacia: registro.hacia_hoja, renglon_nuevo: nuevo, motivo: registro.motivo, ...(enConteo.contadas.length ? { contado: respuestas, ajustes_conteo: ajustes } : {}) },
  });
  return registro;
}

/**
 * Lo que se movió con el conteo ya abierto y toca algo contado sin que se preguntara cuándo: se capturó después de
 * moverlo, pero pudo contarse antes (en la hoja impresa). Solo se avisa (Ronda 46).
 */
export function movimientosDuranteConteo(estado, datos = estado.conteo_en_curso) {
  if (!datos) return [];
  const contada = (id) => texto(datos.capturas?.[id]) !== "";
  const indices = new Indices(estado);
  const lugar = (id) => lugarCorto(indices.ubicacion(indices.existencia(id).ubicacion_id));
  return (estado.reacomodos ?? [])
    .filter(
      (r) =>
        r.registrado_en >= datos.iniciado_en &&
        [["desde", r.desde_existencia_id], ["hacia", r.hacia_existencia_id]].some(([lado, id]) => contada(id) && !r.contado?.[lado]),
    )
    .map((r) => ({ ...r, de: lugar(r.desde_existencia_id), a: lugar(r.hacia_existencia_id) }));
}

/** Historial de reacomodos, del más reciente al más antiguo. */
export function historialReacomodos(estado) {
  return [...(estado.reacomodos ?? [])].reverse().map((r) => ({ ...r, fecha_texto: fmtFecha(r.fecha), cantidad_numero: Number(r.cantidad) }));
}
