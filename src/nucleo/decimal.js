// Cantidades exactas (nunca float). En el estado se guardan como texto ("12.5").

import Big from "big.js";

Big.DP = 20;
Big.NE = -30;
Big.PE = 40;

export { Big };
export const CERO = new Big(0);

export const esDecimal = (valor) => valor instanceof Big;

// Más allá de 10^40 (o de 10^-40) no es una cantidad sino un error de captura: «1e999999» serían un millón de dígitos.
const EXPONENTE_MAXIMO = 40;

/**
 * Convierte a Big sin pasar por la imprecisión de float; null si no es número. **Nunca lanza**
 * (Ronda 37: «+5» tumbaba la página, big.js no acepta el «+»): todos los llamadores confían en el null.
 */
export function dec(valor) {
  if (valor === null || valor === undefined || typeof valor === "boolean") return null;
  if (valor instanceof Big) return valor;
  if (typeof valor === "number" && !Number.isFinite(valor)) return null;
  const texto = String(valor).trim().replace(/^\+/, "");
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(texto)) return null;
  try {
    const d = new Big(texto);
    return !d.eq(0) && Math.abs(d.e) > EXPONENTE_MAXIMO ? null : d;
  } catch {
    return null;
  }
}

/** Dígitos enteros que admite una cantidad escrita a mano (hasta 999 999 999). */
export const DIGITOS_CANTIDAD = 9;
const CANTIDAD_ESCRITA = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/**
 * Cantidad escrita por una persona (vales, entradas, conteos, reacomodos): dígitos con un punto
 * decimal («2», «2.5», «+3», «.5»). null con cualquier otra cosa —notación científica («1e5»),
 * separadores de miles («1.000.5»), letras— o si pasa de 9 dígitos enteros o de 20 decimales.
 */
export function cantidadEscrita(valor) {
  if (typeof valor === "string" && !CANTIDAD_ESCRITA.test(valor.trim())) return null;
  const d = dec(valor);
  if (d === null) return null;
  const enteros = d.e + 1;
  const decimales = d.c.length - d.e - 1;
  return enteros > DIGITOS_CANTIDAD || decimales > Big.DP ? null : d;
}

/**
 * Lo que está mal en una cantidad escrita, para el mensaje: "falta" (vacía), "numero" (no es una
 * cantidad: ver `cantidadEscrita`), "cero" (0 o menos; con `ceroValido`, solo menos de 0) o null si está bien.
 */
export function problemaDeCantidad(valor, { ceroValido = false } = {}) {
  if (valor === null || valor === undefined || String(valor).trim() === "") return "falta";
  const d = cantidadEscrita(valor);
  if (d === null) return "numero";
  return (ceroValido ? d.lt(0) : d.lte(0)) ? "cero" : null;
}

/** Texto para quien captura: «Escribe solo números (ej. 2 o 2.5).» — sin el número de partida. */
export const TEXTO_CANTIDAD_NO_NUMERO = "escribe solo números (ej. 2 o 2.5)";

// ---------------------------------------------------------------- la coma (Ronda 46)
// «1,5» es 1.5, pero «1,250» puede ser mil doscientos cincuenta o uno y cuarto: a una persona se le pregunta (el
// texto se queda como lo escribió y no pasa como cantidad); lo que viene de un archivo se toma como miles.

const DE_MILES = /^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

/** «1,250» → «1250», «12,500.5» → «12500.5»; null si no es un número con comas de miles («1,5», «0,500», «1250»). */
export function sinMiles(texto) {
  const t = String(texto ?? "").trim();
  return DE_MILES.test(t) ? t.replace(/,/g, "").replace(/\.$/, "") : null;
}

/** Lo que escribe una persona, con punto decimal: «1,5» → «1.5». Con comas de miles, el texto igual (no se adivina). */
export function conPunto(texto) {
  const t = String(texto ?? "");
  return sinMiles(t) === null ? t.replace(",", ".") : t;
}

/** Qué escribir cuando la cantidad no es un número; si trae comas de miles, cuál es sin ellas. Sin el número de partida. */
export function textoCantidadNoNumero(valor) {
  const n = sinMiles(valor);
  return n === null ? TEXTO_CANTIDAD_NO_NUMERO : `escribe la cantidad sin coma: ${n}`;
}

/** Un número dentro del texto de un archivo (expresión, sin signo): con comas de miles o con una coma o punto decimal. */
export const NUMERO_EN_ARCHIVO = String.raw`[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?(?!\d|,\d)|\d+(?:[.,]\d+)?`;

/** Número leído de un archivo, donde no hay a quién preguntar: «1,250» → «1250»; «1,5» → «1.5». */
export function numeroDeArchivo(texto) {
  return sinMiles(texto) ?? conPunto(texto);
}

/** Big → texto normalizado sin ceros sobrantes ni notación científica ("1.50" → "1.5"). */
export function decTexto(valor) {
  const d = dec(valor);
  if (d === null) return null;
  if (d.eq(0)) return "0";
  return d.toFixed();
}

export function sumar(...valores) {
  return valores.reduce((total, v) => total.plus(dec(v) ?? CERO), CERO);
}

export function iguales(a, b) {
  const x = dec(a) ?? CERO;
  const y = dec(b) ?? CERO;
  return x.eq(y);
}

/** Para mostrar en pantalla: entero si no tiene decimales. */
export function aNumero(valor) {
  const d = dec(valor);
  return d === null ? null : Number(d.toFixed());
}
