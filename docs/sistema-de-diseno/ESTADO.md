# Estado del sistema de diseño

> **Anaquel está descartado (2026-12-25).** El usuario lo probó y lo rechazó por completo: «todo está muy sobrecargado». No se continúa ni
> se amplía. El rediseño empieza de cero con **Raora**, su propio sistema: ver [`docs/17-rediseno-raora.md`](../17-rediseno-raora.md).
>
> De esta carpeta sigue sirviendo la investigación: [`auditoria.md`](auditoria.md) (qué no cumple la interfaz) y [`fuentes.md`](fuentes.md)
> (medidas y reglas con su cita). `README.md` y lo que sigue son historia. El código (`src/anaquel/`, `src/pantallas/`, `src/muestra/`) sigue
> en la herramienta hasta que lo nuevo lo sustituya: si hay que arreglar algo ahí, se respetan sus reglas (`CLAUDE.md`).

## Dónde quedó

| Fase | Qué | Estado |
|---|---|---|
| 0 | Leer el repositorio sin cambiar nada | ✅ 2026-12-20 |
| 1 | Auditoría con capturas (`auditoria.md`, citas en `fuentes.md`) | ✅ 2026-12-20 |
| 2 | Proponer el sistema (tres capas, tokens, piezas) y la pantalla piloto (`README.md`) | ✅ 2026-12-20 — el usuario respondió las preguntas y dio libertad para rediseñar |
| 3 | Base, piezas y página de muestra `dist/Anaquel.html` (claro y oscuro) | ✅ 2026-12-20 (`README.md` §9) |
| 4 | Pantalla piloto: **Inventario** (`README.md` §10) | ✅ 2026-12-20 — ⏸ **parar: el usuario la prueba en sus dispositivos** |
| 5 | El resto, de la menos a la más usada, con capturas antes/después | — No empezar sin los comentarios del usuario sobre la Fase 4 |

## Lo que seguía (ya no)

Esperar los comentarios del usuario sobre Inventario y la muestra. Qué pedirle que revise en la PC (Edge 159, mouse):

1. *Inventario*: buscar, filtrar por contenedor y por «Mostrar», el botón ⋯ de una fila (y el clic derecho), *Anotar
   el NP*, *Mover a otro contenedor*, y que la tabla se desplace con el título y los filtros quietos.
2. Ctrl + B (el menú se abre y se cierra animado; los íconos no se mueven) y achicar la ventana de Edge hasta que
   el menú se vuelva cajón.
3. Tema oscuro e Inventario B; *Ajustes → Animaciones: no* (todo pasa con fundidos o al instante).
4. `dist/Anaquel.html`: si alguna pieza no le gusta (tamaños, colores, tiempos).
5. Si puede, con el Narrador de Windows (Ctrl + Win + Enter): que diga el nombre del botón ⋯ y el de cada lista.

Con sus comentarios: corregir lo de la Fase 4 y empezar la Fase 5.

## Preguntas abiertas para el usuario

1. **Ramas en la Fase 5.** El pedido original dice una rama y un pull request por pantalla; `CLAUDE.md` dice trabajar
   en `main` (o en la única rama `desarrollo`) y no dejar ramas sueltas. Propuesta: una rama `desarrollo` por pantalla,
   fusionada al terminar con sus capturas antes/después en la conversación (sin pull requests), salvo que pida PR.
2. **32 px con mouse** (`README.md` §3.4): queda debajo de los 44 que M3 sugiere con puntero; se eligió por densidad.
   Si en la PC algo se siente chico, se sube el token `--alto-control-chico` / `--zona-minima` y cambia en todo.

## Pendientes que ya se conocen para la Fase 5

De la auditoría al cerrar la Fase 4 (`capturas/ronda-44/auditoria-fase-4`, axe-core 4.14, 87 capturas):

- *Reporte diario*: el botón de cada archivo (`.archivo-boton`) se anuncia «Descargar <título>» y no contiene el texto
  que se ve (WCAG 2.5.3, nombre en la etiqueta). La prueba `reporteGsm.navegador.mjs` busca ese nombre exacto: se
  cambian juntos.
- Zonas de menos de 24 px en las pantallas sin rediseñar: *Áreas* (168), *Historial* (78), *Inicio* (44), *Ayuda*
  (40), *Conteo* (12), *Ajustes* (8), *Exportar* (6). Inventario: 0.
- *Historial*: un campo sin indicador de foco visible.
- Movimiento medido y correcto: la ventana entra en 250 ms con `cubic-bezier(0, 0, 0, 1)` y sale animada; Ctrl + B
  lleva el menú de 236 a 64 px en ~330 ms (17 cuadros intermedios); con reducir movimiento la carga late en lugar de
  girar.

## Decisiones tomadas

- Las reglas salen de Material 3 / M3 Expressive, la HIG de Apple, WCAG 2.2 y WAI-ARIA; cada una con su cita o marcada
  como supuesto (pedido del usuario).
- El sistema nuevo ordena y completa el de la Ronda 41 (`docs/16-sistema-de-diseno.md`); no lo reemplaza de golpe.
- Sin dependencias nuevas en la herramienta. axe-core solo se usa para auditar, instalado fuera del repositorio.
- Solo interfaz: no se cambian funciones ni datos.
- Nombre: Anaquel. Hoy solo PC con mouse (Edge 159, sin pantalla táctil), pero todo preparado para teléfono y tableta.
- Libertad para rediseñar; el usuario revisa al final de cada fase.
- Zonas: 32 px con mouse, 48 con el dedo (criterio documentado en `README.md` §3.4).

## Cómo repetir la auditoría

```sh
npm ci && npm run build
mkdir -p /tmp/axe && (cd /tmp/axe && npm init -y >/dev/null && npm i axe-core)
PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs AXE=/tmp/axe/node_modules/axe-core/axe.min.js \
  node scripts/auditoria-interfaz.mjs capturas/sistema-de-diseno/<carpeta>
```

Deja las capturas y `resultados.json` (axe, zonas táctiles, foco, movimiento) en la carpeta; `capturas/` no se sube.
axe-core necesita un contexto con `bypassCSP: true` (la CSP de la herramienta bloquea el script inyectado).
WebKit no está instalado en el contenedor de la nube y no se debe correr `playwright install` ahí.
