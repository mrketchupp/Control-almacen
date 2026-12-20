# Sistema de diseño — Fases 0 y 1: lectura del proyecto y auditoría

Fecha: 2026-12-20. Estado: **Fase 1 entregada; la Fase 2 espera la aprobación del usuario.**
Nombre del sistema: pendiente (propuestas en `ESTADO.md`).

Una auditoría es como el conteo físico del almacén antes de reacomodar: primero se cuenta lo que hay y lo que falta, y
solo después se mueve algo. Aquí no se cambió nada de la herramienta.

Cada regla dice de dónde sale. **Comprobado** = la cita está en una página oficial que se descargó y se leyó (lista
en `fuentes.md`). **Supuesto** = criterio o deducción propia, todavía sin fuente que lo diga.

---

## Lectura rápida

1. **WCAG 2.2 AA automático: cumple.** axe-core 4.11.4 no encontró ninguna falla en 84 pantallas (14 secciones ×
   teléfono, tableta y escritorio × claro y oscuro). El contraste ya se revisa solo (`tests/sistemaDiseno.test.js`).
2. **Lo que falta es lo que pediste de más:** zonas de 44/48, resortes en lugar de tiempos fijos, entradas y salidas
   animadas, progreso continuo, espacios con tokens y piezas con todos sus estados.
3. **Tres fallas de teclado y lector que importan ya:** el foco se escapa de las ventanas (71 de 80 Tab salieron),
   los botones de opción no responden a las flechas y ninguna barra de progreso se anuncia.
4. **Un ángulo que cambia las prioridades:** `docs/02-requerimientos.md` dice «Solo PC (no celular ni tablet)».
   Teléfono, tableta, áreas seguras y 44/48 pesan mucho o poco según eso (ver §5.1 y las preguntas de `ESTADO.md`).

---

## 1. Fase 0 — qué hay

### Tecnología

| Qué | Valor |
|---|---|
| Interfaz | Preact 10 + `htm` (sin JSX), módulos ES. Dependencias: `preact`, `htm`, `big.js`, `fflate`; `esbuild` para compilar |
| Entrega | Un solo HTML (`dist/ControlAlmacen.html`, 1.24 MB) con CSP `default-src 'none'`: sin red, sin fuentes externas |
| Estilos | Un archivo, `src/estilos.css`, de **12,125 líneas**; tokens al principio (Ronda 41) |
| Piezas | `src/ui/componentes.js` (574 líneas): `Tarjeta`, `Aviso`, `Dato`, `Insignia`, `Boton`, `ElegirArchivo`, `Detalles`, `Tabla`, `Buscador`, `Bento`, `Tecla`, `Ventana`, `Segmentos`, `Combo`, `Pastilla`, `Lista`, `CampoSugerido`; además `menuContextual.js`, `iconos.js` (SVG propios), `ilustraciones.js`, avisos flotantes en `app.js` |
| Pruebas | `node --test` (584 pasan) y recorridos en Chromium (`tests/*.navegador.mjs`) |
| Navegador del almacén | Edge en Windows (PC sin instaladores) |

### Pantallas

- **Menú:** Inicio, Vales de salida (asistente de 3 pasos), Vales de entrada (4 pasos), Historial, Inventario, Conteo
  físico, Etiquetas (con editor de diseños a pantalla completa), Reporte diario, Conciliación AX, Pendientes.
- **Ajustes y más** (ventana sobre la página): Exportar y enviar, Áreas y personas, Ajustes, Respaldos, Ayuda.
- **Detalle y corrección:** Vale, Entrada. **Sin datos:** Bienvenida y Primera carga. **Arranque:** carga, rescate,
  «ya está abierta».
- 29 ventanas (`Ventana`) y 4 vistas a pantalla completa con su propio `role="dialog"`.

### Sistema actual (Ronda 41, `docs/16-sistema-de-diseno.md`)

Ya hay tokens de color (claro y oscuro, en dos copias), 14 tamaños de letra, 7 radios, 5 sombras, 9 capas y 2
duraciones, con una prueba que revisa contraste (36 pares × 4 temas), colores sueltos y palabras pegadas. **Es buena
base: el sistema nuevo la ordena en capas y completa lo que falta; no la tira.**

### Estilos repetidos (medidos en `src/estilos.css`)

| Qué | Cifra |
|---|---|
| Declaraciones de espacio (`padding`, `margin`, `gap`) | 1,131, con **30 medidas** distintas (de 1 a 80 px; impares 3, 5, 7, 9, 13) y **sin tokens** |
| Variantes de botón fuera de `Boton` | 22 clases `.boton-*` propias de una pantalla |
| Movimiento | 22 `@keyframes`, 26 animaciones y 22 transiciones con **18 tiempos** y **5 curvas** propias además de `ease` |
| Puntos de quiebre | 23 consultas distintas (8 «de componente») |
| Interlineados | 8 valores sueltos |
| Alturas fijas de controles | 26, 32, 34, 36, 38, 40, 44, 48, 50 px |
| Renderizado condicional | 651 `? html…` en la interfaz: cada uno aparece y desaparece sin transición |

---

## 2. Cómo se midió

- Código medido: commit `f3ca1ef` (Ronda 42). La Ronda 43 llegó después y solo cambia el selector de inventario.
- Chromium 158 (Playwright del contenedor) con datos sintéticos (`tests/ayuda.js`), nunca datos reales.
- 14 secciones × 3 tamaños (teléfono 390×844 táctil, tableta 820×1180 táctil, escritorio 1440×900) × claro y oscuro,
  más la Bienvenida: **87 capturas** (en `capturas/sistema-de-diseno/fase-1/`, fuera de git).
- axe-core 4.11.4 con las reglas de WCAG 2.0, 2.1 y 2.2 A/AA (instalado fuera del repositorio; no es dependencia).
- Medida de cada cosa que se puede tocar o enfocar (1,741 elementos) y sondas: 80 Tab dentro de una ventana, flechas
  en `Segmentos`, `Ctrl + B`, cerrar una ventana, «reducir movimiento», párrafos largos.

---

## 3. Hallazgos

**Importa:** *mucho* = bloquea a alguien con teclado o lector, o es un mínimo que pediste en el uso principal;
*medio* = se nota o cuesta mantener; *poco* = detalle.

### 3.1 Transversal

| # | Qué no cumple (dato medido) | Qué dice la guía | Importa | Cómo se arregla |
|---|---|---|---|---|
| T1 | **El foco se escapa de las ventanas.** Con *Ajustes y más* abierta, 71 de 80 Tab cayeron en la página de atrás. | APG, Dialog (Modal): «Tab: Moves focus to the next tabbable element inside the dialog. If focus is on the last tabbable element inside the dialog, moves focus to the first…» — comprobado | **Mucho** | `Ventana` con foco encerrado y el resto de la página `inert` (Edge 102, Safari 15.5 — comprobado). Una sola vez, en la pieza. |
| T2 | **Zonas táctiles chicas.** Teléfono: 41 % de los controles mide ≥ 44 px y 11 % ≥ 48 px. Escritorio: 7 % ≥ 44 px. Los más repetidos: «Editar» 23–31 px, lápiz de descripción 24 px, selector DLTA/GSM 25–28 px, «Sin respaldos» 25–28 px, cerrar ventana 32 px, segmentos 34 px, listas 34–38 px, campos 36–38 px, casillas 13 px. | Apple: iOS 44×44 pt por omisión, 28×28 mínimo; macOS 28×28 y 20×20 — comprobado. Material: «at least 48 x 48dp» con el dedo y «Consider making pointer targets minimums 44 x 44dp» con puntero — comprobado. WCAG 2.5.8 (AA) 24×24 CSS px y 2.5.5 (AAA) 44×44 — comprobado. **WCAG AA sí se cumple** (axe: 0 fallas de tamaño). | **Mucho** con pantalla táctil · **poco** con mouse | Criterio de §5.1: zona de 48 px con puntero táctil, 32 px mínimo con mouse; la zona puede ser más grande que lo que se ve. |
| T3 | **Lo que aparece y desaparece salta.** 28 de 29 ventanas se cierran sin animación (se quitan del DOM; solo *Llenar con Copilot* sale animada); el menú pasa de 236 a 64 px en un solo cuadro con `Ctrl + B`; la página nueva entra con un fundido pero la anterior desaparece de golpe; listas, pasos y tarjetas que aparecen no recolocan lo de alrededor. | Tu regla, y M3 la apoya: «Jump cuts should generally be avoided as a default setting since they can be disorienting» y «Avoid content shifting positions or instantly popping in as it loads» (aunque admite el corte en apps de productividad, §5.3). M3: «Transitions that exit, dismiss, or collapse an element use shorter durations» y «Don't slowly fade components on top of other content as they enter or exit» — comprobado. Apple no lo dice como regla (NO ENCONTRADO) y pide lo contrario en lo frecuente (ver §5.3). | **Mucho** (pedido) | Pieza `Presencia` que deja el elemento montado hasta que termina su salida; alto con la rejilla `1fr → 0fr` (ya usada en los avisos); `@starting-style` para entradas (Edge 117, Safari 17.5 — comprobado). |
| T4 | **Sin resortes.** El movimiento usa 2 tokens (0.15 s y 0.22 s), 18 tiempos sueltos y 5 curvas inventadas. | M3: el sistema de física «is replacing the previous system based on easing and duration»; en web, «Use springs when possible, otherwise use curves that mimic the springs for animations without interruptions or gestures» — comprobado. Apple: posición y velocidad continuas; si hay duda, rebote 0 — comprobado. | **Mucho** (pedido) | Tokens de resorte convertidos a `linear()` de CSS al compilar (Edge 113, Safari 17.2 — comprobado), sin dependencias; ver §5.2. |
| T5 | **Reducir movimiento lo apaga todo**, también los fundidos. Y el indicador *Ocupado* se queda **congelado** (medido: el giro se queda en −108° todos los cuadros), así que no se ve que siga trabajando. | Apple: «Replacing transitions in x-, y-, and z-axes with fades», «Tightening animation springs to reduce bounce effects» y «Keep progress indicators moving» — comprobado. M3: «Use subtle fades instead of intense sliding or scaling animations» — comprobado. WCAG: la opacidad no cuenta como «motion animation» — comprobado. | **Medio** | Con reducir movimiento: sin desplazamientos ni escalas, sí fundidos cortos; *Ocupado* late (opacidad) en lugar de girar. |
| T6 | **Botones de opción sin flechas.** `Segmentos` (`role="radiogroup"`) no cambia con → ni ←; cada opción es una parada de Tab. | APG, Radio Group: «Right Arrow and Down Arrow: move focus to the next radio button in the group, uncheck the previously focused button, and check the newly focused button» — comprobado | **Medio** | Teclado en la pieza `Segmentos` (una sola parada de Tab). |
| T7 | **Textos largos.** 25 párrafos de 25 palabras o más y 14 de 40 o más a la vista (máximo 77 en Conciliación, 65 en Conteo, 56 en Ajustes, 54 en Ayuda). | Tu regla y la convención de `CLAUDE.md` (Ronda 36). Apple, Writing: «If you can use fewer words, do so.» — comprobado. | **Medio** | Una línea y un botón; la explicación, en Ayuda. Se hace pantalla por pantalla (Fase 5). |
| T8 | **Áreas seguras incompletas.** `env(safe-area-inset-bottom)` está en 6 lugares, pero la meta `viewport` no trae `viewport-fit=cover`; los lados (muesca en horizontal) no se cuidan. | WebKit: `viewport-fit=cover` + `env(safe-area-inset-*)`; solo Safari iOS lo entiende; en pantallas rectangulares vale 0 — comprobado. Apple, Layout: «Respecting the safe area is essential» — comprobado. | **Poco** (solo iPhone) | `viewport-fit=cover` y márgenes con `max(espacio, env(...))` en la base. |
| T9 | **Avisos de alerta que se van solos** a los 6 s (se pausan con mouse o foco; los de error sí se quedan). | APG Alert: «avoid designing alerts that disappear automatically»; Apple: «Minimize use of time-boxed interface elements»; WCAG 2.2.1 lo permite si lo mismo se puede ver en otro lado — comprobado. | **Poco** | Solo «Listo» y «Aviso» se cierran solos; «Atención» se queda hasta cerrarla. |

### 3.2 Base (igual en todo)

| # | Qué no cumple | Qué dice la guía | Importa | Cómo se arregla |
|---|---|---|---|---|
| B1 | **Espacios sin tokens**: 1,131 declaraciones con 30 medidas. | M3: «Similar elements should have the same spacing and sizing» — comprobado. Escala de M3 (`md.sys.measurement`): 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72 — comprobado (`fuentes.md`). | **Medio** | Esa escala como tokens; se migra pantalla por pantalla. |
| B2 | **Esquinas propias** (4, 6, 8, 10, 12, 14, 999 px). | M3: escala de 10 pasos — 0, 4, 8, 12, 16, 20, 28, 32, 48 dp y completa — comprobado. Apple no da escala (NO ENCONTRADO). | **Poco** | Adoptar la escala de M3; 6, 10 y 14 px desaparecen. |
| B3 | **Letra sin roles**: 14 tamaños (10.5 a 28.5 px) con interlineado único de 1.45 y 8 sueltos. Lo más chico (10.5 y 11.25 px) queda bajo el mínimo de iOS. | Apple: iOS 17 pt por omisión y 11 mínimo; macOS 13 y 10 — comprobado. M3: escala por roles (display, headline, title, body, label) — 15 estilos con tamaño, interlineado y peso — comprobado (`fuentes.md`); el más chico, label-small, es de 11 px. | **Medio** | Escala por roles con su interlineado; letra mínima 12 px (supuesto, a decidir en Fase 2). |
| B4 | **Elevación** = 5 sombras con nombre de pieza y 10 propias; sin niveles. | M3: «Use elevation level tokens (0–5)» y «Stick to using a small amount of elevation levels» — comprobado. | **Poco** | Niveles 0–5 como tokens de la base. |
| B5 | **Estados** (mouse, foco, presionado, arrastrado) resueltos uno por uno con colores distintos en cada pieza. | M3: «The state layer is an overlay with a fixed opacity for each state and uses the same color as the content»; encima 8 %, foco 10 %, presionado 10 %, arrastrado 16 % — comprobado. | **Medio** | Una capa de estado común (`::after` con opacidad del token) en todas las piezas. |

### 3.3 Carácter (lo que cambia entre temas)

| # | Qué no cumple | Qué dice la guía | Importa | Cómo se arregla |
|---|---|---|---|---|
| C1 | Contraste: **cumple** (36 pares × 4 temas en la prueba; axe 0 fallas). 286 casos «por revisar» de axe son íconos y emojis (`nonBmp`) y elementos encimados. | WCAG 1.4.3 (4.5:1 y 3:1 grande) y 1.4.11 (3:1 componentes) — comprobado. | **Poco** | Mantener la prueba; revisar a mano los íconos (3:1). |
| C2 | Orilla del botón secundario a 1.3:1. | WCAG Understanding 1.4.11: si el control tiene texto, la orilla no es obligatoria — comprobado. | **Poco** | Sin cambio obligatorio; en Fase 2 se decide si el botón secundario lleva orilla de 3:1. |
| C3 | Base y carácter mezclados en el mismo bloque de tokens; el oscuro se copia a mano dos veces. | — (organización) | **Medio** | Tres archivos de tokens: base, carácter (claro/oscuro, inventario A/B) y piezas. |
| C4 | Tema elegido dentro de la herramienta (*Como Windows / Claro / Oscuro*). | Apple: «Avoid offering an app-specific appearance setting» — comprobado. | **Poco** | Mantenerlo (PC compartida por varios almacenistas) con *Como Windows* por omisión, como ya está. |

### 3.4 Piezas

| # | Pieza | Qué no cumple | Qué dice la guía | Importa | Cómo se arregla |
|---|---|---|---|---|---|
| P1 | Botón | 40 px (normal), 31 px (chico); 22 variantes sueltas; sin estado «trabajando». | M3 y Apple: tamaños por escala y zona de 48 / 44 — comprobado (§T2). | **Medio** | `Boton` con tamaños de la escala, estado `ocupado` y sin clases sueltas. |
| P2 | Campo | 36–38 px; casilla nativa de 13 px; sin estado de error junto al campo en algunas pantallas. | WCAG 3.3.1 identificar el error en texto — comprobado. | **Medio** | Alto de la escala; casilla e interruptor propios de 24 px con zona de 48. |
| P3 | Lista / menú | Listas desplegables y menú contextual ya cumplen el teclado del APG. | APG Listbox / Combobox / Menu — comprobado. | **Poco** | Solo tamaños y movimiento de la base. |
| P4 | Hoja inferior | No existe. En teléfono, *Ajustes y más* ocupa la pantalla con margen y **se sale 16 px por abajo** (medido: termina en 860 con alto 844); no se cierra deslizando. | Apple, Sheets: alturas mediana y grande, agarradera, cerrar deslizando — comprobado. | **Medio** si hay teléfono · **nada** si solo PC | `Ventana` como hoja inferior por debajo de 600 px de ancho. |
| P5 | Diálogo | Foco (T1). Además 6 `window.prompt` / `confirm` y 23 `confirmar()` nativos: no siguen el tema, no se animan. | APG Alert Dialog — comprobado. | **Medio** | Pieza `Confirmar` (alertdialog) que reemplaza los nativos. |
| P6 | Aviso | Bien: región viva persistente, pausa, salida animada. Pendiente T9 y el vocabulario `exito`/`advertencia` (docs/16 §6). | WAI-ARIA 1.2 status/alert — comprobado. | **Poco** | — |
| P7 | Navegación | En teléfono queda el riel de 64 px (16 % del ancho) y no hay barra inferior. | M3: «a bottom navigation bar in a compact layout can be swapped with a navigation rail in a medium layout» — comprobado. | **Medio** si hay teléfono · **nada** si solo PC | Barra inferior por debajo de 600 px. |
| P8 | Búsqueda | `Buscador` (input) y el buscador del paso 2 son dos piezas distintas; el primero no tiene ícono ni ✕. | M3 Search: 56 de alto, 360–720 de ancho, esquina completa — comprobado. | **Poco** | Una sola pieza `Busqueda`. |
| P9 | Progreso | **Ninguna barra tiene `role="progressbar"`** (0 en todo el código); las barras de avance y el medidor no se anuncian. | WAI-ARIA 1.2: actualizar `aria-valuenow` cada vez que avanza la barra; WCAG 4.1.3; M3: «Use the progress bar accessibility role» — comprobado. Apple: «Keep progress indicators moving», ritmo parejo — comprobado. | **Medio** | Pieza `Progreso` (lineal y circular) con `role`, valor y avance continuo. |
| P10 | Carga | *Ocupado* = velo + giro sin tiempo ni avance; arranque con pasos en texto; «Cargando Control de Almacén…». | M3: indicador de carga para esperas de 200 ms a 5 s — comprobado. Apple: «Avoid vague terms like loading» — comprobado. | **Poco** | Carga corta → indicador; larga → progreso con pasos. |
| P11 | Estado vacío | `Tabla` muestra «Sin partidas.» como texto suelto; 13 vacíos distintos sin pieza común. | Apple: «guide people on actions they can take, and give them a button or link» y `ContentUnavailableView` (ícono + título + descripción + acción) — comprobado. | **Medio** | Pieza `Vacio` con ícono, una línea y la acción. |
| P12 | Foco visible | Anillo visible en 174 de 175 elementos probados; falta en un campo de Historial. | WCAG 2.4.7 — comprobado. | **Poco** | Anillo común en la base. |

---

## 4. Lo que ya está bien (no se toca)

Contraste medido y probado; foco visible casi en todo; avisos con región viva, pausa y salida animada; errores que
no se cierran solos; `Lista`, `Combo`, `CampoSugerido` y menú contextual con el teclado del APG; «reducir
movimiento» y el ajuste propio *Animaciones*; colores por inventario sin repetir el oscuro; textos de una línea en los
asistentes de vales y entradas.

---

## 5. Donde las guías chocan — criterio propuesto

1. **Zona táctil.** Apple: 44 pt (iOS) y 28 pt (macOS) por omisión; Android 48 dp; WCAG 24 px (AA) y 44 px (AAA);
   M3, con puntero: «Consider making pointer targets minimums 44 x 44dp» (comprobado).
   **Criterio:** 48 px de CSS con puntero táctil (`pointer: coarse`), que cubre los tres — 48 dp ≈ 48 px es
   comprobado; que 44 pt de Apple ≈ 44 px de CSS en Safari es **supuesto** (ninguna fuente lo iguala). Con mouse,
   **32 px** mínimo y 40 px la acción principal: encima de macOS (28) y de WCAG AA (24), pero **debajo de los 44 que M3
   sugiere** («consider», no «must»). Lo que se ve puede ser más chico que la zona. *Si prefieres 44 también con
   mouse:* las filas de tabla pasan de 36 a 44 px (≈ 20 % menos partidas a la vista). Lo decides tú en la Fase 2.
2. **Rebote.** Pediste resortes de M3 Expressive, pero M3 dice: «Standard feels more functional with minimal bounce,
   and should be used for utilitarian products» y Expressive «particularly hero moments and key interactions»; en
   transiciones, «Common transitions should not use overt style effects like bouncy springs»; y su propia base de
   tokens y material-web usan *Standard* por omisión (comprobado). Apple: «When you're not sure, use a spring with
   bounce 0» y no pasar de ~0.4 (comprobado). Además, M3 no tiene versión web de sus piezas Expressive: solo publica
   los tokens. **Criterio:** esquema *Standard* para todo lo que se repite y *Expressive* solo en momentos clave
   (emitir un vale, registrar una entrada). Los dos son resortes del sistema físico de M3.
3. **Animar lo frecuente.** Tu regla: nada aparece de golpe. Apple: «generally avoid adding motion to UI interactions
   that occur frequently» y «don't make people wait for an animation to complete» (comprobado). M3 evita los cortes
   bruscos «as a default setting», pero «If pure efficiency is a top priority, like opening a menu in a productivity
   app, a jump cut may be preferred» (comprobado). **Criterio:** en lo que se repite muchas veces al día (agregar una
   partida, abrir un menú, cambiar de pestaña) solo resortes de *efectos* rápidos (150 ms en web), sin
   desplazamiento, y nunca bloquean el teclado: se puede seguir escribiendo mientras se mueve. Así se cumple tu regla
   sin el costo que temen Apple y M3.
4. **Cerrar más corto que abrir.** El sistema de resortes de M3 no lo dice (NO ENCONTRADO), pero M3 aclara que
   «M3 transitions use the legacy easing and duration system», y ese sistema sí: «Emphasized decelerate 400ms Enter
   the screen» / «Emphasized accelerate 200ms Exit the screen», y la versión *standard* 250 / 200 ms (comprobado).
   Apple no lo dice (NO ENCONTRADO). **Criterio:** lo que entra o sale (ventanas, hojas, avisos, páginas) usa ese par
   de curvas, con la versión *standard* (250 ms al abrir, 200 ms al cerrar) por ser una herramienta de trabajo; lo que
   cambia dentro de una pieza (tamaño, color, posición) usa resortes.
5. **Avisos que se cierran solos.** Ver T9: criterio intermedio entre APG/Apple (no) y WCAG 2.2.1 (sí, si se puede
   consultar en otro lado).
6. **Negritas.** Apple acepta 3:1 para cualquier texto en negrita; WCAG solo desde 14 pt (≈ 18.66 px). **Criterio:**
   WCAG, que es más estricto y ya se prueba.
7. **Animar a `height: auto`.** `interpolate-size` y `calc-size()` solo existen en Chromium (comprobado); en WebKit
   no. **Criterio:** la rejilla `1fr → 0fr`, que ya usa el proyecto y funciona en los dos (supuesto en WebKit hasta
   probarlo).

---

## 6. Lo que no pude probar

- **WebKit (Safari, iPhone):** no está instalado en el contenedor y la regla del entorno prohíbe `playwright install`.
  Para la Fase 3: instalarlo con tu permiso o probar en tu iPhone.
- **Dispositivos reales, Edge en Windows y Segoe UI:** las capturas salen de Chromium en Linux con otra letra; los
  anchos de texto cambian un poco.
- **Lectores de pantalla reales** (Narrador, NVDA, VoiceOver): solo reglas y árbol de accesibilidad.
- **Zoom al 200 %, alto contraste de Windows (`forced-colors`), textos larguísimos y errores:** van en la página de
  muestra de la Fase 3.
- **Material 3:** los números de resortes, letra, base y piezas ya están citados en `fuentes.md` (con lo que no se
  encontró y las contradicciones de M3 consigo mismo). No cargó su página de cómo se arma el color; no hizo falta,
  porque el contraste sale de WCAG.

---

## 7. Fuentes

Las citas, con su URL, están en `fuentes.md`. Los dibujos de las capturas: `capturas/sistema-de-diseno/fase-1/`
(fuera de git, se regeneran con los scripts descritos en `ESTADO.md`).
