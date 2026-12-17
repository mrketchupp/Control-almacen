# 16 — Sistema de diseño (Ronda 41)

Un sistema de diseño es como el catálogo de refacciones del almacén: cada pieza tiene su código y nadie fabrica una
tuerca a mano si ya está en el catálogo. Aquí las «piezas» son los **tokens** (colores, tamaños de letra, radios,
sombras, capas, tiempos) y los **componentes** (botón, campo, aviso, pastilla, ventana…). Todo está en
`src/estilos.css` (tokens al principio) y `src/ui/componentes.js`; `tests/sistemaDiseno.test.js` revisa que se cumpla.

## 1. Auditoría

### Resumen

**Componentes revisados:** 20 | **Hallazgos:** 15 (13 corregidos, 2 quedan como recomendación) | **Calificación:**
48/100 → **82/100**

Calificación: 10 puntos por categoría (color y contraste, letra, radios, sombras, capas, movimiento, puntos de quiebre,
espacios, componentes, nombres y documentación).

| Categoría | Antes | Después | Por qué |
|---|---|---|---|
| Color y contraste | 7 | 10 | La orilla de los campos no llegaba a 3:1; colores de inventario repetidos en 3 lugares; dos valores de respaldo equivocados y una variable inexistente. |
| Letra | 3 | 9 | 44 tamaños en 333 declaraciones sin escala; pesos 650 y 750 sueltos; los `textarea` de `.campo` salían más chicos que los `input`. |
| Radios | 5 | 9 | 26 valores; `8px` escrito 29 veces aunque existía `--radio`. |
| Sombras | 3 | 8 | 27 sombras distintas y un solo token. |
| Capas | 3 | 10 | 15 valores de `z-index` sin orden. |
| Movimiento | 6 | 7 | Dos tokens; tres transiciones con el valor escrito. |
| Puntos de quiebre | 5 | 7 | `900px` y `899px`, `700px` y `699px` a la vez (un píxel sin regla). |
| Espacios | 5 | 5 | Sin tokens (rejilla de 2 px de hecho). Sin cambio: ver §6. |
| Componentes | 7 | 9 | Botón: el mouse cambiaba el fondo de uno deshabilitado, el de peligro no respondía, dos formas de deshabilitar. |
| Nombres y documentación | 4 | 8 | Sin documento ni prueba; 26 clases sin uso; 19 textos con palabras pegadas («turno.Es») y 3 párrafos con pastillas pegadas a su texto. |

### Consistencia de nombres

| Hallazgo | Dónde | Qué se adopta |
|---|---|---|
| Dos vocabularios para el tipo de aviso: `exito` / `advertencia` contra `ok` / `alerta` | `Aviso`, `avisar(…)` (52 «exito», 10 «advertencia»), `TIPOS_AVISO`; contra los tokens `--ok` / `--alerta`, `Pastilla`, `Dato`, mosaicos y cifras | `ok`, `alerta`, `error`, `info`. **Pendiente** (§6): cambia ~110 llamadas. |
| Tres clases para marcar un campo | `.con-error`, `.con-falta`, `.falta-dato` | No es un error: son **tres estados distintos** (§4.2). Se documentan. |
| `Insignia` y `Pastilla` hacen casi lo mismo | `Insignia` se usa una vez | Usar `Pastilla`; `.insignia` solo para el contador del menú. **Pendiente** (§6). |
| Colores de inventario escritos tres veces | `.pastilla-inv-*`, `--rel-*`, `.carpeta-id-*` | Un solo juego: `--dlta`, `--gsm`, `--fx`. **Corregido.** |
| Valores de respaldo que no son del sistema | `var(--alerta, #b7791f)`, `var(--alerta-suave, #fff7e6)`, `var(--error-suave, var(--fondo-suave))` (`--fondo-suave` no existía) | Sin respaldo: todo token existe. **Corregido**; la prueba lo vigila. |
| `boton-secundario` sin regla | `Boton` lo pone por omisión | Es el `.boton` base. Documentado (§4.1). |

### Cobertura de tokens

| Categoría | Definidos | Valores escritos a mano (antes → después) |
|---|---|---|
| Colores | 43 globales + 15 de los dibujos (`.ilus`) + 17 locales de componente | 91 declaraciones con color fuera de variables → 11 (10 sombras neutras propias y el fondo blanco al imprimir) |
| Letra | 14 tamaños, 5 pesos | 44 tamaños sueltos → 0 (excepciones fijas: base de 15 px, logo y dibujos de ayuda) |
| Radios | 7 | 8 px escrito 29 veces → ningún valor igual a un token; quedan radios propios (anidados y formas, §3.5) |
| Sombras | 5 | 27 valores → 10 sombras propias de un componente |
| Capas | 9 | 15 valores → solo capas locales menores de 10 |
| Movimiento | 2 | 3 → 0 con el valor de un token (quedan los tiempos propios de cada animación) |
| Espacios | 0 | 1,255 valores de `padding` / `margin` / `gap` en 31 medidas (85 % entre 4 y 20 px). Pendiente (§6). |

### Componentes

| Componente | Estados | Variantes | Docs | Calificación |
|---|---|---|---|---|
| Botón | ✅ mouse, activo, foco, deshabilitado | ✅ 6 tipos, 3 tamaños | ✅ | 9/10 |
| Campo (`input`, `textarea`, `Lista`, `Combo`, `CampoSugerido`) | ✅ foco, error, falta, opcional, deshabilitado | ✅ | ✅ | 9/10 |
| Aviso en la página (`Aviso`) | ✅ | ✅ 4 tipos | ⚠️ vocabulario | 8/10 |
| Aviso flotante (toast) | ✅ pausa con mouse o foco, salida animada, sin animación si se pidió | ✅ 4 tipos | ✅ | 9/10 |
| Pastilla | ✅ | ✅ 8 tonos y la del inventario | ✅ | 9/10 |
| Insignia | — | ⚠️ se cruza con Pastilla | ✅ | 6/10 |
| Tarjeta | — | ✅ peligro, éxito, corrección | ✅ | 8/10 |
| Ventana | ✅ Esc, foco adentro, devuelve el foco | ✅ por clase | ✅ | 9/10 |
| Pasos del asistente | ✅ completo, actual, revisar, deshabilitado | ✅ 3 y 4 pasos | ✅ | 9/10 |
| Tabla | ✅ vacía, límite con «Ver N más» / «Ver todos» | — | ✅ | 8/10 |

### Acciones (hechas en esta ronda)

1. **Orilla de los campos a 3:1** (`--borde-campo`, WCAG 1.4.11): antes 1.3:1, casi invisible sobre la tarjeta. Una
   sola regla base para `input`, `select` y `textarea`.
2. **Escalas** de letra, radios, sombras, capas y movimiento; los colores de inventario en un solo lugar; el morado del
   Inventario B se encadena (`--primario: var(--gsm)`) sin repetir el tema oscuro.
3. **Botones**: deshabilitado igual en `<button>` y en `<label>` (*Elegir archivo*), el mouse ya no cambia un botón
   deshabilitado y el de peligro se intensifica.
4. **Limpieza**: 26 clases y una variable sin uso; puntos de quiebre de un píxel unificados.
5. **Palabras pegadas** en 19 textos (Ayuda, conciliación, inventario, carpetas, primera carga, entradas, ajustes) y
   pastillas pegadas a su texto en 3 ventanas del inventario.
6. **Prueba de guardia** `tests/sistemaDiseno.test.js` (§5).

## 2. Cómo se ve el cambio

Casi nada se mueve: la comparación de capturas antes / después (31 escenas × 4 temas, en local) da diferencias de
redondeo de letra de menos de un píxel y la misma altura en cada página (±1 px). Lo que sí se nota:

- La orilla de los campos se ve (más oscura en claro, más clara en oscuro).
- El botón rojo se intensifica al pasar el mouse.
- Los textos que tenían palabras pegadas ya llevan su espacio.
- La vista previa de un vale queda sobre un fondo un poco más oscuro (`--velo-vista`, el mismo de la vista ampliada).

## 3. Tokens

### 3.1 Color

El tema oscuro va en **dos copias iguales**: `:root[data-tema="oscuro"]` (elegido en *Ajustes → Personalización*) y
`@media (prefers-color-scheme: dark) :root:not([data-tema="claro"])` (como Windows). La prueba exige que digan lo mismo.

| Token | Claro | Oscuro | Para qué |
|---|---|---|---|
| `--dlta` · `-hover` · `-suave` · `--sobre-dlta` | `#1f4e8c` · `#183f72` · `#e6eef8` · `#fff` | `#6ea3e8` · `#8bb7f0` · `#1d3150` · `#0b1a2e` | Color fijo del Inventario A (pastilla, unir hojas, carpetas) |
| `--gsm` · `-hover` · `-suave` · `--sobre-gsm` | `#6b3fa0` · `#573285` · `#f1eafa` · `#fff` | `#b99df0` · `#cbb6f5` · `#2c2240` · `#1a1030` | Color fijo del Inventario B |
| `--fx` · `--fx-suave` | `#0f766e` · `#e3f4f1` | `#5fd3c4` · `#143430` | Material de FX |
| `--fondo` | `#f4f6f9` | `#0f1620` | Fondo de la página |
| `--superficie` · `--superficie-2` | `#ffffff` · `#f8fafc` | `#17212d` · `#1c2836` | Tarjetas, campos; fondo al pasar el mouse y zonas secundarias |
| `--borde` | `#dde3ea` | `#2c3a4b` | Separadores y orilla de tarjetas (decorativo) |
| `--borde-campo` | `#808e9e` | `#687a90` | Orilla de lo que se escribe o se elige (3:1) |
| `--texto` · `--texto-suave` | `#1c2733` · `#5b6b7c` | `#e3e9f0` · `#9aabbd` | Texto y notas |
| `--primario` · `-hover` · `-suave` · `--sobre-primario` | = `--dlta…` | = `--dlta…` | Color de la herramienta; en el Inventario B, `--gsm…` (`:root[data-inventario="GSM"]`) |
| `--inventario` · `-suave` · `--sobre-inventario` | = `--primario…` | | El inventario abierto |
| `--ok` · `--ok-suave` | `#1d7a46` · `#e5f4ea` | `#5cc98a` · `#173526` | Listo, correcto |
| `--alerta` · `--alerta-suave` | `#a15c00` · `#fff4e0` | `#f0b35a` · `#3a2c14` | Falta algo, revisar |
| `--error` · `--error-suave` | `#b42318` · `#fdecea` | `#f27b70` · `#3d1d1b` | No se pudo, bloquea |
| `--sobre-intenso` | `#fff` | `#12161c` | Texto sobre verde, ámbar o rojo intensos |
| `--neutro-suave` | `#eef1f5` | `#243243` | Pastilla neutra, fondos tenues |
| `--vale-cabecera` · `--vale-cabecera-texto` | `#fff1a8` · `#3d3200` | `#4a4315` · `#fff4c2` | Encabezado amarillo de partidas, como el Excel |
| `--papel` · `--papel-tenue` · `--sobre-papel-suave` | `#fff` · `#eef1f5` · `#5b6b7c` | igual | Hojas, logos y etiquetas: blancos como impresos |
| `--velo-suave` · `--velo` · `--velo-vista` · `--velo-denso` | 35 % · 45 % · 82 % · 92 % de negro azulado | igual | Detrás del menú encima y de *Ocupado*; ventanas; vistas a pantalla completa; etiquetas |
| `--sobre-velo` · `--sobre-velo-suave` | `#fff` · `#c9d3de` | igual | Texto sobre un velo |

Locales (solo dentro de su componente): `.ilus` (dibujos de ayuda, 15 colores con su oscuro), `.ventana.edd` (10:
selección, cuadrícula, guías, avisos y espacio vacío del editor de etiquetas), `.vista-ampliada` (`--ampliada-barra`,
`--ampliada-boton`, `--ampliada-borde`), `--color-aviso` (avisos flotantes), `--rel` (unir hojas) y `--frasco` /
`--frasco-suave` (áreas de la primera carga).

### 3.2 Contraste (lo revisa la prueba en los cuatro temas)

| Par | A claro | A oscuro | B claro | B oscuro | Mínimo |
|---|---|---|---|---|---|
| `--texto` sobre `--superficie` | 15.1 | 13.3 | 15.1 | 13.3 | 4.5 |
| `--texto-suave` sobre `--superficie` / `--fondo` | 5.5 / 5.1 | 6.9 / 7.7 | 5.5 / 5.1 | 6.9 / 7.7 | 4.5 |
| `--primario` sobre `--superficie` | 8.3 | 6.2 | 7.4 | 7.1 | 4.5 |
| `--sobre-primario` sobre `--primario` | 8.3 | 6.7 | 7.4 | 7.9 | 4.5 |
| `--ok` / `--alerta` / `--error` sobre su `-suave` | 4.7 / 4.8 / 5.7 | 6.5 / 7.3 / 5.6 | igual | igual | 4.5 |
| `--fx` sobre `--fx-suave` | 4.8 | 7.4 | 4.8 | 7.4 | 4.5 |
| `--borde-campo` sobre `--superficie` / `--fondo` | 3.3 / 3.1 | 3.7 / 4.1 | 3.3 / 3.1 | 3.7 / 4.1 | 3 |
| `--borde` sobre `--superficie` (decorativo) | 1.3 | 1.4 | 1.3 | 1.4 | — |

La prueba revisa 33 pares de texto (4.5:1) y 3 de orillas (3:1).

### 3.3 Letra

`1rem = 15 px` (`html, body`). Fuente `--fuente` (Segoe UI en Windows) y `--mono` (Cascadia Mono / Consolas).

| Token | rem | px | Se usa en |
|---|---|---|---|
| `--letra-1` | 0.7 | 10.5 | Encabezados de tablas compactas, estado de guardado |
| `--letra-2` | 0.75 | 11.25 | Pastillas, contador, detalle del menú |
| `--letra-3` | 0.8 | 12 | Etiquetas de datos, ayuda bajo un campo, menú contextual (la más usada) |
| `--letra-4` | 0.85 | 12.75 | Etiqueta de campo, detalle de un dato |
| `--letra-5` | 0.875 | 13.1 | Notas, tablas, botón chico |
| `--letra-6` | 0.9 | 13.5 | Cuerpo de avisos, números de paso, conteos |
| `--letra-7` | 0.95 | 14.25 | Campos, títulos de aviso y de panel |
| `--letra-8` | 1 | 15 | Texto normal, `h3` |
| `--letra-9` | 1.05 | 15.75 | Botón grande, valores destacados |
| `--letra-10` | 1.1 | 16.5 | `h2`, título de ventana |
| `--letra-11` | 1.25 | 18.75 | Títulos de arranque y de ventanas importantes |
| `--letra-12` | 1.5 | 22.5 | `h1`, valor de un dato |
| `--letra-13` | 1.6 | 24 | Folio y fecha grandes |
| `--letra-14` | 1.9 | 28.5 | Bienvenida |

Pesos: **400** normal, **500** medio (teclas, interruptores), **600** el de la interfaz (botones, etiquetas), **700**
títulos y valores, **800** folio grande. Segoe UI dibuja 650 como 700 y 750 como 800 (por eso se quitaron).

Excepciones fijas: `html, body` (15 px, la base), `.logo` (20 px) y los dibujos de ayuda `.ilus*` (medidas en px como
la pantalla que imitan). En `em` solo lo que debe seguir a su contenedor.

### 3.4 Radios

| Token | Valor | Para qué |
|---|---|---|
| `--radio-chico` | 4px | Marcas, códigos, detalles |
| `--radio-control` | 6px | Botones y campos |
| `--radio` | 8px | Tarjetas, avisos, listas |
| `--radio-medio` | 10px | Paneles y franjas |
| `--radio-grande` | 12px | Tarjetas grandes, hojas de abajo en teléfono |
| `--radio-ventana` | 14px | Ventanas |
| `--radio-pastilla` | 999px | Pastillas y botones redondos |

Sin token, a propósito: radios **anidados** (el de adentro = el de afuera menos su orilla o relleno: 7, 9, 13 px), `50%`
de los círculos y formas propias (`.toast` 18 px, frascos de la primera carga, `.camino`). Regla: **un valor igual a un
token se escribe con el token** (la prueba lo exige, también en esquinas sueltas como `var(--radio) var(--radio) 0 0`).

### 3.5 Sombras (elevación)

| Token | Para qué |
|---|---|
| `--sombra` | Tarjetas |
| `--sombra-flotante` | Listas desplegables, menú contextual |
| `--sombra-ventana` | Ventanas |
| `--sombra-hoja` | Hojas de papel sobre un velo (vista previa, vista ampliada) |
| `--sombra-aviso` | Avisos flotantes |

Las demás (10) son propias de su componente y siempre neutras (negro, azul pizarra o blanco para un anillo).

### 3.6 Capas (`z-index`)

`--capa-pegajosa` 2 (pies y encabezados fijos dentro de una zona) · `--capa-desplegable` 15 · `--capa-cabecera` 20 ·
`--capa-panel` 30 (menú encima) · `--capa-vista` 45 (vistas a pantalla completa) · `--capa-ventana` 60 ·
`--capa-avisos` 70 · `--capa-ocupado` 80 · `--capa-menu` 100 (menú contextual). Para «uno encima de esta capa»:
`calc(var(--capa-panel) + 1)`. Dentro de un componente, valores de 0 a 9.

### 3.7 Movimiento

`--dur-corta` 0.15 s (mouse, foco, cambios pequeños) y `--dur-media` 0.22 s (abrir y cerrar). Las animaciones propias
(giro de *Ocupado*, salida de avisos, pasos) llevan su tiempo. Con *Animaciones: no* o `prefers-reduced-motion` todo
se vuelve instantáneo.

### 3.8 Puntos de quiebre

| Consulta | Para qué |
|---|---|
| `max-width: 1279px` | Menú de íconos (`ANCHO_MENU_COMPLETO = 1280`) |
| `max-width: 899px` / `min-width: 900px` | De dos columnas a una |
| `max-width: 699px` | Ventana angosta / teléfono acostado |
| `max-width: 480px` | Teléfono: botones del asistente a todo lo ancho |
| `max-height: 680px` / `560px` | Menú compacto con poca altura |

De componentes (ya existían; al tocarlos, acercarlos a los de arriba): 1199, 1100, 860, 760, 640, 560, 520 y 360 px de
ancho; 1600 y 1700 px mínimos; 700 px de alto mínimo. **No agregar otros** sin anotarlos aquí y en la prueba.

### 3.9 Espacios

Sin tokens todavía. Mientras tanto, usar la rejilla de 2 px que ya domina: **4, 6, 8, 10, 12, 14, 16, 20, 24** (85 % de
los valores actuales). Evitar los impares (3, 5, 7, 9 px) salvo para compensar una orilla de 1 px.

## 4. Componentes

### 4.1 Botón (`Boton`, `ui/componentes.js`)

| Tipo (`tipo`) | Cuándo |
|---|---|
| `secundario` (por omisión, `.boton`) | Acciones normales |
| `primario` | La acción principal de la zona (una por zona) |
| `peligro` | Borrar, descartar (con confirmación) |
| `texto` | Acción ligera dentro de un texto o una lista |
| `peligro-texto` | Quitar algo pequeño |
| `hecho` | Confirmación momentánea («✓ Copiadas») |

Tamaños: `chico`, normal y `grande`. Estados: mouse (`:hover:where(:not(:disabled))`, que no sube la especificidad),
activo (se encoge 3 %), foco visible (anillo de 2 px del color principal) y deshabilitado (50 %, sin mouse; un `<label>`
que hace de botón usa `.deshabilitado`). Íconos con `Icono` dentro del botón, texto siempre visible o `aria-label`.

### 4.2 Campos

Una regla base para `input`, `select` y `textarea` (orilla `--borde-campo`, radio `--radio-control`, `font: inherit`).
No se usa `<select>` ni `<datalist>`: `Lista` (botón con su `listbox`), `Combo` y `CampoSugerido` (`combobox`): flechas,
Enter y Esc; Esc cierra primero la lista y después la ventana.

| Estado | Clase | Se ve | Cuándo |
|---|---|---|---|
| Error | `.con-error` | Orilla y anillo rojos, etiqueta roja | El dato está mal y bloquea |
| Falta | `.con-falta` | Orilla y anillo ámbar | Falta para continuar (se marca al pulsar *Continuar*) |
| Opcional | `.falta-dato` | Orilla ámbar suave y fondo tenue | Conviene llenarlo, no bloquea |

### 4.3 Avisos

- **En la página** (`Aviso`): `info`, `exito`, `advertencia`, `error` (`role="alert"` solo en error).
- **Flotantes** (`sesion.avisar(tipo, texto, duración, acción)`): arriba al centro, ícono por tipo, barra del tiempo,
  pausa con el mouse o el foco, máximo 3 (el cuarto saca al más viejo).

### 4.4 Pastilla

`Pastilla({ tono })`: `neutro`, `ok`, `alerta`, `error`, `info`, `lugar` (contenedor), `fx` y `oscura`;
`PastillaInventario` (`pastilla-inv-dlta` / `-gsm`). Propias de una pantalla: `.pastilla-conteo`, `.pastilla-sin`
(acomodo) y `.pastilla-hoja` (áreas de la primera carga). Una pastilla junto a un texto lleva su espacio (`${" "}` si va en otra
línea de la plantilla).

### 4.5 Tarjeta, Ventana, Pasos

- `Tarjeta({ titulo, acciones, clase })`: `peligro`, `tarjeta-exito`, `tarjeta-correccion`.
- `Ventana`: se dibuja en un portal sobre `body`; Esc o ✕ cierran; el foco entra y regresa a donde estaba.
- `PasosVale({ lista })`: 3 pasos (salida) o 4 (entrada); estados completo, actual, revisar y deshabilitado.

## 5. Reglas para código nuevo

1. **Colores solo con tokens.** Nada de `#hex` ni `rgb()` en una regla; si hace falta un color nuevo, va en el bloque de
   tokens con su valor oscuro **en las dos copias**.
2. **Letra con `--letra-N`** y pesos 400–800. **Radios, sombras, capas y tiempos con su token** cuando lo hay.
3. **Puntos de quiebre** de §3.8.
4. **Plantillas htm:** htm quita el espacio con salto de línea al principio y al final de cada texto. No partas la
   línea junto a una etiqueta o un `${…}` en medio de una frase: «…en turno.⏎`<em>`Es…» se ve «turno.Es». Parte entre
   dos palabras o pon `${" "}`.
5. **Clases:** si quitas un componente, quita su CSS (la prueba avisa de las clases que nadie usa).
6. **Textos cortos y de acción** (convención de `CLAUDE.md`).

`tests/sistemaDiseno.test.js` revisa: variables definidas y usadas; colores solo en variables (salvo sombras neutras e
impresión); escala de letra; pesos; capas; radios, sombras y tiempos iguales a un token; las dos copias del oscuro;
contraste de 36 pares en los 4 temas; puntos de quiebre; clases sin uso; y palabras pegadas en las 1,379 plantillas
(`tests/ayudaDiseno.js` lee el CSS y las plantillas como htm, sin dependencias).

**Cambiar un token** es un cambio de formato del sistema: se cambia en el bloque de tokens (y en las dos copias del
oscuro), se corre la prueba y se actualiza esta página en el mismo commit. Renombrar = reemplazar todos sus usos en el
mismo commit (sin alias viejos).

## 6. Pendiente (recomendaciones)

1. **Un solo vocabulario de avisos:** `ok` / `alerta` en `Aviso`, `avisar` y `TIPOS_AVISO` (hoy `exito` /
   `advertencia`). ~110 llamadas; conviene hacerlo de una vez con la prueba de clases.
2. **Tokens de espacio** (`--espacio-1` … con la rejilla de §3.9) y migración por zonas, comparando capturas.
3. **Puntos de quiebre de componente:** juntar 1199 / 1100, 860 / 760 y 640 / 560 / 520 con los principales al tocar
   esas pantallas.
4. **`Insignia` → `Pastilla`.**
5. Las 10 sombras propias: dejar solo las que de verdad necesitan su forma (menú encima, hoja de abajo en teléfono).
