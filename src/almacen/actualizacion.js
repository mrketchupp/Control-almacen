// Actualizaciones dentro de la herramienta (Ronda 48): cuándo se busca una versión nueva y qué se le dice a la persona.
// Quien baja y guarda es la llave; aquí solo se le pide. Corre en Node con una llave de mentira (pruebas).

import { anotar } from "./registro.js";

export const PRIMERA_BUSQUEDA_MS = 4000;
export const CADA_CUANTO_MS = 6 * 3600 * 1000;
/** Recién publicada, GitHub tarda hasta 5 minutos en entregar los archivos nuevos. */
export const REINTENTAR_A_MEDIAS_MS = 6 * 60 * 1000;

export class Actualizador {
  /**
   * estado: "sin-llave" | "espera" | "buscando" | "al-dia" | "lista" | "omitida" | "sin-conexion" | "error"
   * nueva:  { version, novedades… } cuando hay otra · mensaje: el del error · revisado: cuándo se supo (ms)
   */
  constructor(llave) {
    this.llave = llave;
    this.estado = llave ? "espera" : "sin-llave";
    this.nueva = null;
    this.mensaje = "";
    this.revisado = null;
    this.despues = false; // «Después»: el aviso ya no sale en esta apertura
    this.oyentes = new Set();
  }

  suscribir(oyente) {
    this.oyentes.add(oyente);
    return () => this.oyentes.delete(oyente);
  }

  _poner(cambios) {
    Object.assign(this, cambios);
    for (const oyente of this.oyentes) oyente();
  }

  /** Busca al abrir y cada rato; si no había internet, también cuando vuelve. */
  iniciar({ primeraMs = PRIMERA_BUSQUEDA_MS, cadaMs = CADA_CUANTO_MS } = {}) {
    if (!this.llave || this._reloj) return;
    setTimeout(() => this.buscar(), primeraMs)?.unref?.();
    this._reloj = setInterval(() => this.buscar(), cadaMs);
    this._reloj?.unref?.();
    globalThis.addEventListener?.("online", () => this.estado === "sin-conexion" && this.buscar());
  }

  /** @param manual lo pidió la persona (también trae la versión de la que se había regresado) */
  async buscar({ manual = false } = {}) {
    if (!this.llave || this.estado === "buscando") return this.estado;
    const antes = this.nueva;
    this._poner({ estado: "buscando", mensaje: "" });
    try {
      const { estado, nueva } = await this.llave.buscar({ manual });
      if (estado === "lista" && nueva.version !== antes?.version) anotar("actualización", `lista la ${nueva.version}`);
      this._poner({ estado, nueva, revisado: Date.now(), despues: this.despues && nueva?.version === antes?.version });
    } catch (error) {
      if (error?.codigo === "a-medias") setTimeout(() => this.buscar({ manual }), REINTENTAR_A_MEDIAS_MS)?.unref?.();
      if (error?.codigo !== "sin-conexion") anotar("actualización", "no se pudo buscar", error);
      // Una versión que ya estaba bajada sigue lista aunque ahora no haya internet.
      this._poner(antes && error?.codigo === "sin-conexion" ? { estado: "lista" } : { estado: error?.codigo === "sin-conexion" ? "sin-conexion" : "error", mensaje: error?.message ?? String(error) });
    }
    return this.estado;
  }

  posponer() {
    this._poner({ despues: true });
  }

  /** ¿Se enseña el aviso de arriba? */
  get avisar() {
    return this.estado === "lista" && !this.despues;
  }
}
