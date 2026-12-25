# Anaquel — sistema de diseño de Control de Almacén

> **Descartado por el usuario (2026-12-25).** Lo sustituye Raora: [`docs/17-rediseno-raora.md`](../17-rediseno-raora.md). Este documento
> describe el código que todavía está en `src/anaquel/`.

**Anaquel** porque cada pieza tiene su lugar y se encuentra siempre en el mismo. Este documento nació como la propuesta
de la Fase 2 (Ronda 44) y ahora describe lo construido en las Fases 3 y 4 (§9 y §10). Las citas que lo respaldan están en `fuentes.md` (ids M…, A…, W…); lo que no tiene cita se marca
**supuesto** o **criterio** (decisión propia donde las guías no dicen nada o chocan). El estado de cada fase está en
`ESTADO.md`; lo que no cumplía, en `auditoria.md`.

## 1. Decisiones del usuario que mandan

| Pregunta | Respuesta (2026-12-20) | Consecuencia |
|---|---|---|
| ¿Teléfono y tableta? | Hoy solo PC, pero preparado para ellos | Todo funciona con puntero fino; con puntero táctil (`pointer: coarse`) las zonas suben a 48 px, las ventanas se vuelven hoja inferior y el menú, cajón |
| ¿PC táctil? | No | El tamaño de referencia es el de mouse (§3.4) |
| Versión de Edge | 159 | `linear()`, `@starting-style`, `@property`, View Transitions, `inert` y `interpolate-size` funcionan sin plan B en la PC |
| Nombre | A mi criterio | Anaquel |
| Rediseño | Libertad para rediseñar lo que haga falta; el usuario revisa al final | La pantalla piloto se rehace completa, no solo se retoca |

## 2. Las tres capas

| Capa | Qué tiene | Archivo | Cambia entre temas |
|---|---|---|---|
| **Base** | Espacio, esquinas, letra, elevación, capa de estado, foco, zonas, movimiento | `src/anaquel/base.css` | No: igual en DLTA, GSM, claro y oscuro |
| **Carácter** | Colores (claro, oscuro, DLTA, GSM, FX), letra de títulos | `src/anaquel/caracter.css` | Sí: es lo único que cambia |
| **Piezas** | Botón, campo, lista, menú, hoja inferior, diálogo, aviso, navegación, búsqueda, progreso, carga, estado vacío, segmentos, tabla, encabezado de página y barra de filtros | `src/anaquel/piezas.css` + `src/ui/componentes.js` / `src/ui/piezas.js` | No: solo usan tokens |

Las pantallas (`src/estilos.css` y, las ya rediseñadas, `src/pantallas/<pantalla>.css`) solo combinan piezas y
tokens. **Si una pantalla necesita algo que no existe, se agrega al sistema, no a la pantalla.** El build pega las
hojas en ese orden (`scripts/hojas.mjs`: base, carácter, piezas, `estilos.css`, pantallas), y la prueba
`tests/sistemaDiseno.test.js` las revisa juntas: las piezas y las pantallas rediseñadas solo con tokens, y una pieza
no se vuelve a escribir en `estilos.css` con el mismo selector (ganaría sin que nadie lo note).

**Página de muestra:** `npm run build` también genera `dist/Anaquel.html` (`src/muestra/`): cada pieza con sus
estados, el tema claro u oscuro, los dos inventarios, sin animaciones y el contraste de los pares de color calculado
en vivo. Es la referencia para revisar una pieza sin abrir la herramienta.

Los tokens viejos de la Ronda 41 (`--radio-control`, `--sombra`, `--dur-corta`…) se quedan como **alias** de los
nuevos: todas las pantallas reciben la base nueva de una vez, y cada una cambia a los nombres nuevos cuando se
rediseña (Fase 5).

## 3. Base

### 3.1 Espacio — escala de M3 (`md.sys.measurement`, comprobado, 2 fuentes)

`--esp-0` 0 · `--esp-25` 2 · `--esp-50` 4 · `--esp-75` 6 · `--esp-100` 8 · `--esp-125` 10 · `--esp-150` 12 ·
`--esp-175` 14 · `--esp-200` 16 · `--esp-250` 20 · `--esp-300` 24 · `--esp-400` 32 · `--esp-450` 36 · `--esp-500` 40 ·
`--esp-600` 48 · `--esp-700` 56 · `--esp-800` 64 · `--esp-900` 72 (px). Los números de los nombres son los de M3
(`space100` = 8). Las piezas y la pantalla piloto solo usan esta escala (M16: «Similar elements should have the same
spacing and sizing»).

### 3.2 Esquinas — escala de M3 (M10, comprobado, 3 fuentes)

`--esquina-0` 0 · `--esquina-xs` 4 · `--esquina-s` 8 · `--esquina-m` 12 · `--esquina-l` 16 · `--esquina-l2` 20 ·
`--esquina-xl` 28 · `--esquina-xl2` 32 · `--esquina-xxl` 48 · `--esquina-completa` 9999px.

| Pieza | Esquina | Fuente |
|---|---|---|
| Botón | `s` 8 → al presionar `xs` 4 | Criterio: M3 usa 12 → 8 (botón cuadrado S); se baja un paso porque las tablas y las tarjetas de datos son densas (M28) |
| Campo | `xs` 4 | M3: campo de texto baseline 4 dp (comprobado) |
| Menú y lista desplegable | `m` 12 | Criterio entre el menú baseline (4) y el Expressive (16) |
| Tarjeta | `m` 12 | M3 tarjeta = medium (supuesto: no se citó la página de tarjetas) |
| Diálogo y hoja inferior | `xl` 28 (la hoja, solo arriba) | M3 (comprobado) |
| Aviso | `s` 8 | Criterio: M3 snackbar = 4; se deja en 8 porque lleva ícono y acciones |
| Pastillas y segmentos | `completa` | M3: «Full - fully rounded corners» |

### 3.3 Letra — roles de M3 con Segoe UI

Tamaño / interlineado en px y peso (comprobado, 2 fuentes; los *enfatizados* = mismo tamaño, un peso más):

| Token | Rol M3 | Valor | Para qué |
|---|---|---|---|
| `--tipo-titulo-pagina` | headline-small enfatizado | 24 / 32 · 600 | `h1` de cada pantalla |
| `--tipo-titulo-seccion` | title-large | 22 / 28 · 600 | Títulos de tarjeta grandes y de ventana |
| `--tipo-titulo` | title-medium | 16 / 24 · 600 | Títulos de tarjeta, encabezados de grupo |
| `--tipo-cuerpo` | body-large | 16 / 24 · 400 | Lo que se escribe en un campo, textos de lectura |
| `--tipo-dato` | body-medium | 14 / 20 · 400 | Tablas, listas, detalles |
| `--tipo-etiqueta` | label-large | 14 / 20 · 600 | Botones, etiquetas de campos, pestañas |
| `--tipo-apoyo` | body-small / label-medium | 12 / 16 · 400 | Ayuda bajo un campo, fechas, contadores |

- **Pesos:** M3 usa 400 / 500 / 700 con Roboto. Segoe UI a 500 casi no se distingue de 400 en Windows, así que el
  «un peso más» se escribe 600 (**criterio**; se revisa en la PC del usuario).
- **Mínimo 12 px** (**criterio**): M3 tiene label-small de 11, iOS pide 11 como mínimo y macOS 10 (A3); con
  monitores de almacén a distancia, 12.
- **Letra de títulos** (carácter): `"Segoe UI Variable Display"` cuando existe (Windows 11), si no `"Segoe UI"`. Solo
  letras instaladas: la página no puede descargar nada.
- Los tamaños en px y no en rem: hoy `1rem = 15px` y M3 dice `rem = sp/16`; con px no hay que convertir (criterio).

### 3.4 Zonas y alturas (criterio de `auditoria.md` §5.1)

| Token | Mouse (`pointer: fine`) | Táctil (`pointer: coarse`) | Fuente |
|---|---|---|---|
| `--zona-minima` | 32 px | 48 px | WCAG 2.5.8 pide 24 (AA); macOS 28 (A1); M3 sugiere 44 con puntero (M17), 48 con el dedo (M8) |
| `--alto-control` (botón, campo) | 40 px | 48 px (campo: 56) | M3 botón S = 40, campo = 56 (comprobado) |
| `--alto-control-chico` | 32 px | 48 px | M3 botón XS = 32 (comprobado) |
| `--alto-fila` (lista, menú, fila de tabla) | 40 px | 48 px | M3 lista de una línea = 56, menú = 48; en mouse se baja a 40 (criterio: densidad) |

**32 con mouse queda debajo de los 44 que M3 sugiere** («consider»). Se elige por densidad: es una PC con mouse y en
las tablas importa ver más partidas. Lo visible puede ser más chico que la zona (un ícono de 20 px dentro de un botón
de 32).

### 3.5 Elevación (M11, niveles comprobados; la forma de la sombra es **supuesto**)

`--elevacion-0` sin sombra · `-1` (1 dp: tarjetas, hoja inferior) · `-2` (3 dp: menús, listas desplegables) · `-3`
(6 dp: diálogos, avisos) · `-4` / `-5` (8 / 12 dp: solo al arrastrar). M3 separa sobre todo por tono
(M29), así que las sombras son suaves y el oscuro las refuerza.

### 3.6 Estados (comprobado, 3 fuentes)

Una **capa de estado** del color del contenido encima de cada pieza (M12): encima 8 %, foco 10 %, presionado 10 %,
arrastrado 16 %. Deshabilitado: contenido al 38 %, sin foco ni respuesta (M31). **Foco de teclado:** anillo de 3 px separado
2 px (M3, comprobado) del color principal, que cumple 3:1 sobre el fondo (prueba automática).

### 3.7 Movimiento

M3 tiene dos sistemas y los dos aplican (M20: las transiciones todavía usan curvas y duraciones):

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--mov-efecto-rapido` | 150 ms `cubic-bezier(0.31, 0.94, 0.34, 1)` | Color, opacidad, capa de estado | M3 efectos rápido → curva web |
| `--mov-efecto` | 200 ms `cubic-bezier(0.34, 0.8, 0.34, 1)` | Fundidos de contenido | M3 efectos normal |
| `--mov-efecto-lento` | 300 ms `cubic-bezier(0.34, 0.88, 0.34, 1)` | Fundidos grandes | M3 efectos lento |
| `--mov-espacial-rapido` | 350 ms `cubic-bezier(0.27, 1.06, 0.18, 1)` | Tamaño o forma de una pieza (esquina al presionar) | M3 *Standard* espacial rápido |
| `--mov-espacial` | 500 ms, misma curva | Lo que cubre parte de la pantalla (menú lateral) | M3 *Standard* espacial normal |
| `--mov-expresivo` | 500 ms `cubic-bezier(0.38, 1.21, 0.22, 1)` | Solo momentos clave: vale emitido, entrada registrada | M3 *Expressive* espacial normal |
| `--mov-entra` | 250 ms `cubic-bezier(0, 0, 0, 1)` | Lo que entra: ventana, hoja, aviso, menú | M25, *standard decelerate* |
| `--mov-sale` | 200 ms `cubic-bezier(0.3, 0, 1, 1)` | Lo que sale (más corto que entrar) | M6 + *standard accelerate* |
| `--mov-sale-rapido` | 100 ms, misma curva | Lo que sale muchas veces al día (menú, lista) | short2 + *standard accelerate* (criterio: combinar) |

Reglas:

1. **Esquema *Standard*** en todo; *Expressive* solo en los momentos clave (auditoría §5.2; M2, M21, A11).
2. **Lo frecuente solo con efectos** (150 ms, sin desplazamiento) y **nunca bloquea**: se puede seguir escribiendo o
   haciendo clic mientras algo se mueve (A6, M22).
3. **Nada aparece ni desaparece de golpe** (tu regla; M22, M23): lo que entra y sale lo hace con `--mov-entra` /
   `--mov-sale`, y lo de alrededor se recoloca en el mismo tiempo (alto con la rejilla `1fr ↔ 0fr`).
4. **Cambio de página:** la anterior se desvanece del todo antes de que entre la nueva (M3: «Fully fade out content
   before fading new content in», M27), con View Transitions solo en el área de trabajo; el menú y la cabecera no se mueven.
5. **Reducir movimiento** (Windows o el ajuste *Animaciones*): sin desplazamientos ni escalas, **sí** fundidos cortos
   (M24, A4); la carga late en lugar de girar (A7). Se logra con un solo token, `--mov-factor` (1 o 0), que multiplica
   cada desplazamiento.
6. Valores de resorte → curva: los de la tabla oficial de M3 para web, no curvas propias. M3 recomienda resortes «when
   possible»; en CSS no hay resortes que se puedan interrumpir sin perder la velocidad, así que van las curvas que M3
   publica para eso (M5).

## 4. Carácter

- **Colores:** los de hoy (DLTA azul, GSM morado, FX verde azulado; claro y oscuro). Ya pasan WCAG AA en los cuatro
  temas y la gente los reconoce: cambiarlos no arregla nada. Pasan de `estilos.css` a `caracter.css` sin cambiar
  valores.
- **Contraste comprobado automáticamente** en los cuatro temas: texto 4.5:1 (W1), orillas de campos, anillo de foco e
  indicador de progreso 3:1 (W2, M30).
- **Tema de la aplicación:** se queda la elección claro / oscuro / como Windows (`auditoria.md` C4). Apple pide no
  ofrecerla (A10), pero en el almacén la PC es compartida y cada almacenista guarda su gusto.

## 5. Piezas

Cada pieza con sus estados: reposo, encima, foco, presionado, deshabilitado y, donde aplica, seleccionado, error,
ocupado, vacío.

| Pieza | Qué cambia | Teclado y lector de pantalla | Movimiento |
|---|---|---|---|
| **Botón** (`Boton`, `.boton`) | Alturas de §3.4; capa de estado; esquina 8 → 4 al presionar; estado *ocupado* (`aria-busy`, carga dentro, mismo ancho) | Foco de 3 px | Capa con efectos rápido; esquina con espacial rápido |
| **Campo** (input, `Lista`, `Combo`, `CampoSugerido`) | 40 px (táctil 56); orilla de 3:1; foco = orilla de 2 px + anillo; error en rojo con texto, no solo color; casillas de 18 px con zona de 32 | `aria-invalid`, `aria-describedby` al error | Color con efectos rápido |
| **Lista** (`Lista`, `Combo`, filas) | Filas de 40 (táctil 48); capa de estado; seleccionada con fondo suave | APG listbox (ya está) | Aparece con `--mov-entra`, se va con `--mov-sale-rapido` |
| **Menú** (menú contextual) | Esquina 12, elevación 2, filas de 40 | APG menu (ya está) | Fundido rápido al abrir, 100 ms al cerrar |
| **Hoja inferior** | Nueva: en pantallas de menos de 600 px **toda ventana** sale desde abajo, ancho completo hasta 640, esquinas de arriba 28, respeta el área segura | Igual que el diálogo | Sube con `--mov-entra`, baja con `--mov-sale`, sin desvanecerse (M27) |
| **Diálogo** (`Ventana`) | **El foco ya no se escapa** (Tab y Mayús + Tab dan la vuelta adentro); el foco vuelve a quien la abrió; **sale animada** (ninguna ventana se quita de golpe); esquina 28 | APG dialog modal (W5) | Entra con `--mov-entra`, sale con `--mov-sale` |
| **Aviso** | Elevación 3; los de *Atención* ya no se cierran solos (T9) | `status` / `alert` (ya está) | Ya entra y sale animado; tiempos con tokens |
| **Navegación** | Abrir y cerrar el menú (Ctrl + B) se anima; menos de 600 px: sin riel, el menú se abre como cajón desde la cabecera | `aria-expanded` (ya está) | Ancho con espacial normal; nombres con efectos |
| **Búsqueda** (`Busqueda`) | Una sola pieza: lupa, campo, ✕ para borrar; Esc borra | `type="search"`, etiqueta | — |
| **Progreso** (`Progreso`) | Lineal: pista de 4, separación de 4, punto final de 4 (M3); avance continuo, nunca a saltos | `role="progressbar"` con valor (W8, M26) | El avance con efectos lento; indeterminado 1750 ms (M3) |
| **Carga** (`Cargando`) | Giro de 24 a 48 px; con reducir movimiento, late | `role="status"` y texto corto («Guardando», no «Cargando», A7) | Gira o late, nunca se congela |
| **Estado vacío** (`Vacio`) | Una línea que dice qué falta y un botón con qué hacer (A8) | Texto normal | Entra con efectos |
| **Segmentos** | Zona de §3.4; **las flechas cambian la opción** | APG radio group (W6) con foco itinerante | Capa con efectos rápido |
| **Tabla** (`Tabla`, Fase 4) | Filas de 40 (táctil 48), letra de datos, encabezado fijo; `adaptable` esconde columnas por el ancho de la tabla (`en: "ancha" / "amplia" / "angosta"`); `botonMenu` = botón ⋯ por fila; `vacia` acepta un estado vacío con acción | Tabla de verdad (`aria-label`); el botón ⋯ es APG menu button | Fila con efectos rápido al pasar el mouse |
| **Encabezado de página y barra de filtros** (Fase 4) | Título, una línea de apoyo y acciones; búsqueda que crece y listas a su lado (en teléfono, mitad y mitad); `pagina-llena` = solo se desplaza la tabla | — | — |
| **Campos en ventana** (Fase 4) | `ventana-campos` (rejilla que pasa a una columna) y `ventana-acciones` (al final, la principal a la derecha, separadas 8) | — | — |

## 6. Pantalla piloto: Inventario

**Por qué esa:** se usa a diario (el usuario la juzga con su trabajo real), pero solo lee: no emite folios ni cambia
cantidades, así que un error de interfaz no toca datos. Junta casi todas las piezas: búsqueda, filtros (segmentos),
tabla densa, pastillas, menú contextual, editar NP (diálogo), mover (diálogo), estado vacío y textos largos (las
descripciones). Y fue de las peores en zonas táctiles (`auditoria.md`, captura 03).

Qué se rehace:

- Cabecera de la pantalla con el título, el total y las acciones; búsqueda con la pieza `Busqueda`.
- Filtros como `Segmentos`, con flechas.
- Tabla con letra de datos (14 / 20), filas de 40, acciones por fila de 32 (táctil 48) y menú contextual.
- **Teléfono y tableta angosta (< 600 px):** la tabla se vuelve lista de dos líneas (descripción arriba; código,
  dimensión y contenedor abajo; existencia a la derecha).
- Vacío y «sin resultados» con `Vacio`.
- Textos de una línea.

## 7. Qué cambió en toda la herramienta en la Fase 3 (sin rediseñar cada pantalla)

Las piezas compartidas cambian para todas a la vez: base nueva (esquinas, sombras, foco de 3 px, tiempos), botones y
campos con capa de estado y alturas de §3.4, **ventanas con el foco atrapado y salida animada**, hoja inferior en
pantallas angostas, segmentos con flechas, menú lateral animado, cambio de página con fundido, carga que no se
congela y reducir movimiento con fundidos. El acomodo de cada pantalla (espacios, letra, textos largos) se rehace
una por una en la Fase 5.

## 8. Qué no se puede comprobar aquí

- **WebKit / iPhone:** no está instalado en el contenedor (y no se debe instalar). Lo de teléfono y tableta se prueba
  en Chromium con tamaño y puntero táctil emulados.
- **Segoe UI y Edge 159 en Windows**, **lectores de pantalla reales** (Narrador, NVDA) y **dispositivos de verdad**:
  los prueba el usuario en la Fase 4.
- La forma exacta de las sombras de M3 en web (solo se citaron los niveles en dp).
- Cómo se siente el movimiento a 60 Hz en la PC del almacén (aquí solo se miden duraciones y curvas).

## 9. Lo que se construyó en la Fase 3 (y por qué)

| Qué | Cómo quedó | Por qué |
|---|---|---|
| Salidas animadas | `dejarSalir(nodo)` (`src/ui/piezas.js`) deja una copia inerte (`aria-hidden`, `inert`, sin id) que se desvanece encima mientras Preact ya quitó el original. La usan ventanas, listas desplegables (`Desplegable`), el menú contextual y el cajón del menú | Nada desaparece de golpe (pedido del usuario, M23) sin cambiar cómo cada pantalla monta y desmonta sus piezas. Funciona porque Preact corre las limpiezas de los efectos antes de quitar el DOM |
| Cerrar más rápido que abrir | Entrar con `--mov-entra` (250 ms) o efectos rápido (150 ms); salir con `--mov-sale` (200 ms) o `--mov-sale-rapido` (100 ms) | M25 y el pedido del usuario |
| Cambio de página | View Transition de 100 ms (sale) + 150 ms (entra) solo del área de trabajo, con el nombre `view-transition-name` **solo mientras** `<html>` tiene `cambiando-pagina` | Un nombre fijo convertía `main` en un contexto de apilamiento y dejaba las ventanas fijas debajo de la cabecera. Se ignoran los rechazos de la transición (al cambiar el tamaño de la ventana el navegador la salta) |
| Menú lateral | El ancho (`--ancho-menu`, `@property`) se anima solo con la clase `menu-animado`, que pone el clic o Ctrl + B (estado de Preact) | Al cambiar el tamaño de la ventana, el menú no debe animarse: la página desbordaba durante la animación. Los íconos no se mueven al abrir o cerrar (mismo relleno) |
| Cajón (< 600 px) | Sin riel; botón «Menú» en la cabecera (`aria-expanded`), el cajón entra desde la izquierda; Esc, un clic fuera o un enlace lo cierran y el foco vuelve al botón | M3 (navegación en ventanas compactas) y APG disclosure. El Esc se escucha en `useLayoutEffect`: con `useEffect` un Esc rápido se perdía |
| Lista desplegable | El nombre accesible incluye lo elegido («Contenedor: #1 Inventariable») | WCAG 2.5.3: el nombre debe contener el texto visible |
| Botón con texto largo | Parte la línea (`text-wrap: balance`) en lugar de salirse | En teléfono, un botón largo desbordaba 111 px |
| Ventana (`Ventana`) | Registra Esc y Tab **antes de pintar** (`useLayoutEffect`) | Un Esc pulsado justo al aparecer la ventana se perdía (lo encontró la prueba del botón ⋯) |

## 10. La pantalla piloto (Fase 4): Inventario

Capturas antes y después: `capturas/ronda-44/inventario/antes/` y `…/despues/` (no se suben; se regeneran con el
script de la sesión). Lo que cambió y por qué:

| Antes | Ahora | Por qué |
|---|---|---|
| En cada fila *Editar* y *Mover* (48 × 23 px) y dos lápices de 24 px (descripción y NP), aunque no hubiera NP | Un solo botón ⋯ (`acciones`, tres puntos en vertical) de 32 px (48 con el dedo) que abre el **mismo menú** que el clic derecho: *Anotar/Cambiar el NP…*, *Editar dimensión y NP…*, *Editar la descripción…*, *Mover a otro contenedor…* | Zonas de 32 / 48 (§3.4); la fila se lee sin ruido; M3 usa el ícono «more_vert» para el menú de un elemento. Es un *menu button* del APG: `aria-haspopup`, `aria-expanded`, Enter o Espacio lo abren, Esc devuelve el foco y otro clic lo cierra. La fila ya no es otra parada del tabulador (antes eran cinco por fila) |
| *Mover* abría una tarjeta arriba de la página y la llevaba arriba | *Mover a otro contenedor* es una ventana | El foco no se pierde ni la página salta |
| Párrafo de tres líneas explicando Cantidad, Consumo e Ingreso | Una línea: «20 partidas · Cantidad al empezar el 20/12/2026 · Consumo e ingreso de hoy»; el detalle sigue en el título de cada columna | Textos cortos (convención del usuario) |
| «20 de 20» suelto junto a los filtros | El conteo va en esa línea, anunciado al filtrar (`role="status"`) | En teléfono ocupaba una línea sola |
| La página se desplazaba y la tabla tenía su propio desplazamiento (70 % del alto) | **Página que llena el área de trabajo** (`pagina-llena`): título y filtros siempre a la vista; solo se desplaza la tabla, con su encabezado fijo | Un solo desplazamiento; el encabezado de la tabla nunca se pierde |
| Columna *Nota* con ✎ y ✚ que solo se veían al pasar el mouse | La nota va debajo de la descripción, en letra de apoyo; lo agregado en la herramienta lleva la pastilla «Nueva» | Información que no depende del mouse (WCAG 1.3.1) |
| Filtros con textos largos («NP o dimensión que Excel volvió fecha (revisar)») | «Parecen fecha» con su detalle en la lista; «Con movimiento hoy», «En cero o negativas» | Textos cortos |
| 12 columnas en cualquier ancho (en tableta y teléfono había que desplazarse a lo ancho) | **Tabla adaptable**: ≥ 900 px todas; 600–899 sin Cantidad, Consumo e Ingreso (el Total sí); < 600 una **lista de dos líneas**: descripción arriba; código · dimensión · NP · contenedor abajo; a la derecha lo que hay y su unidad | M3: lista de dos líneas en ventanas compactas. Las columnas se esconden con una *container query* de la tabla, así que también funciona con el menú abierto o dentro de una ventana. Sigue siendo una tabla (los lectores de pantalla leen sus encabezados) |
| «Ninguna partida coincide con el filtro.» | Estado vacío con **Quitar filtros** | Apple: qué falta y qué hacer (A8) |
| Filas de 30 px y letra de 13 px | Filas de 40 (48 con el dedo), letra de datos 14 / 20 | §3.3 y §3.4 |

**Criterio:** la lista angosta mide 60 px por fila (12 + 20 + 16 + 12), no los 72 de la lista de dos líneas de M3,
porque usa la letra de datos (14 / 20) y de apoyo (12 / 16) en lugar de la de cuerpo (16 / 24 y 14 / 20): mantiene la
misma densidad que el resto de la herramienta.

Medido en Chromium (escritorio 1440 × 900 y × 700, tableta 820 × 1180, teléfono 390 × 844 y 320 × 640; claro y
oscuro): sin errores en la consola, sin peticiones de red, sin desplazamiento a lo ancho, **0 hallazgos de axe**
(WCAG 2.0 a 2.2, A y AA; antes había 2) y ningún control de menos de 24 px dentro de la página (antes, *Editar* y
*Mover* de 23 px de alto).
