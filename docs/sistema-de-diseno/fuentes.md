# Fuentes de las reglas (citas comprobadas)

Cada cita se copió tal cual de la página descargada el 2026-12-20 y se comprobó por script que aparece palabra por
palabra. Si una regla del sistema no tiene cita aquí, es un **supuesto** y lo dice donde se usa.

- Material 3 (m3.material.io) se leyó renderizando la página en Chromium.
- Las páginas de la HIG de Apple se leyeron por su JSON (`developer.apple.com/tutorials/data/design/human-interface-guidelines/<página>.json`), que es el contenido de la página que se indica.
- El soporte en navegadores sale de MDN browser-compat-data 8.1.14.

## Material 3 y M3 Expressive (Google)

| Id | Cita | Página |
|---|---|---|
| M1 | «The physics system is replacing the previous system based on easing and duration.» | https://m3.material.io/styles/motion/overview/how-it-works |
| M2 | «Standard feels more functional with minimal bounce, and should be used for utilitarian products.» | idem |
| M3 | «Effects spring tokens are used to animate properties such as color and opacity animations, where there shouldn’t be any overshoot.» | idem |
| M4 | «Most motion should use the default speed, while smaller elements may use fast and larger elements may use slow.» | idem |
| M5 | «Use springs when possible, otherwise use curves that mimic the springs for animations without interruptions or gestures.» (fila *Web*) | https://m3.material.io/styles/motion/overview/specs |
| M6 | «Transitions that exit, dismiss, or collapse an element use shorter durations.» · «Exit transitions are faster because they require less attention than a person’s next task.» | https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration |
| M7 | «Don't slowly fade components on top of other content as they enter or exit.» | https://m3.material.io/styles/motion/transitions/applying-transitions |
| M8 | «For most platforms, consider making touch targets at least 48 x 48dp.» | https://m3.material.io/foundations/designing/structure |
| M9 | «For example, a bottom navigation bar in a compact layout can be swapped with a navigation rail in a medium layout.» | https://m3.material.io/foundations/layout/applying-layout/window-size-classes |
| M10 | Escala de esquinas: «None - 0dp», «Extra small - 4dp», «Small - 8dp», «Medium - 12dp», «Large - 16dp», «Large increased - 20dp», «Extra large - 28dp», «Extra large increased - 32dp», «Extra extra large - 48dp», «Full - fully rounded corners» | https://m3.material.io/styles/shape/corner-radius-scale |
| M11 | «Use elevation level tokens (0–5) instead.» · «Stick to using a small amount of elevation levels» | https://m3.material.io/styles/elevation/tokens · https://m3.material.io/styles/elevation/overview |
| M12 | «The state layer is an overlay with a fixed opacity for each state and uses the same color as the content.» | https://m3.material.io/foundations/interaction/states/state-layers |
| M13 | «The M3 type scale has 15 emphasized type styles.» | https://m3.material.io/styles/typography/type-scale-tokens |
| M14 | «loading indicators are a better alternative for short processes between 200ms and 5s.» | https://m3.material.io/components/loading-indicator/guidelines |
| M15 | «As more information about a process becomes available, a progress indicator should change from indeterminate to determinate.» | https://m3.material.io/components/progress-indicators/guidelines |
| M16 | «Similar elements should have the same spacing and sizing in a layout to show they’re related.» | https://m3.material.io/foundations/layout/understanding-layout/spacing |
| M17 | «Consider making pointer targets minimums 44 x 44dp.» | https://m3.material.io/foundations/designing/structure |
| M18 | «The size of state layers is 40dp while the interactive target size is 48dp.» | https://m3.material.io/foundations/interaction/states/state-layers |
| M19 | «Spatial spring tokens are used for animations that move something on screen, for example the x and y position, rotation, size, rounded corners. This spring overshoots the final value and bounces into place.» | https://m3.material.io/styles/motion/overview/how-it-works |
| M20 | «M3 transitions use the legacy easing and duration system.» | https://m3.material.io/styles/motion/transitions/applying-transitions |
| M21 | «Common transitions should not use overt style effects like bouncy springs» | idem |
| M22 | «Jump cuts should generally be avoided as a default setting since they can be disorienting.» · «If pure efficiency is a top priority, like opening a menu in a productivity app, a jump cut may be preferred.» | idem |
| M23 | «Avoid content shifting positions or instantly popping in as it loads.» | idem |
| M24 | Con *reducir movimiento*: «Use subtle fades instead of intense sliding or scaling animations» · «Disable decorative effects like parallax or shape morphing» | idem |
| M25 | Pares de curva y duración: «Emphasized decelerate 400ms Enter the screen» · «Emphasized accelerate 200ms Exit the screen» | https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration |
| M26 | «Use the progress bar accessibility role, and write an accessibility label that describes the purpose of the progress indicator.» | https://m3.material.io/components/progress-indicators/accessibility |
| M27 | «Fully fade out content before fading new content in.» · «Don't fade a bottom sheet as it enters and exits, it creates distracting cross faded frames» · «When tapping a navigation bar, rail or drawer, a quick fade is used to transition to a new destination.» | https://m3.material.io/styles/motion/transitions/applying-transitions |
| M28 | «Be careful not to apply large or full corners to information-dense components, such as cards» | https://m3.material.io/styles/shape/corner-radius-scale |
| M29 | «By default, Material 3's surfaces use tonal difference to indicate separation.» | https://m3.material.io/styles/elevation/applying-elevation |
| M30 | «The indicator itself must have 3:1 contrast with the background, but the container does not.» | https://m3.material.io/components/loading-indicator/accessibility |
| M31 | «Disabled components can’t be focused, dragged, or pressed, and they don’t change state when tapped or hovered over.» | https://m3.material.io/foundations/interaction/states/applying-states |

### Números de Material 3 para la Fase 2

Salen de tres fuentes descargadas el 2026-12-20: la página de la guía; la base de tokens con la que la guía dibuja sus
tablas (DSDB, publicada `2026-12-17_12-20-16`, en `https://m3.material.io/_dsm/data/dsdb-m3/…`); y los tokens de
código de Jetpack Compose (`androidx-main`, `tokens/*.kt`, «VERSION: 41.1.19») y de material-web (commit `86a9ab8`).
(2) o (3) = el número coincide en ese número de fuentes. En web, 1 dp = 1 px de CSS (material-web escribe
`$corner-extra-large: 28px;`); la letra, `rem = sp / 16` (lo dice la guía).

**Resortes** (rigidez / amortiguamiento; Compose `ExpressiveMotionTokens.kt` y `StandardMotionTokens.kt` + DSDB):

| Esquema | Espacial rápido | Espacial normal | Espacial lento | Efectos rápido · normal · lento |
|---|---|---|---|---|
| Expressive | 800 / 0.6 | 380 / 0.8 | 200 / 0.8 | 3800 · 1600 · 800, todos / 1.0 |
| Standard | 1400 / 0.9 | 700 / 0.9 | 300 / 0.9 | iguales a Expressive |

Espacial = posición, tamaño y esquinas (rebota); efectos = color y opacidad (sin rebote) — M3, M19. Las piezas usan el
rápido; lo que cubre parte de la pantalla, el normal; la pantalla completa, el lento (página *how it works*). La DSDB y
material-web usan **Standard por omisión**; la guía recomienda Expressive «for most situations» (ver contradicciones).

**Resorte → curva para web** (tabla «Web: Convert springs to curves» de https://m3.material.io/styles/motion/overview/specs):

| Resorte | `cubic-bezier` | Duración |
|---|---|---|
| Expressive espacial rápido · normal · lento | 0.42, 1.67, 0.21, 0.90 · 0.38, 1.21, 0.22, 1.00 · 0.39, 1.29, 0.35, 0.98 | 350 · 500 · 650 ms |
| Standard espacial rápido · normal · lento | 0.27, 1.06, 0.18, 1.00 (la misma curva) | 350 · 500 · 750 ms |
| Efectos rápido · normal · lento (los dos esquemas) | 0.31, 0.94, 0.34, 1.00 · 0.34, 0.80, 0.34, 1.00 · 0.34, 0.88, 0.34, 1.00 | 150 · 200 · 300 ms |

**Curvas y duraciones de las transiciones** (sistema anterior, que M3 aún usa para transiciones — M20; https://m3.material.io/styles/motion/easing-and-duration/tokens-specs, (3)):
emphasized-decelerate `cubic-bezier(0.05, 0.7, 0.1, 1.0)`, emphasized-accelerate `cubic-bezier(0.3, 0.0, 0.8, 0.15)`,
standard `cubic-bezier(0.2, 0.0, 0, 1.0)`, standard-decelerate `(0, 0, 0, 1)`, standard-accelerate `(0.3, 0, 1, 1)`;
duraciones short 50–200, medium 250–400, long 450–600, extra-long 700–1000 ms (pasos de 50 / 100). *Emphasized* no
tiene versión CSS: la guía dice «N/A (Use standard as a fallback)».

**Progreso determinado** (la guía no dice cómo animar de un valor a otro — NO ENCONTRADO): Compose
(`ProgressIndicator.kt`) recomienda un resorte sin rebote, `SpringSpec(dampingRatio = Spring.DampingRatioNoBouncy,
stiffness = Spring.StiffnessVeryLow, …)` = 1.0 / 50; MDC-Android usa el mismo y lo salta si las animaciones están
apagadas (`if (systemAnimatorDurationScale == 0) { skipAnimationOnLevelChange = true;`). Lineal indeterminado: 1750 ms.

**Base** (guía + Compose + material-web):

| Qué | Valores | Estado |
|---|---|---|
| Esquinas | 0, 4, 8, 12, 16, 20, 28, 32, 48, completa (`9999px` en material-web) | (3) |
| Espacio `md.sys.measurement` | 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72 | (2) |
| Elevación 0–5 | 0, 1, 3, 6, 8, 12 dp; en reposo 0–3, 4–5 solo al interactuar | (3) |
| Capa de estado | encima 8 %, foco 10 %, presionado 10 %, arrastrado 16 %; deshabilitado 38 % | (3) |
| Anillo de foco | 3 px de grosor, 2 px de separación hacia afuera | (2) |
| Velo (scrim) | 0.4 en la DSDB, 0.32 en Compose | discrepan |
| Puntos de quiebre | compacto < 600, medio 600–839, expandido 840–1199, grande 1200–1599, extra ≥ 1600 | guía |

**Letra** (DSDB + `TypeScaleTokens.kt`, (2); tamaño / interlineado en px; peso; los 15 *enfatizados* = mismo tamaño,
peso mayor):

| Rol | Grande | Mediano | Chico |
|---|---|---|---|
| display | 57 / 64 · 400 | 45 / 52 · 400 | 36 / 44 · 400 |
| headline | 32 / 40 · 400 | 28 / 36 · 400 | 24 / 32 · 400 |
| title | 22 / 28 · 400 | 16 / 24 · 500 | 14 / 20 · 500 |
| body | 16 / 24 · 400 | 14 / 20 · 400 | 12 / 16 · 400 |
| label | 14 / 20 · 500 | 12 / 16 · 500 | 11 / 16 · 500 |

**Piezas** (DSDB, contexto web; entre paréntesis la segunda fuente):

| Pieza | Medidas |
|---|---|
| Botón | XS 32, S 40 (el común), M 56, L 96, XL 136 de alto; esquina completa; al presionar se vuelve más cuadrado (S: 8) con el resorte espacial rápido (Compose `ButtonSmallTokens.kt`) |
| Botón de ícono | 32 / 40 / 56 / 96 / 136; capa de estado 40; los XS y S necesitan zona de 48 |
| Campo de texto | 56 de alto; texto escrito body-large; orilla 1, enfocado 3 (contorneado) o 2 (relleno) (Compose) |
| Lista | 1, 2 y 3 líneas = 56, 72, 88; lados 16 |
| Menú | 112–280 de ancho; elemento 48 (Expressive: elemento 44, contenedor con esquina 16) |
| Hoja inferior | hasta 640 de ancho; esquinas de arriba 28; asa 32 × 4 (Compose) |
| Diálogo | 280–560 de ancho; esquina 28; relleno 24; entre botones 8; elevación 6 (Compose) |
| Aviso (snackbar) | 48 (una línea) / 68 (dos); esquina 4; elevación 6 (Compose) |
| Barra de navegación | 64 de alto; indicador 56 × 32 |
| Riel de navegación | colapsado 96 (estrecho 80); expandido 220–360 |
| Búsqueda | 56 de alto; 360–720 de ancho; esquina completa |
| Progreso | lineal 4 de grosor, separación 4, punto final 4; circular 40 |
| Indicador de carga | 48 (forma de 38); entre 24 y 240 |

**Contradicciones dentro de Material 3** (para decidir criterio):

1. La guía recomienda Expressive (con rebote) «for most situations», pero la de transiciones dice M21 y la DSDB y
   material-web usan Standard por omisión.
2. El velo: 0.4 (DSDB) contra 0.32 (Compose).
3. Esquina del campo de texto Expressive: 16 en la página de medidas, 12 en su token.
4. **No hay versión web oficial de las piezas Expressive**: en la DSDB, «Web: Expressive» = `UNAVAILABLE` en botones,
   campos, listas, menús, progreso, navegación y búsqueda; el cambio de forma («shape morph») dice «Web is not
   currently available». En web solo están los tokens.
5. La guía dice que los resortes cambian por dispositivo, pero la DSDB y Compose publican un solo juego.

**No encontrado en Material 3:** una página de estados vacíos (solo dos frases sueltas); *cerrar más corto que abrir*
dentro del sistema de resortes (solo en el de curvas y duraciones, M25); cómo animar el avance del progreso (solo en
código); resortes por dispositivo. No cargó: `https://m3.material.io/styles/color/system/how-the-system-works`.

## Apple — Human Interface Guidelines y documentación

| Id | Cita | Página |
|---|---|---|
| A1 | Tabla de tamaños: «\| iOS, iPadOS \| 44x44 pt \| 28x28 pt \|» · «\| macOS \| 28x28 pt \| 20x20 pt \|» (por omisión · mínimo) | https://developer.apple.com/design/human-interface-guidelines/accessibility |
| A2 | «As a general rule, a button needs a hit region of at least 44x44 pt — in visionOS, 60x60 pt — to ensure that people can select it easily, whether they use a fingertip, a pointer, their eyes, or a remote.» | https://developer.apple.com/design/human-interface-guidelines/buttons |
| A3 | Texto: «\| iOS, iPadOS \| 17 pt \| 11 pt \|» · «\| macOS \| 13 pt \| 10 pt \|» (por omisión · mínimo) | https://developer.apple.com/design/human-interface-guidelines/accessibility |
| A4 | Con Reduce Motion: «Tightening animation springs to reduce bounce effects» · «Replacing transitions in x-, y-, and z-axes with fades to avoid motion» | idem |
| A5 | «Minimize use of time-boxed interface elements.» | idem |
| A6 | «In apps, generally avoid adding motion to UI interactions that occur frequently.» · «Let people cancel motion.» | https://developer.apple.com/design/human-interface-guidelines/motion |
| A7 | «Keep progress indicators moving so people know something is continuing to happen.» · «Consider evening out the pace of advancement to help people feel confident about the time needed for the task to complete.» · «Avoid vague terms like loading or authenticating because they seldom add value.» | https://developer.apple.com/design/human-interface-guidelines/progress-indicators |
| A8 | «An empty screen can be daunting if it isn’t obvious what to do next, so guide people on actions they can take, and give them a button or link to do so if possible.» · «If you can use fewer words, do so.» | https://developer.apple.com/design/human-interface-guidelines/writing |
| A9 | «Respecting the safe area is essential to make sure system UI and hardware features like the Dynamic Island don’t obstruct content and controls.» | https://developer.apple.com/design/human-interface-guidelines/layout |
| A10 | «Avoid offering an app-specific appearance setting.» | https://developer.apple.com/design/human-interface-guidelines/dark-mode |
| A11 | «When you're not sure, use a spring with bounce 0» · «you should be cautious about using values higher than around 0.4» · «make our animations have continuous position and velocity» | https://developer.apple.com/videos/play/wwdc2023/10158/ (transcripción) |
| A12 | `spring(duration: TimeInterval = 0.5, bounce: Double = 0.0, …)` y ejemplo `Spring(duration: 0.5, bounce: 0.3)` → `(1.0, 157.9, 17.6)` (masa, rigidez, amortiguamiento) | https://developer.apple.com/documentation/swiftui/animation/spring(duration:bounce:blendduration:) · https://developer.apple.com/documentation/swiftui/spring |

Nota sobre A12: la transcripción de la WWDC23 escribe `damping = 1 - 4π × bounce ÷ duration`, que no da el ejemplo
oficial; el que sí lo da es `damping = 4π × (1 − bounce) ÷ duration` con `stiffness = (2π ÷ duration)²` (comprobado
con números; la fórmula queda como **supuesto**).

## W3C y estándares web

| Id | Cita | Página |
|---|---|---|
| W1 | 1.4.3 (AA): «has a contrast ratio of at least 4.5:1» y «Large-scale text and images of large-scale text have a contrast ratio of at least 3:1» | https://www.w3.org/TR/WCAG22/ |
| W2 | 1.4.11 (AA): «Visual information required to identify user interface components and states» a 3:1 · Understanding: «If a control has visible content (such as text or an icon), which helps users identify the presence of the control, then a border or other indication of the overall boundary of the hit area is not required» | https://www.w3.org/TR/WCAG22/ · https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html |
| W3 | 2.5.8 (AA): «at least 24 by 24 CSS pixels» · 2.5.5 (AAA): «at least 44 by 44 CSS pixels» | https://www.w3.org/TR/WCAG22/ |
| W4 | «Motion animation does not include changes of color, blurring, or opacity which do not change the perceived size, shape, or position of the element.» | idem (definición) |
| W5 | APG Dialog (Modal): «Tab: Moves focus to the next tabbable element inside the dialog.» | https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ |
| W6 | APG Radio Group: «Right Arrow and Down Arrow: move focus to the next radio button in the group, uncheck the previously focused button, and check the newly focused button.» | https://www.w3.org/WAI/ARIA/apg/patterns/radio/ |
| W7 | APG Alert: «avoid designing alerts that disappear automatically» | https://www.w3.org/WAI/ARIA/apg/patterns/alert/ |
| W8 | `progressbar`: «Authors SHOULD update this value when the visual progress indicator is updated.» | https://www.w3.org/TR/wai-aria-1.2/ |
| W9 | `linear()`: «A typical use of linear() is to provide many points to create the illusion of a curve.» (la palabra «spring» no aparece) | https://www.w3.org/TR/css-easing-2/ |
| W10 | `@starting-style`: «To allow for that, this specification introduces @starting-style.» | https://www.w3.org/TR/css-transitions-2/ |
| W11 | `viewport-fit=cover` y `env(safe-area-inset-*)` (WebKit) | https://webkit.org/blog/7929/designing-websites-for-iphone-x/ |
| W12 | Android: «The WebView class and most web browsers on Android convert your CSS pixel values to density-independent pixel values» → 48 dp ≈ 48 px de CSS | https://developer.android.com/develop/ui/views/layout/webapps/targeting |

### Soporte en navegadores (MDN BCD 8.1.14)

| Función | Edge | Safari / iOS |
|---|---|---|
| `linear()` | 113 | 17.2 |
| `@starting-style` | 117 | 17.5 |
| `transition-behavior: allow-discrete` | 117 | 17.4 |
| Transicionar `display` | 117 | 18 |
| `interpolate-size`, `calc-size()` | 129 | no |
| `inert` | 102 | 15.5 |
| `document.startViewTransition()` | 111 | 18 |
| `viewport-fit=cover` | no | iOS 11 |

## No encontrado (no se usa como regla de ninguna guía)

- Cerrar más corto que abrir, en Apple (M3 sí: M6).
- Nada aparece ni desaparece de golpe, como regla explícita en Apple o M3: es **regla del usuario**.
- Equivalencia oficial entre el «point» de Apple y el px de CSS.
- Escala de espaciado, radios y sombras en la HIG; componente *toast* en la HIG.
- Cómo animar el paso entre dos valores de una barra de progreso (ni Apple ni WAI-ARIA lo dicen).
