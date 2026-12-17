// Ronda 41: lectores para la prueba del sistema de diseño (docs/16). Sin dependencias: corren en Node.

/**
 * Reglas de una hoja de estilos: `[{ selector, contexto: ["@media …"], declaraciones: [{ propiedad, valor, linea }], linea }]`.
 * Basta para la hoja de la herramienta (sin anidar reglas dentro de reglas).
 */
export function reglasCss(src) {
  const reglas = [];
  const pila = [];
  let actual = null;
  let buf = "";
  let linea = 1;
  let lineaBuf = 1;
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "*") {
      const fin = src.indexOf("*/", i + 2);
      linea += (src.slice(i, fin).match(/\n/g) ?? []).length;
      i = fin + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      buf += src.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === "{") {
      const cabeza = buf.trim();
      buf = "";
      if (cabeza.startsWith("@")) pila.push(cabeza.replace(/\s+/g, " "));
      else reglas.push((actual = { selector: cabeza.replace(/\s+/g, " "), contexto: [...pila], declaraciones: [], linea: lineaBuf }));
      i++;
      lineaBuf = linea;
      continue;
    }
    if (c === ";" || c === "}") {
      const texto = buf.trim();
      buf = "";
      const k = texto.indexOf(":");
      if (actual && k > 0) actual.declaraciones.push({ propiedad: texto.slice(0, k).trim(), valor: texto.slice(k + 1).trim().replace(/\s+/g, " "), linea: lineaBuf });
      if (c === "}") {
        if (actual) actual = null;
        else pila.pop();
      }
      i++;
      lineaBuf = linea;
      continue;
    }
    if (c === "\n") linea++;
    if (!buf.trim()) lineaBuf = linea;
    buf += c;
    i++;
  }
  return reglas;
}

const ANTES_DE_REGEX = /^(?:return|typeof|case|do|else|in|of|new|delete|void|throw|instanceof|yield|await)$/;
const CIERRE = { "{": "}", "(": ")", "[": "]" };

/**
 * Recorre código JavaScript como un lector de tokens sencillo. Devuelve sus plantillas (también las anidadas:
 * `{ statics, campos, esHtml, desde, hasta, linea }`), los operadores de primer nivel (`?`, `:`, `&&`, `||`, `??`) y
 * los grupos de primer nivel (paréntesis…).
 */
export function analizarJs(src) {
  const plantillas = [];
  const operadores = [];
  const grupos = [];
  const n = src.length;
  let i = 0;
  const lineaEn = (k) => src.slice(0, k).split("\n").length;
  const cadena = (q) => {
    for (i++; i < n && src[i] !== q; ) i += src[i] === "\\" ? 2 : 1;
    i++;
  };
  const regex = () => {
    let clase = false;
    for (i++; i < n; i++) {
      const c = src[i];
      if (c === "\\") i++;
      else if (c === "[") clase = true;
      else if (c === "]") clase = false;
      else if (c === "/" && !clase) break;
      else if (c === "\n") throw new Error(`Expresión regular sin cerrar en la línea ${lineaEn(i)}`);
    }
    for (i++; /[a-z]/i.test(src[i] ?? ""); ) i++;
  };
  const plantilla = (esHtml, desde) => {
    const inicio = i;
    const statics = [];
    const campos = [];
    let texto = "";
    for (i++; i < n; ) {
      const c = src[i];
      if (c === "\\") {
        texto += src.slice(i, i + 2);
        i += 2;
      } else if (c === "`") {
        i++;
        statics.push(texto);
        plantillas.push({ statics, campos, esHtml, desde, hasta: i, linea: lineaEn(inicio) });
        return;
      } else if (c === "$" && src[i + 1] === "{") {
        statics.push(texto);
        texto = "";
        i += 2;
        const k = i;
        codigo("}", 1);
        campos.push(src.slice(k, i).trim());
        i++;
      } else {
        texto += c;
        i++;
      }
    }
    throw new Error(`Plantilla sin cerrar en la línea ${lineaEn(inicio)}`);
  };
  function codigo(cierre, nivel) {
    let previo = "";
    while (i < n) {
      const c = src[i];
      if (c === cierre) return;
      if (c === "/" && src[i + 1] === "/") {
        while (i < n && src[i] !== "\n") i++;
      } else if (c === "/" && src[i + 1] === "*") {
        i = src.indexOf("*/", i + 2) + 2;
      } else if (c === '"' || c === "'") {
        cadena(c);
        previo = "x";
      } else if (c === "`") {
        const esHtml = /\bhtml\s*$/.test(src.slice(Math.max(0, i - 12), i));
        plantilla(esHtml, esHtml ? src.lastIndexOf("html", i) : i);
        previo = "x";
      } else if (CIERRE[c]) {
        const abre = i;
        i++;
        codigo(CIERRE[c], nivel + 1);
        if (nivel === 0) grupos.push({ abre, cierra: i });
        i++;
        previo = CIERRE[c];
      } else if (c === "/") {
        if (previo === "" || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(previo) || ANTES_DE_REGEX.test(previo)) {
          regex();
          previo = "x";
        } else {
          previo = "/";
          i++;
        }
      } else if (/\s/.test(c)) {
        i++;
      } else if (/[\w$]/.test(c)) {
        const k = i;
        while (i < n && /[\w$]/.test(src[i])) i++;
        previo = src.slice(k, i);
      } else {
        const dos = src.slice(i, i + 2);
        const operador = ["&&", "||", "??"].includes(dos) ? dos : c === "?" && !/^\.\D/.test(src.slice(i + 1, i + 3)) ? "?" : c === ":" ? ":" : null;
        if (nivel === 0 && operador) operadores.push({ tipo: operador, pos: i });
        previo = c;
        i += operador?.length ?? 1;
      }
    }
    if (cierre) throw new Error(`Falta «${cierre}» (archivo terminado)`);
  }
  codigo(undefined, 0);
  return { plantillas, operadores, grupos };
}

/** Plantillas html`…` de un archivo de JavaScript (también las anidadas). */
export const plantillasHtml = (src) => analizarJs(src).plantillas.filter((p) => p.esHtml);

// Etiquetas que se dibujan en bloque: junto a ellas el espacio no importa.
const EN_BLOQUE = new Set(
  "div p ul ol li section header footer table thead tbody tfoot tr td th h1 h2 h3 h4 h5 h6 form fieldset details summary aside nav main article figure figcaption br hr dl dt dd legend caption colgroup col svg path g circle rect line polyline polygon".split(" "),
);
const TEXTO = 1;
const ESPACIO = 2;
const NOMBRE = 3;
const COMENTARIO = 4;
const PROPIEDAD = 5;
const BARRA = 0;

/** Árbol de una plantilla como lo arma htm (mismo recorrido que htm/src/build.mjs), con el texto antes y después de recortar. */
export function arbolHtm(statics, campos) {
  let modo = TEXTO;
  let buf = "";
  let comilla = "";
  let actual = { tipo: "el", tag: "#raiz", hijos: [], padre: null };
  const guardar = (campo) => {
    if (modo === TEXTO) {
      if (campo !== undefined) actual.hijos.push({ tipo: "campo", src: campos[campo - 1] });
      else if (buf) {
        const recortado = buf.replace(/^\s*\n\s*|\s*\n\s*$/g, "");
        if (recortado)
          actual.hijos.push({ tipo: "texto", texto: recortado, sinEspacioAntes: /^\s*\n/.test(buf), sinEspacioDespues: /\n\s*$/.test(buf) });
      }
    } else if (modo === NOMBRE && (campo !== undefined || buf)) {
      actual.tag = campo !== undefined ? `\${${campos[campo - 1]}}` : buf;
      modo = ESPACIO;
    }
    buf = "";
  };
  statics.forEach((s, k) => {
    if (k) {
      if (modo === TEXTO) guardar();
      guardar(k);
      buf = "";
    }
    for (let j = 0; j < s.length; j++) {
      const c = s[j];
      if (modo === TEXTO) {
        if (c === "<") {
          guardar();
          actual = { tipo: "el", tag: "", hijos: [], padre: actual };
          modo = NOMBRE;
        } else buf += c;
      } else if (modo === COMENTARIO) {
        if (buf === "--" && c === ">") {
          modo = TEXTO;
          buf = "";
        } else buf = c + buf[0];
      } else if (comilla) {
        if (c === comilla) comilla = "";
        else buf += c;
      } else if (c === '"' || c === "'") comilla = c;
      else if (c === ">") {
        guardar();
        modo = TEXTO;
      } else if (modo === BARRA) {
        // hasta que cierre la etiqueta
      } else if (c === "=") {
        modo = PROPIEDAD;
        buf = "";
      } else if (c === "/" && (modo < PROPIEDAD || s[j + 1] === ">")) {
        guardar();
        if (modo === NOMBRE) actual = actual.padre;
        const cerrado = actual;
        actual = actual.padre;
        actual.hijos.push(cerrado);
        modo = BARRA;
      } else if (/\s/.test(c)) {
        guardar();
        modo = ESPACIO;
      } else buf += c;
      if (modo === NOMBRE && buf === "!--") {
        modo = COMENTARIO;
        actual = actual.padre;
      }
    }
  });
  return actual;
}

const conLetras = (texto, lado) => (lado === "inicio" ? /^\S/ : /\S$/).test(texto);
const textoFijo = (src) => /^(["'])(.*)\1$/s.exec(src)?.[2];

/** Quita los paréntesis que envuelven toda la expresión. */
function sinParentesis(expr) {
  let s = expr.trim();
  for (;;) {
    const grupo = s.startsWith("(") && analizarJs(s).grupos[0];
    if (!grupo || grupo.abre !== 0 || grupo.cierra !== s.length - 1) return s;
    s = s.slice(1, -1).trim();
  }
}

/** Lo que una expresión puede llegar a dibujar: las ramas de `a ? b : c`, de `a || b`, `a ?? b` y lo de `a && b`. */
export function ramas(expr) {
  const s = sinParentesis(expr);
  const { operadores } = analizarJs(s);
  const pregunta = operadores.find((o) => o.tipo === "?");
  if (pregunta) {
    let abiertas = 0;
    for (const o of operadores.filter((x) => x.pos > pregunta.pos)) {
      if (o.tipo === "?") abiertas++;
      else if (o.tipo === ":" && abiertas-- === 0) return [...ramas(s.slice(pregunta.pos + 1, o.pos)), ...ramas(s.slice(o.pos + 1))];
    }
  }
  const partir = (tipos) => {
    const cortes = operadores.filter((o) => tipos.includes(o.tipo));
    return cortes.map((o, k) => s.slice(k ? cortes[k - 1].pos + cortes[k - 1].tipo.length : 0, o.pos)).concat(s.slice(cortes.at(-1).pos + cortes.at(-1).tipo.length));
  };
  if (operadores.some((o) => o.tipo === "||" || o.tipo === "??")) return partir(["||", "??"]).flatMap(ramas);
  if (operadores.some((o) => o.tipo === "&&")) return ramas(partir(["&&"]).at(-1));
  return [s];
}

/** ¿Lo que dibuja `expr` empieza (o termina) con letras? Una variable o una llamada sí; null y un texto con espacio, no. */
function letrasDeExpresion(expr, lado) {
  const s = sinParentesis(expr);
  if (/^(null|undefined|false|true|""|''|``)$/.test(s)) return false;
  const fijo = textoFijo(s);
  if (fijo !== undefined) return conLetras(fijo, lado);
  const propia = analizarJs(s).plantillas.find((p) => p.desde === 0 && p.hasta === s.length);
  if (!propia) return true;
  if (propia.esHtml) return letrasAlLado({ tipo: "el", tag: "#raiz", hijos: arbolHtm(propia.statics, propia.campos).hijos }, lado);
  const pedazo = lado === "inicio" ? propia.statics[0] : propia.statics.at(-1);
  if (pedazo) return conLetras(pedazo, lado);
  const campo = lado === "inicio" ? propia.campos[0] : propia.campos.at(-1);
  return campo !== undefined && letrasAlLado({ tipo: "campo", src: campo }, lado);
}

/** ¿`nodo` dibuja letras justo en su `lado` ("inicio" o "fin")? */
function letrasAlLado(nodo, lado) {
  if (!nodo) return false;
  if (nodo.tipo === "texto") return conLetras(nodo.texto, lado);
  if (nodo.tipo === "campo") return ramas(nodo.src).some((rama) => letrasDeExpresion(rama, lado));
  if (EN_BLOQUE.has(nodo.tag)) return false;
  if (!nodo.hijos.length) return true;
  return letrasAlLado(lado === "inicio" ? nodo.hijos[0] : nodo.hijos.at(-1), lado);
}

/**
 * Lugares donde htm pega palabras: quita el espacio con salto de línea al principio o al final de un texto, así que
 * «…en turno.⏎<em>Es…</em>» se ve «turno.Es». Devuelve `["antes ⏎ después", …]`.
 */
export function palabrasPegadas(plantilla) {
  const hallazgos = [];
  const corto = (nodo) =>
    nodo.tipo === "texto" ? `«${nodo.texto.replace(/\s+/g, " ").slice(-40)}»` : nodo.tipo === "campo" ? `\${${nodo.src.slice(0, 40)}}` : `<${nodo.tag}>`;
  const revisar = (nodo) => {
    nodo.hijos.forEach((h, k, hijos) => {
      if (h.tipo === "texto" && h.sinEspacioDespues && conLetras(h.texto, "fin") && letrasAlLado(hijos[k + 1], "inicio"))
        hallazgos.push(`${corto(h)} ⏎ ${corto(hijos[k + 1])}`);
      if (h.tipo === "texto" && h.sinEspacioAntes && conLetras(h.texto, "inicio") && letrasAlLado(hijos[k - 1], "fin"))
        hallazgos.push(`${corto(hijos[k - 1])} ⏎ «${h.texto.replace(/\s+/g, " ").slice(0, 40)}»`);
      if (h.tipo === "el") revisar(h);
    });
  };
  revisar(arbolHtm(plantilla.statics, plantilla.campos));
  return hallazgos;
}
