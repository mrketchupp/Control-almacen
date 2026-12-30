// La llave y el motor (Ronda 48, docs/18-llave-y-actualizaciones.md): cómo viaja la herramienta publicada en GitHub.
//
//   version.json    qué versión está publicada (número, huella, novedades)
//   motor.almacen   la herramienta completa (ControlAlmacen.html) comprimida y cifrada
//   cerradura.json  el candado: una clave pública (con ella se cifra cada versión) y la privada, cifrada con la frase
//
// La frase solo se escribe una vez por computadora: abre la clave privada, que queda guardada en ese navegador sin poder
// sacarse. Publicar una versión no necesita la frase. Corre igual en el navegador y en Node (WebCrypto).

/** Versión de lo que la llave sabe hacer. Si una publicación pide más, hay que bajar la llave nueva. */
export const LLAVE = 1;
/** Vueltas de PBKDF2 para la frase (OWASP 2023, SHA-256). */
export const VUELTAS = 600000;
const MARCA = "almacen-motor";
const RSA = { name: "RSA-OAEP", hash: "SHA-256" };

/** `codigo`: sin-conexion · github · a-medias · danado · llave-vieja · frase · guardado */
export class ErrorLlave extends Error {
  constructor(codigo, mensaje, causa = undefined) {
    super(mensaje, causa ? { cause: causa } : undefined);
    this.name = "ErrorLlave";
    this.codigo = codigo;
  }
}

const texto = new TextEncoder();
const aTexto = (bytes) => new TextDecoder().decode(bytes);

export function aB64(datos) {
  const bytes = new Uint8Array(datos);
  let binario = "";
  for (let i = 0; i < bytes.length; i += 8192) binario += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binario);
}

export const deB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export async function huella(datos) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", datos))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function porFlujo(datos, flujo) {
  return new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(flujo)).arrayBuffer());
}

/** «  El Almacén,  del Pozo » = «el almacen del pozo»: sin mayúsculas, acentos, signos ni espacios de más. */
export function normalizarFrase(frase) {
  return String(frase ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

async function claveDeFrase(frase, sal, vueltas, uso) {
  const base = await crypto.subtle.importKey("raw", texto.encode(normalizarFrase(frase)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: vueltas, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, [uso]);
}

const alAzar = (n) => crypto.getRandomValues(new Uint8Array(n));

/** Un candado nuevo que se abre con `frase`. Las computadoras que ya abrían con otro candado piden la frase otra vez. */
export async function crearCerradura(frase, { vueltas = VUELTAS } = {}) {
  if (normalizarFrase(frase).length < 4) throw new ErrorLlave("frase", "La frase es muy corta (4 letras o más).");
  const par = await crypto.subtle.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
  const sal = alAzar(16);
  const iv = alAzar(12);
  const clave = await claveDeFrase(frase, sal, vueltas, "encrypt");
  const publica = await crypto.subtle.exportKey("spki", par.publicKey);
  const privada = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, await crypto.subtle.exportKey("pkcs8", par.privateKey));
  return { v: 1, id: (await huella(publica)).slice(0, 16), vueltas, sal: aB64(sal), iv: aB64(iv), publica: aB64(publica), privada: aB64(privada) };
}

/** Abre el candado con la frase. @returns la clave (no se puede sacar del navegador), o null si la frase no es */
export async function abrirCerradura(cerradura, frase) {
  const clave = await claveDeFrase(frase, deB64(cerradura.sal), cerradura.vueltas, "decrypt");
  let privada;
  try {
    privada = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(cerradura.iv) }, clave, deB64(cerradura.privada));
  } catch {
    return null;
  }
  return crypto.subtle.importKey("pkcs8", privada, RSA, false, ["decrypt"]);
}

/**
 * La herramienta lista para publicarse: una línea con la ficha (versión, candado…) y lo demás cifrado.
 * @param datos { version, fecha, formato, novedades }
 */
export async function cerrarMotor(html, cerradura, datos) {
  const publica = await crypto.subtle.importKey("spki", deB64(cerradura.publica), RSA, false, ["encrypt"]);
  const cruda = alAzar(32);
  const iv = alAzar(12);
  const clave = await crypto.subtle.importKey("raw", cruda, "AES-GCM", false, ["encrypt"]);
  const comprimido = await porFlujo(texto.encode(html), new CompressionStream("gzip"));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, comprimido));
  const ficha = { marca: MARCA, llave: LLAVE, ...datos, cerradura, clave: aB64(await crypto.subtle.encrypt(RSA, publica, cruda)), iv: aB64(iv) };
  const cabeza = texto.encode(`${JSON.stringify(ficha)}\n`);
  const salida = new Uint8Array(cabeza.length + cifrado.length);
  salida.set(cabeza);
  salida.set(cifrado, cabeza.length);
  return salida;
}

const esCerradura = (c) => Boolean(c) && ["id", "sal", "iv", "publica", "privada"].every((k) => typeof c[k] === "string") && Number.isInteger(c.vueltas) && c.vueltas > 0;

/** La ficha y lo cifrado de un motor.almacen. */
export function leerMotor(datos) {
  const bytes = new Uint8Array(datos);
  const fin = bytes.indexOf(10);
  let ficha = null;
  try {
    ficha = fin > 0 && fin < 65536 ? JSON.parse(aTexto(bytes.subarray(0, fin))) : null;
  } catch {
    // no es una ficha: se dice abajo
  }
  if (ficha?.marca !== MARCA || !esCerradura(ficha.cerradura) || typeof ficha.version !== "string" || !Number.isInteger(ficha.formato)) {
    throw new ErrorLlave("danado", "Ese archivo no es la herramienta. Es el que se llama motor.almacen.");
  }
  if (ficha.llave > LLAVE) throw new ErrorLlave("llave-vieja", "Esta versión necesita la llave nueva.");
  return { ficha, cifrado: bytes.subarray(fin + 1) };
}

/** El HTML de la herramienta. Si algo cambió en el camino, no se abre. */
export async function abrirMotor(datos, privada) {
  const { ficha, cifrado } = leerMotor(datos);
  try {
    const cruda = await crypto.subtle.decrypt(RSA, privada, deB64(ficha.clave));
    const clave = await crypto.subtle.importKey("raw", cruda, "AES-GCM", false, ["decrypt"]);
    const comprimido = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(ficha.iv) }, clave, cifrado);
    return aTexto(await porFlujo(comprimido, new DecompressionStream("gzip")));
  } catch (error) {
    throw new ErrorLlave("danado", "La herramienta guardada está dañada.", error);
  }
}

/** Lo que dice version.json, revisado: viene de internet. */
export function leerVersion(contenido) {
  let v;
  try {
    v = JSON.parse(contenido);
  } catch (error) {
    throw new ErrorLlave("github", "GitHub no entregó la versión publicada.", error);
  }
  const bien =
    v && typeof v.version === "string" && /^[0-9a-f]{64}$/.test(v.sha256) && Number.isInteger(v.bytes) && v.bytes > 0 && Number.isInteger(v.formato) && Number.isInteger(v.llave);
  if (!bien) throw new ErrorLlave("github", "GitHub no entregó la versión publicada.");
  const novedades = Array.isArray(v.novedades) ? v.novedades.filter((n) => typeof n === "string").slice(0, 5) : [];
  return { version: v.version, fecha: String(v.fecha ?? ""), sha256: v.sha256, bytes: v.bytes, formato: v.formato, llave: v.llave, novedades };
}

/** Los estilos y el programa de la herramienta, para ponerlos en la página de la llave. */
export function partesDelMotor(html) {
  const entre = (desde, abre, cierra) => {
    const i = html.indexOf(abre, desde);
    const j = i < 0 ? -1 : html.indexOf(cierra, i + abre.length);
    return j < 0 ? null : html.slice(i + abre.length, j);
  };
  const css = entre(0, "<style>", "</style>");
  const cuerpo = html.indexOf("<body>");
  const js = cuerpo < 0 ? null : entre(cuerpo, "<script>", "</script>");
  if (!css || !js) throw new ErrorLlave("danado", "La herramienta guardada está dañada.");
  return { css, js, avisa: /<meta name="llave" content="\d+"/.test(html.slice(0, cuerpo)) };
}
