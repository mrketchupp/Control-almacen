// Ronda 41 y Ronda 44: el sistema de diseño (Anaquel, docs/sistema-de-diseno/README.md) se cumple en todas las hojas de
// estilo (scripts/hojas.mjs) y en las plantillas de la interfaz. Si una prueba falla, usa el token que corresponde o, si de
// verdad hace falta uno nuevo, agrégalo en src/anaquel/ y en el README del sistema.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { HOJAS, HOJAS_MUESTRA, cssCompleto } from "../scripts/hojas.mjs";
import { palabrasPegadas, plantillasHtml, reglasCss } from "./ayudaDiseno.js";

const RAIZ = new URL("../", import.meta.url).pathname;
const CSS = cssCompleto(RAIZ);
const REGLAS = reglasCss(CSS);
// Las escalas de la capa base están completas aunque alguna medida no se use todavía.
const DE_LA_BASE = new Set(reglasCss(readFileSync(join(RAIZ, "src/anaquel/base.css"), "utf8")).flatMap((r) => r.declaraciones.map((d) => d.propiedad)).filter((p) => p.startsWith("--")));
const DECLARACIONES = REGLAS.flatMap((r) => r.declaraciones.map((d) => ({ ...d, selector: r.selector, contexto: r.contexto })));

function archivosJs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivosJs(join(dir, e.name)) : /\.js$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}
const JS = archivosJs(join(RAIZ, "src")).map((ruta) => ({ ruta: ruta.slice(RAIZ.length), src: readFileSync(ruta, "utf8") }));
const TODO_JS = JS.map((a) => a.src).join("\n") + readFileSync(join(RAIZ, "src/index.html"), "utf8");

const donde = (d) => `${d.linea}: ${d.selector} { ${d.propiedad}: ${d.valor} }`;
const enImpresion = (d) => d.contexto.some((c) => /\bprint\b/.test(c));

// Puntos de quiebre: los principales y los de componentes que ya existen (docs/16 §Puntos de quiebre).
const PUNTOS_DE_QUIEBRE = new Set([
  "max-width: 599px", // M3: compacto (teléfono)
  "min-width: 600px",
  "max-width: 839px", // M3: medio (tableta vertical)
  "min-width: 840px",
  "max-width: 1279px", // menú de íconos
  "max-width: 899px", // de dos columnas a una
  "min-width: 900px",
  "max-width: 699px", // teléfono acostado / ventana angosta
  "max-width: 480px", // teléfono
  "max-width: 1199px",
  "max-width: 1100px",
  "max-width: 860px",
  "max-width: 760px",
  "max-width: 640px",
  "max-width: 560px",
  "max-width: 520px",
  "max-width: 360px",
  "min-width: 1600px",
  "min-width: 1700px",
  "max-height: 680px", // menú compacto
  "max-height: 560px",
  "min-height: 700px",
]);

test("cada var(--…) del CSS está definida y cada variable definida se usa", () => {
  const definidas = new Set(DECLARACIONES.filter((d) => d.propiedad.startsWith("--")).map((d) => d.propiedad));
  // Las que pone o lee la interfaz (style=${{ "--alto-material": … }}, getPropertyValue("--reserva-abajo")).
  const desdeJs = new Set(TODO_JS.match(/(?<=["'`(])--[a-z][\w-]*/g));
  const usadas = new Set([...CSS.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
  const faltan = [...usadas].filter((v) => !definidas.has(v) && !desdeJs.has(v));
  assert.deepEqual(faltan, [], "variables usadas que nadie define");
  const sobran = [...definidas].filter((v) => !usadas.has(v) && !desdeJs.has(v) && !DE_LA_BASE.has(v));
  assert.deepEqual(sobran, [], "variables definidas que nadie usa");
});

test("los colores van en variables (salvo sombras neutras y la impresión)", () => {
  const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:white|black|red|blue|green|gray|grey|silver|yellow|orange|purple|navy|teal|maroon)\b/i;
  const SOMBRA_NEUTRA = /^rgba\((?:0, 0, 0|16, 24, 40|255, 255, 255), [\d.]+\)$/;
  const sueltos = DECLARACIONES.filter((d) => !d.propiedad.startsWith("--") && COLOR.test(d.valor) && !enImpresion(d)).filter((d) => {
    if (d.propiedad !== "box-shadow") return true;
    const colores = d.valor.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi) ?? [];
    return !colores.every((c) => SOMBRA_NEUTRA.test(c));
  });
  assert.deepEqual(sueltos.map(donde), []);
});

test("el tamaño de letra sale de la escala --letra-1 … --letra-14", () => {
  const escala = new Set(DECLARACIONES.filter((d) => /^--letra-\d+$/.test(d.propiedad)).map((d) => d.propiedad));
  assert.equal(escala.size, 14);
  // Excepciones: la base (1rem = 15 px), el logo y los dibujos de ayuda (.ilus), que tienen su propia medida en px.
  const excepcion = (d) => d.selector === "html, body" || d.selector === ".logo" || d.selector.startsWith(".ilus");
  const fuera = DECLARACIONES.filter((d) => {
    if (excepcion(d)) return false;
    if (d.propiedad === "font-size") {
      const token = /^var\((--letra-\d+)\)$/.exec(d.valor);
      return token ? !escala.has(token[1]) : !/^(?:[\d.]+em|0|inherit)$/.test(d.valor);
    }
    if (d.propiedad === "font") return d.valor !== "inherit" && !/\bvar\(--letra-\d+\)/.test(d.valor) && !/^var\(--tipo-[\w-]+\)$/.test(d.valor);
    return false;
  });
  assert.deepEqual(fuera.map(donde), []);
});

test("los pesos de letra son 400, 500, 600, 700 u 800", () => {
  const fuera = DECLARACIONES.filter((d) => d.propiedad === "font-weight" && !/^(?:400|500|600|700|800|inherit)$/.test(d.valor));
  assert.deepEqual(fuera.map(donde), []);
});

test("las capas (z-index) de 10 en adelante usan --capa-*", () => {
  const fuera = DECLARACIONES.filter(
    (d) => d.propiedad === "z-index" && !/^-?\d$/.test(d.valor) && !/^(?:var\(--capa-[\w-]+\)|calc\(var\(--capa-[\w-]+\) [+-] \d+\))$/.test(d.valor),
  );
  assert.deepEqual(fuera.map(donde), []);
});

test("un radio, una sombra o una duración igual a un token se escribe con el token", () => {
  const tokens = new Map(
    DECLARACIONES.filter((d) => d.selector === ":root" && !d.contexto.length && /^--(?:esquina|elevacion|dur)/.test(d.propiedad) && !d.valor.startsWith("var(") && d.valor !== "none").map((d) => [d.valor, d.propiedad]),
  );
  const fuera = [];
  for (const d of DECLARACIONES.filter((x) => !x.propiedad.startsWith("--"))) {
    if (/radius$/.test(d.propiedad)) {
      for (const parte of d.valor.split(" ")) if (tokens.has(parte)) fuera.push(`${donde(d)} → var(${tokens.get(parte)})`);
    } else if (d.propiedad === "box-shadow" && tokens.has(d.valor)) fuera.push(`${donde(d)} → var(${tokens.get(d.valor)})`);
    else if (/^(?:transition|animation)/.test(d.propiedad)) {
      for (const parte of d.valor.match(/\b[\d.]+m?s\b/g) ?? []) if (tokens.has(parte)) fuera.push(`${donde(d)} → var(${tokens.get(parte)})`);
    }
  }
  assert.deepEqual(fuera, []);
});

// Las piezas de Anaquel y las pantallas ya rediseñadas no llevan medidas sueltas: espacio, esquina, sombra, letra y
// movimiento salen de los tokens (pedido del usuario: «todo con variables, sin valores sueltos»).
const SIN_SUELTOS = [...HOJAS_MUESTRA].filter((h) => h === "src/anaquel/piezas.css" || h.startsWith("src/pantallas/") || h.startsWith("src/muestra/"));

test("las piezas y las pantallas rediseñadas solo usan tokens", () => {
  const fuera = [];
  for (const hoja of SIN_SUELTOS) {
    for (const r of reglasCss(readFileSync(join(RAIZ, hoja), "utf8"))) {
      if (r.contexto.some((c) => c.startsWith("@keyframes"))) continue;
      for (const d of r.declaraciones) {
        if (d.propiedad.startsWith("--")) continue;
        const donde = `${hoja}:${d.linea}: ${r.selector} { ${d.propiedad}: ${d.valor} }`;
        const sinVar = d.valor.replace(/var\([^()]*(?:\([^()]*\))?[^()]*\)/g, "");
        if (/^(?:padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)/.test(d.propiedad) && /\b(?!0px)\d+(?:\.\d+)?px\b/.test(sinVar)) fuera.push(donde);
        else if (/radius$/.test(d.propiedad) && /\d/.test(sinVar.replace(/\b0\b|50%/g, ""))) fuera.push(donde);
        else if (d.propiedad === "box-shadow" && sinVar.trim() && !/^(?:none|inset 0 0 0 1px|0 0 0 1px|inset -?1px 0 0|inset 0 -?1px 0)$/.test(sinVar.trim())) fuera.push(donde);
        else if (/^(?:font|font-size|line-height)$/.test(d.propiedad) && !/^(?:var\(--tipo-[\w-]+\)|inherit|1)$/.test(d.valor)) fuera.push(donde);
        else if (/^(?:transition|animation)(?:-duration|-timing-function)?$/.test(d.propiedad) && /\d+m?s\b|cubic-bezier|ease/.test(sinVar)) fuera.push(donde);
      }
    }
  }
  assert.deepEqual(fuera, []);
});

// Una pieza se define una vez (src/anaquel/piezas.css). Las pantallas pueden ajustarla en su contexto
// (`.tarjeta .boton`), pero no volver a escribir la misma regla: la de la pantalla ganaría sin que nadie lo note
// (así le cayó `min-height: 100vh` del texto de arranque a la carga, que también se llamaba `.cargando`).
test("las pantallas no redefinen una pieza con el mismo selector", () => {
  const sencillo = (sel) => sel.split(",").map((x) => x.trim()).filter((x) => /^\.[\w-]+$/.test(x));
  const dePiezas = new Set(reglasCss(readFileSync(join(RAIZ, "src/anaquel/piezas.css"), "utf8"))
    .filter((r) => !r.contexto.length).flatMap((r) => sencillo(r.selector)));
  const repetidas = reglasCss(readFileSync(join(RAIZ, "src/estilos.css"), "utf8"))
    .filter((r) => !r.contexto.length)
    .flatMap((r) => sencillo(r.selector).filter((x) => dePiezas.has(x)).map((x) => `estilos.css: ${x}`));
  assert.deepEqual(repetidas, []);
});

test("el tema oscuro dice lo mismo en sus dos copias (elegido y como Windows)", () => {
  const bloques = (selector) => {
    const porElegir = REGLAS.filter((r) => r.selector === `:root[data-tema="oscuro"]${selector}` && !r.contexto.length);
    const comoWindows = REGLAS.filter((r) => r.selector === `:root:not([data-tema="claro"])${selector}` && r.contexto.some((c) => /prefers-color-scheme: dark/.test(c)));
    assert.equal(porElegir.length, 1, `una sola regla oscura elegida para «${selector || ":root"}»`);
    assert.equal(comoWindows.length, 1, `una sola regla oscura del sistema para «${selector || ":root"}»`);
    return [porElegir[0], comoWindows[0]].map((r) => r.declaraciones.map((d) => `${d.propiedad}: ${d.valor}`));
  };
  for (const selector of ["", " .ilus"]) {
    const [elegido, sistema] = bloques(selector);
    assert.deepEqual(sistema, elegido);
  }
});

test("los pares de color de los tokens se leen bien en los cuatro temas", () => {
  const variables = (selector, conContexto = (c) => !c.length) =>
    Object.fromEntries(
      REGLAS.filter((r) => r.selector === selector && conContexto(r.contexto)).flatMap((r) => r.declaraciones.filter((d) => d.propiedad.startsWith("--")).map((d) => [d.propiedad, d.valor])),
    );
  const claro = variables(":root");
  const oscuro = { ...claro, ...variables(':root[data-tema="oscuro"]') };
  const gsm = variables(':root[data-inventario="GSM"]');
  const temas = { "DLTA claro": claro, "DLTA oscuro": oscuro, "GSM claro": { ...claro, ...gsm }, "GSM oscuro": { ...oscuro, ...gsm } };
  const color = (valores, nombre) => {
    let v = valores[nombre];
    for (let m; (m = /^var\((--[\w-]+)\)$/.exec(v ?? "")); ) v = valores[m[1]];
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v ?? "");
    assert.ok(hex, `${nombre} = ${v}: se espera un color #rgb o #rrggbb`);
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  };
  const luminancia = (rgb) => {
    const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contraste = (a, b) => {
    const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  // Texto: 4.5:1 (WCAG 1.4.3). Orilla de los campos: 3:1 (WCAG 1.4.11).
  const TEXTO = [
    ["texto", "fondo"], ["texto", "superficie"], ["texto-suave", "superficie"], ["texto-suave", "fondo"],
    ["texto-suave", "superficie-2"], ["texto-suave", "neutro-suave"], ["texto-suave", "primario-suave"],
    ["primario", "superficie"], ["primario", "fondo"], ["primario", "primario-suave"],
    ["sobre-primario", "primario"], ["sobre-primario", "primario-hover"],
    ["dlta", "dlta-suave"], ["sobre-dlta", "dlta"], ["gsm", "gsm-suave"], ["sobre-gsm", "gsm"], ["fx", "superficie"], ["fx", "fx-suave"],
    ["ok", "superficie"], ["ok", "ok-suave"], ["sobre-intenso", "ok"], ["texto", "ok-suave"], ["texto-suave", "ok-suave"],
    ["alerta", "superficie"], ["alerta", "alerta-suave"], ["sobre-intenso", "alerta"], ["texto", "alerta-suave"], ["texto-suave", "alerta-suave"],
    ["error", "superficie"], ["error", "error-suave"], ["sobre-intenso", "error"], ["texto", "error-suave"], ["texto-suave", "error-suave"],
  ];
  // Orillas de campos, anillo de foco y lo que marca la selección: 3:1 (WCAG 1.4.11).
  const ORILLAS = [["borde-campo", "superficie"], ["borde-campo", "fondo"], ["borde-campo", "superficie-2"], ["foco", "fondo"], ["foco", "superficie"], ["foco", "superficie-2"], ["primario", "primario-suave"]];
  const bajos = [];
  for (const [tema, valores] of Object.entries(temas)) {
    for (const [pares, minimo] of [[TEXTO, 4.5], [ORILLAS, 3]]) {
      for (const [a, b] of pares) {
        const r = contraste(color(valores, `--${a}`), color(valores, `--${b}`));
        if (r < minimo) bajos.push(`${tema}: --${a} sobre --${b} = ${r.toFixed(2)}:1 (mínimo ${minimo})`);
      }
    }
  }
  assert.deepEqual(bajos, []);
});

test("los puntos de quiebre son los de docs/16", () => {
  const consultas = new Set(REGLAS.flatMap((r) => r.contexto).filter((c) => c.startsWith("@media")));
  const usados = new Set([...consultas].flatMap((c) => c.match(/(?:min|max)-(?:width|height): \d+px/g) ?? []));
  assert.deepEqual([...usados].filter((p) => !PUNTOS_DE_QUIEBRE.has(p)), []);
});

test("cada clase del CSS la usa la interfaz", () => {
  const palabras = new Set(TODO_JS.match(/[a-zA-Z_][\w-]*/g));
  // Clases armadas con una parte variable: `pastilla-${tono}`, `toast-${tipo}`…
  const prefijos = [...new Set([...TODO_JS.matchAll(/([a-zA-Z][\w-]*-)\$\{/g)].map((m) => m[1]))];
  const clases = new Set(REGLAS.flatMap((r) => [...r.selector.replace(/"[^"]*"|'[^']*'/g, "").matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1])));
  const sinUso = [...clases].filter((c) => !palabras.has(c) && !prefijos.some((p) => c.startsWith(p)));
  assert.deepEqual(sinUso, []);
});

test("las plantillas no pegan palabras al partir una línea junto a una etiqueta", () => {
  // htm quita el espacio con salto de línea al principio y al final de cada texto: «…en turno.⏎<em>Es…» se ve
  // «turno.Es». Parte la línea entre dos palabras, o pon ${" "} donde haga falta el espacio.
  const pegadas = JS.flatMap(({ ruta, src }) => plantillasHtml(src).flatMap((p) => palabrasPegadas(p).map((h) => `${ruta}:${p.linea}: ${h}`)));
  assert.deepEqual(pegadas, []);
});

test("el lector de plantillas encuentra todas las html`…`", () => {
  for (const { ruta, src } of JS) assert.equal(plantillasHtml(src).length, (src.match(/\bhtml`/g) ?? []).length, ruta);
  // Y reconoce el error que corrigió la Ronda 41 (y uno de cada tipo).
  const prueba = (src) => palabrasPegadas(plantillasHtml(src)[0]);
  assert.equal(prueba('html`<p>${a ? "Uno." : "Dos."}\n  Es la misma.</p>`').length, 1);
  assert.equal(prueba("html`<p>hoy (${f});\n  <strong>Consumo</strong></p>`").length, 1);
  assert.equal(prueba("html`<p>en <a>Vales</a>\n  (recibida)</p>`").length, 1);
  assert.equal(prueba('html`<p>${a ? "Uno." : "Dos."}${" "}\n  Es la misma.</p>`').length, 0);
  assert.equal(prueba("html`<p>partidas\n  ${x ? html` · <span>más</span>` : null}</p>`").length, 0);
  assert.equal(prueba("html`<ul>\n  <li>uno</li>\n  <li>dos</li>\n</ul>`").length, 0);
});
