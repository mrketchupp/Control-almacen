# Estado del sistema de diseño

Léelo primero si retomas este trabajo: cada sesión empieza de cero.

## Dónde va

| Fase | Qué | Estado |
|---|---|---|
| 0 | Leer el repositorio sin cambiar nada | ✅ 2026-12-20 |
| 1 | Auditoría con capturas (`auditoria.md`, citas en `fuentes.md`) | ✅ 2026-12-20 — **entregada; esperar comentarios** |
| 2 | Proponer el sistema (tres capas, tokens, piezas) y la pantalla piloto | ⏸ **No empezar sin la aprobación del usuario** |
| 3 | Base, piezas y página de muestra (claro y oscuro) | — |
| 4 | Pantalla piloto; el usuario la prueba en sus dispositivos | — (parar después) |
| 5 | El resto, de la menos a la más usada; cada una en su rama y pull request, con capturas antes/después | — |

## Siguiente paso

Esperar la respuesta del usuario a la auditoría y a las preguntas de abajo. Con eso, la Fase 2: proponer el sistema
completo (con los números de M3 y Apple citados en `fuentes.md`: resortes, curvas para web, letra, base y medidas de
cada pieza) y la pantalla piloto, y **parar**. Las descargas crudas de las guías no se guardan: lo que se usa está
citado en `fuentes.md`.

## Preguntas abiertas para el usuario

1. **¿Teléfono y tableta entran?** `docs/02-requerimientos.md` dice «Solo PC». Los datos viven en el Edge de la PC: un
   teléfono abre la herramienta vacía (salvo que se restaure ahí un respaldo). Decide cuánto pesan la barra inferior, la hoja inferior, las áreas seguras y
   44/48 en todo.
2. **¿La PC del almacén tiene pantalla táctil?** Si sí, 48 px en todo; si no, criterio de `auditoria.md` §5.1.
3. **Versión de Edge de la PC** (en Edge: `edge://settings/help`). Los resortes en CSS necesitan Edge
   113; las entradas con `@starting-style`, Edge 117.
4. **Nombre del sistema.** Propuestas: **Anaquel** (recomendada: cada pieza en su lugar), **Estiba** (acomodo que no
   se mueve) o **Tarima** (la base sobre la que se apila todo).
5. **Ramas.** `CLAUDE.md` dice trabajar en `main` y no dejar ramas sueltas; el pedido de la Fase 5 es una rama y un
   pull request por pantalla. Al llegar a la Fase 5 se actualiza `CLAUDE.md` con lo que el usuario decida.

## Decisiones tomadas

- Las reglas salen de Material 3 / M3 Expressive, la HIG de Apple, WCAG 2.2 y WAI-ARIA; cada una con su cita o marcada
  como supuesto (pedido del usuario).
- El sistema nuevo ordena y completa el de la Ronda 41 (`docs/16-sistema-de-diseno.md`); no lo reemplaza de golpe.
- Sin dependencias nuevas en la herramienta. axe-core solo se usa para auditar, instalado fuera del repositorio.
- Solo interfaz: no se cambian funciones ni datos.

## Cómo repetir la auditoría

```sh
npm ci && npm run build
mkdir -p /tmp/axe && (cd /tmp/axe && npm init -y >/dev/null && npm i axe-core@4.11)
PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs AXE=/tmp/axe/node_modules/axe-core/axe.min.js \
  node scripts/auditoria-interfaz.mjs capturas/sistema-de-diseno/<carpeta>
```

Deja las capturas y `resultados.json` (axe, zonas táctiles, foco, movimiento) en la carpeta; `capturas/` no se sube.
WebKit no está instalado en el contenedor de la nube y no se debe correr `playwright install` ahí.
