// Página de muestra de Anaquel (Ronda 44, fase 3; docs/sistema-de-diseno/README.md): cada pieza con sus estados, en
// claro y oscuro, Inventario A y B, con y sin animaciones. Sirve para revisar el sistema sin abrir la herramienta: no
// guarda nada ni usa datos del almacén. Se compila aparte en dist/Anaquel.html (scripts/build.mjs).

import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Aviso, Boton, Busqueda, Cargando, CampoSugerido, Combo, Insignia, Lista, Pastilla, Progreso, Segmentos, Tabla, Tarjeta, Vacio, Ventana } from "../ui/componentes.js";
import { html } from "../ui/html.js";
import { Icono } from "../ui/iconos.js";
import { MenusContextuales, useMenuContextual } from "../ui/menuContextual.js";

const LARGO = "TORNILLO HEXAGONAL GALVANIZADO DE ALTA RESISTENCIA CON TUERCA Y RONDANA PARA BRIDA DE 6 PULGADAS SERIE 1500";

const MATERIALES = [
  { valor: "1", etiqueta: "Brida ciega 6\"", detalle: "Contenedor #1 · hay 4" },
  { valor: "2", etiqueta: "Empaque espiral 4\"", detalle: "Contenedor #2 · hay 12" },
  { valor: "3", etiqueta: LARGO, detalle: "Contenedor #5 · hay 120" },
  { valor: "4", etiqueta: "Guante de carnaza", detalle: "Sin existencia" },
];

// Pares de color que se comprueban (los mismos que la prueba automática, tests/sistemaDiseno.test.js).
const PARES = [
  ["--texto", "--fondo", 4.5, "Texto"],
  ["--texto", "--superficie", 4.5, "Texto en tarjeta"],
  ["--texto-suave", "--superficie", 4.5, "Texto suave"],
  ["--primario", "--superficie", 4.5, "Enlace y principal"],
  ["--sobre-primario", "--primario", 4.5, "Botón principal"],
  ["--primario", "--primario-suave", 3, "Elegido"],
  ["--error", "--superficie", 4.5, "Error"],
  ["--ok", "--superficie", 4.5, "Listo"],
  ["--borde-campo", "--superficie", 3, "Orilla de campo"],
  ["--foco", "--fondo", 3, "Anillo de foco"],
];

function rgb(valor) {
  const numeros = (valor.match(/[\d.]+/g) ?? []).map(Number);
  // color(srgb 0.1 0.2 0.3) viene de 0 a 1; rgb(…) de 0 a 255.
  return valor.startsWith("color(") ? numeros.slice(0, 3).map((n) => n * 255) : numeros.slice(0, 3);
}

function luminancia([r, g, b]) {
  const canal = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function colorDe(token) {
  const prueba = document.createElement("span");
  prueba.style.color = `var(${token})`;
  document.body.append(prueba);
  const valor = getComputedStyle(prueba).color;
  prueba.remove();
  return valor;
}

function Contrastes({ tema }) {
  const [filas, setFilas] = useState([]);
  useEffect(() => {
    setFilas(PARES.map(([frente, fondo, minimo, nombre]) => {
      const a = luminancia(rgb(colorDe(frente))), b = luminancia(rgb(colorDe(fondo)));
      const razon = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return { nombre, frente, fondo, minimo, razon };
    }));
  }, [tema]);
  return html`<table class="tabla muestra-contrastes">
    <thead><tr><th>Uso</th><th>Par</th><th class="numero">Contraste</th><th>Pide</th></tr></thead>
    <tbody>
      ${filas.map((f) => html`<tr key=${f.nombre}>
        <td>${f.minimo < 4.5
          ? html`<span class="muestra-par muestra-par-orilla" aria-hidden="true" style=${{ borderColor: `var(${f.frente})`, background: `var(${f.fondo})` }}></span>`
          : html`<span class="muestra-par" style=${{ color: `var(${f.frente})`, background: `var(${f.fondo})` }}>Aa</span>`}${" "}${f.nombre}</td>
        <td><code>${f.frente}</code> / <code>${f.fondo}</code></td>
        <td class="numero">${f.razon.toFixed(2)}:1</td>
        <td>${f.razon >= f.minimo ? html`<${Pastilla} tono="ok">${f.minimo}:1 ✓<//>` : html`<${Pastilla} tono="error">${f.minimo}:1 ✗<//>`}</td>
      </tr>`)}
    </tbody>
  </table>`;
}

function Seccion({ id, titulo, nota, children }) {
  return html`<section class="muestra-seccion" id=${id} aria-labelledby=${`t-${id}`}>
    <h2 id=${`t-${id}`}>${titulo}</h2>
    ${nota ? html`<p class="muestra-nota">${nota}</p>` : null}
    ${children}
  </section>`;
}

function Base() {
  const espacios = ["25", "50", "100", "150", "200", "300", "400", "600", "800"];
  const esquinas = ["xs", "s", "m", "l", "xl", "completa"];
  const tipos = [
    ["titulo-pagina", "Título de página"],
    ["titulo-seccion", "Título de sección"],
    ["titulo", "Título de tarjeta"],
    ["cuerpo", "Cuerpo: lo que se lee de corrido"],
    ["dato", "Dato: tablas y listas"],
    ["etiqueta", "Etiqueta: botones y campos"],
    ["apoyo", "Apoyo: notas y fechas"],
  ];
  return html`<${Seccion} id="base" titulo="Base" nota="Espacio, esquinas, letra y elevación: iguales en los dos inventarios y en claro u oscuro.">
    <div class="muestra-rejilla">
      <div>
        <h3>Espacio</h3>
        ${espacios.map((e) => html`<div class="muestra-espacio" key=${e}><span style=${{ width: `var(--esp-${e})` }}></span><code>--esp-${e}</code></div>`)}
      </div>
      <div>
        <h3>Esquinas</h3>
        <div class="muestra-esquinas">
          ${esquinas.map((e) => html`<span key=${e} style=${{ borderRadius: `var(--esquina-${e})` }}><code>${e}</code></span>`)}
        </div>
        <h3>Elevación</h3>
        <div class="muestra-esquinas">
          ${[0, 1, 2, 3, 4, 5].map((n) => html`<span key=${n} style=${{ boxShadow: `var(--elevacion-${n})` }}><code>${n}</code></span>`)}
        </div>
      </div>
    </div>
    <h3>Letra</h3>
    ${tipos.map(([t, texto]) => html`<p class="muestra-tipo" key=${t} style=${{ font: `var(--tipo-${t})` }}>${texto}${" "}<code>--tipo-${t}</code></p>`)}
  <//>`;
}

function Botones() {
  const [ocupado, setOcupado] = useState(false);
  const probar = () => {
    setOcupado(true);
    setTimeout(() => setOcupado(false), 2500);
  };
  return html`<${Seccion} id="boton" titulo="Botón" nota="Pasa el mouse, presiona (la esquina se cierra) y usa Tab para ver el foco.">
    ${["primario", "secundario", "texto", "peligro"].map((tipo) => html`<div class="muestra-fila" key=${tipo}>
      <${Boton} tipo=${tipo}>Guardar<//>
      <${Boton} tipo=${tipo} disabled>Deshabilitado<//>
      <${Boton} tipo=${tipo} tamano="chico">Chico<//>
      <${Boton} tipo=${tipo} tamano="grande">Grande<//>
    </div>`)}
    <div class="muestra-fila">
      <${Boton} tipo="primario" ocupado=${ocupado} onClick=${probar}>${ocupado ? "Guardando" : "Probar ocupado"}<//>
      <${Boton}><${Icono} nombre="descargar" />Con ícono<//>
      <button type="button" class="boton-icono" aria-label="Más opciones" title="Más opciones"><${Icono} nombre="mas" /></button>
    </div>
    <div class="muestra-fila muestra-angosta">
      <${Boton} tipo="primario">Emitir el vale de salida y mandarlo a imprimir con todas sus hojas<//>
    </div>
  <//>`;
}

function Campos() {
  const [texto, setTexto] = useState("");
  const [cantidad, setCantidad] = useState("12,5");
  const malo = cantidad && !/^\d+(\.\d+)?$/.test(cantidad);
  return html`<${Seccion} id="campo" titulo="Campo" nota="40 px con mouse y 56 con el dedo. El error se dice con texto, no solo en rojo.">
    <div class="muestra-rejilla">
      <label class="campo">
        <span>Quién recibe</span>
        <input value=${texto} placeholder="Nombre como firma" onInput=${(e) => setTexto(e.currentTarget.value)} aria-describedby="nota-recibe" />
        <span class="campo-nota" id="nota-recibe">Como aparece en el vale.</span>
      </label>
      <label class=${`campo ${malo ? "con-error" : ""}`}>
        <span>Cantidad</span>
        <input value=${cantidad} inputmode="decimal" aria-invalid=${malo ? "true" : undefined} aria-describedby="error-cantidad"
          onInput=${(e) => setCantidad(e.currentTarget.value)} />
        ${malo ? html`<span class="campo-mensaje-error" id="error-cantidad"><${Icono} nombre="error" tam=${16} />Solo números y un punto.</span>` : null}
      </label>
      <label class="campo">
        <span>Deshabilitado</span>
        <input value="E-0012" disabled />
      </label>
      <label class="campo">
        <span>Observaciones</span>
        <textarea rows="3" placeholder="Opcional"></textarea>
      </label>
    </div>
    <div class="muestra-fila">
      <label class="muestra-casilla"><input type="checkbox" checked />Imprimir dos copias</label>
      <label class="muestra-casilla"><input type="checkbox" />Con fotos</label>
      <label class="muestra-casilla"><input type="radio" name="muestra-radio" checked />Consumo interno</label>
      <label class="muestra-casilla"><input type="radio" name="muestra-radio" />Transferencia</label>
    </div>
  <//>`;
}

function Listas() {
  const [elegido, setElegido] = useState("2");
  const [escrito, setEscrito] = useState("");
  const [sugerido, setSugerido] = useState("");
  const [segmento, setSegmento] = useState("INV");
  const encontrados = MATERIALES.filter((m) => m.etiqueta.toLowerCase().includes(escrito.toLowerCase()));
  return html`<${Seccion} id="lista" titulo="Lista, combo y segmentos" nota="Flechas para moverse, Enter para elegir y Esc para cerrar. Prueba escribir algo que no existe.">
    <div class="muestra-rejilla">
      <label class="campo">
        <span>Lista</span>
        <${Lista} valor=${elegido} opciones=${MATERIALES} alCambiar=${setElegido} ariaLabel="Material" />
      </label>
      <label class="campo">
        <span>Lista vacía</span>
        <${Lista} valor="" opciones=${[]} alCambiar=${() => {}} ariaLabel="Sin opciones" placeholder="No hay áreas" />
      </label>
      <label class="campo">
        <span>Combo</span>
        <${Combo} valor=${escrito} alEscribir=${setEscrito} opciones=${encontrados} ariaLabel="Buscar material" placeholder="Escribe: brida, guante…"
          clave=${(o) => o.valor} render=${(o) => html`<span>${o.etiqueta}</span><span class="res-detalle">${o.detalle}</span>`}
          alElegir=${(o) => setEscrito(o.etiqueta)} />
      </label>
      <label class="campo">
        <span>Campo con sugerencias</span>
        <${CampoSugerido} valor=${sugerido} alCambiar=${setSugerido} sugerencias=${["ALMACENISTA UNO", "ALMACENISTA DOS", "SUPERVISOR"]} ariaLabel="Almacenista" />
      </label>
    </div>
    <div class="muestra-fila">
      <${Segmentos} etiqueta="Entran como" valor=${segmento} opciones=${{ CONS: "Consumible", INV: "Inventariable" }} alCambiar=${setSegmento} />
    </div>
  <//>`;
}

function Busquedas() {
  const [vacia, setVacia] = useState("");
  const [llena, setLlena] = useState("brida 6");
  return html`<${Seccion} id="busqueda" titulo="Búsqueda" nota="Esc borra lo escrito; si ya está vacía, Esc sigue su camino.">
    <div class="muestra-rejilla">
      <${Busqueda} valor=${vacia} alCambiar=${setVacia} etiqueta="Buscar en el inventario" placeholder="Código, descripción o clave" />
      <${Busqueda} valor=${llena} alCambiar=${setLlena} etiqueta="Buscar con texto" />
    </div>
  <//>`;
}

function MenuYTabla() {
  const menu = useMenuContextual();
  const filas = [
    { id: 1, codigo: "701", descripcion: "Brida ciega 6\"", hay: "4", um: "PZA" },
    { id: 2, codigo: "1204", descripcion: LARGO, hay: "120", um: "PZA" },
    { id: 3, codigo: "136", descripcion: "Diésel", hay: "—", um: "LT" },
  ];
  const columnas = [
    { clave: "codigo", titulo: "Código", en: "ancha" },
    { clave: "descripcion", titulo: "Descripción", en: "ancha" },
    { clave: "hay", titulo: "Hay", numero: true, en: "ancha" },
    { clave: "um", titulo: "U.M.", en: "ancha" },
    // Con menos de 600 px de ancho: una lista de dos líneas.
    { titulo: "Partida", en: "angosta", render: (f) => html`<span class="celda-titulo">${f.descripcion}</span><span class="celda-detalle">${f.codigo}</span>` },
    { titulo: "Hay", numero: true, en: "angosta", render: (f) => html`<strong class="celda-titulo">${f.hay}</strong><span class="celda-detalle">${f.um}</span>` },
  ];
  const opciones = (fila) => ({
    titulo: fila.descripcion,
    opciones: [
      { texto: "Editar", atajo: "E", accion: () => {} },
      { texto: "Mover a otro contenedor…", accion: () => {} },
      { texto: "Imprimir etiqueta", deshabilitado: true, accion: () => {} },
      { texto: "Quitar del inventario", peligro: true, separador: true, accion: () => {} },
    ],
  });
  return html`<${Seccion} id="menu" titulo="Tabla y menú" nota="El botón ⋯, el clic derecho o Mayús + F10 abren el menú de la fila. Con menos de 600 px la tabla se lee como lista.">
    <${Tabla} titulo="Partidas de muestra" adaptable botonMenu columnas=${columnas} filas=${filas} menuFila=${opciones} />
    <h3>Angosta (la misma tabla en 320 px)</h3>
    <div class="muestra-angosta">
      <${Tabla} titulo="Partidas de muestra, angosta" adaptable botonMenu columnas=${columnas} filas=${filas} menuFila=${opciones} />
    </div>
    <h3>Sin partidas</h3>
    <${Tabla} columnas=${columnas} filas=${[]} vacia="No hay partidas con ese filtro." />
    <div class="muestra-fila">
      <button type="button" class="boton boton-secundario" ...${menu(() => opciones(filas[0]))}>Este botón también tiene menú (clic derecho)</button>
    </div>
  <//>`;
}

function Dialogos() {
  const [abierta, setAbierta] = useState(null);
  return html`<${Seccion} id="dialogo" titulo="Diálogo y hoja inferior" nota="El foco no se sale (Tab da la vuelta), Esc cierra y el foco vuelve al botón. En menos de 600 px sale desde abajo.">
    <div class="muestra-fila">
      <${Boton} onClick=${() => setAbierta("corto")}>Abrir diálogo<//>
      <${Boton} onClick=${() => setAbierta("largo")}>Diálogo con mucho texto<//>
    </div>
    ${abierta === "corto"
      ? html`<${Ventana} titulo="¿Quitar la partida?" alCerrar=${() => setAbierta(null)}>
          <p>Se quita del vale. Puedes deshacerlo.</p>
          <div class="muestra-acciones">
            <${Boton} onClick=${() => setAbierta(null)}>Cancelar<//>
            <${Boton} tipo="peligro" onClick=${() => setAbierta(null)}>Quitar<//>
          </div>
        <//>`
      : null}
    ${abierta === "largo"
      ? html`<${Ventana} titulo=${`Revisar: ${LARGO}`} alCerrar=${() => setAbierta(null)}>
          ${Array.from({ length: 14 }, (_, i) => html`<p key=${i}>Partida ${i + 1}: ${LARGO}. La lista se desplaza dentro de la ventana; la cabeza con el título y el botón de cerrar se quedan.</p>`)}
          <label class="campo">
            <span>Motivo</span>
            <input placeholder="Escribe el motivo" />
          </label>
          <div class="muestra-acciones">
            <${Boton} onClick=${() => setAbierta(null)}>Cancelar<//>
            <${Boton} tipo="primario" onClick=${() => setAbierta(null)}>Guardar<//>
          </div>
        <//>`
      : null}
  <//>`;
}

const TIPOS_AVISO = {
  exito: { titulo: "Listo", icono: "ok", texto: "Vale 1024 emitido." },
  info: { titulo: "Aviso", icono: "info", texto: "Hay 3 vales por subir a la base." },
  advertencia: { titulo: "Atención", icono: "alerta", texto: "La entrada tiene partidas sin O.C." },
  error: { titulo: "No se pudo", icono: "error", texto: `No se pudo guardar en la carpeta: ${LARGO}.` },
};

function Toast({ tipo, alCerrar }) {
  const t = TIPOS_AVISO[tipo];
  return html`<div class=${`toast toast-${tipo}`} role=${tipo === "error" ? "alert" : "status"}>
    <span class="toast-icono"><${Icono} nombre=${t.icono} tam=${22} /></span>
    <div class="toast-texto">
      <strong class="toast-titulo">${t.titulo}</strong>
      <span class="toast-cuerpo">${t.texto}</span>
    </div>
    <button type="button" class="toast-cerrar" aria-label="Cerrar aviso" title="Cerrar aviso" onClick=${alCerrar}><${Icono} nombre="cerrar" tam=${20} /></button>
  </div>`;
}

function Avisos() {
  const [vivos, setVivos] = useState([]);
  const siguiente = useRef(1);
  const quitar = (id) => {
    setVivos((antes) => antes.map((a) => (a.id === id ? { ...a, saliendo: true } : a)));
    setTimeout(() => setVivos((antes) => antes.filter((a) => a.id !== id)), 340);
  };
  const agregar = (tipo) => {
    const id = siguiente.current++;
    setVivos((antes) => [...antes.slice(-2), { id, tipo }]);
    if (tipo === "exito" || tipo === "info") setTimeout(() => quitar(id), 6000);
  };
  return html`<${Seccion} id="aviso" titulo="Avisos" nota="«Listo» y «Aviso» se van solos a los 6 s; «Atención» y «No se pudo» se quedan hasta cerrarlos.">
    <div class="muestra-avisos">
      ${Object.keys(TIPOS_AVISO).map((tipo) => html`<${Toast} key=${tipo} tipo=${tipo} alCerrar=${() => {}} />`)}
    </div>
    <div class="muestra-fila">
      ${Object.entries(TIPOS_AVISO).map(([tipo, t]) => html`<${Boton} key=${tipo} onClick=${() => agregar(tipo)}>${t.titulo}<//>`)}
    </div>
    <div class="avisos" aria-live="polite">
      ${vivos.map((a) => html`<div key=${a.id} class=${`toast-hueco ${a.saliendo ? "saliendo" : ""}`} aria-hidden=${a.saliendo ? "true" : undefined} inert=${a.saliendo || undefined}>
        <div class="toast-hueco-dentro"><${Toast} tipo=${a.tipo} alCerrar=${() => quitar(a.id)} /></div>
      </div>`)}
    </div>
    <h3>En la página</h3>
    <${Aviso} tipo="advertencia" titulo="Faltan datos">Escribe quién recibe.<//>
    <${Aviso} tipo="error" titulo="No se pudo leer el archivo">${LARGO}<//>
  <//>`;
}

function Navegacion() {
  const secciones = [["inicio", "Inicio"], ["salida", "Vales de salida"], ["entrada", "Vales de entrada"], ["inventario", "Inventario"], ["reporte", "Reporte diario"]];
  const menu = (iconos) => html`<nav class=${`menu-lateral ${iconos ? "nav-iconos" : ""}`} aria-label=${iconos ? "Muestra del riel" : "Muestra del menú completo"}>
    <div class="nav-cabeza">
      <button class="nav-alternar boton-icono" type="button" aria-label=${iconos ? "Expandir menú" : "Contraer menú"}><${Icono} nombre=${iconos ? "panelAbrir" : "panelCerrar"} /></button>
    </div>
    <div class="nav-principal">
      ${secciones.map(([icono, titulo], i) => html`<a key=${icono} href=${`#nav-${icono}`} class=${i === 3 ? "activo" : ""} title=${titulo} aria-current=${i === 3 ? "page" : null}
        onClick=${(e) => e.preventDefault()}>
        <${Icono} nombre=${icono} />
        <span class="nav-texto">${titulo}</span>
        ${i === 2 ? html`<span class="contador">3</span>` : null}
      </a>`)}
    </div>
  </nav>`;
  return html`<${Seccion} id="navegacion" titulo="Navegación" nota="Riel de íconos y menú completo (Ctrl + B en la herramienta). Los íconos quedan en el mismo lugar en los dos. En menos de 600 px el menú es un cajón.">
    <div class="muestra-menus">
      <div class="muestra-menu">${menu(true)}</div>
      <div class="muestra-menu muestra-menu-completo">${menu(false)}</div>
    </div>
  <//>`;
}

function Avances() {
  const [valor, setValor] = useState(35);
  return html`<${Seccion} id="progreso" titulo="Progreso, carga y vacío" nota="El progreso avanza continuo, nunca a saltos. Con «Sin animaciones», la carga late en lugar de girar.">
    <div class="muestra-progresos">
      <${Progreso} valor=${valor} etiqueta="Guardando el respaldo" />
      <${Progreso} valor=${100} etiqueta="Terminado" />
      <${Progreso} etiqueta="Leyendo el archivo" />
    </div>
    <div class="muestra-fila">
      <${Boton} onClick=${() => setValor((v) => (v >= 100 ? 0 : Math.min(100, v + 20)))}>Avanzar (${valor} %)<//>
      <${Cargando} tam="chica" />
      <${Cargando} />
      <${Cargando} tam="grande" texto="Guardando" />
    </div>
    <div class="muestra-rejilla">
      <${Vacio} icono="caja" accion=${html`<${Boton} tipo="primario">Nuevo vale<//>`}>Todavía no hay vales hoy.<//>
      <${Vacio} compacto>No hay partidas con ese filtro.<//>
    </div>
  <//>`;
}

function Tarjetas() {
  return html`<${Seccion} id="tarjeta" titulo="Tarjeta, pastilla e insignia">
    <div class="muestra-rejilla">
      <${Tarjeta} titulo="Vale 1024" acciones=${html`<${Boton} tamano="chico">Imprimir<//>`}>
        <p>Consumo interno · Mecánico · 3 partidas.</p>
        <div class="muestra-fila">
          <${Pastilla} tono="ok">Subido<//>
          <${Pastilla} tono="alerta">Por subir<//>
          <${Pastilla} tono="error">Sin existencia<//>
          <${Pastilla}>Contenedor #2<//>
          <span class="pastilla pastilla-fx">FX</span>
          <${Insignia} tono="neutro">12<//>
        </div>
      <//>
      <${Tarjeta} titulo=${LARGO}>
        <p>${LARGO} ${LARGO}</p>
      <//>
    </div>
  <//>`;
}

function Muestra() {
  const raiz = document.documentElement;
  const [tema, setTema] = useState("claro");
  const [inventario, setInventario] = useState("DLTA");
  const [animaciones, setAnimaciones] = useState("si");
  useEffect(() => {
    raiz.dataset.tema = tema;
    raiz.dataset.animaciones = animaciones;
    if (inventario === "GSM") raiz.dataset.inventario = "GSM";
    else delete raiz.dataset.inventario;
  }, [tema, inventario, animaciones]);
  const indice = [["base", "Base"], ["boton", "Botón"], ["campo", "Campo"], ["lista", "Listas"], ["busqueda", "Búsqueda"], ["menu", "Tabla y menú"],
    ["dialogo", "Diálogo"], ["aviso", "Avisos"], ["navegacion", "Navegación"], ["progreso", "Progreso"], ["tarjeta", "Tarjeta"], ["contraste", "Contraste"]];
  return html`<div class="muestra">
    <header class="muestra-cabeza">
      <div>
        <h1>Anaquel</h1>
        <p class="muestra-nota">El sistema de diseño de Control de Almacén: cada pieza con sus estados.</p>
      </div>
      <div class="muestra-controles">
        <${Segmentos} etiqueta="Tema" valor=${tema} opciones=${{ claro: "Claro", oscuro: "Oscuro" }} alCambiar=${setTema} />
        <${Segmentos} etiqueta="Inventario" valor=${inventario} opciones=${{ DLTA: "A", GSM: "B" }} alCambiar=${setInventario} />
        <${Segmentos} etiqueta="Movimiento" valor=${animaciones} opciones=${{ si: "Con animaciones", no: "Sin animaciones" }} alCambiar=${setAnimaciones} />
      </div>
      <nav class="muestra-indice" aria-label="Piezas">
        ${indice.map(([id, nombre]) => html`<a key=${id} href=${`#${id}`}>${nombre}</a>`)}
      </nav>
    </header>
    <main class="muestra-cuerpo">
      <${Base} />
      <${Botones} />
      <${Campos} />
      <${Listas} />
      <${Busquedas} />
      <${MenuYTabla} />
      <${Dialogos} />
      <${Avisos} />
      <${Navegacion} />
      <${Avances} />
      <${Tarjetas} />
      <${Seccion} id="contraste" titulo="Contraste" nota="Calculado en vivo con los colores del tema que elegiste (WCAG: 4.5:1 texto, 3:1 orillas y foco).">
        <${Contrastes} tema=${`${tema}-${inventario}`} />
      <//>
    </main>
  </div>`;
}

const SIN_SESION = { suscribir: () => () => {}, avisar: () => {} };
render(html`<${MenusContextuales} sesion=${SIN_SESION}><${Muestra} /><//>`, document.getElementById("app"));
