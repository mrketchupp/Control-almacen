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
