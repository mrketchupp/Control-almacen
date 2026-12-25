// Reglas de normalización de texto, códigos, unidades y cantidades.
// Ver docs/04-modelo-de-datos.md, sección "Reglas de normalización".

import { Big, NUMERO_EN_ARCHIVO, dec, decTexto, numeroDeArchivo } from "./decimal.js";
import { FechaCelda, isoDesdePartes, isoDesdeSerial } from "./fechas.js";

export const ERRORES_EXCEL = new Set([
  "#REF!", "#N/A", "#VALUE!", "#DIV/0!", "#NAME?", "#NUM!", "#NULL!", "#SPILL!", "#CALC!",
]);

// Valores que en la práctica significan "sin dimensión" / "sin número".
const SIN_VALOR = new Set(["SD", "SN", "SNP", "SINDIMENSION", "SINDIMENCION", "SINNUMERO", "NA", "0"]);
const COMILLAS = { "”": '"', "“": '"', "″": '"', "´": "'", "’": "'", "‘": "'" };
const NUMERO_EXCEL = /^(0|[1-9]\d*)(\.\d+)?$/;
const CANTIDAD_INICIAL = new RegExp(`^\\s*(${NUMERO_EN_ARCHIVO})\\s*(.*)$`);

export function esErrorExcel(valor) {
  return typeof valor === "string" && ERRORES_EXCEL.has(valor.trim().toUpperCase());
}

export function sinAcentos(texto) {
  return texto.normalize("NFKD").replace(/\p{M}/gu, "");
}

/**
 * Texto limpio de una celda: solo se quitan espacios de los extremos (AX usa dobles
 * espacios en descripciones). Los errores de Excel y las celdas vacías devuelven null.
 */
export function valorATexto(valor) {
  if (valor === null || valor === undefined || esErrorExcel(valor)) return null;
  if (typeof valor === "boolean") return valor ? "SI" : "NO";
  if (typeof valor === "number") return Number.isFinite(valor) ? String(valor) : null;
  if (valor instanceof Big) return decTexto(valor);
  if (valor instanceof FechaCelda) return isoDesdeSerial(valor.serial);
  const texto = String(valor).trim();
  return texto || null;
}

export function mayusculas(valor) {
  const texto = valorATexto(valor);
  return texto ? texto.toUpperCase() : null;
}

/** Mayúsculas, comillas uniformes y un solo espacio entre palabras (para comparar). */
export function compactar(valor) {
  const texto = mayusculas(valor);
  if (!texto) return null;
  return texto.replace(/[”“″´’‘]/g, (c) => COMILLAS[c]).replace(/\s+/g, " ");
}

// Fracción escrita junto a su entero: 11/2" es 1 1/2" y 70181/8 es 7018 1/8 (nadie mide en once medios). Solo si se
// puede partir de una forma: 111/16 se queda igual (¿1 11/16 u 11 1/16?), y 13/16, que es una fracción, también.
const JUNTA = /(?<![\d/.])(\d{2,})\/(2|4|8|16|32|64)(?![\d/.])/g;
function separarEntero(todo, numerador, denominador) {
  if (Number(numerador) < Number(denominador)) return todo;
  const partes = [1, 2]
    .filter((n) => n < numerador.length)
    .map((n) => [numerador.slice(0, -n), numerador.slice(-n)])
    .filter(([, n]) => !n.startsWith("0") && Number(n) % 2 === 1 && Number(n) < Number(denominador));
  return partes.length === 1 ? `${partes[0][0]} ${partes[0][1]}/${denominador}` : todo;
}

/**
 * Los números mixtos escritos de una sola forma, con guion: «1 3/16», «1-3/16» y «1.3/16» → «1-3/16». Al quitar los
 * espacios, 1 3/16" ya no se vuelve 13/16" (Ronda 46). `union`: lo que va entre el entero y la fracción.
 */
export function juntarMixtos(texto, union = "-") {
  return texto.replace(/\s*\/\s*/g, "/").replace(JUNTA, separarEntero).replace(/(\d)[\s\-._,:;]+(?=\d{1,2}\/\d)/g, `$1${union}`);
}

// Marcas de lo que no se quita de la clave (nunca vienen en un texto).
const DECIMAL = "\u0001";
const MIXTO = "\u0002";

/**
 * Clave para unicidad de dimensión/NP: mayúsculas, sin acentos, sin espacios, guiones, puntos ni comas (15-1010-52 =
 * 15101052; 15,000 PSI = 15000 PSI). Conserva "/" y comillas para no confundir 1/2" con 12 y, desde la Ronda 46, lo que
 * cambia la medida: el punto decimal (1.5" no es 15") y el entero de un número mixto (1 3/16" no es 13/16"). El punto
 * de un número de parte (7104.4, 15.1010.52) no es decimal.
 * Si cambia esta función, las claves guardadas en las variantes se vuelven a calcular (`migrarEstado`).
 */
export function claveEstricta(valor) {
  let texto = compactar(valor);
  if (!texto) return "";
  texto = juntarMixtos(
    sinAcentos(texto)
      .replace(/(?<![\d.,])([1-9]\d{0,2}(?:,\d{3})+)(?!,?\d)/g, (miles) => miles.replaceAll(",", ""))
      .replace(/(?<=\d),(?=\d)/g, "."),
    MIXTO,
  )
    .replace(/(?<!\d|\d\.)(\d{1,3})\.(?=\d+(?!\d|\.\d))/g, `$1${DECIMAL}`)
    .replace(/(?<=^|[\s"'(/*#]|[\d"']\s?X)\.(?=\d)/g, DECIMAL)
    .replace(/[\s\-._,:;]/g, "")
    .replaceAll(DECIMAL, ".")
    .replaceAll(MIXTO, "-");
  if (texto.startsWith("NP") && texto.length > 2) texto = texto.slice(2);
  return SIN_VALOR.has(texto.replaceAll("/", "")) ? "" : texto;
}

/** Folio de la base para comparar («045-11/26» = «045 11/26» = «04511/26»): no es una medida, aunque traiga una diagonal. */
export function claveFolio(valor) {
  const texto = sinAcentos(compactar(valor) ?? "").replace(/[\s\-._,:;]/g, "");
  return SIN_VALOR.has(texto.replaceAll("/", "")) ? "" : texto;
}

/**
 * ¿No tiene dimensión? Vacía, "S/D", "SIN DIMENSIÓN" (o "SIN DIMENCION"), "S/N", "N/A"… o un texto que
 * empieza así ("S/D NP: 1/4\"", "S/D CABLE UTP"): lo que sigue es NP o descripción, no la dimensión.
 */
/** NP o dimensión que Excel convirtió en fecha al teclearla ("1903-02-15"): hay que revisarla a mano. */
export function pareceFecha(valor) {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(valor.trim());
}

export function sinDimension(valor) {
  if (claveEstricta(valor) === "") return true;
  const texto = sinAcentos(compactar(valor) ?? "");
  return /^(S\/D|S\/N|SIN DIMENSION|SIN DIMENCION)(\s|:|$)/.test(texto);
}

/** Solo letras y dígitos. Se usa para SUGERIR parejas, nunca para fusionar. */
export function claveLaxa(valor) {
  const texto = mayusculas(valor);
  if (!texto) return "";
  return sinAcentos(texto).replace(/[^A-Z0-9]/g, "");
}

/** '000000670' → 670. null si no es un código válido. */
export function codigoAx(valor) {
  if (valor === null || valor === undefined || esErrorExcel(valor) || typeof valor === "boolean") return null;
  if (valor instanceof FechaCelda) return null;
  if (typeof valor === "number") return Number.isInteger(valor) ? valor : null;
  if (valor instanceof Big) return valor.round(0, Big.roundDown).eq(valor) ? Number(valor.toFixed()) : null;
  const texto = String(valor).trim();
  return /^\d+$/.test(texto) ? Number.parseInt(texto, 10) : null;
}

/** Unidad de medida en mayúsculas y sin espacios ('PZ A' → 'PZA'). */
export function unidad(valor) {
  const texto = mayusculas(valor);
  return texto ? texto.replace(/\s+/g, "") : "";
}

export function nombrePersona(valor) {
  const texto = compactar(valor);
  return !texto || texto === "0" ? null : texto;
}

/** Convierte una celda a decimal exacto; null si no es número. Un número escrito como texto con comas también lo es («1,250»). */
export function decimal(valor) {
  if (valor instanceof FechaCelda || esErrorExcel(valor)) return null;
  return dec(typeof valor === "string" ? numeroDeArchivo(valor) : valor);
}

/** [cantidad, resto]: '15LTS' → [15, 'LTS']; '1,250 LTS' → [1250, 'LTS']; 3 → [3, null]. */
export function separarCantidad(valor) {
  if (valor === null || valor === undefined || esErrorExcel(valor) || typeof valor === "boolean") return [null, null];
  if (typeof valor === "number" || valor instanceof Big) return [dec(valor), null];
  const texto = valor instanceof FechaCelda ? `${isoDesdeSerial(valor.serial)} 00:00:00` : String(valor);
  const m = CANTIDAD_INICIAL.exec(texto);
  if (!m) return [null, valorATexto(valor)];
  return [new Big(numeroDeArchivo(m[1])), m[2].trim() || null];
}

/**
 * Para exportar a Excel: '126649' → número; '5.5' → número; otros quedan como texto.
 * Los textos con cero inicial ('0509') se conservan como texto. Se devuelve Big para
 * escribir los dígitos exactos.
 */
export function textoONumero(texto) {
  if (texto === null || texto === undefined || !NUMERO_EXCEL.test(texto)) return texto ?? null;
  return new Big(texto);
}

function anio2(y) {
  const n = Number(y);
  return n < 69 ? 2000 + n : 1900 + n;
}

/** Fecha ISO desde celda: fecha de Excel, número de serie o texto dd/mm/aaaa. */
export function fecha(valor) {
  if (valor === null || valor === undefined || esErrorExcel(valor) || typeof valor === "boolean") return null;
  if (valor instanceof FechaCelda) return isoDesdeSerial(valor.serial);
  if (typeof valor === "number") return isoDesdeSerial(valor);
  if (valor instanceof Big) return isoDesdeSerial(Number(valor.toFixed()));
  const texto = String(valor).trim();
  let m;
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto))) return isoDesdePartes(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(texto))) return isoDesdePartes(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texto))) return isoDesdePartes(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(texto))) return isoDesdePartes(anio2(m[3]), +m[2], +m[1]);
  return null;
}

/** Representación al estilo Python (para notas de auditoría): 'texto' o número. */
export function repr(valor) {
  if (valor === null || valor === undefined) return "None";
  if (typeof valor === "string") {
    if (valor.includes("'") && !valor.includes('"')) return `"${valor}"`;
    return `'${valor.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n")}'`;
  }
  if (valor instanceof FechaCelda) return isoDesdeSerial(valor.serial);
  return String(valor);
}
