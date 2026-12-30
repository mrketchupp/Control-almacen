// La llave (Ronda 48): un archivo pequeño que baja la herramienta de GitHub, la guarda en este navegador y la abre.
//
//   · La primera vez necesita internet (o el archivo motor.almacen) y la frase. Después abre sola, también sin internet.
//   · La herramienta busca versiones nuevas con lo que la llave le deja en `globalThis.controlAlmacenLlave`; la versión
//     nueva ya bajada se estrena la siguiente vez que se abre (nunca a medio trabajo).
//   · Si una versión no abre, ofrece volver a la anterior o buscar una corregida.
//
// Solo puede leer una carpeta de GitHub (connect-src en llave.html) y no manda nada: son descargas sin datos.

import { ErrorTiempo, conTiempo } from "../almacen/tiempo.js";
import { ErrorLlave, LLAVE, abrirCerradura, abrirMotor, huella, leerMotor, leerVersion, partesDelMotor } from "./formato.js";

const CANAL = __CANAL__; // "produccion" | "pruebas"
const BASE = __BASE__;
const BD = CANAL === "pruebas" ? "control-almacen-motor-pruebas" : "control-almacen-motor";
const NOMBRE = CANAL === "pruebas" ? "Control de Almacén · PRUEBAS" : "Control de Almacén";

/** La base del navegador puede no contestar después de un apagón (Ronda 36): nada espera para siempre. */
const LIMITE_BASE_MS = 8000;
const LIMITE_VERSION_MS = 15000;
/** Descargando, lo más que puede pasar sin que llegue nada. */
const LIMITE_SIN_DATOS_MS = 30000;
/** Lo que se espera a que la herramienta diga que ya abrió. */
const LIMITE_ABRIR_MS = 20000;
/** Si una versión no llegó a abrir esta cantidad de veces, se pregunta qué hacer (una sola pudo ser un apagón). */
const INTENTOS = 2;

// ---------------------------------------------------------------- lo guardado en este navegador
//
//   actual · anterior · nuevo   { datos: Uint8Array (motor.almacen), sha256, guardado_en }
//   claves                      { id del candado: CryptoKey que no se puede sacar } (la de ahora y las de antes de cambiar la frase)
//   intento                     { sha256, veces } mientras una versión no ha dicho que abrió
//   omitida                     huella de la versión de la que se regresó (no vuelve a ponerse sola)

function abrirBase() {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(BD, 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore("motor");
    peticion.onsuccess = () => {
      peticion.result.onversionchange = () => peticion.result.close();
      resolver(peticion.result);
    };
    peticion.onerror = () => rechazar(peticion.error);
  });
}

let sinBase = null; // no contestó: ya no se le espera en esta apertura (se trabaja de memoria)

async function conBase(modo, hacer) {
  if (sinBase) throw sinBase;
  const trabajo = async () => {
    const bd = await abrirBase();
    try {
      return await new Promise((resolver, rechazar) => {
        const tx = bd.transaction("motor", modo);
        const salida = hacer(tx.objectStore("motor"));
        tx.oncomplete = () => resolver(salida);
        tx.onerror = tx.onabort = () => rechazar(tx.error ?? new Error("No se pudo guardar"));
      });
    } finally {
      bd.close();
    }
  };
  return conTiempo(trabajo(), LIMITE_BASE_MS, "El navegador no contestó").catch((error) => {
    if (error instanceof ErrorTiempo) sinBase = error;
    throw error;
  });
}

/** Lee varias claves de una vez: { actual, nuevo… } */
async function leer(...claves) {
  const salida = {};
  await conBase("readonly", (almacen) => {
    for (const clave of claves) {
      const peticion = almacen.get(clave);
      peticion.onsuccess = () => (salida[clave] = peticion.result ?? null);
    }
  });
  return salida;
}

/** Guarda todo o nada; `null` borra. */
function poner(valores) {
  return conBase("readwrite", (almacen) => {
    for (const [clave, valor] of Object.entries(valores)) {
      if (valor === null) almacen.delete(clave);
      else almacen.put(valor, clave);
    }
  });
}

const ficha = (guardado) => (guardado ? leerMotor(guardado.datos).ficha : null);
const resumen = (guardado) => {
  if (!guardado) return null;
  const { version, fecha, formato, novedades } = ficha(guardado);
  return { version, fecha, formato, novedades: novedades ?? [], sha256: guardado.sha256, guardado_en: guardado.guardado_en };
};

// ---------------------------------------------------------------- GitHub

async function pedir(archivo, limiteMs, leerRespuesta) {
  const control = new AbortController();
  let reloj;
  const seguir = () => {
    clearTimeout(reloj);
    reloj = setTimeout(() => control.abort(), limiteMs);
  };
  seguir();
  try {
    const respuesta = await fetch(BASE + archivo, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: control.signal });
    if (!respuesta.ok) throw new ErrorLlave("github", `GitHub no la entregó (${respuesta.status}).`);
    return await leerRespuesta(respuesta, seguir);
  } catch (error) {
    if (error instanceof ErrorLlave) throw error;
    throw new ErrorLlave("sin-conexion", "No hay conexión con GitHub.", error);
  } finally {
    clearTimeout(reloj);
  }
}

const publicada = async () => leerVersion(await pedir("version.json", LIMITE_VERSION_MS, (r) => r.text()));

async function bajar(version, alAvanzar = () => {}) {
  const datos = await pedir("motor.almacen", LIMITE_SIN_DATOS_MS, async (respuesta, seguir) => {
    const lector = respuesta.body.getReader();
    const partes = [];
    let van = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      seguir();
      partes.push(value);
      van += value.length;
      alAvanzar(Math.min(1, van / version.bytes));
    }
    return new Uint8Array(await new Blob(partes).arrayBuffer());
  });
  // Recién publicada, GitHub puede entregar unos minutos la ficha nueva con el archivo anterior.
  if (datos.length !== version.bytes || (await huella(datos)) !== version.sha256) {
    throw new ErrorLlave("a-medias", "Se está publicando una versión. Prueba en 5 minutos.");
  }
  leerMotor(datos);
  return { datos, sha256: version.sha256, guardado_en: new Date().toISOString() };
}

// ---------------------------------------------------------------- lo que usa la herramienta

let buscando = null;

/**
 * Busca una versión nueva y la deja guardada para estrenarla al volver a abrir.
 * @param manual  lo pidió la persona: también trae la versión de la que se había regresado
 * @returns { estado: "al-dia" | "lista" | "omitida", nueva }
 */
function buscar({ manual = false } = {}) {
  buscando ??= (async () => {
    const version = await publicada();
    const g = await leer("actual", "anterior", "nuevo", "omitida");
    if (version.llave > LLAVE) throw new ErrorLlave("llave-vieja", "Hay una llave nueva: descárgala otra vez.");
    if (g.actual?.sha256 === version.sha256) {
      if (g.nuevo) await poner({ nuevo: null });
      return { estado: "al-dia", nueva: null };
    }
    if (g.omitida === version.sha256 && !manual) return { estado: "omitida", nueva: version };
    // Una versión que no lee los datos de ahora no se pone nunca sola.
    if (g.actual && version.formato < ficha(g.actual).formato) return { estado: "al-dia", nueva: null };
    if (g.nuevo?.sha256 !== version.sha256) {
      const guardada = g.anterior?.sha256 === version.sha256 ? g.anterior : await bajar(version);
      await poner({ nuevo: guardada, omitida: null });
    }
    return { estado: "lista", nueva: version };
  })().finally(() => {
    buscando = null;
  });
  return buscando;
}

/** Regresa a la versión anterior (se abre al recargar). La de ahora no vuelve sola; una más nueva, sí. */
async function volver() {
  const { actual, anterior } = await leer("actual", "anterior");
  if (!anterior) throw new ErrorLlave("guardado", "No hay una versión anterior guardada.");
  await poner({ actual: anterior, anterior: actual, nuevo: null, omitida: actual.sha256, intento: null });
}

async function versiones() {
  const g = await leer("actual", "anterior", "nuevo");
  return { actual: resumen(g.actual), anterior: resumen(g.anterior), nueva: resumen(g.nuevo) };
}

// ---------------------------------------------------------------- pantallas

const estilo = document.getElementById("estilo-llave");
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Dibuja una tarjeta. `botones`: [{ texto, hacer, principal }] */
function pantalla({ titulo = NOMBRE, texto = "", cuerpo = "", botones = [], alerta = false }) {
  if (!estilo.isConnected) document.head.append(estilo);
  document.title = NOMBRE;
  const raiz = document.getElementById("app");
  raiz.innerHTML = `<main class="llave"><section class="tarjeta${alerta ? " alerta" : ""}" aria-labelledby="llave-titulo">
    <h1 id="llave-titulo">${esc(titulo)}</h1>
    <p class="texto" role="status">${esc(texto)}</p>${cuerpo}
    <div class="botones"></div></section></main>`;
  const zona = raiz.querySelector(".botones");
  for (const { texto: rotulo, hacer, principal = false } of botones) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = principal ? "principal" : "";
    boton.textContent = rotulo;
    boton.addEventListener("click", hacer);
    zona.append(boton);
  }
  return { raiz, decir: (t) => (raiz.querySelector(".texto").textContent = t) };
}

function elegirArchivo() {
  const campo = document.createElement("input");
  campo.type = "file";
  campo.accept = ".almacen";
  campo.addEventListener("change", () => campo.files[0] && usarArchivo(campo.files[0]));
  campo.click();
}

const conArchivo = { texto: "Usar un archivo…", hacer: elegirArchivo };

/** La herramienta desde un archivo motor.almacen (una PC sin internet o con GitHub bloqueado). */
async function usarArchivo(archivo) {
  try {
    const datos = new Uint8Array(await archivo.arrayBuffer());
    const { ficha: nueva } = leerMotor(datos);
    const guardado = { datos, sha256: await huella(datos), guardado_en: new Date().toISOString() };
    const { actual, anterior } = await leer("actual", "anterior").catch(() => ({ actual: null, anterior: null }));
    if (actual && nueva.formato < ficha(actual).formato) throw new ErrorLlave("danado", `La ${nueva.version} es más vieja que tus datos. Usa una más nueva.`);
    const mismo = actual?.sha256 === guardado.sha256;
    await poner({ actual: guardado, anterior: mismo ? anterior : actual, nuevo: null, intento: null }).catch(() => {});
    await conFrase(guardado, { recien: Boolean(actual) && !mismo });
  } catch (error) {
    pantalla({ titulo: "Ese archivo no sirve", texto: error.message, alerta: true, botones: [{ ...conArchivo, principal: true }, { texto: "Regresar", hacer: () => location.reload() }] });
  }
}

/** Primera vez en esta computadora: baja la herramienta. */
async function primeraVez() {
  const { raiz, decir } = pantalla({ texto: "Descargando la herramienta…", cuerpo: `<progress max="1" aria-label="Descarga"></progress>` });
  const barra = raiz.querySelector("progress");
  try {
    const version = await publicada();
    if (version.llave > LLAVE) throw new ErrorLlave("llave-vieja", "Esta llave ya es vieja: descarga la nueva.");
    const guardado = await bajar(version, (parte) => {
      barra.value = parte;
      decir(`Descargando la herramienta… ${Math.round(parte * 100)} %`);
    });
    await poner({ actual: guardado, nuevo: null, intento: null }).catch((error) => console.warn("No se pudo guardar la herramienta:", error));
    await conFrase(guardado);
  } catch (error) {
    pantalla({
      titulo: error.codigo === "sin-conexion" ? "Sin conexión con GitHub" : "No se pudo descargar",
      texto: error.codigo === "sin-conexion" ? "Revisa el internet. Solo hace falta la primera vez." : error.message,
      alerta: true,
      botones: [{ texto: "Reintentar", hacer: primeraVez, principal: true }, conArchivo],
    });
  }
}

/**
 * Abre `guardado`; si este navegador no tiene la clave de su candado, pide la frase.
 * @param alAcertar  lo que falta guardar cuando la frase es buena, antes de abrir
 * @param ahoraNo    seguir sin esta versión (cuando cambió la frase)
 */
async function conFrase(guardado, { recien = false, alAcertar = null, ahoraNo = null } = {}) {
  const { cerradura, version } = ficha(guardado);
  const { claves } = await leer("claves").catch(() => ({ claves: null }));
  if (claves?.[cerradura.id]) return abrir(guardado, claves[cerradura.id], { recien });
  const { raiz, decir } = pantalla({
    texto: ahoraNo ? `La ${version} pide una frase nueva.` : "Escribe la frase. Solo se pide una vez.",
    cuerpo: `<form><input id="frase" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Frase" /><button class="principal" type="submit">Abrir</button></form>`,
    botones: ahoraNo ? [{ texto: "Ahora no", hacer: ahoraNo }] : [],
  });
  const campo = raiz.querySelector("input");
  const boton = raiz.querySelector("form button");
  campo.focus();
  raiz.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!campo.value.trim() || boton.disabled) return;
    boton.disabled = true;
    decir("Abriendo…");
    const privada = await abrirCerradura(cerradura, campo.value).catch(() => null);
    boton.disabled = false;
    if (!privada) {
      decir("Esa no es la frase. Revísala.");
      campo.setAttribute("aria-invalid", "true");
      campo.select();
      return;
    }
    await poner({ claves: { ...claves, [cerradura.id]: privada } }).catch(() => {});
    await alAcertar?.().catch(() => {});
    await abrir(guardado, privada, { recien });
  });
  return undefined;
}

let abierta = false; // la herramienta dijo que ya abrió

/** Pone la herramienta en esta página y la enciende. */
async function abrir(guardado, privada, { recien = false } = {}) {
  let partes;
  try {
    partes = partesDelMotor(await abrirMotor(guardado.datos, privada));
  } catch (error) {
    noAbre(guardado, error.message);
    return;
  }
  const { anterior, intento } = await leer("anterior", "intento").catch(() => ({ anterior: null, intento: null }));
  const veces = intento?.sha256 === guardado.sha256 ? intento.veces : 0;
  // Sin esperar: si la base no contesta, la herramienta abre igual (y ella tiene su propia salida).
  if (partes.avisa) poner({ intento: { sha256: guardado.sha256, veces: veces + 1 } }).catch(() => {});

  globalThis.controlAlmacenLlave = Object.freeze({
    llave: LLAVE,
    canal: CANAL,
    actual: resumen(guardado),
    /** La versión que había antes, si esta se acaba de estrenar. */
    estrenada: recien ? { desde: resumen(anterior)?.version ?? null } : null,
    listo() {
      abierta = true;
      window.removeEventListener("error", alFallar);
      poner({ intento: null }).catch(() => {});
    },
    buscar,
    volver,
    versiones,
  });

  const alFallar = (e) => {
    if (!abierta && String(e.filename).startsWith("blob:")) detener(guardado);
  };
  if (partes.avisa) {
    window.addEventListener("error", alFallar);
    setTimeout(() => !abierta && detener(guardado), LIMITE_ABRIR_MS);
  }

  estilo.remove();
  const css = document.createElement("style");
  css.textContent = partes.css;
  document.head.append(css);
  document.body.innerHTML = `<div id="app"><div class="carga-inicial">Cargando Control de Almacén…</div></div>`;
  const url = URL.createObjectURL(new Blob([partes.js], { type: "text/javascript" }));
  const programa = document.createElement("script");
  programa.src = url;
  programa.onload = () => URL.revokeObjectURL(url);
  document.body.append(programa);
}

/** La versión no encendió: se recarga sin ella para ofrecer las salidas (lo que alcanzó a correr se detiene). */
async function detener(guardado) {
  await poner({ intento: { sha256: guardado.sha256, veces: INTENTOS } }).catch(() => {});
  location.reload();
}

/** Una versión que no abre: reintentar, buscar una corregida, volver a la anterior o traer un archivo. */
async function noAbre(guardado, danada = "") {
  const { anterior } = await leer("anterior").catch(() => ({ anterior: null }));
  const de = ficha(guardado);
  const antes = resumen(anterior);
  const { decir } = pantalla({
    titulo: `La versión ${de.version} no abrió`,
    texto: danada || "Tus datos siguen aquí.",
    alerta: true,
    botones: [
      danada ? { texto: "Descargar otra vez", hacer: primeraVez, principal: true } : {
        texto: "Buscar versión corregida",
        principal: true,
        hacer: async () => {
          decir("Buscando…");
          try {
            const { estado } = await buscar();
            if (estado === "lista") {
              await poner({ intento: null });
              location.reload();
            } else decir("Todavía no hay otra versión.");
          } catch (error) {
            decir(error.message);
          }
        },
      },
      ...(antes && antes.formato >= de.formato
        ? [{ texto: `Volver a la ${antes.version}`, hacer: () => volver().then(() => location.reload(), (error) => decir(error.message)) }]
        : []),
      { texto: "Reintentar", hacer: () => poner({ intento: null }).catch(() => {}).then(() => location.reload()) },
      conArchivo,
    ],
  });
}

async function arrancar() {
  if (!("indexedDB" in window) || !window.crypto?.subtle || typeof DecompressionStream === "undefined") {
    pantalla({ titulo: "Navegador no compatible", texto: "Abre este archivo en Microsoft Edge.", alerta: true });
    return;
  }
  let g;
  try {
    g = await leer("actual", "anterior", "nuevo", "intento", "claves");
  } catch (error) {
    pantalla({
      titulo: "El navegador no contestó",
      texto: error instanceof ErrorTiempo ? "Cierra Edge por completo y abre otra vez." : `No se pudo leer lo guardado (${error?.message}).`,
      alerta: true,
      botones: [{ texto: "Reintentar", hacer: () => location.reload(), principal: true }, { texto: "Descargar otra vez", hacer: primeraVez }],
    });
    return;
  }
  if (g.nuevo && g.nuevo.sha256 !== g.actual?.sha256) {
    const estrenar = () => poner({ actual: g.nuevo, anterior: g.actual, nuevo: null, intento: null });
    if (g.actual && !g.claves?.[ficha(g.nuevo).cerradura.id]) {
      // Cambió el candado: se puede seguir con la de ahora hasta tener la frase nueva.
      await conFrase(g.nuevo, { recien: true, alAcertar: estrenar, ahoraNo: () => conFrase(g.actual) });
      return;
    }
    await estrenar();
    await conFrase(g.nuevo, { recien: Boolean(g.actual) });
    return;
  }
  if (!g.actual) await primeraVez();
  else if (g.intento?.sha256 === g.actual.sha256 && g.intento.veces >= INTENTOS) await noAbre(g.actual);
  else await conFrase(g.actual);
}

// Un archivo motor.almacen soltado en la página también sirve; soltar otra cosa no la reemplaza.
addEventListener("dragover", (e) => !globalThis.controlAlmacenLlave && e.preventDefault());
addEventListener("drop", (e) => {
  if (globalThis.controlAlmacenLlave) return;
  e.preventDefault();
  if (e.dataTransfer?.files?.[0]) usarArchivo(e.dataTransfer.files[0]);
});

arrancar().catch((error) => {
  console.error(error);
  pantalla({ titulo: "No abrió", texto: error.message, alerta: true, botones: [{ texto: "Reintentar", hacer: () => location.reload(), principal: true }, conArchivo] });
});
