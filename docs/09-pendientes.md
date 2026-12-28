# 09 — Pendientes y decisiones por confirmar

Cada punto tiene una **propuesta por defecto**. Si el usuario no indica otra cosa, el desarrollo sigue esa propuesta.

## Bloquean alguna fase

| ID | Pregunta | Propuesta por defecto | Afecta |
|---|---|---|---|
| P-21 | ¿Dónde se abre la página: archivo `ControlAlmacen.html` en OneDrive (doble clic) o sitio publicado (GitHub Pages)? | **Archivo en OneDrive** para empezar: funciona sin internet y no depende de la visibilidad del repositorio. Los datos quedan ligados a la forma elegida (se migra con un respaldo). | Uso diario |
| P-02 | Lista de códigos **inventariables / consumibles** (la solicitó el usuario a la base). | Mientras llega, la clase se toma de la hoja donde está el artículo (INVENTARIABLE / CONSUMIBLE). | F1 |

## Vales

| ID | Pregunta | Propuesta por defecto |
|---|---|---|
| P-07 | ¿Cómo debe aparecer un **vale cancelado** en el DIARIO? | **Resuelto por el usuario:** no se cancelan folios; todos se usan y un error se corrige. (Los cancelados de versiones anteriores siguen saliendo como renglón en 0.) |
| P-08 | **Devolución de material:** ¿se corrige el vale original o se registra una entrada tipo "Devolución"? | Si la base aún no lo captura en AX: corregir el vale original. Si ya lo capturó: entrada tipo Devolución que referencia el folio. **F3 permite las dos.** El usuario aclaró que las entradas vienen de la base o de otro equipo; copiar partidas de un vale de salida queda como opción secundaria. |
| P-09 | ¿El vale impreso debe ser **idéntico** al actual o basta con los mismos campos, orden y logo? | **Resuelto:** el usuario los comparó impresos y "lucen 98 % similares"; funcionan. |
| P-10 | Tamaño de hoja e impresora | Carta, vertical, 1 vale por hoja |
| P-13 | Columnas **FAMILIA** y **TRANSFERENCIA/CONSUMO** del DIARIO: ¿quién las llena? ¿La herramienta debe llenarlas sola? | En los vales recientes del Excel ya van vacías, así que **F2 las deja vacías**. Si la base las pide, se llenan solas: FAMILIA desde el catálogo y TRANSF/CONS desde el área. **Ronda 12:** la base lleva su propio *TIPO DE MOV* (consumo / transferencia) e *INV/NINV* en su copia del DIARIO; la herramienta los lee de ahí. |
| P-14 | **"Autorizó":** ¿quién autoriza y en qué casos? | Obligatorio solo en transferencias o en las áreas marcadas "Exigir Autorizó"; el autorizador habitual se guarda en el área. **Aplicado en F2.** |
| P-16 | Vale con más renglones que el formato | Dividir en folios consecutivos, con aviso. La capacidad se lee de cada hoja-formulario (21 en la mayoría; 20 y 19 en dos hojas). **Aplicado en F2.** Desde la Ronda 25 las hojas estándar se imprimen con 21 (ganan filas al imprimir); NOV y TRANSFERENCIAS conservan la suya. |
| P-22 | **Transferencias:** ¿qué datos son fijos y cuáles cambian en cada vale? | **Resuelto:** así están correctos (se editan en el vale; Autorizó con nombre y puesto obligatorio). |
| P-23 | La línea de observaciones del formato dice `ETAPA DE PERFORACION: 12 1/4""` (dos comillas). ¿Es intencional? | **Resuelto:** era un error de dedo (una sola comilla); el usuario lo corrige en su formato / en Ajustes. |

## Entradas

| ID | Pregunta | Propuesta por defecto |
|---|---|---|
| P-05 | En el historial de entradas, ¿"No. folio" debe ser el folio de la base o uno propio? | B = folio de la base; columna extra U = folio interno `E-0001`. **Aplicado en F3.** |
| P-06 | ¿Alguien más necesita el historial de entradas (la base, auditoría)? | Exportable en `VALES DE ENTRADA <inventario>.xlsx`; se envía solo si lo piden. **Aplicado en F3.** |
| P-25 | **Ronda 22:** la entrada tiene fecha del vale y fecha de recibido (la de recibido cuenta en el inventario del día y en el reporte diario). ¿Con cuál se decide lo que está **en tránsito** en la conciliación con AX? | Con la **fecha del vale**: la base mueve el material en AX cuando lo envía, así que lo que va en camino ya está en AX. **Aplicado en la Ronda 22; falta que el usuario lo confirme.** |

## Inventario y conciliación

| ID | Pregunta | Propuesta por defecto |
|---|---|---|
| P-26 | **FX (Ronda 23):** en un vale del Inventario B, ¿la partida de FX lleva en LOTE solo "FX" o "FX" más el NP? ¿El libro de FX aparte lo aceptan los demás almacenistas? | Por ahora solo se marca en el inventario (sin tocar los vales) y el libro de FX sale aparte. Se decide al llevar la marca a vales y entradas. |
| P-27 | **Conteo de auditoría (Ronda 24):** al reemplazar lo inventariable, ¿qué NP vale la pena conservar? | Ninguno se conserva solo si la partida cambia: se guardan en la lista *NP que se pierden* (impresa) y se vuelven a anotar a mano en *Inventario*. **Aplicado en la Ronda 24.** |
| P-28 | **Códigos de 3 dígitos (Ronda 24):** en el Inventario B y FX, ¿siempre son consumibles? | Sí (decisión del usuario): no se aplican desde el Kardex ni se dan de alta en hojas inventariables (entradas y conteos lo impiden); en el Inventario A no aplica. **Aplicado en la Ronda 24.** |
| P-29 | **Entradas de FX (Ronda 28):** cuando llega material de FX, ¿cómo se reconoce en el vale de entrada de la base (LOTE, origen, almacén, folio)? | Por ahora una entrada es del Inventario B salvo que se elija a mano una partida que ya es de FX (se ve con la pastilla **FX**); nunca se suma sola a una de FX. |
| P-30 | **Marcar FX a mano (Ronda 28):** ¿hace falta poder marcar o desmarcar una partida como FX desde *Inventario* (material nuevo de FX, una marca equivocada)? | Hoy solo la pone el conteo de auditoría. Propuesta: botón *Es de FX / Es de GSM* en el menú de la partida, con motivo y bitácora. |
| P-31 | **Conciliación de FX (Ronda 28):** ¿con qué archivo se concilia FX: la hoja FX del Kardex de auditoría o el reporte de existencias del almacén de FX en AX? ¿Qué almacén de AX es el de FX? | El cálculo ya separa por dueño (`corte.dueno`), pero ningún reporte se registra como de FX. Propuesta: al importar el reporte, elegir *GSM* o *FX* (y la hoja FX del Kardex queda como reporte de FX). |
| P-32 | **Etiquetas de FX (Ronda 28):** en la etiqueta de una partida de FX, ¿INVENTARIO dice *FX* o *GSM*, y con qué logo? | Hoy dice el inventario abierto (GSM) con su logo. |
| P-39 | **Fechas de un día para otro (Ronda 46):** si un borrador de entrada se queda abierto y se registra al día siguiente, ¿su fecha de recibido debe seguir siendo la del día en que se empezó o cambiar a hoy? ¿Igual para *Nuevo conteo* y *Mover*, si la ventana se quedó abierta? | Hoy conservan la fecha con que se abrieron; se ve en el paso 1 y en la revisión, y se puede cambiar. Propuesta: que una entrada sin fecha elegida a mano diga hoy, como ya hacen los vales de salida. |
| P-40 | **Lo que lee Copilot y no cuadra (Ronda 46):** comprobado con datos sintéticos, hay dos casos en que la entrada no avisa. (a) Lee un código que existe con la descripción de otro material y no marca duda: la partida queda con la descripción del catálogo y solo se nota comparando con el papel. (b) Se pega un vale de un inventario con el otro abierto: todo entra como material nuevo, sin decir que esos códigos son del otro. ¿Se avisa? | Hoy no avisa. Propuesta: (a) dejar la partida en *Por revisar*, con lo que leyó Copilot; (b) decir de qué inventario es el vale y ofrecer cambiarse antes de seguir. Los prototipos de la Ronda 45 ya hacen lo de (a). |
| P-41 | **Folio repetido entre la herramienta y el Excel (Ronda 47):** alguien hace en la macro un vale con un folio que la herramienta ya usó para otro. *Traer los vales hechos en el Excel* solo mira los folios mayores al último que conoce: ese vale se queda fuera y no lo dice (comprobado con datos sintéticos). ¿Se avisa? | Hoy no avisa. Propuesta: decir «El 3027 es otro vale en el Excel», con los dos a la vista, y no agregarlo solo: el folio ya está usado y hay que decidir a mano cuál se corrige. El prototipo de la Ronda 47 ya lo dice. |
| P-24 | **Inventario B (Ronda 17):** ¿el reporte de AX y el archivo de la base de Inventario B son archivos aparte de los de Inventario A, o vienen juntos en uno? ¿Qué almacén de AX es el de Inventario B? | **Aparte**, cada uno se importa en su inventario. Si el reporte trae varios almacenes, se elige el de Inventario B al importar y se recuerda. Si el de la base viniera junto, habría que separar los vales por inventario (avisar). |

| ID | Pregunta | Propuesta por defecto |
|---|---|---|
| P-03 | ¿La base informa **hasta qué folio** capturó en AX en cada corte? | Vales en tránsito = vales con fecha **posterior** a la fecha de corte. Se puede indicar un folio de corte manual. **Aplicado en F4** (campo "Base capturó hasta el folio"). **Ronda 12:** mejor aún, el archivo de vales de la base dice partida por partida qué ya aplicó (folio IN / TR) y qué sigue pendiente; se importa en *conciliación con Dynamics AX*. |
| P-11 | ¿Cada cuándo se hace un **conteo físico** completo? ¿Hay conteos cíclicos por contenedor? | Soportar ambos: total y parcial por contenedor. **Aplicado en F3.** |
| P-15 | ¿Actualizar la hoja oculta `ARTICULOS_MX` del inventario exportado cuando se agregan códigos nuevos? | Sí (si no, la descripción sale `#N/A` para códigos nuevos). **Aplicado**; también se actualiza cuando se corrige la descripción de un código existente. |
| P-17 | Columna **ITEM**: ¿renumerar consecutivo al exportar? | Sí, 1..n por hoja |
| P-18 | Solicitud de ajuste: ¿solo renglones con diferencia o todos? | Solo con diferencia, con opción de incluir todos. **Aplicado en F4.** |

## Otros pozos (Ronda 40, `docs/15-inventarios-de-otros-pozos.md`)

| ID | Pregunta | Propuesta por defecto |
|---|---|---|
| P-33 | **Reporte diario de otro pozo:** ¿se exporta sobre **su** plantilla (sus logos, título, firmas y solo sus columnas) o sobre la nuestra (CONTENEDOR #n…, CONSUMO / INGRESO / TOTAL)? | **Su plantilla**, con un mapa de columnas por hoja hecho una vez al importar. La nuestra queda como «formato estándar» para un pozo sin Excel propio. |
| P-34 | **Hojas con los dos tipos** (columna `INV (1) / CONS (2)`, RIG 90): ¿cómo se guardan? | Cada hoja mixta se parte en dos ubicaciones (INV y CONS) que comparten su hoja de Excel; al exportar se juntan con su 1/2. Así el acomodo, los conteos y la conciliación no cambian. |
| P-35 | **Hoja sin número de contenedor** (`ACEITES Y PINTURAS`) y **dos hojas de un contenedor** (`CAMISAS Y LIMPIEZA` / `CDS`): ¿qué son? | Cada hoja es su propia ubicación; al importar se elige su contenedor (o «sin contenedor»). En las entradas, el acomodo pregunta en cuál hoja del contenedor. |
| P-36 | **DIMENSION y NP mezclados** (una sola columna, o el NP en DIMENSION y la medida en NP): ¿se intenta separarlos al importar? | Se importan como están (`S/D NP: …` sí se separa) y lo dudoso va a la lista de revisión; se corrige con el uso y con el Kardex de auditoría. |
| P-37 | **Cantidades con fórmula** (`=60-4-6`): al exportar se escribe el número. ¿Está bien que esa cuenta ya no quede en el Excel? | Sí: la historia queda en los vales y el Excel muestra lo que hay al cierre del día. |
| P-38 | **Libro de vales de otro pozo:** ¿usan el mismo formulario (VALES DE SALIDA con DIARIO y una hoja por área)? | Falta un libro de vales de RIG 48 o RIG 90 para revisarlo: la primera carga necesita el inventario y los vales. |

## Ya resueltos (historial)

| ID | Pregunta | Respuesta |
|---|---|---|
| — | Equipo, internet, usuarios, dispositivo | PC Windows, internet estable, 2 almacenistas por turnos en la misma PC, solo PC |
| — | ¿Entradas? | Sí, con historial tipo DIARIO y asignación segura a contenedor |
| — | Formato de exportación | Idéntico al actual; en el futuro, solo DIARIO |
| — | Tecnología | Primero `.exe` instalable; tras el bloqueo (P-20), **web que guarda los datos en el equipo** + respaldo en OneDrive |
| P-20 | Seguridad de Windows bloquea el instalador ("Acción de riesgo bloqueada") | El usuario decidió **"full web, nada de programas en local", con la información guardada en local** → un HTML en Edge, datos en IndexedDB, respaldos en OneDrive |
| — | Limpieza del historial | Sí; los faltantes se completan con los PDF escaneados |
| P-01 | ¿Misma cuenta de Windows? | Sí, misma cuenta y mismo equipo; solo cambia el nombre de quien elabora → datos en el navegador de esa cuenta y selector de "almacenista en turno" |
| P-04 | ¿Vale de la base en Excel? | No, llega en papel (se puede fotografiar o escanear a 300 ppi) → se captura; OCR como mejora futura |
| P-12 | Folio de corte del conteo del 28-sep | Se descuentan del **550** en adelante (corte = 549) |
| P-19 | ¿`.exe` sin firma? | Bloqueado por Seguridad de Windows → se descartó (ver P-20) |
| — | ¿La herramienta trae datos? | No: llega vacía y los datos entran por la primera carga desde los Excel del usuario, en su equipo |
| — | Firmas en la hoja NOV | En esa hoja el almacenista firma a la **derecha** ("ENTREGA / AUTORIZA") y quien recibe a la izquierda: la importación y la impresión lo detectan por el puesto |
| — | Número de renglones reales por vale | En el historial, el vale más largo tiene ~12 renglones: la división por capacidad será rara, pero existe |
