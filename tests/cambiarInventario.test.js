// Ronda 43: al cambiar de inventario (DLTA | GSM) se queda en la misma sección.
import assert from "node:assert/strict";
import { test } from "node:test";
import { rutaEnOtroInventario } from "../src/ui/app.js";

test("la misma sección en el otro inventario", () => {
  for (const ruta of ["#vales", "#entradas", "#historial", "#historial/entradas", "#inventario", "#conteo", "#etiquetas",
    "#reporte", "#reporte/2026-12-18", "#conciliacion", "#pendientes", "#ajustes", "#respaldos"]) {
    assert.equal(rutaEnOtroInventario(ruta), ruta, ruta);
  }
});

test("un vale o una entrada de este inventario → su historial en el otro", () => {
  assert.equal(rutaEnOtroInventario("#vale/12"), "#historial/salidas");
  assert.equal(rutaEnOtroInventario("#vale/12/corregir"), "#historial/salidas");
  assert.equal(rutaEnOtroInventario("#entrada/3"), "#historial/entradas");
  assert.equal(rutaEnOtroInventario("#entrada/3/etiquetas"), "#historial/entradas");
});

test("inicio, rutas desconocidas y el otro inventario sin datos", () => {
  assert.equal(rutaEnOtroInventario(""), "#inicio");
  assert.equal(rutaEnOtroInventario("#inicio"), "#inicio");
  assert.equal(rutaEnOtroInventario("#algo-viejo/1"), "#inicio");
  // Los caminos de la bienvenida solo sirven sin datos.
  assert.equal(rutaEnOtroInventario("#inicio/cero"), "#inicio");
  assert.equal(rutaEnOtroInventario("#inicio/cero", { vacio: true }), "#inicio/cero");
  // Sin datos: lo que los necesita va a Inicio; la primera carga solo sin datos.
  for (const ruta of ["#vales", "#reporte/2026-12-18", "#vale/12", "#ajustes"]) assert.equal(rutaEnOtroInventario(ruta, { vacio: true }), "#inicio", ruta);
  assert.equal(rutaEnOtroInventario("#respaldos", { vacio: true }), "#respaldos");
  assert.equal(rutaEnOtroInventario("#carga", { vacio: true }), "#carga");
  assert.equal(rutaEnOtroInventario("#carga"), "#inicio");
});
