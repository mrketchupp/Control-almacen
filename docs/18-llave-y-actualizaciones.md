# 18 — La llave y las actualizaciones (Ronda 48)

**Pedido del usuario:** poner la herramienta en otras computadoras y mandar cambios sin volver a pasar el archivo, solo
con GitHub y el mismo repositorio público. Sin bloqueo. Para usarla la primera vez se escribe una **frase** fácil.

**Analogía:** el archivo que se reparte es la **llave** de un coche; la herramienta es el **motor**. La llave casi nunca
cambia; el motor se cambia solo cuando sale uno mejor, y se guarda en el coche: por eso enciende también sin internet.

## 1. Para quien la usa

1. Descarga [`AbrirAlmacen.html`](../versiones/AbrirAlmacen.html) y ponla donde estaba `ControlAlmacen.html` (o en
   `OneDrive\ControlAlmacen\`). Ábrela con doble clic en Edge.
2. La primera vez baja la herramienta (unos 400 KB) y pide la frase. No importan mayúsculas, acentos ni espacios de más.
3. Los datos son los mismos: en la computadora donde ya se usaba `ControlAlmacen.html` aparecen tal cual.
4. Cuando hay una versión nueva sale arriba *Versión 0.3.1 lista.* **Actualizar** respalda y la abre; **Después** la deja
   para la próxima vez que se abra.

| Ves | Haz |
|---|---|
| *Sin conexión con GitHub* | Solo pasa la primera vez. Conéctate y **Reintentar**, o **Usar un archivo…** con `motor.almacen`. |
| *Se está publicando una versión.* | Espera 5 minutos. |
| *La versión X no abrió* | **Volver a la** anterior, o **Buscar versión corregida**. Los datos siguen ahí. |
| *Esta llave ya es vieja* | Descarga otra vez `AbrirAlmacen.html`. |
| *Esa no es la frase* | Revísala. Si se perdió, se pone otra (§4): los datos no dependen de ella. |

En *Ajustes y más → Ajustes → Versión* se ve cuál está puesta, se busca otra y se vuelve a la anterior.

## 2. Cómo publicar

| Rama | Quién la lee | Para qué |
|---|---|---|
| `main` | `AbrirPruebas.html` | Todo cambio llega aquí primero. Dice **PRUEBAS** y tiene **sus propios datos** (otras bases y respaldos `PRUEBAS_…`). |
| `produccion` | `AbrirAlmacen.html` | Lo que usa el almacén. Solo avanza con `npm run publicar`. |

```bash
# 1. Cada versión lleva número nuevo (package.json) y sus novedades (src/novedades.js, una línea por cambio)
npm test && npm run build
npm run versiones                 # dist/ → versiones/ con sus huellas
git add -A && git commit && git push origin main      # ya la reciben las llaves de pruebas

# 2. Cuando el usuario dice «esta»
npm run publicar -- --revisar     # dice qué se publicaría
npm run publicar                  # main → produccion; GitHub tarda hasta 5 minutos
```

- **Publicar en `produccion` es cambiar la herramienta en el almacén:** solo cuando el usuario lo pide.
- Nunca se retrocede ni se reescribe la rama. Una versión mala se quita publicando otra con número mayor.
- La llave no pone una versión que no lea los datos de la que está (`formato`).
- La rama `produccion` no se borra: las llaves la leen.

## 3. Cómo está hecho

- `src/llave/formato.js` — cifrado, lectura y revisión (Node y navegador). `src/llave/llave.js` — la página. Un solo
  HTML de 16 KB por canal.
- `versiones/version.json` — `{ llave, version, fecha, formato, novedades, bytes, sha256 }`.
- `versiones/motor.almacen` — una línea con la ficha y, después, `ControlAlmacen.html` comprimido (gzip) y cifrado
  (AES-256-GCM con una clave al azar por versión, cerrada con la clave pública del candado, RSA-OAEP 2048).
- `versiones/cerradura.json` — el candado: clave pública y la privada cifrada con la frase (PBKDF2, 600,000 vueltas).
  Publicar **no** necesita la frase. La clave abierta se guarda en el navegador sin poder sacarse; no se guarda la frase.
- En el navegador: base `control-almacen-motor` (`actual`, `anterior`, `nuevo`, `claves`, `intento`, `omitida`), aparte de
  los datos. Lo que se baja se compara con su huella antes de guardarse.
- **Red:** la política de seguridad solo deja leer `raw.githubusercontent.com/mrketchupp/Control-almacen/<rama>/versiones/`.
  Son descargas sin datos: no se manda nada del almacén. GitHub ve lo que cualquier página: la dirección IP y la hora.
  `ControlAlmacen.html` suelto sigue sin poder conectarse a ningún sitio (`connect-src 'none'`).
- La herramienta avisa que encendió con `controlAlmacenLlave.listo()`. Si no lo dice en 20 segundos o su programa falla,
  la llave ofrece las salidas. Con dos intentos sin encender (un apagón cuenta como uno), pregunta antes de abrir.
- `src/almacen/actualizacion.js` busca a los 4 segundos de abrir, cada 6 horas, al volver el internet y con el botón. Sin
  internet no avisa nada.
- Con el botón **Actualizar**, antes de cambiar de versión: copia interna y respaldo `antes-de-actualizar` (carpeta con permiso o Descargas). Además,
  si la versión nueva convierte los datos, guarda antes una copia interna de como estaban (`Almacen.iniciar`). Si la versión se
  estrena al cerrar y abrir, no hay archivo de respaldo previo: solo esa copia interna y el respaldo normal del día.
- **Los datos no viajan con la llave.** Cada computadora tiene los suyos en su Edge; en una nueva se restaura un respaldo. Dos
  computadoras haciendo vales por separado repetirían folios: no se juntan solas.

## 4. La frase: qué protege y qué no

- Sirve para que no baste con tener el archivo: quien no la sepa no abre la herramienta con la llave.
- **No protege el código:** el repositorio es público y `ControlAlmacen.html` completo está en `versiones/` y en el
  historial. Es una decisión del usuario. Con herramientas de desarrollador también se puede sacar de una PC que ya abrió.
- Una frase corta se puede adivinar con paciencia, porque el candado es público. No usar una contraseña de otra cosa.
- **Nunca se escribe en el repositorio** (ni en documentos, pruebas o mensajes de commit): la tiene el usuario.
- **Cambiarla:** `FRASE="la nueva" node scripts/cerradura.mjs`, número nuevo y publicar. Cada computadora pide la nueva
  al actualizarse y, mientras, puede seguir con la versión que tiene (**Ahora no**).
- Bloquear o caducar el uso se probó y se descartó (decisión del usuario). Varias frases a la vez no están hechas.

## 5. Pruebas

- `tests/llave.test.js` (cifrado, frase, ficha, canales, cuándo se avisa, copia antes de convertir).
- Chromium `tests/llave.navegador.mjs`, como archivo local y con GitHub de mentira: primera vez con y sin internet, frase,
  actualizar con datos y respaldo, volver, «Después», versión rota, publicación a medias, cambio de frase, archivo a mano y
  llave de pruebas junto a la de verdad.
- **Aceptada por el usuario (2026-12-30)** en la computadora donde tiene sus datos: puso `AbrirAlmacen.html` en la carpeta de
  siempre, reconoció todo sin importar nada (vales, borradores, etiquetas pendientes) y pasó de la 0.3.0 a la 0.3.1 al cerrar y
  abrir, sin notarlo («está perfecto»). Los avisos discretos se quedan así.
- ☐ Falta: el acceso directo con `--app` y una computadora nueva, sin datos.
