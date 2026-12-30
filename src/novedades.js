// Qué cambió en cada versión, de la más nueva a la más vieja. Lo lee la persona del almacén en «Actualizar» y en
// *Ajustes → Versión*: una línea por cambio, corta y de lo que se nota. La primera debe ser la versión de package.json.

export const NOVEDADES = [
  {
    version: "0.3.1",
    fecha: "2026-12-30",
    cambios: ["Los avisos del inicio se leen mejor: «2 partidas por ubicar»."],
  },
  {
    version: "0.3.0",
    fecha: "2026-12-30",
    cambios: ["La herramienta se actualiza sola.", "En Ajustes ves tu versión y puedes volver a la anterior."],
  },
];

export const novedadesDe = (version) => NOVEDADES.find((n) => n.version === String(version ?? "").split(" ")[0])?.cambios ?? [];
