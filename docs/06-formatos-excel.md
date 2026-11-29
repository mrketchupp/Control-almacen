# 06 — Formatos de Excel (importación y exportación)

> Regla general de exportación: **plantilla + edición XML mínima**. Ver la justificación en [03-arquitectura.md](03-arquitectura.md#decisión-clave-exportar-sobre-plantilla-sin-reescribir-el-libro).
> La plantilla es el último archivo real que el usuario registró en la herramienta (en la primera carga; se guarda en el navegador y viaja en los respaldos).

## Técnicas comunes del exportador (`src/xlsx/plantilla.js`)

| Técnica | Detalle |
|---|---|
| Copia fiel | Toda parte del ZIP que no se modifica se copia byte por byte **con sus bytes comprimidos originales**, en el mismo orden, con la misma fecha y atributos |
| Edición por texto | En las partes que cambian solo se reemplazan los fragmentos necesarios (`<sheetData>`, `ref`, nombres definidos…); el resto del XML queda igual. Las fórmulas compartidas se reconstruyen desde su maestra al mover filas. |
| Texto nuevo | Se escribe como *inline string* (`t="inlineStr"`) para **no tocar** `sharedStrings.xml`. Excel lo acepta y lo convierte al guardar. |
| Estilos | Cada celda nueva usa el atributo `s` (estilo) que tiene esa columna en la plantilla: primera fila de datos de la tabla o última fila de DIARIO |
| Números y fechas | Números como `<v>`; fechas como número de serie de Excel (`46294` = 29/09/2026) con el estilo de fecha de la plantilla |
| Fórmulas | Se escriben sin valor en caché. Si el archivo tiene `calcChain.xml`, se elimina (parte, relación y *content type*) y se pone `<calcPr fullCalcOnLoad="1"/>`. |
| Validación | Pruebas automáticas: partes no tocadas idénticas a la plantilla, relectura que coincide con los datos exportados y apertura en LibreOffice. En desarrollo se comparó además contra openpyxl celda por celda con los archivos reales. |
| Prueba de aceptación | Abrir en Excel sin mensaje de reparación y con macros funcionando (manual, en cada versión) |

---

## A. Inventario de refaccionamiento (`.xlsx`)

> **Es un inventario diario** (Ronda 16): en el Excel del almacén, CANTIDAD es lo que había al empezar el día y
> CONSUMO / INGRESO solo los vales de ese día (en el archivo real del 28-sep la única partida con consumo era la de un vale
> de ese mismo día). Al exportar (fecha de hoy o la del reporte diario) se escribe igual: F = CANTIDAD al empezar el día,
> H / I = consumo / ingreso del día; J sigue siendo la fórmula del TOTAL.

### Importación
- **Hojas de contenedor:** las que tienen una tabla con encabezados `ITEM … TOTAL`. Los encabezados se comparan sin espacios finales (`DESCRIPCIÓN␠`). El número de contenedor y la clase se deducen del nombre de la hoja, **guardando el nombre exacto** con sus espacios.
- **Renglones:** con CODIGO AX numérico. Los vacíos dentro de la tabla se ignoran. La fila `Total` se ignora.
- **Por renglón:** existencia = (variante[código, DIMENSION, NP, UM], ubicación, CANTIDAD, orden, ITEM, nota).
- **CONSUMO e INGRESO del archivo no se importan como números sueltos.** Se recalculan a partir de los vales posteriores al folio de corte (P-12). El reporte de verificación compara lo recalculado contra lo que decía el archivo y lista las diferencias para confirmar. Así se evita contar dos veces un vale que ya se había anotado a mano, como el 551.
- **`ARTICULOS_MX`:** filas desde la 3, A = código y B = producto.

### Exportación
Partes modificadas: `xl/worksheets/sheet{1..10}.xml`, `xl/tables/table{1..10}.xml`, `xl/workbook.xml` (definedNames y calcPr), `xl/worksheets/sheet11.xml` (catálogo `ARTICULOS_MX`: solo si hay códigos que la plantilla no tiene o si se corrigió la descripción de alguno; se reescribe completo con las descripciones del estado), comentarios y VML (solo si se movieron las notas), y la eliminación de `calcChain`.

**Hoja de contenedor** (una por ubicación, en el mismo orden de la plantilla):

| Col | Valor exportado |
|---|---|
| A ITEM | Consecutivo 1..n (P-17) |
| B CODIGO AX | Número |
| C DESCRIPCIÓN | La misma fórmula de la plantilla: `IF(B{r}="","",VLOOKUP(Tabla…[[#This Row],[CODIGO AX]],ARTICULOS_MX!$A$2:$B$5000,2,))` |
| D DIMENSION | `variante.dimension` |
| E NP | `variante.np` (vacío si no hay) |
| F CANTIDAD | `existencia.cantidad_conteo` |
| G UM | `variante.um` |
| H CONSUMO | Suma de salidas desde el conteo (vacío si es 0, como hoy) |
| I INGRESO | Suma de entradas desde el conteo (vacío si es 0); en la vista diaria, las recibidas ese día (`fecha_recibido`) |
| J TOTAL | Fórmula de la plantilla: `Tabla…[[#This Row],[INGRESO]]+Tabla…[[#This Row],[CANTIDAD]]-Tabla…[[#This Row],[CONSUMO]]` |

Reglas de la hoja:
- **Orden estable:** los renglones siguen `existencia.orden`. Las existencias nuevas van al final. Las que quedan en 0 **permanecen** con 0.
- **Fila de totales:** va después del último renglón, con `SUBTOTAL(109,Tabla…[CANTIDAD|CONSUMO|INGRESO|TOTAL])` y el estilo de la fila de totales de la plantilla.
- **Tabla:** `ref="A1:J{n+2}"` y `autoFilter ref="A1:J{n+1}"`.
- **Nombres definidos:** `_xlnm.Print_Area` y `_xlnm._FilterDatabase` de esa hoja se ajustan al nuevo número de filas.
- **Notas de celda:** se mueven a la fila actual de su existencia (`ref` en `commentsN.xml` y `x:Row` en el VML de
  `<legacyDrawing>`). Los logos del encabezado de página (`&G`, con su propio VML en `<legacyDrawingHF>`) no se tocan
  (Ronda 40: antes se tomaba el primer VML de la hoja, que podía ser el del logo).
- **Contenido fuera de la tabla:** se reporta y se descarta. En la muestra solo hay una celda suelta ("Ñ").
- **Lo de debajo de la tabla (Ronda 32):** la fila de totales y las filas de abajo se recorren con la tabla y sus fórmulas
  se ajustan **como Excel al insertar o borrar filas** (`mapaDeFilas` / `reubicarReferencias` en `xlsx/celdas.js`): un rango
  que cubría los datos (`SUBTOTAL(109,F2:F150)`) crece o se achica con ellos, lo de abajo se recorre (también las
  referencias absolutas) y las de otras hojas o de tablas no se tocan. Igual las celdas combinadas, los formatos
  condicionales, las validaciones (también las de `extLst`), los vínculos y otras tablas de la hoja. Copiarlas sin más
  dejaba filas 0 o negativas y combinadas encima de la tabla: Excel reparaba el libro (inventario del Inventario B y FX).
- **Hoja sin partidas** (p. ej. en el libro de FX): la tabla conserva **una fila vacía** con los estilos y fórmulas del
  modelo; Excel no acepta una tabla sin filas de datos (la quitaba al abrir).

- **Encabezado de página:** la fecha escrita en el encabezado de impresión (`oddHeader`, p. ej. `&RLUNES 28 SEPTIEMBRE
  DE  2026`) se cambia por la del inventario (hoy, o el día del reporte diario) con la misma forma de escribirla
  (día de la semana, "DE", mayúsculas). Si el encabezado no trae fecha, no se toca.

**Nombre de archivo:** `INVENTARIO DE ALMACEN <inventario> DDMMAA.xlsx`.

**Libro de FX (Ronda 23, en el Inventario B):** la misma plantilla del Inventario B con solo las partidas de FX (y la
del Inventario B sin ellas); las partidas dadas de baja no salen. Nombre: el del Inventario B con `FX` (la marca del
inventario en el nombre se cambia por `FX`; si no la tiene, después de
`REFACCIONAMIENTO`: `INVENTARIO DE REFACCIONAMIENTO FX DE ALMACEN DDMMAA.xlsx`).

---

## B. Vales de salida (`.xlsm`)

### Importación del historial (`DIARIO`)
- Encabezado en la fila 1 y datos desde la fila 2. Columnas por posición A–T; los encabezados se validan.
- Los renglones se agrupan por **No. folio** para formar vales (encabezado = primer renglón del grupo).
- Se aplican las reglas de limpieza de [07-migracion.md](07-migracion.md).
- **Catálogo adicional:** columnas AG:AH (desde la fila 6) de cualquier hoja-formulario.
- **Plantillas por área:** de cada hoja-formulario se leen E17, I17, E18, I18, C44:C46, D52/D53, I52/I53 y G58 para crear `plantilla_area`. En `MECANICO ` y `OPERACION DIA ` el bloque de firmas está desplazado; se localiza por las etiquetas `ENTREGO/RECIBIO` y `Nombre:`.

### Exportación
**Se modifica la hoja `DIARIO`, sus tablas relacionadas (si existen) y el nombre definido de su autofiltro.**
Las demás partes se copian intactas: macros (`vbaProject.bin`), dibujos, botones, logos, formularios, `customXml`
y configuración de impresora.

En `sheet1.xml` se reemplazan:
- `<sheetData>`: fila 1 (encabezados de la plantilla, sin cambios) y una fila por renglón de vale.
- `<dimension ref="A1:V{última}">`.
- El `<autoFilter>` principal de la hoja, a `A1:T{última}`, sin criterios u ordenaciones antiguos. Los de *vistas personalizadas* no se tocan.
- `topLeftCell` del panel congelado, cerca del final, para que al abrir se vean los últimos renglones como hoy.
- Las filas de datos se exportan visibles: no heredan `hidden`, grupos contraídos ni altura cero de la plantilla.
  Se desactiva el filtro guardado y la altura cero por defecto de la hoja, conservando estilos y alturas positivas.
- Si `DIARIO` tiene tablas de Excel, se ajustan también su `ref` y su `autoFilter` para incluir todos los renglones
  exportados. Las columnas y el estilo de la tabla se conservan; si tiene fila de totales, se mueve después del último dato.

**Mapeo de columnas** (emula exactamente lo que hacía la macro `PasarDatos`):

| Col | Encabezado | Valor |
|---|---|---|
| A | FECHA | Fecha del vale (número de serie + estilo de fecha) |
| B | No. folio | Folio |
| C | Pase de Entrada | `0` en salidas (la macro copiaba K10 vacío como 0) |
| D | Pase de Salida | `XXXXX` |
| E | Origen: | origen |
| F | Depto | depto_origen |
| G | Destino | destino |
| H | Depto | depto_destino |
| I | OC | O.C.; `S/OC` si está vacía |
| J | Cantidad | Número |
| K | Código | Número |
| L | Descripción | Descripción |
| M | CLAVE | clave: la dimensión del renglón del inventario tal cual (`S/D`, `SIN DIMENSION`…; vacía → `SIN DIMENSIÓN`). Los vales de versiones anteriores conservan la que traían (dimensión + `NP:…`). |
| N | U.M. | UM |
| O | C.U | LOTE (el **NP** del renglón del inventario se pone aquí al elegir la clave); `0` si está vacío (convención de la macro) |
| P | Entrego/Recibio | Nombre de quien entregó |
| Q | Entrego/Recibio | Nombre de quien recibió |
| R | Autorizo | Nombre de quien autorizó; `0` si no aplica |
| S | FAMILIA | Pendiente P-13 (por defecto vacío) |
| T | TRANSFERENCIA/CONSUMO | Pendiente P-13 (por defecto vacío) |

- **Orden de los renglones:** por folio y luego por número de renglón.
- **Vales cancelados:** ya no se cancela (todos los folios se usan). Los cancelados con versiones anteriores salen como un renglón con cantidad 0 y `CANCELADO – <motivo>`.
- **NOV (almacenista a la derecha):** como hacía la macro, P ("Entrego/Recibio") lleva a quien firma a la izquierda (el químico) y Q al almacenista.
- **Borradores:** no se exportan.
- **La copia de la base:** el encargado de la base agrega a su copia del DIARIO las columnas INV/NINV, TIPO DE MOV,
  CANTIDAD (aplicada), TR, IN y COMENTARIOS (sección G). La herramienta solo las lee; el DIARIO que exporta no las lleva.
- **Nombre de archivo:** `VALES DE SALIDA <inventario>.xlsm` (el mismo nombre de hoy).

---

## C. Vales de entrada (`.xlsx`, archivo nuevo)

Es un archivo nuevo, así que no tiene la restricción de ser idéntico. Se genera desde cero con `src/xlsx/nuevo.js` (Arial y el mismo estilo visual que DIARIO).

- Hoja `DIARIO`, con las mismas columnas A–T del DIARIO de salidas, más una columna **U = Folio interno** (`E-0001`) y
  una **V = FECHA RECIBIDO** (Ronda 22).
- **A = FECHA del vale** (cuando la base lo envió), como en el papel; **V = FECHA RECIBIDO** = el día en que llegó y
  entró al inventario (el que cuenta en el reporte diario). Las dos con el mismo estilo de fecha.
- **B = folio de la base** (P-05); en una devolución sin folio de la base, `DEV. <folio de salida>`.
- **C = `XXXXX`, D = `0`**: marca de entrada, igual que en el formato en papel.
- E–H: de dónde viene y `EQUIPO · ALMACEN`; P = quien entregó (base), Q = almacenista que recibió; R = `0`.
- **U = Folio interno** `E-0001`. Encabezado con filtro y panel congelado; fechas con formato `dd/mm/yyyy`.
- **O (C.U) = LOTE = quien solicita** el material (como lo anota la base en sus vales), no el NP del inventario.
- **Nombre de archivo:** `VALES DE ENTRADA <inventario>.xlsx` (en Inventario B, `VALES DE ENTRADA <inventario>.xlsx`) (*Exportar y enviar → Vales de entrada*).

**En el inventario exportado**, los renglones que crea la herramienta (entradas de una variante o contenedor nuevos,
material encontrado en un conteo, reacomodos) van **al final de la tabla de su hoja**, con el estilo del renglón modelo
de la plantilla, CANTIDAD (0 si llegó por entrada) e INGRESO; los códigos nuevos se agregan a `ARTICULOS_MX` (P-15).

---

## D. Reporte AX (importación)

- Se busca la fila de encabezados que contenga `Código de Artículo` (normalmente la fila 1). Las columnas se leen por nombre.
- Se filtra `Almacén = EQUIPO` en Inventario A (configurable; en Inventario B se propone el primero del reporte y se recuerda el
  elegido). Si el archivo ya viene filtrado, no pasa nada.
- Solo se concilian las partidas con `Modelo de Inventario = INV` (si el reporte no trae esa columna, todas); la vista
  previa dice cuántas de otros modelos se omiten.
- `Código` → entero. `Tamaño`, `Color`, `Unidad de Medida` → texto sin espacios sobrantes.
- La fecha de corte se toma del nombre del archivo (`DDMMAA`, `DD-MM-AA`, `DD.MM.AAAA`…; gana la última fecha válida) y el usuario la confirma.
- Los textos (nombre, UM, Tamaño, Color) se guardan **tal como vienen** para repetirlos en la solicitud de ajuste; se normalizan solo al comparar. `Código` conserva también su texto con ceros (`000000670`).
- Si viene el reporte completo, se elige el almacén (por defecto el de la configuración) y se avisa cuántos renglones de otros almacenes se ignoran. Importar el mismo archivo dos veces avisa.
- **Varias hojas (Rondas 23 y 24):** se leen todas las que tienen la tabla (`tablas`). En la conciliación se propone la
  que dice el nombre del inventario abierto (si ninguna, la primera que no dice otro inventario ni FX) y se puede elegir
  otra sin más preguntas: no se revisan códigos. Columnas opcionales que se guardan si vienen: `Sitio`, `Cantidad
  Financiera`.

### D.1 Kardex de auditoría (importación, Rondas 23 y 24)

El mismo reporte de AX, una hoja por inventario (por ejemplo FX, la del Inventario B y la del Inventario A) o un archivo
por inventario (se pueden cargar varios), con dos columnas que llena el conteo oficial: **`Conteo`** o **`Conteo
Fisico`** (número) y **`Contenedor`** (número; 0 o vacío = no dice). Solo se usan las hojas que traen la columna de
conteo; el usuario une cada una con su inventario. Costo unitario = `Valor Financiero / Cantidad Financiera` (para ordenar por impacto).
Ver `docs/05` §4.3.

## E. Solicitud de ajuste (exportación, archivo nuevo)

- **Hojas (Ronda 14):** `LEYENDA` (primera, la que abre), la hoja del reporte de AX (igual que siempre: encabezados en la
  fila 1, sin filas agregadas arriba) y `VALES POR APLICAR`.
- **LEYENDA:** título con la fecha del corte y el almacén; la muestra de cada color con su estado y qué significa; cómo leer
  *Folios que justifican*: **(S) = salida**, **(E) = entrada** (con el folio del vale de la base) y las marcas
  `(S, sin IN/TR)`, `(S, 2 sin IN/TR)`, `(S, asignado)` y `POR CONFIRMAR`.
- Hoja con el mismo nombre y las **mismas 10 columnas** del reporte AX (A–J, mismos encabezados y formatos), más:
  - **K = Existencia física:** `TOTAL` sumado de todas las ubicaciones de la variante.
  - **L = Folios que justifican:** folios de vales en tránsito relacionados, separados por coma. Por ejemplo
    `545 (S), 551 (S, sin IN/TR), 12345 (E)`. Las entradas llevan el **folio del vale de la base** (`folio_externo`, con el
    que la base reconoce ese material), no el interno `E-0001`. `(S, asignado)` = vale asignado a mano a ese faltante.
  - **M = Estado:** *Cuadra*, *Explicada por vales*, *Sobrante*, *Faltante* o *Por confirmar*.
- **Color de la fila según el estado:** verde `C6EFCE` (cuadra), azul `DDEBF7` (explicada por vales), amarillo
  `FFEB9C` (sobrante), rojo `FFC7CE` (faltante), gris `E7E6E6` (por confirmar).
- Renglones: solo los que tienen diferencia (físico ≠ Disponible, aunque la expliquen los vales). Opción de incluir todos.
- Si varios renglones de AX son la misma variante, la existencia física va en el primero (los demás, 0). Los renglones aún
  sin confirmar salen con `Existencia física` vacía y `POR CONFIRMAR` en folios.
- Los artículos físicos sin renglón en AX van al final: columnas AX llenas con código, nombre, UM, almacén y la dimensión completa en `Tamaño` (`Color` vacío: AX no trae NP); `Disponible = 0`; valores en blanco.
- **VALES POR APLICAR:** las partidas de salida que justifican las diferencias de la solicitud y que la base aún no aplica
  en AX (sin IN / TR, asignadas por el almacén o posteriores al reporte sin folio; nunca lo que ya tiene IN / TR salvo que se
  haya asignado a mano). Columnas: Folio, Fecha, Tipo de mov. (el de la base o la naturaleza del vale), Área, Código de
  Artículo (texto con ceros), Descripción, Clave, Cantidad por aplicar (de una aplicación parcial, lo que falta), U.M.,
  Justifica en AX (Tamaño + Color), Estado en la solicitud (con su color), Cómo se identificó y En el archivo de la base.
- **Nombre de archivo:** `SOLICITUD DE AJUSTE <inventario> DDMMAA.xlsx` (`… Inventario A 270926.xlsx`, `… Inventario B 270926.xlsx`;
  Ronda 17). La LEYENDA dice el inventario en el título.

## F. Vale de la base en Excel (importación opcional, RF-35)

Mismo formulario de 21 renglones:
- Encabezado: K8 (folio), J6 (fecha), E17/I17, E18/I18.
- Renglones: 21–41, columnas C (O.C.), D (cantidad), E (código), I (clave) y J (UM).
- Si trae varias hojas con datos, se ofrece elegir cuál importar.

## G. Archivo de vales de la base (importación, Ronda 12)

El encargado de la base copia el `DIARIO` de los vales de salida (`VALES DE SALIDA <inventario>.xlsm`) y le agrega
columnas para llevar qué ya descontó en AX. Solo se lee (`src/importadores/base.js`, `leerArchivoBase`); nunca se escribe.

- Hoja: la visible que tenga `No. folio` e `INV/NINV` en los encabezados (primero `DIARIO`); las ocultas se ignoran.
  Columnas **por nombre** (sin acentos, en mayúsculas), en las primeras 10 filas.
- Columnas del DIARIO que se usan: `Fecha`, `No. folio`, `Pase de Entrada` (`XXXXX` = entrada, se ignora), `Cantidad`,
  `Código`, `Clave`.
- Columnas de la base (después de las 18 del DIARIO, S–X en el archivo actual):
  - **`INV/NINV`:** `INV` = se descuenta en AX; `NO INV`, `CONPROV`, `SIN EXISTENCIA` = no se descuenta (con variantes:
    espacios, minúsculas, errores de dedo). Vacía = la base no la ha revisado.
  - **`TIPO DE MOV`:** `CONSUMO` o `TRANSFERENCIA`.
  - **`CANTIDAD`** (la segunda; la primera es la del vale): lo aplicado en AX. Vacía = todo; `4 Y 2` = 6; texto sin
    números (`REGRESAR`) = se toma como todo y se avisa.
  - **`TR` / `IN`:** folio que dio AX (`TRS000000287`, `IN00000182`; puede haber varios: `IN598/IN651`). Con folio = ya
    está en AX. `PENDIENTE` = pendiente.
  - **`COMENTARIOS`:** se muestra en el título de la pastilla.
- `ultimoFolio` = el folio más alto del archivo: las partidas de vales hasta ese folio que no están en el archivo se
  avisan ("no está en el archivo de la base"); las de vales posteriores aún no están en la base. Ambas cuentan como sin
  IN / TR.
- La fecha del archivo no se pide ni cambia nada (Ronda 13): solo se muestra cuándo lo guardó Excel
  (`docProps/core.xml`, `dcterms:modified`, en hora local). Importar otro reemplaza al anterior.
- Fixture: `VALES DE SALIDA BASE SINTETICO 050926.xlsx` (`generar_base` en `tests/fixtures/generar.py`, casos en
  `SEGUIMIENTO_BASE`).
