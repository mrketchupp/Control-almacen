// Lo que la herramienta sabe de la llave con la que se abrió (Ronda 48, src/llave/llave.js). Sin llave —el
// ControlAlmacen.html suelto o las pruebas— todo sigue igual y no se busca nada en internet.

export const llave = () => globalThis.controlAlmacenLlave ?? null;

/** ¿Es la llave de pruebas? Sus datos van en otras bases: todas las páginas abiertas como archivo comparten navegador. */
export const esPruebas = () => llave()?.canal === "pruebas";

/** El nombre de una base o un candado del navegador en este canal. */
export const conCanal = (nombre) => (esPruebas() ? `${nombre}-pruebas` : nombre);
