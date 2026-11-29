# 15 — Inventarios de otros pozos (análisis, Ronda 40)

Fuente: dos inventarios reales que compartió el usuario (RIG 48 del 27-nov-2026 y RIG 90 del 28-nov-2026), revisados
solo en local. **Nada de su contenido se sube** (regla 1): los ejemplos de aquí son inventados. Cuando se implemente,
los formatos se reproducen en `tests/fixtures/generar.py` con datos inventados (regla 8).

## 1. Por qué no cargan

Los dos fallan en el primer filtro de `leerInventario` (`importadores/inventario.js`): «No se encontraron hojas
'CONTENEDOR #n INVENTARIABLE/CONSUMIBLE'». Aunque pasaran el nombre, fallarían después:

- Los encabezados se buscan en la primera fila de la tabla (o en la fila 1 sin tabla) con los 10 nombres exactos
  `ITEM … TOTAL`. Ellos los tienen en la **fila 7**, con `U.M.` y `N/P`, y **sin** CONSUMO, INGRESO ni TOTAL.
- El exportador exige una **tabla de Excel** por hoja y escribe columnas fijas A–J. RIG 48 no tiene tablas; RIG 90, solo
  en 2 de 7 hojas.

## 2. Cómo son

| | Nuestro (RIG 91) | RIG 48 | RIG 90 |
|---|---|---|---|
| Hojas de inventario | `CONTENEDOR #n INVENTARIABLE` / `CONSUMIBLE` | `CONSUMIBLE CONTENEDOR n` y `CONTENEDOR n` (sin palabra = inventariable) | `CONTENEDOR n <tema>` (dos hojas para el 1) y una sin número (`ACEITES Y PINTURAS`) |
| Tipo (INV / CONS) | por hoja | por hoja (nombre) | **por partida**: columna `INV (1) / CONS (2)` fuera de los datos; 6 partidas sin tipo |
| Título, logos y fecha | encabezado de página (`&G`, fecha escrita) | filas 1–6: título combinado, 2 imágenes ancladas en esas filas, `FECHA: dd/mm/aaaa` como texto en la primera hoja; las demás la toman con fórmula | igual, con la fecha como fecha en la primera hoja |
| Fila de encabezados | 1 (de la tabla) | 7 | 7 |
| Columnas | ITEM, CODIGO AX, DESCRIPCIÓN, DIMENSION, NP, CANTIDAD, UM, CONSUMO, INGRESO, TOTAL | ITEM, CODIGO AX, DESCRIPCIÓN, **una sola** columna: `N/P` (consumibles), `DIMENSION` (inventariables) o `DIMENSION/N. PARTE`, CANTIDAD, U.M. | ITEM (casi siempre vacío; una hoja no lo tiene y sus columnas se recorren), CODIGO AX, DESCRIPCIÓN, DIMENSION (una dice `DIMESION`), NP, CANTIDAD, U.M., tipo 1/2 |
| Consumo e ingreso | columnas del día | no hay | **dentro de CANTIDAD** como fórmula (`=60-4-6`): 333 de 704 partidas |
| Tabla de Excel | sí, en todas | no | en 2 de 7 hojas |
| Descripción | fórmula al catálogo | escrita (fórmula en una hoja) | fórmula al catálogo |
| Catálogo | `ARTICULOS_MX` oculta | `ARTICULOS_MX` oculta (copia de la nuestra) | `ARTICULOS DELTA` visible, encabezados en la fila 3 |
| Debajo de los datos | nada (firmas en el pie de página) | filas de firmas; en las demás hojas, con fórmula a las de la primera | filas de firmas |
| Tamaño | — | 442 partidas en 7 hojas; 11 códigos en más de una hoja | 704 partidas en 7 hojas; 26 códigos en más de una hoja |
| Notas de celda | sí | sí (5 hojas) | no |

DIMENSION y NP no son confiables: en RIG 48 una sola columna lleva las dos cosas (`S/D NP: 12345`, `3/8"`, `BRONCE`); en
RIG 90 hay partidas con el número de parte en DIMENSION y la medida en NP, y la columna NP también trae presentaciones o
descripciones (`CUBETA`, `GALON`, `TUERCA …`, `ESTA EN EL AREA`).

## 3. Lo que habría que resolver

### 3.1 Importar (primera carga)
1. **Hojas por contenido**, no por nombre: es de inventario la que tiene, en sus primeras ~15 filas, una fila con
   `CODIGO AX` y `CANTIDAD`. El nombre solo **propone** contenedor y tipo.
2. **Encabezados donde estén** y con nombres parecidos: `U.M.`/`UM`/`UNIDAD`; `N/P`/`NP`/`N. PARTE`;
   `DIMENSION`/`DIMESION`; `DIMENSION/N. PARTE` (se separa con `separarNp`). Sin CONSUMO/INGRESO: CANTIDAD es lo contado.
3. **Una pantalla para unir cada hoja** con su contenedor y su tipo, como *Relacionar* del Kardex (Ronda 24) o las
   áreas del libro (Ronda 35): propone lo que lee del nombre y pregunta lo que no sabe (la hoja sin número, el contenedor
   con dos hojas, el tipo de las 6 partidas sin tipo).
4. **Tipo por partida** (columna 1/2): cada partida va a la ubicación de su tipo en su contenedor.
5. **Cantidad con fórmula**: el valor que guardó Excel (ya se lee así).
6. **DIMENSION / NP mezclados**: se importan como están; lo dudoso va a la lista de revisión de la primera carga.
7. **Catálogo**: cualquier hoja con `CODIGO AX` y `DESCRIPCION`, con los encabezados donde estén.

### 3.2 Modelo
Hoy **ubicación = (contenedor, tipo) = una hoja** (`acomodo`, conteos, base oficial y conciliación lo suponen). RIG 90
tiene hojas con los dos tipos y dos hojas del mismo contenedor. Dos caminos:
- **(a) Partir la hoja mixta en dos ubicaciones que comparten su hoja de Excel.** El modelo casi no cambia; el exportador
  junta las dos al escribir (con la columna 1/2). Las dos hojas del contenedor 1 serían ubicaciones distintas del mismo
  contenedor: el acomodo de las entradas tendría que preguntar en cuál.
- **(b) La ubicación es la hoja** y el tipo va en cada partida. Más fiel a su forma, pero toca acomodo, conteo, base
  oficial, conciliación (solo INV) y el inventario en pantalla.

### 3.3 Exportar (reporte diario)
- **Sobre su plantilla** (regla 3), con el mapa de columnas de cada hoja: solo sus columnas. CANTIDAD = lo que queda al
  cierre del día (no tienen CONSUMO/INGRESO); su fórmula de descripción se conserva como hacemos con la nuestra.
- **Fecha** en su celda de la primera hoja (`FECHA: dd/mm/aaaa` como texto, o la fecha); las demás la siguen por fórmula.
- **Sin tabla**: los datos van de la fila siguiente a los encabezados hasta antes de las firmas; las filas de firmas se
  recorren (como en la Ronda 32).
- **Referencias de otras hojas a las firmas** de la primera (`='CONSUMIBLE CONTENEDOR 1'!A136`): hay que recorrerlas
  también; hoy `reubicarReferencias` no toca otras hojas.
- **No aplicar lo de la Ronda 25** (anchos y estilos uniformes): sus logos están anclados a las celdas de las filas 1–6
  y cambiar los anchos los deformaría.
- Sus fórmulas de cantidad (`=60-4`) se pierden: se escribe el número; la historia queda en los vales.

## 4. Recomendación

| | A · Su formato (recomendado) | B · El nuestro |
|---|---|---|
| Lo que ve la base | su archivo de siempre, con sus logos, título y firmas | un archivo distinto (CONTENEDOR #n…, CONSUMO / INGRESO / TOTAL) |
| Para el almacenista | nada nuevo | cambia su forma de trabajar el Excel |
| Trabajo | mapa de columnas por hoja al importar (una vez) y un exportador por mapa | un exportador ya probado, pero hay que pasar sus datos y sus logos a nuestra plantilla |
| Riesgo | cada formato nuevo puede traer algo distinto | bajo en el código; alto en la adopción |

A sigue la idea con la que nació la herramienta (exportar **idéntico** a sus Excel). La importación con mapa hace falta
en las dos opciones. Para un pozo nuevo sin Excel propio, B puede quedar como «formato estándar».

## 5. Decisiones

En `docs/09-pendientes.md`, P-33 a P-38. Además, falta ver un **libro de vales** de otro pozo: la primera carga necesita
los dos.

## 6. Logos del reporte diario (inventario DLTA del usuario)

- Con un logo en el encabezado de página, como lo inserta Excel (`&G` + `<legacyDrawingHF>` + su VML e imagen), la
  exportación **lo conserva intacto** (prueba en `tests/exportadores.test.js`). No se reprodujo la pérdida.
- Se encontró y corrigió un error cercano: con notas y logo en la misma hoja, `moverNotas` tomaba «el primer VML» de la
  hoja; si era el del logo, movía ese y dejaba los dibujos de las notas en su fila anterior. Ahora toma el de
  `<legacyDrawing>` (`vmlDeNotas`) y el del logo nunca se toca.
- Para encontrar la causa hace falta el inventario que se cargó (con logos) y un inventario del reporte diario que
  salió sin ellos. Antes, revisar en Excel *Vista → Diseño de página*: los logos del encabezado solo se ven ahí y al
  imprimir.
