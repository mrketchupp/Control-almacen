// Lo que se ve de las actualizaciones (Ronda 48): el aviso de arriba, la tarjeta de *Ajustes* y el botón de las
// pantallas de error. La versión nueva ya está bajada cuando aparece: «Actualizar» respalda y vuelve a abrir.

import { useEffect, useState } from "preact/hooks";
import { Actualizador } from "../almacen/actualizacion.js";
import { llave } from "../almacen/llave.js";
import { FORMATO_ESTADO } from "../nucleo/estado.js";
import { novedadesDe } from "../novedades.js";
import { Boton, Tarjeta, useSesion } from "./componentes.js";
import { html } from "./html.js";

export const actualizador = new Actualizador(llave());

function useActualizador() {
  const [, dibujar] = useState(0);
  useEffect(() => actualizador.suscribir(() => dibujar((n) => n + 1)), []);
  return actualizador;
}

const numero = (version) => String(version ?? "").split(" ")[0];
const recargar = () => location.reload();

/** Respalda y vuelve a abrir: la llave estrena la versión que ya bajó. */
async function actualizar(sesion) {
  const listo = await sesion.tarea("Respaldando antes de actualizar…", async () => {
    await sesion.antesDeCambiarVersion("antes-de-actualizar");
    return true;
  });
  if (listo) recargar();
}

/** «Versión 0.3.1 lista. Qué cambió. [Actualizar] [Después]» */
export function BannerActualizacion() {
  const sesion = useSesion();
  const a = useActualizador();
  if (!a.avisar) return null;
  return html`<div class="banner banner-version" role="status">
    <span><strong>Versión ${numero(a.nueva.version)} lista.</strong>${a.nueva.novedades[0] ? ` ${a.nueva.novedades[0]}` : ""}</span>
    <span class="banner-acciones">
      <${Boton} tipo="primario" onClick=${() => actualizar(sesion)}>Actualizar<//>
      <${Boton} tipo="texto" title="Se pondrá sola la próxima vez que abras" onClick=${() => a.posponer()}>Después<//>
    </span>
  </div>`;
}

const hora = (ms) => new Date(ms).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

function textoEstado(a) {
  if (a.estado === "buscando") return "Buscando…";
  if (a.estado === "lista") return `La ${numero(a.nueva.version)} está lista.`;
  if (a.estado === "omitida") return `Regresaste de la ${numero(a.nueva.version)}. «Buscar» la vuelve a traer.`;
  if (a.estado === "sin-conexion") return "Sin conexión con GitHub. Sigue funcionando la que tienes.";
  if (a.estado === "error") return a.mensaje;
  if (a.estado === "al-dia") return `Es la más nueva · revisado ${hora(a.revisado)}`;
  return "";
}

/** *Ajustes → Versión*: cuál tienes, buscar otra y volver a la anterior. */
export function TarjetaVersion() {
  const sesion = useSesion();
  const a = useActualizador();
  const [anterior, setAnterior] = useState(null);
  useEffect(() => {
    a.llave?.versiones().then((v) => setAnterior(v.anterior)).catch(() => {});
  }, []);
  const version = document.documentElement.dataset.version;
  const cambios = novedadesDe(version);
  const volver = async () => {
    if (!window.confirm(`¿Volver a la versión ${anterior.version}? Tus datos no cambian.`)) return;
    const listo = await sesion.tarea("Respaldando antes de cambiar…", async () => {
      await sesion.antesDeCambiarVersion("antes-de-volver");
      await a.llave.volver();
      return true;
    });
    if (listo) recargar();
  };
  return html`<${Tarjeta} titulo="Versión">
    <p><strong>${version}</strong></p>
    ${cambios.length ? html`<ul class="lista-simple">${cambios.map((c) => html`<li key=${c}>${c}</li>`)}</ul>` : null}
    ${a.llave
      ? html`<p class="nota" role="status">${textoEstado(a)}</p>
          <div class="acciones-linea">
            ${a.estado === "lista"
              ? html`<${Boton} tipo="primario" onClick=${() => actualizar(sesion)}>Actualizar a la ${numero(a.nueva.version)}<//>`
              : html`<${Boton} disabled=${a.estado === "buscando"} onClick=${() => a.buscar({ manual: true })}>Buscar versión nueva<//>`}
            ${anterior && anterior.formato >= FORMATO_ESTADO ? html`<${Boton} tipo="texto" onClick=${volver}>Volver a la ${anterior.version}<//>` : null}
          </div>`
      : html`<p class="nota">Este archivo no se actualiza solo. Usa AbrirAlmacen.html.</p>`}
  <//>`;
}

/** En las pantallas de error, antes de que haya sesión: traer una versión corregida y abrirla. */
export function BuscarVersion() {
  const a = useActualizador();
  if (!a.llave) return null;
  return html`<div class="arranque-acciones">
    ${a.estado === "lista"
      ? html`<${Boton} tipo="primario" onClick=${recargar}>Abrir la ${numero(a.nueva.version)}<//>`
      : html`<${Boton} disabled=${a.estado === "buscando"} onClick=${() => a.buscar({ manual: true })}>Buscar versión nueva<//>`}
    <span class="nota" role="status">${textoEstado(a)}</span>
  </div>`;
}
