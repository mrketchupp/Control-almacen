# 17 — Rediseño completo con Raora (Ronda 45)

> **Estado (2026-12-25): propuesta entregada, falta que el usuario elija.** Son tres prototipos navegables y, dentro de ellos, tres maneras nuevas
> de hacer los vales de salida y de entrada (§11). El rediseño no ha tocado la herramienta que se usa: ni pantallas, ni servicios, ni datos. **No empezar
> a construir sin su elección.**
>
> DLTA es el Inventario A; GSM, el Inventario B; FX, el material de GSM que lleva su propio libro. «R34» es la Ronda 34 de `08-plan.md`.

## 1. Por qué

El usuario descartó por completo Anaquel (Ronda 44): «todo está muy sobrecargado», en textos y en información. Pidió rediseñar toda la
aplicación desde cero, con libertad para unir funciones, separar menús y ordenar la información de otra manera. Solo los flujos de vale
de salida (3 pasos) y de entrada (4 pasos) se conservan, porque ya los pensó.

El sistema de diseño es **Raora**, suyo, instalado como skill en su cuenta (`raora:raora`, versión 0.18.0). De la Ronda 44 solo se
aprovecha la investigación (`sistema-de-diseno/auditoria.md` y `fuentes.md`).

## 2. Qué se le notó a la herramienta de hoy

- **Está ordenada por módulo, no por lo que se hace.** Lo de diario (un vale, ver si hay algo, guardar los libros) pesa en pantalla lo
  mismo que lo mensual (AX, auditoría, conteo).
- **Explica en lugar de mostrar.** De 1,774 palabras a la vista en 15 pantallas, 995 están en párrafos: más de la mitad.
- **Un inventario a la vez.** Cerrar el día obliga a hacerlo dos veces, y al volver al reporte ya no dice qué libros se guardaron.
- **Lo que falta no se ve.** Para saber qué día quedó sin guardar hay que abrir el reporte y pasar los días uno por uno.
- **Las consultas cuestan de más.** «¿Quién se llevó esto?» pide cambiar de sección, filtrar y abrir vales.

## 3. Las tres propuestas

Las tres hacen lo mismo con las mismas piezas; cambia **por dónde se entra**.

| | Idea | Menú | Le va mejor a | Le cuesta a |
|---|---|---|---|---|
| **Días** | Un diario: cada día es una página con sus vales, como papeles | El calendario, *Hoy* y *Material* | Cerrar el día, ver qué día falta, repasar una guardia | Quien busca una lista de todos los vales: aquí se llega por el día o buscando |
| **La mesa** | Un escritorio: a la izquierda lo que se empieza, a la derecha lo pendiente y lo de hoy | *Mesa*, *Material*, *Vales* | Quien viene de la versión actual: secciones con nombre | Saltar entre material y vales |
| **Mostrador** | Un solo buscador; debajo, *Hay* y *Se movió* | Ninguno: una sola pantalla | Contestar rápido «¿hay?», «¿dónde?», «¿quién?» | Es la que más enseña a la vez |

Palabras a la vista al hacer las mismas 15 cosas, a 1366×650, sin contar los datos del almacén. En los prototipos, varias de esas 15 están en
la misma página:

| | Hoy | Días | La mesa | Mostrador |
|---|---|---|---|---|
| Palabras | 1,774 | 695 (−61 %) | 799 (−55 %) | 743 (−58 %) |
| De ellas, en párrafos (8 palabras o más) | 995 | 0 | 16 | 0 |

### Lo que comparten

1. **DLTA y GSM juntos, sin mezclarse.** Se ven en la misma lista, cada cosa con su inventario escrito y su color. Las existencias nunca se suman; sí van juntos los vales del día y lo que falta en AX.
2. **El inventario se elige al empezar**, con el botón que ya lleva su folio (por ejemplo, «DLTA 128» y «GSM 214»). No se deduce del material.
   Con las maneras nuevas de §11 es al revés: el material dice de cuál es.
3. **Guardar los libros de los dos es un clic.** Si algo falla (Excel abierto, sin permiso), el aviso se queda en su sitio con el botón que lo resuelve.
4. **Se ve qué día falta** y por qué: sin guardar, le falta un libro o cambió después de guardarse.
5. **No se suman piezas de dimensiones distintas**: «20 dimensiones», no «150 piezas».
6. **Emitir y registrar preguntan antes de usar el folio.** Enter avanza y agrega; en el último paso solo abre esa pregunta.
7. **Una búsqueda para todo**: material, dimensión, NP, folio o persona, en cualquier orden y como se dice («baleros 6308», «manguera de
   3/4»). Si una palabra no está en ningún lado, dice cuál y enseña lo que sale sin ella.
8. **Sin párrafos de ayuda.** Si algo necesita explicación, se rediseña.
9. **Lo mensual se ve por su nombre** (Contar, Comparar con AX, Etiquetas, Auditoría), sin ocupar el centro.

## 4. Recomendación: «Días» como base

- Los vales y los libros son lo de todos los días, y aquí van en la misma página.
- El calendario es el menú: en la computadora, el día que falta se ve desde cualquier página. Dentro de un vale o de un conteo no, porque ocupan
  toda la ventana; en el teléfono, solo en la página del día.
- Ya lleva lo mejor de las otras dos: el trabajo a medias y lo mensual por su nombre (La mesa) y los resultados en dos mitades, material y
  vales (Mostrador).

**Lo que pesa en contra:** es la que más pide reaprender: *Inventario* se llama *Material* en las dos que tienen menú, y de *Historial* solo La mesa
conserva algo parecido (*Vales*). Si eso importa más que lo demás, La mesa es la segura.

No ganó por mucho. Se escribieron seis propuestas independientes y se puntuaron: la que dio origen a La mesa quedó un punto arriba de la de Días
(32 y 31 de 40). Ya construidas las tres, hubo seis revisiones con enfoques distintos:

| Revisión | 1.ª | 2.ª | 3.ª |
|---|---|---|---|
| Una guardia completa | Días | La mesa | Mostrador |
| Exactitud de los datos | Días | La mesa | Mostrador |
| Un día con mucha carga | La mesa | Días | Mostrador |
| Alguien que no la conoce | La mesa | Días | Mostrador |
| Teclado y accesibilidad | Mostrador | Días | La mesa |
| Defectos a la vista | Días | La mesa | Mostrador |

Días quedó primera en tres y nunca bajó del segundo lugar; La mesa, primera en dos; Mostrador, en una. Todas las hicieron agentes: **ninguna
persona del almacén la ha usado todavía**.

## 5. Lo que cambia de decisiones anteriores

Cada una se puede dejar como estaba.

| Antes | En los prototipos | Por qué |
|---|---|---|
| En el paso 2 del vale, Enter agrega y se queda en la búsqueda; Shift + Enter va a la cantidad (R34) | Al revés | Después de elegir, lo que sigue es escribir la cantidad: así no hay que volver por ella |
| Un inventario a la vez, con selector; Inventario B todo en morado (R17, R18) | Los dos juntos; el morado va en lo que es de GSM | Cerrar el día y buscar no deberían hacerse dos veces |
| *Reporte diario* en el menú (R7) y *Ya lo subí* (R5) | Un botón en el día; *Marcar como subido a SharePoint* queda en su menú | Lo que se hace es guardar los libros de ese día |
| Un día viejo vuelve a guardar todos los libros (R6) | Solo los inventarios | El libro de vales es uno y el más nuevo ya trae lo anterior |
| CANTIDAD / CONSUMO / INGRESO en la tabla del inventario (R16) | «Hay 8» y su historia al lado | En el Excel exportado siguen igual |
| La solicitud de ajuste va primero en AX (R10) | Primero lo que hay que resolver; la solicitud, al final | Se manda cuando ya no queda nada por resolver |
| Las hojas del Kardex se unen con líneas (R24) | Se toca una y luego la otra, igual que antes, y la hoja se acomoda junto a su inventario, sin líneas | Menos espacio y sirve con teclado |
| Las entradas se nombran E-000N | Por el folio de la base; el E-000N está en su ficha | Es el que se busca |
| Tema, avisos y animaciones por almacenista (R6) | Lo decide Windows | Regla de Raora |

Reglas que **no** cambian: los folios no se borran ni se saltan; las cantidades solo cambian con vales, entradas, conteos o
reacomodos; lo no capturado no es cero; los datos no salen del equipo; la exportación es idéntica a los Excel actuales.

## 6. Dónde queda cada función

En «Días»; en las otras dos cambia el lugar, no la función.

| Hoy | En «Días» |
|---|---|
| Selector DLTA / GSM | En cada cosa; filtros DLTA · GSM · FX en *Material* |
| Inicio | *Hoy*: lo que quedó a medias y los vales del día |
| Vales de salida, Vales de entrada | Arriba de todas las páginas menos *Ajustes*: *Salida* y *Entrada*, con su inventario. En el teléfono, en el botón de empezar |
| Historial | El calendario y la búsqueda |
| Inventario: cantidades, NP, descripción, mover | *Material*: la lista y su ficha |
| Conteo físico, Conciliación AX, Etiquetas, Auditoría | Por su nombre al pie de *Hoy*; con más detalle, en *Material*. Las etiquetas de una entrada, también en su papel |
| Reporte diario, Exportar y enviar | El botón de cada día y su menú |
| Pendientes | En el vale que lo tiene |
| Áreas y personas, Ajustes, Respaldos, Ayuda | Las iniciales de quien está en turno → *Ajustes* |

**Aún sin dibujar:**

- Imprimir o corregir varios vales de una vez.
- La lista de vales sin aplicar en AX, con partidas repetidas o por ubicar. Cada vale sí lo dice cuando se abre.
- Filtrar los vales por tipo o por área con una lista, como en la versión actual; en los prototipos se escribe el nombre del área.
- El editor de diseños de etiquetas (hay un marcador).
- La primera carga desde los dos Excel y su lista de revisión. Empezar con respaldos sí está (§7).
- Las pantallas de arranque: abierta en otra ventana y rescate.

## 7. Cómo está hecho

- **Los prototipos usan los servicios de verdad** (`src/servicios/`) sobre dos inventarios de muestra. Emitir, registrar, contar o
  corregir funcionan; escribir archivos, imprimir y elegir carpetas se fingen. **Leer respaldos y el Excel de vales es de verdad** (abajo).
  Al recargar, los datos vuelven al principio.
- **Se abren con doble clic o dentro de una vista previa.** Ahí el navegador no deja tocar la dirección, y se lleva en memoria
  (`base/direccion.js`).
- **Los datos de ejemplo son inventados** desde la Ronda 47 (`propuestas-3.html`): los hace un generador con los servicios de la herramienta, sin leer
  ningún archivo del usuario. Las entregas anteriores (`propuestas.html`, `propuestas-2.html` y sus fuentes) **sí** llevaban los materiales y las
  cantidades de un respaldo real: no se suben ni se comparten.
- **Se pueden cargar los datos propios** (pedido del usuario, Ronda 47). Hay dos maneras, y no son lo mismo:

  | | Respaldo `.zip` | Excel de vales `.xlsm` |
  |---|---|---|
  | Qué hace | **Reemplaza todo** lo de ese inventario | **Solo agrega** los vales que faltan |
  | Para qué | Volver a un momento, o empezar en otra PC | Vales hechos en la macro, fuera de la herramienta |
  | Dónde | *Probar con mis respaldos*, en la portada; o *Traer datos* | *Ajustes → Traer datos* |

  Las dos aceptan DLTA, GSM o **los dos a la vez**; el archivo dice de cuál es. Las dos enseñan qué va a pasar antes de hacerlo y se deshacen. Un
  archivo soltado en la zona equivocada se va solo a la suya. Lo cargado vive en la memoria de la pestaña: no se guarda ni sale del equipo.
- **Raora en un solo HTML.** Raora pide servidor y varios archivos; aquí la página se abre con doble clic y con una CSP sin red. Un
  guion junta los módulos con esbuild, mete dentro solo los iconos usados y calcula la huella del script para la CSP. Las piezas de
  Raora no se tocan.
- **Letra:** la CSP no deja cargar fuentes. Los títulos usan Bahnschrift, que ya viene con Windows 10 y 11.
- **Color:** DLTA azul, GSM morado y FX verde, generados con la herramienta de Raora para que el contraste esté calculado.
- **El código de los prototipos, el de Raora y `RAORA-PROPUESTAS.md` (lo que le faltó) no están en este repositorio**, que es público, hasta que
  el usuario lo decida. Se le entregaron en la conversación: `propuestas-3.html` y `fuentes-del-prototipo-3.zip` (reemplazan a los anteriores),
  con cómo volver a compilarlos (`LEEME.txt`). Una sesión nueva tiene que pedírselos.

## 8. Qué se probó y qué no

Con Chromium y el Playwright de Node (el banco de Raora pide el de Python o Docker, que no había):

- Doce tareas de principio a fin en cada propuesta, y 49 guiones de los módulos con sus casos feos: textos de 120 letras, códigos con decenas de
  dimensiones, 21 partidas, cantidades de cuatro cifras.
- 1920×1080, 1440×900, 1366×650, 1024×768, 820×1180, 768×1024 y 393×852, de día y de noche; la página ampliada al 200 %.
- Solo teclado, tamaños para el dedo, contraste, alto contraste de Windows simulado, movimiento reducido y lo que se le anuncia a un lector de pantalla.
- Un recorrido aparte, de unos mil clics y 455 pantallas de noche y en teléfono, sin errores de consola.
- Una última revisión, de principio a fin y a propósito con errores: entrada completa, NOV con fotos en dos folios, transferencia, conteo,
  auditoría, AX, correcciones, ajustes, dobles clics, fechas imposibles y ventanas de medidas raras. Salieron 28 defectos; los 28 están
  corregidos y se volvieron a probar uno por uno. Los más serios: «1,250» se guardaba como 1.25, un «Deshacer» viejo seguía a la vista después
  de emitir, y se podían guardar los libros de un día que todavía no llega.
- Una verificación corta de esos arreglos, de las instrucciones de entrega y de estos documentos: nueve defectos más, también corregidos. El más
  serio: al teclear una fecha se guardaba otra que valía a medio escribir.

**No se pudo probar aquí:** Edge de verdad, OneDrive, los diálogos de Windows, abrir los archivos en Excel, una impresora, Safari, un
teléfono real ni un lector de pantalla.

## 9. Cómo seguir cuando el usuario elija

Los fallos de §10 ya se corrigieron en la versión actual (Ronda 46). Los rediseños de los **pasos** del vale de salida y del de entrada, que el
usuario pidió después, ya están en los prototipos (§11): tiene que elegir la propuesta, la manera de la salida y la de la entrada.

1. Si pide mezclar propuestas, ajustar el prototipo y volver a enseñarlo antes de tocar la herramienta.
2. Construir por partes, en este orden: marco y búsqueda → material → vales (salida y entrada con sus pasos) → cierre del día → conteo →
   AX → etiquetas → ajustes. Cada parte se entrega y se acepta antes de seguir.
3. Guardar los dos inventarios en un clic pide escribir en el otro estado: hoy la sesión solo lee el otro (`ui/sesion.js`). Es el cambio
   técnico más delicado; va con sus pruebas antes que la pantalla.
4. Quitar Anaquel (`src/anaquel/`, `src/pantallas/`, `src/muestra/`) solo cuando lo nuevo lo sustituya.
5. La entrega de guardia se queda para después: los días ya vienen agrupados por guardia.

## 10. Fallos de la versión actual que salieron al estudiarla

**Corregidos en la Ronda 46** (el usuario pidió hacerlo antes del rediseño; ver `docs/08-plan.md`). Del 1 al 4 cambiaban cantidades
sin avisar. La tabla dice cómo estaban; el rediseño no debe traerlos de vuelta.

| | Dónde | Qué pasa | Archivo |
|---|---|---|---|
| 1 | Cantidades con coma de miles: salidas, entradas, conteos, *Mover*, lo que se pega de Copilot y la equivalencia de unidades de AX | Se escribe 1,250 y se guarda 1.25. El vale se emite así | `src/ui/paginas/material.js`, `materialEntrada.js`, `conteo.js`, `inventario.js`, `fisicoAx.js`; `src/servicios/capturaIA.js`, `unidadesAx.js` |
| 2 | Conteo, con el filtro «Sin capturar» | La fila se va al primer número: se escribe 45 y queda 4 | `src/ui/paginas/conteo.js` |
| 3 | Mover material con un conteo abierto | Había 20; se cuentan 20, se mueven 3 y se aplica el conteo: 20 aquí y 3 allá, 23 | `src/servicios/reacomodos.js` |
| 4 | «Encontrado» de algo que ya estaba en ese contenedor | Había 20 sin contar, se anotan 2: queda en 2. No suma ni avisa | `src/servicios/conteos.js` |
| 5 | AX, *Corregir las seguras* | Una pareja con 88 % de parecido puede ser otra pieza: `3/4" NPT X 10"` pasa a `3/4" NPT X 12"` | `src/servicios/conciliacion.js` |
| 6 | AX, *Códigos con diferencia* y *Por artículo* | Sale «Esta sección falló» | `src/ui/paginas/conciliacion.js` |
| 7 | Dimensiones con punto o fracción | `1.5"` se toma por `15"` y `1 3/16"` por `13/16"` | `src/nucleo/normalizar.js` |
| 8 | Auditoría, *último folio* | No tiene tope: con uno muy alto ningún vale siguiente descuenta | `src/servicios/baseOficial.js` |
| 9 | Etiquetas de una entrada | Se imprime una partida y la entrada entera deja de salir como pendiente | `src/servicios/etiquetas.js` |
| 10 | Paso 2 del vale de salida | Dos Enter seguidos agregan la misma partida dos veces; nada lo dice antes de emitir | `src/ui/paginas/material.js` |

No es un fallo: en el paso 2, «balero 6314» en un solo campo no encuentra nada, porque la dimensión va en el suyo (pedido del usuario, Ronda 35).

## 11. Los pasos del vale: tres maneras nuevas

El usuario pidió que las propuestas incluyeran también rediseños de los pasos del vale de salida (3) y del de entrada (4). Se construyeron
**tres maneras completas**, dentro de los mismos prototipos. Cada propuesta trae la suya, pero **se combinan como se quiera**: en la pestaña del
borde derecho se elige por separado cómo se hace la salida y cómo la entrada, o se vuelve a «En pasos, como hoy». Lo empezado de una manera se
sigue de otra.

| | Salida | Entrada | Trae |
|---|---|---|---|
| **El talonario** | Se escribe en el vale mismo, como en el papel; al lado sale lo que cabe en cada hueco. Varios esperan debajo y salen juntos | La misma hoja, en el orden del vale de la base, para comparar fila contra fila | *Días* |
| **La libreta** | Se apunta quién se lleva qué, a cualquier hora; los vales salen juntos de lo apuntado | *Llegó* y luego *Por acomodar*: registrar y decir dónde quedó son dos momentos | *La mesa* |
| **De corrido** | Una sola línea («2 bulbo 175 beatriz») que se reparte sola en cuánto, qué y para quién | La herramienta pone lo que sabe y Enter lleva de hueco en hueco | *Mostrador* |

### Cuántos pasos cuestan

Un paso es un clic, una tecla o algo escrito de corrido, por el camino más corto y sin contar la impresión. Son los mismos vales inventados en las
cuatro:

| Vale | En pasos, como hoy | El talonario | La libreta | De corrido |
|---|---|---|---|---|
| Salida de una partida | 10 | 8 | 7 | 5 |
| Salida de cuatro partidas, una con más de lo que hay | 25 | 16 | 16 | 13 |
| Salida: tres vales, tres personas, los dos inventarios | 30 | 18 juntos, 20 uno por uno | 17 | 9 |
| Entrada de una partida conocida | 20 | 13 | 13 | 7 |
| Entrada de ocho partidas que leyó Copilot | 16 | 8 | 8 | 8 |
| Entrada de un material que no estaba | 28 | 17 | 18 | 9 |

Menos pasos no es siempre mejor: en un vale sencillo las tres se parecen. Lo que las separa es lo que hay que aprender y lo que deja pasar cada una:

| | Lo que hay que aprender | Lo que se le puede pasar a alguien |
|---|---|---|
| **El talonario** | Nada: es el vale que ya se firma | Que otro vale se quedó esperando debajo |
| **La libreta** | Que apuntar y emitir son dos momentos | Creer que ya salió lo que solo está apuntado (la portada lo recuerda) |
| **De corrido** | El orden de la frase, y leer lo que entendió | Que la siguiente partida sigue a nombre de la persona anterior si no se dice otra |
| **En pasos, como hoy** | Casi nada | Empezar el vale en el inventario equivocado: se elige antes que el material |

### Recomendación

**El talonario, en la salida y en la entrada, sobre *Días*.** Es lo que trae puesto.

- Es una sola cosa que aprender, y se parece al papel que ya se firma.
- Dos revisores independientes (dos agentes: uno como quien la abre por primera vez, otro como quien hace vales cada noche) hicieron los mismos vales de
  las cuatro maneras. Los dos eligieron El talonario para la entrada. Para la salida, el de cada noche también; el de la primera vez puso La libreta
  un punto arriba. Lo que señalaron se corrigió después y no se volvió a juzgar. No son gente del almacén: sirve para descartar, no para decidir.
- Cuesta casi los mismos pasos que La libreta y, sumando los seis vales de la tabla, 80 en lugar de los 129 de hoy.

**En contra:** De corrido es más corta, sobre todo con varios vales seguidos (9 pasos contra 18). Y dejar varios esperando para emitirlos juntos se
agregó después de esa revisión: nadie de fuera lo ha probado.

**Cuándo elegir otra:** *La libreta*, si lo normal es apuntar durante el turno y hacer los vales al final. *De corrido*, si quien los hace escribe
rápido y siempre es la misma persona: es la más corta, y fue la que más confundió cuando algo no salía a la primera.

### Lo que comparten las tres

1. **Una sola pantalla para DLTA y GSM.** El material dice de cuál es; si está en los dos, se pregunta. Es lo contrario de lo propuesto en §3, punto 2,
   y solo vale con estas maneras: «En pasos, como hoy» sigue eligiendo el inventario al empezar.
2. **La persona dice el área**: se propone la de sus vales recientes, a la vista, y se cambia ahí mismo.
3. **La cantidad nunca se pone sola.**
4. **Varios vales a la vez**: se emiten y se imprimen juntos con una sola pregunta, que enseña los folios antes de usarlos. Todos o ninguno.
5. **Lo que la herramienta supone se ve supuesto** (punteado) hasta que alguien lo confirma: el contenedor, quién lo trajo, el área.
6. **De lo que lee Copilot** se revisa además si la descripción cuadra con el código, aunque él no dude. La herramienta de hoy no lo hace (P-40).
7. **Los datos no cambian.** Cada papel a medias sigue siendo un borrador como los de ahora: no hay que cambiar el formato del estado. La libreta sí
   agrega una lista, `config.por_acomodar`: lo registrado con un contenedor supuesto.

**Sin rediseñar:** corregir un vale ya emitido o registrado abre la corrección de hoy, desde su ficha.

### Qué se probó y qué no

**Comprobado** en Chromium, con datos de prueba, sin errores en la consola ni peticiones de red: las tres maneras completas (salida, entrada, casos
raros, ratón y teclado) a 1366×650; en teléfono (393×852) y en oscuro, los recorridos principales; las nueve combinaciones de propuesta y manera, con
los botones de cada portada; seguir en una manera lo empezado en otra.

**Sin comprobar:** Edge y Windows de verdad, el diálogo de impresión, una respuesta real de Copilot, WebKit, teléfonos o tabletas de verdad, un lector de
pantalla y, sobre todo, gente del almacén.

### Lo que hay que decidir

1. **Cómo se hace la salida y cómo la entrada.** Pueden ser distintas, pero son dos cosas que recordar.
2. **¿Los vales se hacen en el momento o al final, de lo apuntado?** Es lo que más puede cambiar la recomendación.
3. **DLTA y GSM juntos, o uno a la vez.** Las maneras nuevas los juntan: el material dice de cuál es.
4. **Las cantidades que lee Copilot.** Si lee 12 donde el papel dice 72 y no duda, nada obliga a comparar. El talonario pide compararlas y ofrece ir una por
   una, sin obligar: obligar termina en Enter sin mirar.
5. **«En pasos, como hoy»**: si se queda como opción para quien usa poco la herramienta.
