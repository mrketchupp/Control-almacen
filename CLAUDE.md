# CLAUDE.md — Guía para sesiones de desarrollo

## Qué es este proyecto
Herramienta **web** para el almacén del EQUIPO que **guarda todo en el equipo del usuario**: inventario por contenedor, vales de salida y entrada con folio controlado, conciliación con Dynamics AX y exportación **idéntica** a los Excel actuales. Es un solo HTML autocontenido que corre en Edge, sin servidor ni instalación (la PC del almacén bloquea instaladores). Toda la planeación está en `docs/`. Léela antes de proponer cambios de diseño.

## Estado
- Fase 0 (planeación) y Fase 1 (núcleo, primera carga, exportación idéntica, interfaz) aceptadas; F1 se rehízo en web (la versión de escritorio en Python quedó en el historial, commit `93fd82a`).
- Fase 2 (vales de salida) **aceptada** (P-09 validado impreso, P-22 así está bien, P-23 lo corrige el usuario).
- Fase 3 (entradas, conteos, reacomodos) **entregada**; el usuario dio luz verde para F4 tras las rondas 5–8 — ver "Avance de la Fase 3" abajo.
- Fase 4 (conciliación con Dynamics AX) **entregada, en aceptación** — ver "Avance de la Fase 4". Rondas 9 a 15 de comentarios aplicadas (ver abajo).
- Ronda 17: **dos inventarios, Inventario A y Inventario B, por separado** — ver "Dos inventarios" abajo. Ronda 18: color de Inventario B en
  toda la interfaz, etapa de perforación compartida y vale impreso más fiel (bordes, rendijas, títulos de firma). Ronda 19:
  quitar áreas (borrar si nadie la usa, descartar si tiene vales) y personalización / captura / Mi pantalla compartidas.
- Ronda 20: **etiquetas de almacén** (el generador aparte, ahora dentro) — ver "Etiquetas" abajo y `docs/11-etiquetas.md`.
  Ronda 21: lista y bitácora de etiquetas **compartidas entre Inventario A y Inventario B**, leer el otro inventario sin cambiar y ventanas sin scroll.
- Ronda 22: **fecha de recibido** en los vales de entrada (manda en el inventario y el reporte diario) y **editor de
  diseños de etiqueta** a pantalla completa con QR y código de barras propios — ver "Ronda 22" abajo y
  `docs/12-ronda-22-plan.md`. Entregada, en aceptación.
- Ronda 23 (etapa 0 de la rutina de auditoría, con luz verde del usuario): **conteo de auditoría como base oficial**, FX
  dentro del Inventario B (solo la marca en el inventario y su libro de Excel aparte) y aviso de Kardex equivocado — ver
  "Base oficial y FX" abajo. Lo siguiente (marca FX en vales/entradas, alertas de repetidas y de "recibido sin registrar",
  conteo guiado por el Kardex, resumen de guardia, Kardex esperado) espera a que el usuario deje su inventario correcto.
- Ronda 24: **el Kardex reemplaza lo inventariable** (en lugar de emparejar uno a uno), el usuario **une las hojas con
  su inventario** (pantalla de parejas; sin revisar códigos), **listas de revisión** impresas (NP que se pierden y lo que
  sale), **NP editable** desde Inventario y **códigos de 3 dígitos = consumibles** en el Inventario B y FX — ver "Base
  oficial y FX" abajo. Entregada, en aceptación.
- Ronda 25 (decisiones del usuario sobre formatos): el **inventario exportado tiene un solo estilo por columna**
  (`xlsx/estiloUniforme.js`: `EstilosUniformes` agrega al final de styles.xml bordes delgados completos, Calibri 12
  negrita, sin colores de fila —solo CONSUMO/INGRESO/TOTAL y el encabezado—, NP y DIMENSIÓN como texto con la
  fracción como se ve —`comoFraccion`—, cantidades en General; `conAnchosUniformes` = mismos anchos A–J; sin inmovilizar).
  Lo que había en styles.xml no cambia (prueba en `exportadores.test.js`). *Inventario* filtra los NP/dimensiones que
  Excel volvió fecha (`pareceFecha`). **Vale impreso uniforme** (V-1 a V-6, aplicado después de la Ronda 34):
  `src/impresion/uniforme.js`, solo al imprimir. `formatoUniforme(modelo)` (al final de `analizarFormulario`, antes de
  `centrarTitulosFirma`): en todas las hojas `textosFijos` (título «OBSERVACIÓN», sin el «.» suelto); en las estándar
  (`esHojaEstandar`: sin `autoriza`, `firmas_extra` ni fotos) `completarPartidas` a `PARTIDAS_UNIFORMES = 21` (primero
  filas en blanco combinadas a lo ancho; luego filas nuevas `r` = última + 0.01…, que copian alto, estilos y
  combinaciones de la última; las imágenes de abajo bajan; `campos.lineas.agregadas`), `letraDePartidas` (Arial 9
  centrada, bordes delgados; la orilla conserva un borde más grueso) y `lineaSencilla` (fecha y folio, y la vecina que
  los toca). Estilos derivados con `estilosDerivables` (índices "d0"…; `modelo.estilos` es el envoltorio). V-6 en
  `ensancharPresentacion` (desde `modeloImpreso` en `vale.js`, medido con `medirTexto` del navegador, `anchoDeUnaLinea`
  con memoria): el ancho sale de la columna más ancha de la descripción. `campos.lineas.encabezado` = fila de
  O.C./CANTIDAD… `AIRE_VARIAS_LINEAS` (vale.js): 4 px a las filas que crecen por varias líneas. Fixture: «.» en I8.
- Ronda 26 (fallo reportado): el reporte diario «no se guardaba» tras elegir la carpeta. Edge crea o vacía el archivo
  elegido al aceptar «Guardar como» y, si Windows no lo deja (abierto en Excel, OneDrive), rechaza con `AbortError`
  como al cancelar. `canceloDialogo` (`almacen/archivos.js`) solo acepta el mensaje de cancelación; `elegirDondeGuardar`
  lanza `ErrorEscritura` explicado y `exportarConDialogo` sigue con `{ fallo }`: `Sesion.exportar` lo guarda en otro
  lugar (desde la Ronda 29, Descargas) y devuelve `{ destino, elegido, motivo }` (tarjetas del reporte en ámbar si no
  quedó donde se eligió). El volumen no era la causa.
  Pruebas `guardarComo.test.js` (Sesion con carpeta en memoria: el Chromium de pruebas se cierra al guardar un
  directorio en IndexedDB) y `guardarComo.navegador.mjs`. En el contenedor de la nube, las pruebas `.navegador.mjs`
  corren con `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs`.
- Ronda 27: ◀ ▶ del reporte = ±1 día (`sumarDias`; ▶ hasta hoy). Avisos (`app.js` `Aviso`, `TIPOS_AVISO`,
  `cuerpoDeAviso` quita el título repetido): arriba al centro, ícono por tipo (`ok`, `alerta`, `error`, `info` en
  `iconos.js`), cerrar de 40 px, barra `.toast-tiempo` y `Sesion.pausarAviso` / `reanudarAviso` (mouse o foco).
  Salida (Ronda 35): `quitarAviso` lo marca `saliendo` y lo borra a los `SALIDA_AVISO_MS = 340` (sin animaciones o con
  `prefers-reduced-motion`, de una vez: `animarAvisos`); cada `Aviso` va en `.toast-hueco` (grid `1fr → 0fr`, el
  espacio entre avisos es margen dentro del hueco para que también se cierre; `aria-hidden` e `inert` mientras sale) y
  `.toast` se desvanece con `toast-sale-arriba` / `-abajo`. El cuarto aviso saca al más viejo igual. Prueba
  `avisos.navegador.mjs`. «No se guardó donde elegiste»: `exportarConDialogo` llama `sesion.mostrarDialogo({ tipo: "no-guardado", nombre,
  destino, motivo, causa, reintentar })` → `ui/avisoGuardado.js` (`AvisoNoGuardado`, `CAUSAS`) con los dibujos de
  `ui/ilustraciones.js` (`BarraDeTareas`, `Explorador`, `ubicacionDe`; colores en variables de `.ilus`, claro y oscuro).
  `causaDeError` / `ErrorEscritura.causa` en `almacen/archivos.js`. `Sesion.exportar` ya no avisa con texto.
- Ronda 28 (revisión de FX): `renglonDe(estado, variante, ubicacion, dueno = null)` solo busca partidas del mismo dueño
  y `crearRenglon({ dueno })` pone la marca: `reacomodar` conserva FX; entradas (`opcionesEntraA`, `destinoDe`,
  `conOtroContenedor`) y lo encontrado en conteos usan el del inventario. `destinosDeCodigo` prefiere la partida del
  inventario como sugerida y `entradaConArticulo` nunca elige sola una de FX. `opcionesDeClave`, `destinosDeCodigo` y
  `renglonesDelConteo` traen `fx` (pastilla en vales, entradas y conteo); la hoja de conteo impresa pone `FX · `.
  `candidatos` (justificación) salta salidas de partidas de otro dueño que el corte. `tests/fx.test.js`. Pendientes por
  decidir: P-26 (LOTE FX en vales), P-29 (entradas de FX), P-30 (marcar FX a mano), P-31 (conciliación de FX:
  `corte.dueno` ya existe en el cálculo pero ningún reporte se registra como de FX), P-32 (etiquetas de FX).
- Ronda 29 (fallo reportado con grabación: «Guardar como» en la carpeta de OneDrive no hacía nada y OneDrive subía el
  respaldo de 6.8 MB de cada exportación): `Sesion.exportar` respalda solo si `!respaldoReciente()`
  (`HORAS_ENTRE_RESPALDOS_AL_EXPORTAR = 4`); lo que no quedó donde se eligió y `{ descargar: true }` van a Descargas
  (`descargar`, no la carpeta de OneDrive). `exportarConDialogo`: `vigilarDialogo` (foco de vuelta + 5 s sin respuesta →
  `ErrorEscritura` causa `colgado`; `alLlegarTarde` guarda también en el archivo elegido) y, si se cierra sin archivo,
  aviso *No se guardó…* con la acción **Guardar en Descargas** (`accion.ocupado` = la acción trae su propio indicador).
  `conLimite` / `LIMITE_ESCRITURA_MS` en `escribirEnArchivo` y `escribirEnCarpeta`; `NotAllowedError` «File picker
  already active» = `colgado`. Dibujo `BarraDeTareas({ subiendo })` con el panel de OneDrive (`CAUSAS.colgado`).
  Pruebas en `guardarComo.test.js` y `guardarComo.navegador.mjs` (cancelar, colgado y respuesta tardía).
- Ronda 30 (pedido del usuario): el **reporte diario guarda cada archivo en su carpeta** al pulsar *Descargar* (nunca
  solo). `almacen/destinos.js` (sin navegador): rutas relativas a una carpeta base con `{año}` / `{mes}` / `{mm}` /
  `{nombre_mes}` del **día del reporte** (`carpetasPara`), `abrirRuta` (carpetas reconocidas con `claveCarpeta`: `05.MAYO` =
  `05. MAYO`; crea solo las de año/mes que faltan y nunca una fija; `falta.hay` = parecidas), `proponerRutas` (busca la carpeta
  de cada inventario y de FX por su marca y la de inventarios con años; forma de mes más usada), `rutaDeCarpetas` (lo elegido
  con **Explorar…**, vía `raiz.resolve`), `destinoDe`. Se guarda en la base común (`CLAVE_DESTINOS = "destinos_reporte"`, con
  los handles; fuera del estado y de los respaldos): `Sesion.destinos`, `destinoReporte`, `elegirCarpetaReporte`,
  `explorarRutaReporte`, `fijarRutaReporte`, `elegirLibroVales` (archivo existente con `showOpenFilePicker`: Edge no deja
  elegir el Escritorio ni sus carpetas padre como directorio) y `quitarDestinoReporte`. `Sesion.exportar(…, { enCarpeta })`
  abre/crea el archivo hasta tener el Excel y quita el vacío si falla (resultado `enSuCarpeta`, `nuevas`). UI
  `ui/paginas/carpetas.js`: `guardarEnSuLugar` (permiso primero, dentro del clic; confirma reemplazar; `antes()` del libro de
  vales con vales posteriores; sin destino → `exportarConDialogo`), `VentanaCarpetas` (reporte *Carpetas…*) y `TarjetaCarpetas`
  (*Ajustes*); `generar` / `textoListo` / `carpetaLegible` en `sharepoint.js`; tarjeta con `archivo-destino` y **Guardar como…**.
  *Exportar y enviar* no cambia. Pruebas `tests/destinos.test.js` (carpetas en memoria `tests/ayudaCarpetas.js`, como Windows
  sin distinguir mayúsculas) y Chromium `tests/destinos.navegador.mjs` (carpetas de OPFS; guardarlas en IndexedDB sí funciona
  con el Chromium del contenedor).
- Ronda 31 (fallo reportado: en *Carpetas…* elegir la carpeta base o el libro de vales «no hacía nada»; no se reproduce
  aquí, como «Guardar como» en OneDrive en las Rondas 26 y 29): el explorador se abre con `delExplorador`
  (`almacen/archivos.js`): `vigilarDialogo` (movido ahí; `sharepoint.js` lo reexporta) + `AbortError` → `SinElegir`
  (mensaje con lo que respondió Edge y la salida: arrastrar); si responde tarde, `alLlegarTarde` lo usa. Sesion separa
  elegir de fijar: `fijarCarpetaReporte` (guarda la base antes de buscar; búsqueda con `conLimite`, `error` en el
  resultado), `fijarRutaDesdeCarpeta`, `fijarLibroVales`; `_guardarDestinos` pinta antes de guardar y explica si el
  navegador no lo guarda. **Arrastrar desde el Explorador de Windows** (sin el diálogo de Edge): `ZonaSoltar` en la base,
  cada ruta y cada libro (`DataTransferItem.getAsFileSystemHandle`, pedido dentro del evento; soltar fuera no abre el
  archivo). Resultado de cada acción dentro de la ventana (`.carpetas-resultado`). **Registro** (`almacen/registro.js`,
  sugerencia del usuario): `anotar` en el explorador, permisos pedidos, «Guardar como», escrituras, arrastres, carpetas y
  cada *Descargar* del reporte; localStorage, últimas 300; en *Carpetas…* → *Registro de lo que pasó* con **Copiar
  registro** / **Descargar .txt** (con el entorno: versión de Edge, pestaña o ventana de aplicación, funciones) para
  pegarlo en la conversación. Nunca sale del equipo ni va en respaldos.
- Ronda 32 (fallo reportado: Excel reparaba el inventario del Inventario B y el de FX; el del A, bien; el registro de la
  Ronda 31 confirmó que el explorador de Edge responde `AbortError` aunque se elija y que arrastrar funciona):
  `exportarInventario` — hoja sin partidas = **una fila vacía** en la tabla (Excel no acepta tablas sin datos); totales
  y filas de abajo con `moverFila(…, reubicar)` y `reubicarDespues` (combinadas, formatos condicionales, validaciones,
  `extLst`, vínculos) y otras tablas de la hoja, con `mapaDeFilas` / `reubicarReferencias` (`xlsx/celdas.js`: como Excel
  al insertar/borrar filas, también absolutas; no otras hojas ni tablas). La tabla del inventario es la que tiene
  CODIGO AX. Fixture: `pie_con_formulas` en las hojas INVENTARIABLE de GSM; `tests/inventarioTablas.test.js`
  (`problemasDelLibro`: tablas sin filas, fórmulas con fila 0 / negativa / #REF!, combinadas encima de una tabla).
- Ronda 33 (pedido del usuario): **vale de salida desde otro vale** — lo recibido y entregado el mismo día no se vuelve a
  capturar. `servicios/copiarVale.js`: `borradorDesdeVale(estado, valeId, { usuario })` (borrador nuevo vía `nuevoBorrador`;
  cada partida sale de la partida del inventario a la que entró / de la que salió; si ya no está activa, la de la misma
  variante, luego misma clave o `clavesPropias`, la de más existencia; sin opciones → sin existencia; varias → elegir
  clave, con aviso; cantidad con `cantidadEnInventario` si hubo conversión de UM; O.C. igual; LOTE = NP en entradas, el
  mismo en salidas). De una salida, `conEncabezadoDe`: área (`aplicarPlantilla`), quién recibe, origen/destino y
  observaciones si el área no tiene datos fijos; autoriza y firmas extra solo si el área las muestra. `buscarValesParaCopiar`
  (sin consulta: recibidas hoy por `fechaDelDia` + recientes), `nombreDeVale`, `deVale`, `folioDeVale`. El borrador guarda
  `copia_de: { tipo, vale_id, folio }` (opcional, sin subir formato) y `emitirBorrador` lo anota en la auditoría. UI
  `ui/paginas/copiarVale.js` (`VentanaCopiarVale`, `crearSalidaDesdeVale`, `useSalidaDesdeVale` → `Sesion.abrirBorrador`);
  botones en `entrada.js` / `vale.js`, menú de fila en `historial.js`, pestaña *Desde un vale…* en `vales.js`; ícono
  `copiar`; `.toast-cuerpo` respeta saltos de línea. Pruebas `copiarVale.test.js` y Chromium `copiarVale.navegador.mjs`.
- Ronda 34 (en curso; las etapas 1–4 se hicieron en la rama `ronda-34-vale-salida` y se fusionaron en `main` por pedido
  del usuario, que pidió seguir en `main`; se revisa etapa por etapa, §13 de
  `docs/13-rediseno-vale-salida.md`, diseño en `docs/diseno/ronda-34/`): **vale de salida en 3 pasos**. Etapa 1:
  `servicios/pasosVale.js` (`PASOS`, `pasoDe` — sin paso = 1 —, `faltaParaQuien`, `faltaMaterial`, `faltaParaAvanzar`,
  `estadoDePasos`); `nuevoBorrador` pone `paso: 1` (opcional como `copia_de`, sin subir formato; no pasa al vale emitido).
  UI `ui/paginas/pasosVale.js` (`PasosVale`, `BotonEditar`, `ResumenParaQuien`, `ResumenMaterial`, `enterParaAvanzar`) y
  `EditorVale({ seccion: "datos" | "partidas" | "fotos", faltan })` dentro de cada paso; *Descartar borrador* en la franja
  de pestañas y debajo «Partidas de la entrada E-0001 · Se guarda solo» (decisiones del usuario). Capturas de cada etapa en
  `capturas/ronda-34/etapa-N/` (ignorada por git) con `CAPTURAS=… [CAPTURAS_FILTRO=^paso-1] node --test
  tests/valePasos.navegador.mjs`. Etapa 2 (paso 1): `ui/paginas/paraQuien.js` (`PasoParaQuien`: interruptor *Consumo
  interno* / *Enviar a otro RIG o pozo*, botón de fecha con `showPicker`, `RejillaOpciones` de áreas con teclas 1…0 y de
  destinos, `TarjetaPersona` nombre + puesto con lista «Suelen recibir en…» como `listbox`, firmas extra de NOV, etapa y
  observaciones de la transferencia en el pie fijo). Servicio: `DESTINOS_TRANSFERENCIA` (decisión del usuario: RIG 48, 90,
  165, 256, BASE IXACHI, BASE MARIN; el `ORIGEN_EQUIPO` no se ofrece), `conTipoDeVale` (cambiar de tipo empieza de cero:
  sin área ni destino), `conArea`, `areasConsumo`, `esTransferencia`, `textoObservaciones`; en transferencia falta el
  *destino*. Sin área preseleccionada. Enter en el paso 3 emite (con la confirmación del folio); `enterAlBajar` (captura)
  evita que el Enter que elige en una lista también avance. NOV: la primera tarjeta es «Personal químico». Etapa 3
  (paso 2): `servicios/buscarMaterial.js` (reemplaza `indiceRapido` / `buscarRapido`: `indiceMaterial`, `ALCANCES` de
  «Buscar en», `buscarMaterial` → grupos por código, `ultimasDeArea`, `agregarPartida` con cantidad vacía, `estadoPartida`
  / `contarPartidas`, `partidasDelVale` sin filas en blanco) y `ui/paginas/material.js` (`PasoMaterial`: buscador fijo
  `#buscar-material` como combobox + `listbox` agrupado, ＋ / doble clic / Enter / Shift+Enter, lista del vale con scroll
  propio, Lote y **O.C.** por partida, UM editable solo sin existencia, Tab entre cantidades, Quitar con Deshacer, alto con
  `useAltoDisponible` (sin scroll de la página), < 700 px una columna y la lista desde `.barra-lista`). **Ajuste
  `np_en_lote`** (`AJUSTES` y `VALORES_COMPARTIDOS`, por omisión apagado; tarjeta *NP en el lote* en *Ajustes*):
  `conExistencia` solo pone el NP en el LOTE con él (`npEnLote`); el NP se muestra como referencia. Etapa 4 (con la
  revisión del usuario de la 3): a la derecha dos tarjetas separadas (*Para quién* y *Partidas*); Lote y O.C. ya no se
  ven como campos en la lista (solo en letra chica si tienen); **un solo botón *Editar*** en las partidas: se elige una y
  `EditarPartida` (a la izquierda) cambia su clave u otro material (`conOtraClave`, conserva cantidad, lote y O.C.), lote,
  O.C., UM y la descripción del código; *Terminar* vuelve a la búsqueda de antes (que se conserva; ✕ *Limpiar búsqueda*).
  Clave que no está (`claveNueva` → «Usar «…»», `conClaveManual`, no descuenta), código que no está (`codigoNuevo`,
  `lineaCodigoNuevo`, descripción en la partida, por confirmar al emitir), *Traer partidas de E-0005 · hoy* / *Otra entrada
  o vale…* al vale abierto (`conPartidasDeVale`, `agregarPartidasDesdeVale`, `entradasDeHoy`). **Material de FX: LOTE
  «FX» por omisión** (`conLoteDeFx` en `conExistencia`, decisión del usuario; `lote_fx` marca lo puesto solo). Los cambios
  de partidas se encadenan sobre `actual.current` (dos campos seguidos no se pisan). Etapa 5 (paso 3): `paraEmitir` y
  `pendientesParaEmitir(estado, datos, { usuario, espacios })` en `servicios/pasosVale.js` (sin cantidad → *Ir a la
  partida*; más que la existencia → la justificación ahí mismo, la fila se queda aunque ya tenga texto; fotos del formato
  que faltan bloquean, decisión del usuario; otros errores con el paso de *Corregir*). `ui/paginas/emitir.js`
  (`PasoEmitir`, `PendientesVale`, miniatura `HojasEscaladas` con el HTML real de `sesion.documentoVales` y BORRADOR en el
  folio, una hoja por folio si se divide; `VistaAmpliada` a pantalla completa con zoom 50–200 %, Ctrl ± , *Ajustar al
  ancho*, *Seguir revisando* y *Emitir* siempre a la vista). *Emitir* y Enter solo sin pendientes. Lote y O.C. en el
  resumen solo si tienen algo (decisión del usuario). La página pasa `inicio` a `PasoMaterial` para llegar a la partida.
- Ronda 34, etapa 6 (menú lateral, §7 y §8 de `docs/13`): `Navegacion({ iconos, encima })` en `ui/app.js`; menú de
  íconos = `.navegacion.nav-iconos` (64 px, `--ancho-menu`), completo 236 px; `ANCHO_MENU_COMPLETO = 1280`
  (`useMenuEstrecho`); **Ctrl + B** y el botón `.nav-alternar` (íconos `panelCerrar` / `panelAbrir`) alternan: a lo ancho
  cambian la preferencia (`CLAVE_MENU`), en ventana angosta abren `.navegacion.encima` con `.nav-fondo` (Esc, clic fuera o
  un enlace cierran). `etiquetaEnlace` pone el pendiente en el `aria-label`; `.contador` es un punto ámbar en íconos.
  Sin `.nav-inferior` ni la ventana *Todas las secciones*; `.cuerpo > .contenido` va en la columna 2. `@media
  (max-width: 1279px)` fija `--ancho-menu: 64px` también desde el CSS (el `change` de `matchMedia` llega un cuadro
  después del cambio de tamaño; sin esto el menú completo desbordaba la página por un instante).
- Ronda 34, etapa 7 (limpieza, §11 de `docs/13`): sin *Mi pantalla de vales* (`BLOQUES_VALE`, `preferenciasVale`…)
  ni *Captura de partidas* (`BusquedaRapida`, `indiceRapido`); `servicios/preferencias.js` solo tiene la
  personalización; `migrarEstado` borra `config.preferencias_vale` y `config.captura_rapida` (sin subir formato) y
  `VALORES_COMPARTIDOS` ya no las incluye. Pruebas: `preferencias.test.js`, `catalogos.test.js`, `compartidos.test.js`.
- Ronda 35 (correcciones del usuario, 6 etapas en `main`; ver `docs/08-plan.md` y §14 de `docs/13`): **menú** — la lista
  de íconos ocupa los 63 px (sin barra horizontal) y, con el menú completo, `SelectorInventario({ conEtiqueta: false })`
  va en `.nav-cabeza` junto a *Contraer menú* (`conInventario` = `!compacto`; con íconos o encima, en la cabecera).
  **Paso 1**: *Consumo interno* / *Transferencia*; `firmasDelUltimoVale` (en `aplicarPlantilla`, todas las áreas):
  recibe / autoriza (si el área lo pide) / firmas extra (si las tiene) del vale más reciente del área (`ultimoValeDeArea`,
  NOV sin migrados), con el puesto vigente de la lista, `nombreVigente` (alias) y sin personas desactivadas;
  `conUsoEn(obs, destino, { agregar })` (`nucleo/areas.js`) y `conDestino` (`servicios/pasosVale.js`): la línea «… PARA
  USO EN …» dice el destino (al elegirlo en el paso 1 se agrega si falta; en `aplicarPlantilla` y al corregir, solo se
  reemplaza). **Paso 2** (`servicios/buscarMaterial.js`): sin `ALCANCES` ni `claveNueva`; `buscarMaterial(items,
  { material, dimension })` → grupos `{ codigo, filas, exacto, usar, sinCoincidencia }` (`usar` = «Usar «…» en
  <código>» con `claveEscrita`, si `igualClave` no la encuentra; `junta` quita espacios e iguala comillas),
  `opcionesEnOrden`, `codigoNuevo(estado, material, { dimension })` (con `clave`), `dimensionEnMaterial` (pista para
  pasar lo escrito al otro campo), `codigosConPartidas` para `estadoPartida` / `contarPartidas` sin recorrer el
  inventario. UI `material.js`: `Buscador` de dos campos (`#buscar-material`, `#buscar-material-dimension`,
  `aria-labelledby`), una tarjeta `.grupo-resultados` por código, `FilaEspecial`, `escEnCampo`; al agregar se borra la
  dimensión. `Tecla` / `AyudaAtajos` (`componentes.js`) y el ícono `raton`. **Paso 3**: sin `PendientesVale`; cada
  pendiente trae `corto` y `donde` («quien», «partida» con `uid`, «material», «fotos») y se marca en su fila
  (`ResumenParaQuien({ pendientes, alIr })` con `FILA_DEL_CAMPO`, Autoriza y Etapa en el paso 3;
  `ResumenMaterial({ pendientes, alIr })`: Cantidad · Código y descripción · Dimensión con NP / Lote / O.C.). La
  justificación de lo que sale de más se escribe en el **paso 2** (`.partida-justificar`, `#just-<uid>` en `PartidaVale`;
  el pendiente lleva `paso: 2`) y en el paso 3 solo se lee. Botones del asistente (`.carga-navegacion`, container
  `carga-nav`): uno solo al centro; a ≤ 480 px cada uno a todo lo ancho, el principal arriba.
  **Inicio sin datos** (`inicio.js`): `Bienvenida` con dos caminos y `CarpetaDeTrabajo` (`Sesion.fijarCarpeta` para la
  carpeta arrastrada, `ZonaSoltar`; `#inicio/cero` y `#inicio/respaldo`); `PaginaPrimeraCarga` un paso a la vez (pasa sola
  con los dos Excel, ensaya sola en el 4, la lista de revisión en el 4); sin datos el menú solo lleva a Inicio.
  **Áreas al importar** (paso 2 de la carga): `propuestaDeAreas(vales.plantillas)` / `tipoPropuesto` /
  `conFormatoDeTransferencia` (`servicios/primeraCarga.js`) → `[{ hoja, nombre, tipo, formato, quitada }]`; UI
  `AreasDelLibro` (frascos `FrascoPlantilla` con arrastrar y soltar, `PastillaHoja`, `EditarHoja` en `Ventana`; usa
  `ElegirPlantilla` de `areas.js`). `ejecutarPrimeraCarga(…, { areas })` → `cargarPlantillas`: Consumo interno y NOV son
  áreas (nombre elegido, `hoja_excel` = la hoja); de Transferencia, la del formato es el área y las demás van a
  `config.destinos_transferencia` (fábrica + nuevas); quitada = área `activo: false` (destino quitado: nada);
  `reporte.areas_quitadas` / `destinos_agregados`. Pruebas `areasCarga.test.js` y Chromium `areasCarga.navegador.mjs`.
  **Áreas** (`servicios/plantillasVale.js`, `ui/paginas/areas.js`): `PLANTILLAS_VALE` (Consumo interno = INTERNO, NOV =
  EXTERNO, Transferencia = TRANSFERENCIA), `plantillaVale` / `guardarPlantillaVale` (iguala hoja y observaciones de sus
  áreas vigentes), `nuevaArea` (sin personas), `cambiarPlantillaDeArea` y `usosDelArea` (cuenta migrados por
  departamento); destinos en `config.destinos_transferencia` (`listaDestinos`, `destinosTransferencia(estado, origen)`,
  `esDestinoConocido(estado, …)`, `agregarDestino` / `quitarDestino` / `fijarDestinos`; en `VALORES_COMPARTIDOS`; null =
  `DESTINOS_TRANSFERENCIA`). Sin cambio de formato del estado. Pruebas `plantillasVale.test.js` y Chromium
  `plantillasVale.navegador.mjs`.
- Ronda 36 (fallo reportado: tras un corte de luz una ventana se quedaba en «Cargando…» y las otras decían «ya está
  abierta», sin salida). Causa reproducida: `Sesion.iniciar` esperaba `respaldoAutomatico` y la retención listaba la
  carpeta de OneDrive sin límite. **Arranque:** `Sesion.iniciar({ alPaso, limiteMs })` solo lee lo necesario (pasos
  `datos` / `compartidos` / `carpeta` / `abrir`; lo compartido, el permiso, los destinos, `persist` y `estimate` con
  `conTiempo` / `oSiNo` de `almacen/tiempo.js`, `LIMITE_AL_ABRIR_MS`) y `Sesion.alAbrir()` hace el respaldo del día ya
  dibujada (`ESPERA_RESPALDO_AL_ABRIR_MS`); `aplicarRetencion` y `listarRespaldos` con `LIMITE_RETENCION_MS`.
  **Pantallas** `ui/arranque.js` (sin sesión): `PantallaCarga` (`TEXTOS_PASO`; a los `AYUDA_TRAS_MS` en un paso:
  Recargar, Restaurar un respaldo…, `Diagnostico` = `textoDiagnostico` con el registro, que anota `arranque` / `respaldo`
  / `rescate`), `PantallaYaAbierta` (*Abrir aquí*), `PantallaRobada`, `PantallaError`, `PantallaRescate`. **main.js:**
  `dibujar` (quita el «Cargando…» del HTML la primera vez), `pedirCandado(tomar)` con `{ steal: true }`; si otra ventana lo
  toma, `perderCandado` suelta las bases (`BackendIndexedDB.soltar` → `BaseSoltada` en todo) y muestra `PantallaRobada`;
  sessionStorage `control-almacen:tomar` («Usar esta ventana») y `control-almacen:rescate` (`GSM` o `GSM|sin-copia`:
  modo rescate tras recargar, sin abrir la base antes). **Rescate** `almacen/rescate.js` (Node): `resumenDeDatos`,
  `revisarRespaldo`, `loQueSePierde`, `copiaDeRescate` (respaldo «rescate» a Descargas; ErrorTiempo → recarga sin copia),
  `restaurarDeEmergencia` (sobre la base; si no responde o falla, `borrarBaseIndexedDB` y en una nueva; ErrorRespaldo no
  toca nada). `onversionchange` cierra la conexión que tenía. Pruebas `rescate.test.js` y Chromium `arranque.navegador.mjs`.
  Revisiones del usuario: «Permitir» se quedaba en «Pidiendo permiso…» sin aviso de Edge (el código de pedir permiso
  es el mismo desde F1). `permisoCarpeta(carpeta, pedir, { limiteMs = LIMITE_PERMISO_MS (6 s), alLlegarTarde })` →
  `SIN_RESPUESTA` (anotado en el registro; la respuesta tardía se usa). **Siempre hay respaldo:**
  `respaldoAutomatico({ aDescargas })` (copia interna una vez al día, `_copiaInterna`; archivo en la carpeta con permiso
  o, con `aDescargas`, en Descargas; `respaldoDeHoyEnDescargas` → al tener permiso también a la carpeta; nunca pide
  permiso: `respaldar(…, { pedirPermiso: false })`); `activarCarpeta` sin permiso → a Descargas; `alAbrir` agenda
  `ESPERA_RESPALDO_A_DESCARGAS_MS` (2 min sin permiso → Descargas; `Sesion.cerrar` lo cancela). `BannerPermiso`: una
  línea, *Permitir* o, con `SIN_RESPUESTA`/`denied`, **Elegir carpeta…** (`elegirCarpeta` con `delExplorador`;
  `_usarCarpeta` también para lo arrastrado) y *Respaldo de hoy en Descargas ✓*. Textos de arranque y rescate de una línea.
- Ronda 37 (reporte de pruebas externas, `docs/reporte-pruebas-externas-2026-11-26.md`; pruebas `pruebasExternas.test.js`
  y Chromium `pruebasExternas.navegador.mjs`, una por hallazgo). **Cantidades:** `dec()` nunca lanza (quita el «+»;
  big.js no lo acepta; sin `_`; null con exponente de más de 40); lo escrito por una persona se valida con
  `cantidadEscrita` (solo dígitos y un punto, ≤ 9 enteros y 20 decimales) / `problemaDeCantidad` («falta» | «numero» |
  «cero») y `TEXTO_CANTIDAD_NO_NUMERO` en `validarVale`, `validarEntrada` / `vistaPreviaEntrada`, `validarConteo` /
  `renglonesDelConteo`, `reacomodar`, `estadoPartida` (cuenta como sin cantidad) y `cantidadDe` de Copilot.
  **`SeccionSegura`** (`ui/seccionSegura.js`, límite de errores de Preact alrededor de cada página y de cada sección de
  *Ajustes y más*): «Esta sección falló.» con Recargar, Reintentar y `Diagnostico` (exportado de `arranque.js`); lo anota
  en el registro. **ZIP:** `descomprimir` comprueba tamaño y CRC-32 (`ErrorZip` con `parte`; `TAMANO_MAXIMO_PARTE`,
  razón deflate ≤ 1032); `leerRespaldo` lo dice como respaldo dañado, rechaza manifiesto inválido, elementos que no son
  objeto, vales sin `lineas`, folios que no son enteros, sin `formato` («no contiene datos») e inventario desconocido;
  solo toma plantillas registradas con nombre suelto (sin `/`) y llama `repararSecuencias` (`nucleo/estado.js`: ninguna
  secuencia por debajo del id más alto). `Almacen.restaurar` compara cada plantilla con su `sha256`. **Fechas:**
  `esFechaIso` (`nucleo/fechas.js`, calendario desde 1900) en vales, conteos, entradas, cortes de AX y base oficial;
  `validarVale` y `validarConteo` no aceptan fechas posteriores a hoy (`BotonFecha` con `max`). `nuevoBorrador` pone
  `fecha_elegida` (opcional, sin subir formato); `fechaElegida` (sin la marca: elegida si difiere del día de
  `creado_en`), `fechaDelBorrador` (la elegida o hoy) y `conFechaElegida` en `emitirBorrador`, `paraEmitir` y el paso 1.
  **Cierre del día por fecha:** `salidasAlCierre` (fecha ≤ día; sin fecha, por folio; `fuera` = folios menores de otro
  día) en `estadoAlCierre` (`salidasFuera`), `reporteDelDia` (`corte.salidasFuera`, `despues`) y `describirCorte`;
  `valesPorEnviar` / `registrarEnvio` / `BotonSubido` con `hastaFecha`. **Partida quitada:** `validarVale` rechaza una
  existencia con `activo: false` salvo en las partidas que el vale corregido ya tenía; pastilla *Ya no está en el
  inventario* en el paso 2. **Robustez:** `cortarCelda` / `MAXIMO_CELDA` (`xlsx/xml.js`) en `plantilla.js` y `nuevo.js`;
  `nombreConFecha` reemplaza el último bloque de dígitos que es fecha (DDMMAA, AAAAMMDD o DDMMAAAA; si no hay, la
  agrega); `sinPrefijoPrincipal` en `LibroLeido.texto` (`<x:sheetData>`); `leerJsonTolerante` vuelve el RangeError
  `ErrorJson`. El código de barras sin acentos ya avisaba en el editor (sin cambio).
- Ronda 38 (fallo reportado con grabación y el registro de *Carpetas…*): tras el apagón, los handles guardados antes
  (carpeta base del reporte, libros de vales) quedaron **perdidos**: `queryPermission`, `isSameEntry`… nunca responden y
  guardarlos en IndexedDB junto con otros falla todo (`DataError` «Failed to write blobs»). `almacen/archivos.js`:
  `LIMITE_CONSULTA_MS = 2500`, `responde(handle)` y `estaPerdido` (WeakSet de la sesión o la marca guardada
  `marcaPerdido` = `{ perdido: true, kind, name }`; si contesta tarde, deja de estar perdido); `permisoCarpeta` devuelve
  `SIN_RESPUESTA` al momento con un perdido y marca el que no contesta la consulta. `Sesion`: `revisarDestinos()` (la
  página del reporte lo corre al abrir), `_mismaBase` con límite y sin perdidos, `_raizUsable`, `_guardarDestinos` (si
  falla: los perdidos se cambian por su marca y se reintenta; si la común sigue sin guardar, en la base del inventario
  con `guardado_en`) y `_leerDestinos` (la más reciente de las dos), `elegirLibroValesGuardando` («Guardar como» con el
  nombre del libro, ya con permiso de escribir). `guardarEnSuLugar`: con un perdido, `elegirOtraVez` en el mismo clic
  (base: `elegirCarpetaReporte` y sigue; libro: `elegirLibroValesGuardando` y `generar`); si la consulta no contesta,
  aviso `textoPerdido` con *Elegir la carpeta…* / *Elegir el libro…*. `textoDestino` y `EstadoPermiso` lo marcan.
  Pruebas en `destinos.test.js` (`perdido()`, `baseComunDeEdge`).
- Ronda 39 (entregada, en aceptación; se hizo en la rama `desarrollo` y se fusionó en `main`; especificación
  `docs/14-rediseno-entradas-y-correccion.md`, maquetas `docs/diseno/ronda-39/`, plan por etapas en §14): **vale de
  entrada en 4 pasos y corrección en la revisión**.
  Etapa 1 (§1, marco sin scroll de página): `html, body` sin desplazamiento con la herramienta abierta
  (`:has(.marco)`; el arranque y el rescate sí se desplazan; al imprimir se quita); `.marco` de `100dvh` en columna,
  `.cabecera` y `.navegacion` ya no son `sticky`; **lo único que se desplaza es `.cuerpo > main.contenido`** (dentro,
  `--alto-cabecera: 0px` para lo pegajoso; el ancho máximo de 1400 px va como relleno derecho para que la barra quede
  en la orilla). El menú no se desplaza: con poca altura se compacta (`max-height: 680px` / `560px`). `ui/desplazamiento.js`
  (`areaDeTrabajo`, `irArriba`, `desplazamiento`, `desplazarA`) sustituye a `window.scrollTo` / `scrollY` (marco, memoria
  del historial, entradas, inventario, primera carga, vale, `useAltoDisponible`). Prueba Chromium `marco.navegador.mjs`
  (todas las secciones a 1440×900, 1440×700 y 768×700, arriba y desplazadas hasta abajo); las que medían la página
  ahora miden el área de trabajo.
  Etapa 2 (§3, §4, §11): `servicios/pasosEntrada.js` (`PASOS_ENTRADA`, `pasoDeEntrada` — sin paso = 1 —,
  `faltaDeDondeViene` = los errores de encabezado de `validarEntrada` con texto corto, `faltaMaterialEntrada`,
  `faltaParaAvanzarEntrada`, `origenesFrecuentes` (botones de *Viene de*: más usados, luego más recientes por hora y
  folio), `puestoDeQuienEntrega` / `quienesEntregan`, `leerRespuestaCopilot` = `aplicarEntradaIA` sin guardar);
  `nuevoBorradorEntrada` pone `paso: 1` (opcional, sin subir formato; no llega a la entrada). `estadoDePasos(actual,
  pasos)` y `PasosVale({ lista, etiqueta })` sirven para los 4 pasos (`.pasos-4`). UI `ui/paginas/deDondeViene.js`:
  `PasoDeDondeViene` (franja *Llenar con Copilot*, `RejillaOpciones` de orígenes + «Otro origen…» `#viene-de`, folio,
  fechas, Recibe = en turno, Entregó nombre + puesto que se llena con el último; observaciones en el pie; lo que falta
  se marca al pulsar *Continuar* o Enter, que no se deshabilita, y el foco va al primero: `FOCO_DE_DONDE_VIENE`),
  `ResumenDeDondeViene` (con *Editar*) y `VentanaCopilotEntrada` (3 pasos con ✓, *Pegar* o Ctrl + V en la ventana
  —listener en `useLayoutEffect`—, lo leído en verde sin guardar; *Ver las partidas →* lo aplica y pasa al 2 solo si
  el 1 está completo; si no, se queda en el 1 con lo que falta marcado). `PaginaValesEntrada`: franja de borradores con
  *Descartar borrador*, «Se registrará como E-000N · Se guarda solo», `#paso-entrada`; sin *Elegir modo* ni la guía de
  Copilot. `PasosCopilot` (capturaIA.js) se queda: lo usa la captura del conteo (`CapturaIA`).
  Etapas 3 a 5 (§5–§7): el paso 2 decide **qué** entra y el 3 **dónde**; la partida acomodada lleva su destino como
  siempre (`existencia_id` o `ubicacion_id`), así que `validarEntrada` / `confirmarEntrada` no cambian. Servicios:
  `servicios/acomodoEntrada.js` (`contenedoresDe` = los de `ubicacion.contenedor` con sus hojas INV/CONS, pueden ser más
  o menos de 5; `acomodoDe` → sin_existencia | falta (código o clave) | pendiente (`donde`) | acomodada (`ya` = ★, `fx`);
  `acomodar(…, numero)` en la hoja de su `clase` (si no la hay, `ErrorAcomodo`), `desacomodar`, `acomodoAutomatico` (★:
  su variante vive en un solo contenedor de su tipo; lo de FX nunca solo), `conTipo` (§5.1 / §11), `avanceAcomodo`) y
  `servicios/materialEntrada.js` (`tipoInicial`: existencia → regla de 3 dígitos → `config.tipo_partida_entrada`, CONS de
  fábrica; `tipoDeLinea` con su nota; `partidaDesdeResultado`: la fila elegida = esa partida del inventario, artículo sin
  partidas = sin existencia con la U.M. de los vales (`umDeLosVales`), «Usar «…»» y código nuevo = variante nueva;
  `conCamposEditados` (§5.2, conserva cantidad / tipo / lote / O.C., queda revisada; el mismo material no se mueve);
  `prepararDeCopilot` (tipo, acomodo solo con un contenedor, `ia_leyo` de lo dudoso); `porRevisar`, `filtrosDeMaterial`).
  `pasosEntrada.js`: `faltaAcomodo` (del 3 al 4) y `antesDeRegistrar` (revisado / informa / bloquean con paso, campo y
  `uid`); `leerRespuestaCopilot` pasa las partidas por `prepararDeCopilot` (`conNombres` ahora se exporta de capturaIA).
  UI: `ui/paginas/materialEntrada.js` (`PasoMaterialEntrada`: izquierda *De dónde viene* + *Agregar partidas* con el
  estado de Copilot y el `Buscador` / `Resultados` de salida con `entrada` —exportados de `material.js` junto con
  `useBusqueda`, `useAltoDisponible`, `enfocar`…—; derecha la lista sobre gris con tarjetas `.tarjeta-entrada` (cantidad
  y U.M. —se escribe si no es de una variante del inventario—, qué es, `InterruptorTipo`, Editar, ×, Solicita y O.C. en
  ámbar si faltan), filtros Todas / Por revisar / Sin O.C. / Sin solicitante y el pie fijo; `EditarPartidaEntrada` a la
  izquierda con *Cancelar · Esc* y *Listo*; *Agregar partidas* plegable a ≤ 899 px), `ui/paginas/acomodo.js`
  (`PasoAcomodo`: contenedores como `tablist`, teclas 1…9, ↑ ↓ entre casillas, *Faltan* arriba y *Ya en el #X* plegado
  con más de 5, avance, sin existencia en pastillas oscuras, `aria-live`; `PuntoTipo`) y `ui/paginas/registrarEntrada.js`
  (`PasoRegistrar`, `DondeQuedo` agrupado por contenedor con hay → queda, `ResumenOrigenEntrada`, `AntesDeRegistrar`;
  se reusan en la corrección). Las clases de la tarjeta llevan `-entrada` (`.cantidad-entrada`…): las de salida
  (`.partida-cantidad`) traen `grid-area`. Pruebas `materialEntrada.test.js` (3 y 7 contenedores) y Chromium
  `entradaPasos.navegador.mjs` (los 4 pasos), `entradasMaterialNuevo` y `descripcionCodigo` (editar la partida).
  Etapa 6 (§8, corrección en la revisión): `ui/paginas/correccion.js` (`CorreccionSalida({ vale, quitar })`,
  `CorreccionEntrada`, `FranjaCorreccion`, `TarjetaCambios`): abre en la revisión (salida: `ResumenParaQuien` +
  `ResumenMaterial` + las fotos con `FotosDelFormato` (etapa 7); entrada: `ResumenOrigenEntrada` +
  `ResumenMaterial` + `DondeQuedo`), lo que cambió en ámbar (`cambiados` / `cambios` / `cambiadas`: la cantidad anterior
  tachada), *Cambios · N* con las frases de `resumenCambios` / `resumenCambiosEntrada`, *En el inventario* y el motivo que
  se llena solo; *Guardar* sin cambios no se puede. «Editar» abre el paso en modo corrección con *Listo*: `PasoParaQuien({
  correccion })` (además *¿Quién entregó?*, *Origen y destino* si el área no los fija, y autoriza / firmas extra que el
  vale migrado traiga aunque su área no las pida), `PasoMaterial({ excluirValeId, historial })` (en gris *Sin ligar al
  inventario · anterior al conteo*), `PasoDeDondeViene({ correccion: { excluirValeId, maxRecibido } })`,
  `PasoMaterialEntrada` sin Copilot y `PasoAcomodo({ excluirValeId })`. `servicios/correccion.js`: `encabezadoCambiado`,
  `partidasCambiadas`, `efectosEnInventario` («Regresa 1 PZA a #1 Cons. (queda 20)», «Suma» / «Resta», «Partida nueva en
  …»; nada en un vale anterior al conteo). Mientras se corrige no se ven *Imprimir* ni la bitácora. Las páginas `vale.js`
  y `entrada.js` ya no usan `EditorVale` completo ni `EditorEntrada`. Pruebas `correccion.test.js` y Chromium
  `correccion.navegador.mjs`; `puestosHistorial`, `descripcionCodigo` y `menuContextual` siguen el flujo nuevo.
  Etapa 7 (§10 y §0): **tipo de las partidas nuevas** — `AJUSTES.tipo_partida_entrada` (`tipo: "opcion"`, `CONS` |
  `INV`, de fábrica `CONS`; `fijarAjuste` rechaza otro valor) en `VALORES_COMPARTIDOS` (el mismo en los dos inventarios),
  tarjeta *Partidas nuevas en las entradas* (`TipoPartidaEntrada` en `ajustes.js`, `Segmentos` «Entran como»); lo lee
  `tipoPorDefecto`. **Limpieza:** sin `EditorVale` (las fotos del formato van en `FotosDelFormato({ datos, alCambiar })`
  de `vales.js`, que usan `emitir.js` y `correccion.js`) ni `EditorEntrada` (con sus modos, la barra de pendientes,
  *Copiar partidas de un vale de salida* —`datosDeDevolucion` sigue en el servicio— y *Crear material nuevo*); estilos
  sin uso podados. Se recuperó lo que solo tenía el editor viejo: «¿Es la misma que…?» en la tarjeta de una variante
  nueva (`parecidaDe` = la más parecida con partidas de `variantesParecidas`; **Usar esa** = `conVarianteParecida`, que
  conserva cantidad, solicita y O.C. y toma el tipo de su hoja) y **Alt + N** (`useAtajo` en `PasoMaterial` y
  `PasoMaterialEntrada`: al buscador; en salida termina la edición, en entrada no hace nada mientras se edita). Pruebas en
  `materialEntrada.test.js`, `catalogos.test.js`, `compartidos.test.js` y Chromium `entradaPasos` / `valePasos`.
- Ronda 40 (revisión pedida por el usuario): **inventarios de otros pozos** (RIG 48 y RIG 90, revisados solo en local;
  nunca se suben). No cargan porque `leerInventario` exige hojas `CONTENEDOR #n INVENTARIABLE|CONSUMIBLE` con los 10
  encabezados en la fila de la tabla, y el exportador exige tablas y columnas A–J. Análisis, opciones y lo que haría
  falta en `docs/15-inventarios-de-otros-pozos.md`; decisiones P-33 a P-38 en `docs/09`. **Logos del reporte diario:**
  con un logo en el encabezado de página (`&G` + `<legacyDrawingHF>`) la exportación lo conserva (no se reprodujo la
  pérdida; falta el archivo del usuario). Corregido `moverNotas`: el VML de las notas es el de `<legacyDrawing>`
  (`vmlDeNotas`), no el primero de la hoja (podía ser el del logo). Prueba en `exportadores.test.js`
  (`conLogoEnEncabezado`: VML con prefijos `v:` / `x:` como Excel; el de openpyxl usa otros y no se mueve).
- Ronda 41 (pedido del usuario: auditar y corregir el sistema de diseño): `docs/16-sistema-de-diseno.md` (auditoría
  48 → 82/100, tokens, componentes y reglas). Tokens al principio de `src/estilos.css`: colores fijos de cada inventario
  `--dlta*` / `--gsm*` / `--fx*` (`--primario: var(--dlta)`; `:root[data-inventario="GSM"]` lo cambia a `var(--gsm…)` sin
  repetir el oscuro), `--borde-campo` (orilla de campos a 3:1, una regla base para `input, select, textarea`), `--papel*`,
  `--velo*` / `--sobre-velo*`, letra `--letra-1…14` (1rem = 15 px), radios `--radio-chico…--radio-pastilla`, sombras
  `--sombra-flotante` / `-ventana` / `-hoja` / `-aviso`, capas `--capa-*` y `--dur-*`. Botones: `:hover:where(:not(:disabled))`,
  `boton-peligro` con hover, `.deshabilitado` sin eventos. Puntos de quiebre 899 / 699 (sin 900 / 700 sueltos). Se quitaron 26
  clases y `--vale-descripcion` sin uso, y se corrigieron 19 textos con palabras pegadas por htm. Prueba
  `tests/sistemaDiseno.test.js` con `tests/ayudaDiseno.js` (lee el CSS y las plantillas como htm, sin dependencias). Pendiente
  (§6 de docs/16): avisos con `ok` / `alerta` en lugar de `exito` / `advertencia`, tokens de espacio.
- Ronda 42 (pedido del usuario con capturas, §5.2 de docs/14): en `EditarPartidaEntrada` **Listo** va en la cabeza junto
  a *Cancelar · Esc* (`.panel-editar-botones`: `boton-listo-edicion` relleno, `boton-cancelar-edicion` con orilla) y la
  cabeza es `sticky` con `top` negativo igual al relleno (−16 px en el panel; −18 px a ≤ 899 px, donde el panel va con
  `overflow: visible` y se desplaza el área de trabajo); sin pie; *No lleva existencia* antes de las claves. **La
  descripción sigue al código:** `conCamposEditados` usa la del catálogo si el código está y la escrita solo para un
  código nuevo; `camposDeLinea` da `descripcion` vacía si el código de la partida está en el catálogo (no se lleva a otro
  código); `conRenglonExistente` solo conserva la de la partida si es del mismo código. Una partida que ya tenía la de
  otro código se corrige con *Editar* → *Listo*. Pruebas `materialEntrada.test.js` y Chromium
  `editarPartidaEntrada.navegador.mjs` (con `CAPTURAS=<carpeta>`: a 1440, 1147 y 820 px).
- Ronda 43 (pedido del usuario): **cambiar de inventario sin salir de la sección**. `rutaEnOtroInventario(hash, { vacio })`
  (`ui/app.js`): la misma ruta (`#reporte/<día>`, `#vales`…); `#vale/n` → `#historial/salidas`, `#entrada/n` →
  `#historial/entradas`; sin datos lo que los requiere → `#inicio` (y `#carga` / `#inicio/<camino>` solo sin datos).
  `main.js`: `cambiarInventario(id, { pagina })` → `abrirInventario(id, { ruta })`, que pone la ruta ya abierto y antes de
  dibujar (si no abre, no cambia). `Sesion.pestanaInicial(coleccion)` / `recordarPestana` (mapa del módulo por inventario,
  solo en la pestaña): *Vales de salida* y *Vales de entrada* abren el borrador que tenían abierto. `SelectorInventario`
  devuelve el foco a la opción activa. Pruebas `cambiarInventario.test.js` y Chromium `cambiarInventario.navegador.mjs`.
- Ronda 44: sistema de diseño **Anaquel**, fases 0–4. **Descartado por completo por el usuario (2026-12-25)**: «todo está muy
  sobrecargado». No se continúa. Su código (`src/anaquel/`, `src/pantallas/`, `src/muestra/`) sigue en la herramienta hasta que lo
  nuevo lo sustituya; de `docs/sistema-de-diseno/` sirve la investigación (`auditoria.md`, `fuentes.md`).
- Ronda 45 (en curso, pedido del usuario): **rediseño completo de la interfaz, desde cero, con Raora**, su propio sistema de diseño
  (skill `raora:raora` de su cuenta). Tres prototipos navegables: *Días* (recomendado), *La mesa* y *Mostrador*. Todo en
  `docs/17-rediseno-raora.md`. **Falta que el usuario elija: no construir el rediseño antes.** Los flujos de vale de salida (3 pasos) y de
  entrada (4 pasos) se conservan, salvo que elija una de las maneras nuevas; las demás **pantallas y menús** se pueden replantear. Servicios,
  datos, exportación y reglas se quedan.
  - Los prototipos se entregaron en la conversación (`propuestas-3.html` y `fuentes-del-prototipo-3.zip`, con `RAORA-PROPUESTAS.md` y su añadido);
    una sesión nueva tiene que pedírselos al usuario. Su código y el de Raora no se suben sin su permiso (el repositorio es público).
    Desde la Ronda 47 sus datos de ejemplo son inventados. **Las entregas anteriores (`propuestas.html`, `propuestas-2.html` y sus fuentes) llevan
    datos de un respaldo real: no se suben nunca**, ni con permiso para el código.
  - El usuario pidió además propuestas de rediseño para los **pasos** de salida (3) y de entrada (4): ya están en los prototipos (§11 de `docs/17`),
    *El talonario* (recomendado en las dos), *La libreta* y *De corrido*, que se combinan (la salida de una, la entrada de otra). **Falta que elija
    también eso.** Las piezas que faltan en Raora las hace otro agente suyo (`RAORA-PROPUESTAS.md`, entregado en la conversación; no va al repo).
- Ronda 46 (pedido del usuario: «ahorita enfócate en los errores»): **los diez fallos de `docs/17` §10, corregidos** (lista en `docs/08-plan.md`).
  - **Cantidades:** `nucleo/decimal.js` `sinMiles` / `conPunto` / `textoCantidadNoNumero` (lo que escribe una persona: `1,250` no pasa) y
    `numeroDeArchivo` (celdas y archivos: `1,250` = 1250; lo usan `decimal`, `separarCantidad` y `cantidadAplicada`). Todo campo de cantidad es
    `CampoCantidad` (`ui/componentes.js`): muestra lo tecleado, entrega con punto y ofrece «Sin coma: 1250» (`<id>-sin-coma`; Tab va primero ahí).
    `jsonTolerante` conserva como texto un número sin comillas que no lo es del todo (`1,250 PZA`, `12 000`, `2 1/2`). Todo lo que compara
    una partida de vale con la existencia pasa por `cantidadEnInventario` (la partida pudo cambiar de unidad después).
  - **Conteo abierto:** `reacomodar(…, { contado: "antes" | "movido" | { desde, hacia } })`, una respuesta por cada contenedor ya contado
    (`movimientoEnConteo` → `contadas` e `impide`; lo anotado como encontrado en el destino pasa a contarse en la partida nueva; lo movido sin
    haber preguntado, `movimientosDuranteConteo`, sale como aviso en el conteo);
    `repetidosDelConteo` (lo encontrado que ya tiene partida o se repite: error `repetida` y botón que la resuelve); una partida contada no
    cambia de unidad (`contadaEnConteo`) ni se quita al corregir su entrada; los filtros fijan sus partidas al ponerse (`enVista`). Copilot:
    con varias partidas de la misma dimensión decide el NP y, si no se sabe, lo dice; la misma respuesta cargada dos veces no repite lo
    encontrado y una partida que viene dos veces se suma y se dice (`dudosos`).
  - **Medidas (formato 19):** `claveEstricta` conserva el punto decimal y el entero de un mixto (`juntarMixtos`); `recalcularClaves` en
    `migrarEstado`, que además revisa las claves en cada apertura (3 ms) y las corrige si no son las de la regla vigente; los vales asignados y
    los vínculos de cada corte siguen a la partida que se separa. `enUso(variante)`: una variante dada de baja que vuelve a tener partidas
    queda activa. `buscarMaterial` compara además con `claveEstricta`, y una fracción se busca
    entera (`traeEntera`). Los folios de la base se comparan con `claveFolio`: no son medidas.
  - **AX:** ya no hay `PUNTAJE_SEGURO`; `emparejar` marca `segura` (`mismaEscritura`, `dicenLoMismo`: mismos números y letras, nunca con el Tamaño
    cortado a 10 ni con otra unidad; `valorDe` solo calcula fracciones de pulgada: `12/3 AWG` no es `4 AWG`) y es lo único que toca
    `confirmarSeguras`. En *por artículo*, `variantes` es un número, no una lista.
  - **Etiquetas:** la marca de cada entrada lleva `lineas` (opcional; sin ella vale por toda la entrada); `estadoEtiquetas(estado, vale)`.
  - **Paso 2:** `useEnterAgrega` (el segundo Enter va a la cantidad) en salida y entrada; `partidasRepetidas` (la misma `existencia_id`, o código y
    clave si no lleva existencia).
  - **Escritura:** `enMayusculas(campo)` (`ui/componentes.js`; `Combo` y `CampoSugerido` con `mayusculas`) pone las mayúsculas en el mismo
    `onInput` y conserva el cursor: nunca `value.toUpperCase()` hacia un `value` controlado. Un campo atado a `sinEtapa` / `conEtapa` guarda
    aparte lo tecleado (`tecleadas` en `paraQuien.js`): recortan la orilla y se comían los espacios.
  - **Otros:** `problemaDeFolioCorte` (auditoría); `Sesion.revisarDia` (respaldo del día con la ventana abierta varios días: cada 15 min y al volver
    a la ventana); `descargasDe` / `recordarDescarga` (hora en las tarjetas del reporte); `DatosMasNuevos` (una versión vieja no abre datos de una
    más nueva). Pruebas: `comas`, `conteoAbierto`, `medidas`, `corteAuditoria`, `etiquetasParciales`, `respaldoDelDia` y `azar` (secuencias
    al azar contra un almacén llevado aparte; más con `AZAR=2000`) (`.test.js`) y en Chromium `comas`, `conteoAbierto`, `conciliacionVistas`, `dobleEnter`, `avisosGuardado`. Pendientes: P-39 (fechas de un día para otro) y
    P-40 (lo que lee Copilot y no cuadra).
- Ronda 47 (pedido del usuario; solo en los prototipos, la herramienta no cambió): cargar respaldos de verdad, DLTA y GSM **a la vez**, y datos de
  ejemplo inventados. **Dos maneras de cargar que no se mezclan** (así lo pidió, y vale para el rediseño): el respaldo `.zip` **reemplaza todo**; el
  Excel de vales `.xlsm` **solo agrega** los que faltan; cada una para DLTA, GSM o los dos (`docs/17` §7). Pendiente P-41 (folio repetido entre la
  herramienta y el Excel: hoy ese vale se queda fuera sin aviso).
- Ronda 48 (pedido del usuario; **aceptada** el 2026-12-30, 0.3.1 en producción): **la herramienta se actualiza sola con GitHub**, mismo repositorio público, sin
  bloqueo y con una **frase** la primera vez en cada computadora. Todo en `docs/18-llave-y-actualizaciones.md`.
  - `src/llave/` (`formato.js`: cifrado y lectura, Node y navegador; `llave.js` / `.html` / `.css`: la página) → `AbrirAlmacen.html` (canal
    `produccion`) y `AbrirPruebas.html` (canal `pruebas`, rama `main`, bases con sufijo `-pruebas` vía `conCanal`, respaldos `PRUEBAS_…`).
    Publica `versiones/version.json` + `motor.almacen` (la herramienta cifrada con `versiones/cerradura.json`; publicar no usa la frase).
  - En la herramienta: `almacen/llave.js`, `almacen/actualizacion.js` (`Actualizador`), `ui/actualizacion.js` (`BannerActualizacion`,
    `TarjetaVersion`, `BuscarVersion` en las pantallas de error), `Sesion.antesDeCambiarVersion` y copia interna antes de convertir los datos.
    `main.js` termina con `llave()?.listo()`: sin esa señal la llave da la versión por mala. Sin llave, todo igual que antes.
  - Se baja al buscar y se estrena con **Actualizar** o al volver a abrir; nunca a medio trabajo.
  - **La frase nunca se escribe en el repositorio**: la tiene el usuario.
  - Pruebas `llave.test.js` y Chromium `llave.navegador.mjs` (`CAPTURAS=…`).
- Antes de empezar cada fase nueva, confirma que el usuario dio luz verde. Siguiente: la elección de la Ronda 45; después, preguntar por la F5
  (piloto en paralelo, ver `docs/08-plan.md`).
- Formato del estado: `FORMATO_ESTADO = 19` (`src/nucleo/estado.js`, `migrarEstado`; el 19 vuelve a calcular las claves de medida, Ronda 46; el 18, base oficial: `existencia.dueno`, partidas de baja y el conteo `tipo: "AUDITORIA"`). El 3 agregó el tipo de área y la etapa de perforación; el 4, firmas extra, puesto de autoriza, fotos y quitó el folio mínimo (las áreas se completan leyendo otra vez la plantilla en `Almacen.iniciar`); el 5, `borradores_entrada`, `conteo_en_curso`, `reacomodos` y `alcance` de los conteos; el 6, `cortes_ax`, `equivalencias_ax` y `config.almacen_ax`; el 7, `seguimientos_base` (archivo de vales de la base); el 8, `corte.asignaciones` (vales asignados a faltantes); el 9,
`config.inventario` (ids de `src/nucleo/inventarios.js`; los estados anteriores usan el inventario predeterminado) y, opcional, `config.vale_impreso` (textos y logos al imprimir); el 10,
`etiquetas` (`{ material, ax }` por imprimir) e `impresiones_etiquetas` (bitácora); el 11, ids `INV-n`, `origen.inventario`,
`vales: [{ inventario, vale_id, emitido_en }]`, `origen.emitido_en`, `etiquetas.cambiado_en` y `juntar` (Ronda 21); el 12
completa `emitido_en` de las marcas propias que no lo traían (una marca con `emitido_en` sin definir se reconoce por id: `marcaDe`); el 13,
`vale.fecha_recibido` en las entradas (las registradas = su `fecha`; los borradores = hoy).
- El 14 reúne ambas ramas: conserva los marcadores de correcciones generales y agrega la fecha mínima de justificantes de cada corte AX. Los estados 10 de la rama de vales también reciben la lista de etiquetas y las migraciones posteriores.
- La rama de vales incorporó en su formato 10 `vale.campos_encabezado_corregidos` y el marcador opcional `firmas_por_posicion`: las correcciones generales conservan las partidas y sus `encabezado_original`; la exportación aplica el encabezado vigente sólo a los campos elegidos. Los puestos y observaciones vacíos marcados tampoco heredan texto al imprimir.
- Mejoras de captura y ventanas: primera carga en tres pasos con revisión desplegable; navegación lateral contraíble (desde la Ronda 34, etapa 6: íconos por debajo de 1280 px, sin barra inferior; ver abajo) (`app.js`, `estilos.css`). Transferencias protegen observaciones con edición explícita y separan su etapa sin fijar origen/destino. Entradas guardan `material_nuevo` opcional en borrador; el NP vacío se compara exactamente y no hereda otro NP, también en `capturaIA.js`.
- Conteos (formato 17): `conteo_en_curso.correcciones` permite cambiar dimensión/NP o quitar una partida desde el borrador, con revisión y confirmación; migración de 16 agrega `[]` a un conteo en captura. Sólo clave conserva cantidad/conteo_id/saldo. Quitar guarda `activo_anterior` y cero, conserva id/vales; `estadoAlCierre` restaura actividad para reportes anteriores. Las correcciones se registran en `conteo.correcciones` y auditoría. Pruebas de servicio y Chromium en `conteos` / `conteoCorrecciones`.
- Nombre del libro de Inventario B: `Almacen.nombreExportacion` y `Almacen.exportar` usan `VALES DE SALIDA <inventario>` con la extensión original, incluidos Reporte diario y Guardar como. Inventario A conserva su nombre de plantilla.
- Historial: `servicios/correccionLotes.js` permite corregir datos generales de entradas y salidas en un solo `Almacen.modificar`, con revisión y motivo. Personas propaga puestos sólo tras confirmación (`guardarPersona` con `{ actualizarVales: true }`). La impresión mide las claves largas y las descripciones (`ajustarAlturasClaves` en `impresion/vale.js`; la descripción se parte en líneas aunque su celda del formato no tenga ajuste de texto y conserva su alineación), amplía sus filas y recupera espacio de filas vacías sin cambiar la plantilla guardada.
- Descripción de los códigos: `servicios/articulos.js` (`corregirDescripcion`, `bitacoraDeDescripcion`) cambia `articulos[codigo].descripcion` (mayúsculas, sin espacios sobrantes), lo deja en `auditoria` (`articulo` / `CORREGIR_DESCRIPCION`) y actualiza las partidas de borradores de salida, entrada y conteo que traían la anterior; los vales emitidos no se tocan. No cambia el formato del estado. UI: `ui/paginas/descripcion.js` (`EditorDescripcion`, `BotonDescripcion`: lápiz junto a la descripción en *Editar* de la partida —`EditarPartida` de salida y `EditarPartidaEntrada`, también al corregir—, los encontrados del conteo y el inventario, que además lo tiene en el menú contextual); cada paso la copia a sus partidas con `conDescripcion` y `BotonDescripcion` llama a la versión más reciente al terminar. `resumenCambios` / `resumenCambiosEntrada` reconocen el cambio de descripción de una partida (con otro código no se repite). `exportadores/inventario.js` reescribe `ARTICULOS_MX` también cuando alguna descripción difiere de la de la plantilla. Pruebas `articulos.test.js` y Chromium `descripcionCodigo.navegador.mjs`.
- Corrección individual del historial: el editor permite cambiar `entrego_puesto` también en migrados; el resumen reconoce el cambio de puesto y la impresión respeta vacíos explícitos mediante los marcadores existentes. Los roles de firmas por posición se conservan. Cambiar sólo el encabezado conserva las partidas originales.
- Navegación del historial: memoria de filtros, pestaña, filas desplegadas y scroll por inventario y tipo de vale en `ui/memoriaHistorial.js`, fuera del estado de negocio. El marco captura la posición antes de navegar y la lista la restaura después de renderizar; quitar filtros vuelve al inicio. No cambia el formato de respaldos.
- Reporte diario Inventario B: `exportadores/vales.js` hace visibles las filas de DIARIO, limpia filtros y ordenaciones activos de la plantilla y actualiza los rangos de sus tablas relacionadas y autofiltros; conserva las vistas personalizadas, totales, macros y partes ajenas. Así los vales nuevos no quedan ocultos ni fuera de una tabla antigua. Pruebas sintéticas `reporteGsm.test.js` y descargas reales en Chromium `reporteGsm.navegador.mjs` (2964 → 2930 → 2964 según el día, con control Inventario A). No cambia el estado ni su formato.
- Fusión con etiquetas: `corregirInventarioParaAx` prepara una etiqueta de Material por partida física modificada al emparejar con AX (individual, seguras o solo en físico). `useCorreccion` retira esas etiquetas al deshacer y conserva el resto de la lista.
- AX con varios NP: `emparejar` agrupa todas las variantes exactas de una dimensión y unidad (`misma_dimension`), dando prioridad a las partidas con Color y conservando el físico una sola vez en duplicados de AX. `servicios/vinculosAx.js` permite elegir variantes por corte con revisión del resultado completo, auditoría y Deshacer protegido; `ui/paginas/fisicoAx.js` se abre en Justificar y la vista por partida del Reporte AX / Diferencias. Formato 15: `corte.vinculos_fisicos`; migración desde 14 agrega `[]`. Los vínculos reservan sus variantes antes del automático, siguen `unida_a` y, si pierden una referencia, quedan por confirmar. El vínculo simple conserva cantidades, claves, vales y etiquetas. Regresión unitaria y en Chromium: `tests/conciliacionGrupos.*`.
- Revisión AX: `servicios/correccionAx.js` simula sobre una copia el resultado y las etiquetas de una corrección individual o de corregir y vincular varias partidas. La selección ofrece corregir las claves y preparar etiquetas opcionalmente; conserva cantidades y vales, NP salvo Color repetido. `EditorClave` muestra destino AX del corte, físico, tránsito y etiquetas antes de confirmar y abre la selección múltiple del mismo destino. `servicios/deshacerCorreccion.js` revierte sólo lo tocado, incluyendo vínculos, y protege ediciones posteriores; `tests/correccionAx.test.js`.
- Unidades AX: `nucleo/unidades.js` reconoce abreviaturas equivalentes (`EA`, `UND`, `PCS`, `PZA.`…) sin cambiar cantidades. Las unidades diferentes exigen activar **Corregir la unidad del inventario a la de AX** e indicar una equivalencia positiva por variante (`origen` en físico = `destino` en AX; 1 = 1 si estaba mal anotada). `servicios/unidadesAx.js` convierte el conteo y conserva los vales originales: formato 16, `existencia.conversiones_um` y `factores_um_vales` con fracciones exactas por partida de vale. El cálculo de saldos y tránsito usa la unidad física vigente; las asignaciones guardan `cantidad_vale` en la unidad original y la solicitud exporta cantidad y UM vigentes. Revisión de cantidades y etiquetas por partida; Deshacer protege vales nuevos o editados después de la conversión. Dimensión, NP y UM corregidos persisten para emparejar automáticamente futuros cortes, sin copiar los vínculos del corte. Pruebas `unidadesAx`, `conversionUnidadesAx` y Chromium.
- Justificantes AX: `corte.fecha_minima_vales`, propuesta = 1 de noviembre del año anterior al reporte, editable por corte en *Justificar faltantes*. `nucleo/justificantes.js` aplica el mismo límite a sugerencias, asignación manual, tránsito y exportación. Las asignaciones antiguas fuera del periodo se conservan para revisión y no cuentan. Auditoría `CAMBIAR_FECHA_MINIMA_VALES`; no modifica los vales ni el inventario.
- Menús contextuales: `ui/menuContextual.js` provee `useMenuContextual`; `Tabla.menuFila` agrega acciones optativas por partida. Se usan en diseños, elementos / capas / lienzo, etiquetas pendientes, historial, encabezados de vales e inventario. Sólo acciones vigentes; campos de captura, texto seleccionado, Mayús + clic derecho y zonas sin acciones conservan el menú nativo. Teclado Mayús+F10 / tecla de menú, flechas, Inicio / Fin y Escape; portal fuera de ventanas y oculto al imprimir. `ui/portapapelesElementos.js` valida el JSON propio y mantiene una copia en memoria si el navegador bloquea su portapapeles. `lienzo.pegarElemento` normaliza, limita, asigna id libre y conserva Deshacer / Rehacer; Ctrl+C/X/V sólo para elementos, edición de texto nativa. No cambia el formato del estado. Regresión en `tests/menuContextual.navegador.mjs` (Chromium).
- Comandos: `npm ci` · `npm test` · `npm run build` (→ `dist/ControlAlmacen.html` y la muestra del sistema de diseño `dist/Anaquel.html`). Las pruebas necesitan Python 3 con `openpyxl` (`tests/fixtures/requirements.txt`) para generar los Excel sintéticos.

## Avance de la Fase 3 (para retomar sin depender de la conversación)
Hecho (con pruebas unitarias y recorrido en Chromium con datos sintéticos, incluida la actualización desde la versión anterior):
- Núcleo: `src/servicios/entradas.js` (borradores, destino sugerido, variante nueva, vista previa, confirmar `E-0001`, corrección, devoluciones, historial), `conteos.js` (conteo en curso, aplicar total/parcial, sobrantes, vales durante el conteo, historial), `reacomodos.js`, `inventario.js` (renglón nuevo al final de su hoja, variantes parecidas, contenedores sugeridos). `cortesVigentes` en `nucleo/existencias.js` sustituye al "último conteo" como corte único.
- Exportación: `src/exportadores/entradas.js` (`VALES DE ENTRADA <inventario>.xlsx`, tipo `ENTRADAS` en `Almacen.exportar`); hoja de conteo `src/impresion/conteo.js`.
- Interfaz: `ui/paginas/entradas.js` (captura), `entrada.js` (detalle y corrección), `conteo.js`, `inventario.js` (Mover), `historial.js` (pestañas Salidas/Entradas), exportar, inicio, ayuda, navegación.
- Docs 04, 05, 06, 08, 09, 10 y README actualizados.

Pendiente:
- ☐ Aceptación del usuario: registrar una entrada real y revisar el inventario exportado; hacer un conteo con la hoja impresa.
- ☐ Recorrido con los archivos reales del usuario (solo en local, nunca subirlos) como en rondas anteriores.
- Ronda 5 de comentarios aplicada (ver `docs/08-plan.md`): Deshacer al descartar, clave/lote, entradas sin motivo, hoja de conteo, captura con Copilot, menú *Ajustes y más*, inicio bento.
- Ronda 6 aplicada: reporte diario = libros al cierre del día (`servicios/corte.js`; se quitó el PNG), entradas rediseñadas (modo manual/asistida, barra fija, tarjetas, Solicita = LOTE, JSON tolerante), *Ajustes y más* en primer plano, personalización (tema, avisos, animaciones).
- Ronda 7 aplicada: *Ajustes y más* más amplia (`.ventana.ventana-mas`, container query en la vista previa), bento de Etapa de perforación en el inicio (en lugar de Inventario), *Reporte diario* en el menú (sin fecha en el inicio) y descargas explícitas en el reporte.
- Ronda 8 aplicada: NP en entradas (`separarNp`, `conNpEscrito`, `conClaveYNp`), filtros de lo que requiere atención en la barra, Copilot con *Pegar* y transición suave, unificar personas repetidas (`servicios/personas.js`). Falta que el usuario la revise.
- Futuro (no es F3): leer el vale de la base desde Excel o foto (RF-35); resumen de guardia.

## Avance de la Fase 4
Hecho (pruebas `tests/conciliacion.test.js` con el reporte AX sintético de `generar.py` y recorrido en Chromium):
- `src/importadores/ax.js` (`leerReporteAx`: columnas por nombre, almacenes, fecha del nombre; `delAlmacen`).
- `src/servicios/conciliacion.js`: cortes (`registrarCorteAx`, `fijarFolioCorte`, `quitarCorteAx`), emparejamiento en
  tres niveles (`emparejar`, `confirmarPareja`, `olvidarPareja`; la pareja se calcula, solo se guardan equivalencias),
  tránsito (`transitoDesde`: por folio o fecha; partidas migradas anteriores al conteo cuentan) y `conciliar` (vistas,
  listas sin pareja, resumen, valuación).
- `src/exportadores/ajuste.js` (`SOLICITUD DE AJUSTE DDMMAA.xlsx`, tipo `AJUSTE` en `Almacen.exportar` con `corteAx`, `todos`).
- `ui/paginas/conciliacion.js` (menú *conciliación con Dynamics AX*).
- Ronda 9: solo modelo **INV** (`lineasInv`, `codigosNoInv`); confirmar una pareja **corrige el inventario**
  (`confirmarPareja` → `corregirDimensionNp` en `servicios/inventario.js`; `confirmarSeguras`); "no está en el físico"
  vive en `corte.sin_pareja`; las `equivalencias_ax` viejas se proponen como `recordada`. UI en bento (masonry) con
  ventanas por sección; editor compartido `ui/paginas/clave.js` (`EditorClave`, `useCorreccion` con Deshacer), también
  en *Inventario → Editar*. Solicitud de ajuste con columna *Estado* y `COLORES_ESTADO`.
- Ronda 10: **Tamaño + Color = dimensión** (AX no trae NP): `dimensionAx`, `valoresAx` (el NP se conserva salvo que fuera el
  Color), sugerencias de AX solo para la dimensión; la solicitud de ajuste va primero en el bento (`filasSolicitud` cuenta
  sus partidas). Revisión general: masonry con `grid-row: auto / span N` (un `span` en el inicio, como `.bento-ancha`,
  encimaba las celdas), `.boton-quitar` compacto solo en tarjetas de entrada, tokens `--sobre-primario`/`--sobre-intenso`
  para texto sobre fondos de color en tema oscuro, foco visible en todos los botones, pestañas "Borrador N", y *Ayuda →
  Abrirla como aplicación* (acceso directo `msedge.exe --app="file:///…"`, `destinoAplicacion`).
- Ronda 11: **una variante solo es pareja de una partida de AX**. En *Por confirmar* los candidatos y *Otra…* solo traen
  variantes libres (ni exactas ni confirmadas con otra partida; `par.ocupadas` cuenta las ocultas); cada libre se sugiere a
  una sola partida (reparto por mayor puntaje). `confirmarPareja` rechaza una variante ya emparejada o una corrección que
  la juntaría con una emparejada (`previaCorreccion(...).otra`).
- Ronda 12: **archivo de vales de la base** (su copia del DIARIO con INV/NINV, TIPO DE MOV, CANTIDAD aplicada, TR, IN,
  COMENTARIOS): `importadores/base.js` (`leerArchivoBase`, columnas por nombre, fecha del nombre o de `docProps/core.xml`),
  `servicios/seguimiento.js` (`registrarSeguimiento`, `seguimientoVigente`, `clasificar`, `estadoAxDeVales` → estado AX
  por partida y avisos, `sinAplicar`), `transitoDesde` cuenta lo que no tiene IN/TR (marca `sin IN/TR`) y deja NO INV como
  pista (`no_inv`). UI `ui/paginas/base.js` (`ImportarBase`, `MosaicoBase`, `VentanaBase`, `PastillaAx`); historial
  (columna AX, filtro *Revisar*) y detalle del vale (columna *AX (base)*).
  **Partidas duplicadas** en un vale (`partidasDuplicadas`, `duplicadasEnVales` en `servicios/vales.js`): marca, filtro y
  *Quitar duplicadas…* (`Correccion` con `quitar`). Fixture `generar_base` / `SEGUIMIENTO_BASE`; pruebas `tests/seguimiento.test.js`.
- Ronda 13: **la fecha del archivo de la base no importa** (se guarda solo el último; `guardado` es informativo): sin
  folio IN/TR = puede justificar (`SIN_FOLIO_AX`: pendiente, parcial, sin_revisar, sin_registro y `posterior` = vale
  después del último folio del archivo); la duplicada que la base no tiene no cuenta. La fecha que importa es la del
  reporte de AX. Vista **Todos** = kardex completo: `conciliar(...).general` (emparejadas + por confirmar con estado
  `por_confirmar` + sin físico + solo en el físico), filtro *Por confirmar*, mosaico *Todo el reporte de AX*, casilla
  *Incluir lo que solo está en el físico*, *Confirmar…* abre `VentanaConfirmar` con `textoInicial`.
- Ronda 14: **justificar faltantes** (`servicios/justificacion.js`: `justificables`, `candidatos` con estado libre / otra /
  en_ax / sin_base / posterior_conteo / aqui, `sugerencias` + `mejorCombinacion` (exacta con menos vales o lo más cerca sin
  pasarse), `asignarVales`, `asignarSugeridas`, `quitarAsignaciones`); `corte.asignaciones` (formato 8) las usa
  `transitoDesde` (marca `asignado`, `porLinea`, `porLineaAx`, `partidas` por grupo, `varianteVigente`). Solicitud de ajuste:
  hoja `LEYENDA` primero, la de AX igual, `VALES POR APLICAR` (`valesPorAplicar`). Entradas en los folios = `folio_externo`
  (`folioDeVale`). UI: `ui/paginas/justificar.js` (`VentanaJustificar`), página con `.concilia-layout` (bento de acciones +
  `aside.concilia-resumen` con `Cifra`), `VentanaEmparejar` (pestañas distinto / solo en el físico / solo en AX).
  Renombres: Enviar a la base, Por resolver, Emparejar con AX, Reporte AX, Consumos de la base.
- Ronda 15: **AX sin dimensión** (Tamaño y Color vacíos o `S/D`): `emparejar` le da un `grupo` de variantes (método
  `todo_el_codigo` si es su única partida en AX; si no, `sin_dimension` = las variantes `sinDimension`), confirmado y sin
  corregir el inventario. `conciliar` arma las filas con `agruparPares` (componentes por variante compartida):
  `variante_ids`, `variantes`, físico sumado, `lugares[].detalle`; `textoFisico` / `textoVariante`. `sinDimension()` en
  `nucleo/normalizar.js`. Fixture: 711 (sin dimensión + MOD:A1) y 714 (todo el código).
- Ronda 16 (no es de F4): **inventario diario** — `calcularSaldos(estado, ids, { dia })` pasa los vales de días anteriores a
  la CANTIDAD (`saldo.conteo` = lo contado); lo usan `filasInventario(estado, { dia = hoy })` y `exportarInventario(…, { fecha })`.
- Ronda 17 (no es de F4): ver "Dos inventarios".
Pendiente: ☐ probar con el corte real del usuario (solo en local) y ajustar el puntaje/normalización si algo no empareja;
☐ que el usuario importe un archivo de la base con todos los vales hasta la fecha del reporte de AX.

## Dos inventarios (Ronda 17)
- `src/nucleo/inventarios.js`: `INVENTARIOS` define los ids, bases de IndexedDB, prefijos de respaldo, marcas de archivo y almacén propuesto de cada inventario. Sus valores canónicos se conservan en ese módulo. Helpers: `inventarioPorId`, `inventarioDe`, `inventarioDelNombre`, `deOtroInventario` y `otrosInventarios`.
- **Cada inventario es un estado aparte en su propia base de IndexedDB** (estado, plantillas, ajustes, copias internas):
  nunca se mezclan. `Almacen(backend, { inventario })`; `main.js` abre el último usado (`localStorage` solo para el
  arranque) y cambia en la misma pestaña (`Sesion.cambiarInventario` → nueva `Sesion`, `render` con otra `key`).
- Respaldos: `nombreRespaldo(…, inventario)`, `infoDeNombre(nombre, inventario)`, `respaldosABorrar(…, { inventario })`;
  `revisarInventario(estado, actual)` rechaza restaurar uno del otro; `cargarPrimeraVez` rechaza datos ajenos.
- Nombres: `nombreEntradas(inv)` = `VALES DE ENTRADA <inv>.xlsx`; `nombreSolicitud(fecha, inv)` =
  `SOLICITUD DE AJUSTE <inv> DDMMAA.xlsx`; *Revision historial <inv> DDMMAA.xlsx*.
- UI: `ui/inventario.js` (`SelectorInventario` en la cabecera, `seguirConArchivo` = confirmar si el nombre dice el otro);
  `<html data-inventario>` y tokens `--inventario`, `--inventario-suave`, `--sobre-inventario` (Inventario B morado).
- **Vale impreso por inventario** (*Ajustes*, `ui/paginas/valeImpreso.js`): se imprime con lo del libro de vales cargado;
  `config.vale_impreso` solo corrige. `impresion/identidad.js` (`reemplazarTextos`, `identidadDe`, `imagenesConIdentidad`,
  `encabezadoDelFormato`, `textosDelFormato`, `logosDelFormato`; huella de imagen `huellaImagen` en `formulario.js`) y
  `servicios/valeImpreso.js` (`guardarTextosVale`, `fijarLogoVale`). Los reemplazos aplican a lo fijo del formato y al
  encabezado/pie de página, **nunca** a lo capturado en el vale. Fixture: `ALMACÉN A` / `CALLE FICTICIA 123` (inventados).
  Valen para todas las hojas (la UI lo dice).
- **Ronda 18:** en Inventario B `:root[data-inventario="<id>"]` redefine también `--primario`, `--primario-hover`,
  `--primario-suave` y `--sobre-primario` (claro y oscuro): toda la interfaz en morado. **Etapa compartida:**
  `almacen/compartidos.js` (`Compartidos`, `adoptarCompartidos`, `BD_COMUN = "control-almacen-comun"`; Ronda 19:
  `VALORES_COMPARTIDOS` = etapa_perforacion, personalizacion, np_en_lote, etiquetas, destinos_transferencia (Ronda 35; captura_rapida y preferencias_vale se quitaron en la Ronda 34); gana el último cambio
  completo); `Almacen._avisar(origen)`
  con `cambio` / `carga` / `restaurar` / `borrar`; `Sesion` lo crea con `{ comun }` y `main.js` espera `compartidos.terminar()`
  antes de cambiar de inventario. **Impresión:** `enRejilla`, `grosorEscalado`, `capaFondos` (`impresion/vale.js`) y
  `centrarTitulosFirma` (`impresion/formulario.js`, celdas virtuales en `combinadaEn`, `modelo.centradas`, `estiloTextoDe`).
- **Ronda 19 — áreas:** `usosDeArea`, `descartarArea` (`activo: false`), `borrarArea` (solo sin vales ni borradores) y
  `reponerArea` (Deshacer) en `servicios/catalogos.js`; UI `useQuitarArea` en `ui/paginas/areas.js`. Un área en uso nunca se
  borra (sus vales la necesitan para imprimirse).

## Etiquetas (Ronda 20)
- Decisiones del usuario: el generador (`generador-etiquetas-almacen`) **se queda** para el teléfono y aquí se importa su
  `.json` (`leerListaGenerador`, formato `etiquetas-almacen`; no se cambia el generador). Entrada = **una por pieza**,
  inventario = **una por partida**, unidades continuas o decimales = 1 (`cantidadPropuesta`). NOMBRE = **AX** (`nombresAx`,
  reporte más reciente) o la descripción del inventario. ÁREA **vacía**. **CONDICIÓN → INVENTARIO** (Inventario A / Inventario B, el
  abierto, editable por etiqueta; lleva el logo de su inventario). DESCRIPCIÓN = `OC: …` en entradas. Logos propuestos
  **del libro de vales** del inventario abierto. Al imprimir, **¿Salieron bien?** → `registrarImpresion` (bitácora y
  marca de la entrada; opcionalmente quita de la lista).
- `src/servicios/etiquetas.js` (propuestas `etiquetaDeExistencia` / `etiquetasDeEntrada`, `buscarEntradas` por folio
  interno o de la base, lista `agregarEtiquetas`…`reponerEtiquetas`, `impresionesPorVale`, `entradasSinEtiquetas`,
  `configEtiquetas`, `fijarDiseno`, `fijarIdentidad`), `src/impresion/etiquetas.js` (`cuadricula` = la del generador,
  `PLANTILLAS` con J-5163, `documentoEtiquetas` escapado, `vista: true` sin `@page`; al imprimir, hojas en bloque, no
  flex), `ui/paginas/etiquetas.js` (`PaginaEtiquetas`, `EtiquetasDeEntrada`, `VistaPreviaEtiquetas`, `EstadoEtiquetas`).
- `config.etiquetas` (diseño + identidad por inventario) está en `VALORES_COMPARTIDOS`; la bitácora de sincronización
  anota las imágenes por tamaño (`sinImagenes`). Las etiquetas son copias: nunca cambian el inventario ni los vales.
- **Ronda 21 — Inventario A y Inventario B juntos:** `estado.etiquetas` y `estado.impresiones_etiquetas` también son compartidos
  (`EN_ESTADO` en `almacen/compartidos.js`: claves `etiquetas_por_imprimir` / `impresiones_etiquetas`, sin auditoría; cada
  clave con `leer` / `poner` / `adoptar` / `publicable`). Lista: gana `cambiado_en` más nuevo (`adoptarListaEtiquetas`,
  `tocar` en cada cambio, `marca()` nunca baja; `juntar` une una vez la del formato 10, nunca al restaurar:
  `sincronizar({ juntar: false })`); bitácora: `juntarImpresiones` (unión por id + fecha). Ids `nuevoId` =
  `<inv>-<n>-<momento>`; `origen.inventario` y `origen.emitido_en`. **Las marcas se buscan por `claveDeVale(vale)`
  (id + `emitido_en`)**: los ids de vale se repiten tras restaurar. `impresionesPorVale(estado, inv)` /
  `entradasEnLista(estado, inv)` devuelven mapas con esa llave; `registroParaLeer(abierto, copia)` suma lo que la copia
  del otro aún no compartió; `entradasSinEtiquetas(estado, { registro })`. **Leer el otro inventario:** `main.js` `leerOtroInventario` (no crea la base
  si no existe) → `Sesion.estadoDeInventario(id)` (copia migrada; nunca se escribe) → hook `useEstadoDe` y selector
  `DeInventario` en las ventanas. Ventanas `.ventana-etq` (alto casi completo, tabla flexible, pie sticky).

## Ronda 22
- **Fecha de recibido (A):** `vale.fecha_recibido` en entradas (formato 13); `fecha` sigue siendo la **del vale** (la llena
  Copilot). `fechaDelDia(vale)` (`nucleo/fechas.js`) = recibido en entradas, `fecha` en salidas: la usan `calcularSaldos({ dia })`,
  `estadoAlCierre` / `entradasAlCierre` (las entradas se filtran por recibido, ya no por E-folio: `entrada` = folio más alto
  incluido y `fuera` = los menores recibidos después), `reporteDelDia`, `resumen.entradas_hoy`, `filasEntradas` /
  `filtrarEntradas` (columnas *Fecha del vale* y *Recibido*; filtros por recibido). **La conciliación con Dynamics AX, el tránsito, la
  justificación y la base siguen con la fecha del vale** (P-25 en docs/09). Validación en `servicios/entradas.js`: recibido
  obligatoria, no futura y no posterior al día del registro (bloquean); avisos: anterior al vale y conteo físico posterior
  que pudo contarla. Se corrige con motivo (ETIQUETAS «Recibido»). El libro VALES DE ENTRADA lleva FECHA RECIBIDO al final (V).
- **Diseños de etiqueta (B):** en el código se llaman **modelos** (`diseno` sigue siendo la hoja y las medidas). Datos en
  `config.etiquetas` (compartida Inventario A/Inventario B): `modelos: [{ id, nombre, elementos, … }]` y `modelo_por_tipo: { material, ax }`;
  sin elegir = el de fábrica (`fabrica-material`, `fabrica-ax`, constantes en `impresion/modelos.js`, nunca en el estado).
  Elementos en % de la etiqueta (`normalizarElemento` / `normalizarModelo` estrictos: el modelo llega del otro inventario y
  de respaldos, es entrada no confiable); letra = % del alto. Render único en `impresion/etiquetas.js` (`documentoEtiquetas`
  con `modelo`, `htmlElemento`, `cssEtiqueta`, `muestraEtiqueta`, `llenarPlantilla` con `{campo}`, `avisosElemento`; borde con
  `.etq::after`; `diseno.fuente` ya no cambia el tamaño). QR propio `impresion/qr.js` (modo byte, M, v1–10) y Code 128 propio
  `impresion/barras.js` (B/C), probados contra referencias de `qrcode` / `python-barcode` generadas una vez
  (`tests/fixtures/qr_referencia.py`, `barras_referencia.py`; esas bibliotecas NO son dependencias). Servicio:
  `modelosEtiqueta`, `modeloDe`, `guardarModeloEtiqueta`, `borrarModeloEtiqueta` / `reponerModeloEtiqueta`, `usarModelo`,
  `nombreParaCopia`. Editor `ui/paginas/editorEtiquetas.js` (`EditorDisenos`, pantalla completa) con la lógica sin DOM en
  `impresion/lienzo.js` (zoom, imán, guías, deshacer). En la página: *Hoja y logos* (medidas) y *Editor de diseños*.

## Base oficial y FX (Rondas 23 y 24)
- **Kardex de auditoría** = reporte de AX (un libro con una hoja por inventario o un archivo por inventario) con columnas
  `Conteo` / `Conteo Fisico` y `Contenedor`. `leerReporteAx` lee **todas** las hojas (`tablas`; la primera sigue arriba)
  y, si vienen, `sitio`, `cantidad_financiera`, `conteo`, `contenedor`.
- **Ronda 24 — qué hoja es de qué inventario lo decide el usuario**: `ui/paginas/auditoria.js` (`Relacionar`, como el
  juego de unir parejas: DLTA / GSM / FX contra las hojas; colores `--rel-DLTA`, `--rel-GSM`, `--rel-FX`). El Kardex
  cargado y las parejas viven en `pendiente` (módulo, solo en memoria) para aplicar el otro inventario sin volver a
  cargarlo: *Ir a …* = `sesion.cambiarInventario(id, { pagina: "#conteo" })`. `servicios/kardex.js` ya no revisa
  códigos: `marcaDeHoja` (por el nombre) y `hojaParaConciliar` (solo propone; sin aviso ni casilla).
- `servicios/baseOficial.js` (**reemplazo**): `analizarKardex(estado, hojas, { fecha, folioSalida })` empareja **cada hoja
  por su lado** (`hojas = [{ hoja, uso: "propio" | "FX", tabla }]`; las líneas de 3 dígitos en el Inventario B / FX van
  a `porRegla`). `planBaseOficial(estado, analisis, { ubicaciones })`: solo una pareja confirmada de **una** variante
  conserva su partida (`varianteIdentica`: cuentan las variantes con partidas inventariables vivas y, si las hay, las del
  mismo dueño; si AX junta varias, la que se escribe exactamente como AX, salvo sin dimensión); una con una, primero el
  mismo dueño, luego el contenedor del conteo y la cantidad más cercana. Lo demás = `nuevas` con la escritura de AX
  (`dimensionAx`, `umPara`) en la hoja INV del contenedor anotado (`ubicaciones[clave]` si no existe; si no, donde
  estaba el código); varias variantes que AX junta → una partida (`junta`). Lo inventariable que no quedó → baja
  (`sustituidas` si el código viene en el Kardex, `retiradas` si no), solo de los dueños de las hojas unidas; las que
  tienen vales posteriores pasan sus partidas a la que las reemplaza (`religar`) o, sin reemplazo, quedan en
  `sinRetirar`. `listaNp` / `listaRetiradas` → `conteo.revision` (texto para imprimir: `impresion/revision.js`,
  `documentoRevision`; `listasDeRevision`, `npAnteriores`). `porCodigo` = cambios por artículo con impacto en $.
  **Lo consumible no se toca.** `aplicarBaseOficial` registra el conteo AUDITORIA (`nuevos`, `bajas`, `religadas`,
  `revision`) y **siempre** el Disponible de la hoja propia como reporte de AX con la fecha del conteo (sin casilla:
  el mismo archivo sirve en las dos partes; si ya estaba importado, `corteConHuella`, no se repite). Aplicar dos veces el mismo Kardex no cambia nada (probado con los archivos
  reales en local; los casos que lo rompían están inventados en la fixture: dos escrituras de AX, Color `S/N`, FX sin
  dimensión). `esExacto` (conciliación) acepta la dimensión escrita como Tamaño + Color aunque el Color sea `S/N`.
- **3 dígitos**: `soloConsumible(inventario, codigo)` (`nucleo/inventarios.js`) — en GSM / FX los códigos < 1000 son
  consumibles: no se aplican del Kardex, no se dan de baja y no se dan de alta en hojas INV (entradas, conteos;
  `ubicacionesSugeridas` las manda al final). En DLTA no aplica.
- **NP rápido** en *Inventario*: lápiz en la columna NP (`EditarNp`, `corregirDimensionNp` con la misma dimensión,
  sugiere `npAnteriores` y los NP del código); tarjeta *Listas de revisión de la auditoría* en *Conteo físico*
  (imprimir y **Limpiar la lista** con Deshacer: `limpiarListaRevision` / `reponerListaRevision`, auditoría
  `LIMPIAR_LISTA_REVISION`; un conteo con las dos listas vacías ya no se muestra).
- FX: `DUENO_FX`, `duenoDe`, `diceFx` en `nucleo/inventarios.js`. `exportarInventario(…, { dueno })`, tipo `INVENTARIO_FX`
  en `Almacen.exportar` con `nombreFx`; `hayPartidasFx`; `fisicoPorVariante({ dueno })` y `transitoDesde` por
  `corte.dueno`. `filasInventario` ya no lista partidas inactivas y trae `dueno`. Pastilla `.pastilla-fx` (tokens
  `--fx`, `--fx-suave`) y filtro *Material* en *Inventario*. `estadoAlCierre` deshace también dueño, bajas y nuevas
  (y las `movidas` de los conteos de la Ronda 23).
- Fixture: `generar_kardex` (`KARDEX AUDITORIA SINTETICO 261026.xlsx`, hojas FX, GSM y PRINCIPAL sin nombre de
  inventario) e `inventario_gsm` (códigos de 4 dígitos); pruebas `tests/baseOficial.test.js` y Chromium
  `tests/baseOficial.navegador.mjs` (unir, imprimir listas, aplicar DLTA y luego GSM en la misma pestaña, NP rápido).

## Reglas no negociables
1. **Nunca subir datos reales** (Excel, PDF, respaldos `.zip`, nombres de personal). Solo fixtures sintéticas generadas por `tests/fixtures/generar.py`. Revisa `.gitignore` antes de cada commit.
2. **Los datos no salen del equipo.** Nada de servidores, APIs, analítica, CDNs ni fuentes externas. La página lleva CSP `default-src 'none'; connect-src 'none'` y todo va dentro del HTML. No agregues dependencias que necesiten red o `eval`. **Única excepción** (decisión del usuario, Ronda 48): la llave **lee** `versiones/` de este repositorio en GitHub para actualizarse; no manda nada y su CSP no permite otro sitio.
3. **Exportación sobre plantilla con edición XML mínima** (`docs/03`, `docs/06`): solo se reescriben los fragmentos necesarios; las partes no tocadas se copian con sus bytes comprimidos originales. Prohibido reescribir los libros del usuario con una biblioteca genérica (openpyxl, SheetJS…): borra logos, botones con macro, `customXml` y configuración de impresora. `src/xlsx/nuevo.js` solo genera archivos **nuevos** (revisión, entradas, solicitud de ajuste).
4. **Nombres de hoja exactos**, con espacios finales incluidos: `CONTENEDOR #1 CONSUMIBLE `, `CONTENEDOR #5 CONSUMIBLE `, `MECANICO `, `OPERACION DIA `; encabezado `DESCRIPCIÓN `.
5. **Folios:** únicos, consecutivos (último + 1) y asignados dentro de un cambio atómico (`Almacen.modificar`, con el candado de pestaña única). **Todos se usan:** nunca se reutilizan, borran, cancelan ni saltan; un error se corrige con motivo y bitácora (el motivo se prellena con `resumenCambios`).
6. **Existencias derivadas de movimientos:** CONSUMO e INGRESO se calculan con los vales posteriores al último conteo (corte por **folio**), no se guardan sueltos. Se muestran y exportan **por día** como el Excel del almacén (Ronda 16): CANTIDAD = lo que había al empezar el día, CONSUMO / INGRESO = solo los vales de ese día (`calcularSaldos(…, { dia })`); el TOTAL es el mismo.
7. **Datos vivos en IndexedDB; respaldos en la carpeta del usuario** (OneDrive) como `.zip` (estado JSON + plantillas + manifiesto). Todo cambio de formato del estado requiere subir `FORMATO_ESTADO` y migrar respaldos anteriores.
8. **Pruebas con Excel sintéticos**; si un caso real revela un problema, reprodúcelo en `generar.py` con datos inventados.

## Convenciones
- **Textos de la interfaz cortos y de acción** (pedido del usuario, Ronda 36): una línea que diga qué pasa y un botón con
  qué hacer. Sin explicar el porqué ni detalles técnicos: quien usa la herramienta no los lee. Las explicaciones van en
  `docs/`, en el registro o en el diagnóstico. En la conversación con el usuario, también conciso.
- **Estilos con tokens** (Ronda 41, `docs/16`): colores, letra (`--letra-N`), pesos 400–800, radios, sombras, capas
  (`--capa-*`) y tiempos con su token; un color nuevo va en el bloque de tokens con su oscuro en las **dos** copias.
- **Anaquel** (descartado, ver Ronda 45; estas reglas valen solo al arreglar algo en su código mientras siga ahí): hojas en el
  orden de `scripts/hojas.mjs` —
  `src/anaquel/base.css` (espacio `--esp-*`, esquinas `--esquina-*`, letra `--tipo-*`, zonas `--alto-*` / 32 con mouse
  y 48 con el dedo, elevación, estados, foco, movimiento `--mov-*` con `--mov-factor` para reducir movimiento),
  `caracter.css` (colores, claro / oscuro / Inventario B), `piezas.css`, `src/estilos.css` y `src/pantallas/*.css`
  (las pantallas ya rediseñadas: hoy `inventario.css`). Las piezas y las pantallas rediseñadas **solo con tokens**, y
  `estilos.css` no vuelve a escribir una pieza con el mismo selector (`tests/sistemaDiseno.test.js`). No se le
  agregan piezas nuevas (la muestra es `src/muestra/`, `dist/Anaquel.html`). Nada aparece
  ni desaparece de golpe: lo que se quita sale con `dejarSalir` (copia inerte que se desvanece; `Desplegable` para
  listas; `Ventana` y el menú contextual ya lo usan). El cambio de página usa View Transitions solo mientras `<html>`
  tiene `cambiando-pagina`; el ancho del menú se anima solo con `menu-animado` (clic o Ctrl + B, no al cambiar el
  tamaño). Tabla: `adaptable` + columnas con `en: "ancha" | "amplia" | "angosta"`, `botonMenu` (⋯ = el mismo menú
  que el clic derecho, `menu.desdeBoton`), `vacia` con `Vacio` y acción. Página que llena el área: `pagina-llena` +
  `encabezado-pagina` + `barra-filtros`. Lo que escucha teclas al aparecer va en `useLayoutEffect` (con `useEffect`
  se pierde un Esc rápido).
  **Plantillas htm:** no partir la línea junto a una etiqueta o un `${…}` en medio de una frase (htm quita ese espacio:
  «turno.Es»); partir entre dos palabras o poner `${" "}`. Lo revisa `tests/sistemaDiseno.test.js`.
- **Idioma:** interfaz, documentación, mensajes de commit y comentarios en español. Nombres del dominio en español (`Vale`, `Existencia`, `Folio`); términos técnicos genéricos pueden ir en inglés.
- JavaScript moderno (módulos ES), sin TypeScript ni JSX (Preact + `htm`). Dependencias mínimas y sin red.
- Capas: `nucleo/` no importa de `ui/`, `almacen/`, `importadores/` ni `exportadores/`. Todo lo que no es `ui/` ni `almacen/archivos.js`/`bd.js` debe correr en Node sin navegador.
- Fechas como texto ISO (`AAAA-MM-DD`) en el estado; hacia Excel, número de serie con el estilo de la plantilla.
- Cantidades como texto decimal en el estado y `Big` (big.js) en cálculos; nunca `float`. Lo que escribe una persona se
  lee con `cantidadEscrita` / `problemaDeCantidad`, no con `dec` (que acepta notación científica para lo que viene de Excel).

## Verificación antes de cada commit
- `npm test && npm run build`
- **Se trabaja y se sube en `main`** (permiso explícito del usuario): aunque la sesión indique desarrollar en una rama
  `claude/…`, no se crea: commit y `git push origin main`. Si un cambio necesita rama (algo largo o arriesgado), se usa
  **una sola**, `desarrollo`, y al terminar se fusiona en `main`, se sube `main` y se borra `desarrollo` (local y remota).
  No dejar ramas sueltas en GitHub. **`produccion` no es una rama suelta** (Ronda 48): es lo que leen las computadoras del almacén; no se
  borra ni se reescribe, y solo avanza con `npm run publicar` cuando el usuario dice que publique esa versión.
- **Deja lo compilado en `versiones/`** en el mismo commit del cambio (pedido del usuario): número nuevo en `package.json` y
  `package-lock.json`, sus novedades en `src/novedades.js` (una línea por cambio, para quien usa la herramienta), `npm run build` y
  `npm run versiones` (copia todo y rehace `SHA256.txt`). Al subir a `main` lo reciben las llaves de pruebas.
- **Al terminar cada cambio, adjunta `dist/ControlAlmacen.html` en la conversación** (pedido del usuario): recién
  compilado, del mismo commit que se subió.
- En cambios a exportadores: prueba de "partes intactas" (las partes que no se debían tocar deben ser idénticas byte a byte a la plantilla).
- En cambios a importadores: el total por hoja y el número de renglones deben coincidir con la fixture.
- En cambios de interfaz: abrir `dist/ControlAlmacen.html` en Chromium (Playwright) y recorrer primera carga → nuevo vale → emitir → imprimir → exportar → respaldo sin errores en consola ni peticiones de red. En headless, sustituye `window.print` para que dispare `afterprint`.
- En cambios de impresión (`src/impresion/`): comparar contra el PDF de LibreOffice de la misma hoja (solo en local, nunca subir las imágenes).

## Hechos del dominio que es fácil olvidar
- AX corta `Tamaño` a 10 caracteres; el código AX viene como texto con ceros (`000000670`).
- En el formulario actual, un renglón sin O.C. no se guardaba (por eso siempre `S/OC`) y solo se guardaban 16–18 de los 21 renglones. **No replicar esos errores.**
- La columna `C.U` de DIARIO en realidad es el campo **LOTE** del vale.
- Diésel (código 136), oxígeno, acetileno y otros insumos van en vales pero **no** llevan existencia.
- Entrada vs. salida: `XXXXX` en "Pase de Entrada" (C) o en "Pase de Salida" (D) del DIARIO.
- Vales **internos** (tipo de área `INTERNO`): salen de `EQUIPO · ALMACEN` y llegan a `EQUIPO · <área>`; entregó = almacenista en turno; en observaciones solo cambia `ETAPA DE PERFORACION` (`src/nucleo/areas.js`). NOV es `EXTERNO` y TRANSFERENCIAS `TRANSFERENCIA` (P-22 pendiente).
- En el formulario, las partidas siguen el orden del vale impreso; lo que viene del inventario (contenedor, existencia) va en pastillas, no como columna.
- La hoja-formulario NOV pone al almacenista a la **derecha**; las capacidades de renglones varían por hoja (21/20/19) y se leen del formato, no se suponen; al imprimir, las hojas estándar se llevan a 21 (`impresion/uniforme.js`) y NOV (4, arriba de las fotos) y TRANSFERENCIAS conservan la suya.
- Los vales nuevos dejan FAMILIA y TRANSFERENCIA/CONSUMO vacías (así vienen los recientes del Excel, P-13). Los cancelados de versiones anteriores se exportan como renglón en 0 con `CANCELADO – motivo`.
- NOV: la macro guardaba las firmas **por posición** (P = izquierda = químico, Q = derecha = almacenista). Los migrados quedan así (`firmasPorPosicion`/`conFirmasPorPapel` para mostrarlos); los nuevos se guardan por papel y el exportador los invierte con `almacenista_derecha`.
- Las fotos del formato NOV (imágenes sobre la zona de partidas) son espacios para las fotos del vale, no se imprimen; las partidas caben arriba (4).
- UI: no usar `<select>` ni `<datalist>`; usar `Lista`, `Combo` y `CampoSugerido` (`src/ui/componentes.js`).
- Partidas de salida: CLAVE = dimensión del renglón tal cual (vacía → `SIN DIMENSIÓN`); el NP va al LOTE solo con el ajuste
  `np_en_lote` (Ronda 34; antes siempre: `claveDeRenglon`, `conLoteDeNp`). `claveParaVale` (dimensión + `NP:`) solo queda para lo anterior. **En entradas, LOTE = quien solicita** (así lo anota la base); la clave escrita que no existe es la dimensión de la variante nueva (`conClaveEscrita`), sin capturarla aparte.
- Personas repetidas: se unifican con `unificarPersonas` (la que queda + `estado.alias` para los otros nombres). **Nunca se reescriben los nombres de los vales**; solo la lista, las plantillas de área y lo guardado por almacenista. Las ventanas (`Ventana`) se dibujan en un portal sobre `body` (dentro de *Ajustes y más* hay `container-type`, que encerraría un `position: fixed`).
- Menú: las páginas con `grupo: "mas"` se abren en la vista *Ajustes y más* (`Ventana` en primer plano sobre la página de fondo; el hash es el de la sección y al cerrar vuelve al fondo); `soloConAviso` (Pendientes) solo aparece con insignia. Íconos propios en `src/ui/iconos.js` (SVG en línea, sin fuentes externas). Ventanas modales: `Ventana` en `ui/componentes.js`.
- Captura con Copilot (`servicios/capturaIA.js`): la herramienta NO se conecta; solo da instrucciones para copiar y lee el JSON pegado con `jsonTolerante.js` (repara lo cortado o mal formado, sin `eval`) y nombres parecidos.
- Reporte diario: `estadoAlCierre(estado, fecha)` (copia del estado al cierre del día; salidas y entradas **por fecha**, Ronda 37) → `Almacen.exportar(tipo, …, { corte })`. *Ya lo subí* del reporte usa `registrarEnvio(…, { hastaFolio, hastaFecha })`.
- Personalización por almacenista (`config.personalizacion`, `servicios/preferencias.js`) → `ui/tema.js` pone `data-tema`, `data-avisos` y `data-animaciones` en `<html>` (y lo recuerda en `localStorage` solo para el arranque). Colores siempre con variables CSS; el oscuro va en `:root[data-tema="oscuro"]` y en `prefers-color-scheme` si no eligió claro.
- **FX** es material que AX lleva en su propio almacén y Kardex pero se descuenta en los **vales del Inventario B** (LOTE
  "FX") y comparte sus folios: por eso vive dentro de ese estado como dueño de partidas, nunca como base aparte (un vale
  puede llevar partidas de los dos). El libro de inventario de FX sale aparte; la conciliación de FX aún no.
- Los dos inventarios comparten el almacén de AX; en el Kardex los distingue el **Sitio**. Sus códigos casi no se repiten.
- conciliación con Dynamics AX: llave de AX = código + Tamaño + Color; **Tamaño + Color = la dimensión** (AX no trae NP; `dimensionAx`, `valoresAx`) y AX corta el Tamaño a 10 caracteres. Solo se concilia `Modelo de Inventario = INV`. Diferencia sin explicar = físico − AX + salidas en tránsito − entradas en tránsito. Las **cantidades** no cambian; confirmar una pareja sí corrige la dimensión / NP de la variante (a como está en AX).
- Archivo de vales de la base: con folio **IN / TR** la partida ya está en AX (CANTIDAD de la base = lo aplicado; vacía =
  todo; texto como `REGRESAR` = todo con aviso); **sin folio IN / TR** (INV sin folio, sin revisar, que la base no tiene o
  posterior a su archivo) → tránsito aunque el vale sea anterior al corte; **NO INV / CONPROV / SIN EXISTENCIA** = no se
  descuenta en AX (no justifica diferencias). **La fecha del archivo de la base no importa** (decisión del usuario, Ronda
  13); la del reporte de AX sí: lo posterior siempre está en tránsito. Se empareja por folio + código (luego clave y
  cantidad). El archivo se lee, nunca se escribe.
- Dimensión vacía, "S/D", "SIN DIMENSIÓN" / "SIN DIMENCION", "S/N" (o que empieza así: "S/D NP: …") = **sin dimensión**
  (`sinDimension`). Una partida de AX sin Tamaño ni Color representa a todas las variantes sin dimensión del código (o al
  código completo si es su única partida en AX).
- Faltantes: se justifican con vales que el físico ya descontó y AX no. Asignar no cambia cantidades ni vales; una
  partida se asigna una sola vez por corte. Una partida sin ligar y posterior al conteo de la variante NO se puede asignar
  (el físico aún no la descuenta: hay que ubicarla). En los folios, (S) = salida, (E) = entrada con el folio de la base.
- Partidas duplicadas: mismo código + clave + cantidad dentro de un vale (el formulario de Excel guardaba el vale dos
  veces). Se quitan con una corrección (motivo escrito), nunca se borran a escondidas.
- Corregir dimensión / NP (`corregirDimensionNp`): de una partida (`existenciaId`, pasa a otra variante) o de toda la variante (`varianteId`, cambia de nombre o se junta con la igual: `activo: false`, `unida_a`). **Nunca se reescriben los vales**: la escritura anterior queda en `variante.claves_anteriores` y `clavesPropias` (`nucleo/catalogo.js`) la sigue reconociendo.
- Textos de la interfaz: **"partida"/"partidas"**, nunca "renglón" (en el código los nombres internos siguen igual). Bentos con `Bento` (`ui/componentes.js`, acomodo masonry con `useMasonry`). Atajos con `useAtajo` (Alt + N = al buscador del paso 2, para otra partida) y `Teclas`.
- Inventario exportado: la fecha del encabezado de página (`oddHeader`) se cambia por la del inventario (`fechaEnTexto`, respeta la forma escrita). Escribir con "Guardar como" reintenta, verifica el tamaño y, si falla, descarga (`escribirEnArchivo`, `explicarErrorEscritura`).
- Entradas: folio interno propio (`E-0001`, consecutivo aparte de salidas); B del libro de entradas = folio de la base. Un renglón de entrada va a un renglón existente, a uno nuevo (variante existente en otro contenedor o variante nueva) o *sin existencia*.
- Conteos: cada renglón descuenta desde **su** conteo (`existencia.conteo_id`); un conteo parcial solo toca lo capturado. El reacomodo deja ambos renglones "recién contados" (conteo `tipo: REACOMODO`, que no se lista como conteo físico).
- El vale de salida va en 3 pasos (Ronda 34, `docs/13-rediseno-vale-salida.md`) y el de entrada en 4 (Ronda 39, `docs/14-rediseno-entradas-y-correccion.md`); corregir cualquiera de los dos abre en la revisión (`ui/paginas/correccion.js`). `EditorVale` y `EditorEntrada` ya no existen (las fotos del formato: `FotosDelFormato` en `ui/paginas/vales.js`); "Mi pantalla de vales" (`config.preferencias_vale`) y la captura rápida (`config.captura_rapida`, `BusquedaRapida`) se quitaron y `migrarEstado` borra sus claves al cargar.
