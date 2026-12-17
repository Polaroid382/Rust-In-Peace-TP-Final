// Lo que comparten el panel de reseñas del catálogo (catalog.js) y la página Reseñas
// (script_resenias.js): cómo se escapa el texto, cómo se muestra la fecha y cómo se
// dibuja una reseña.

const BASE_URL = window.BASE_URL ?? "http://localhost:3000"; // viene de config.js
export const API_RESENIAS = `${BASE_URL}/api/resenias`;
export const CALIFICACION_MAX = 10;

// Escapa texto antes de meterlo en HTML (reseñas y nombres los escribe cada usuario).
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// La API manda la fecha en UTC ("2026-08-11T00:47:00.000Z"); el navegador la pasa a su
// hora local, en formato de 24 horas: "10/08/2026, 21:47".
export function formatearFechaHora(iso) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function urlPortada(portada) {
  return portada ? `${BASE_URL}/uploads/${encodeURIComponent(portada)}` : null;
}

export function textoCantidad(n) {
  return `${n} ${n === 1 ? "reseña" : "reseñas"}`;
}

// Una reseña como <li>. Con conJuego se muestra además el juego (portada y nombre con
// enlace a su panel en el catálogo), para listados que mezclan juegos.
export function renderResenia(r, { conJuego = false } = {}) {
  const portada = urlPortada(r.portada);
  const juego = conJuego
    ? `<a class="resenia-juego" href="/?juego=${esc(r.juegoId)}">
         ${portada ? `<img src="${esc(portada)}" alt="" loading="lazy">` : `<span class="resenia-juego-sin-portada" aria-hidden="true"></span>`}
         <span>${esc(r.juego)}</span>
       </a>`
    : "";
  const horas =
    r.horasJugadas === null
      ? ""
      : `<span>${esc(r.horasJugadas)} ${r.horasJugadas === 1 ? "hora jugada" : "horas jugadas"}</span>`;
  const texto = r.texto
    ? `<p class="resenia-texto">${esc(r.texto)}</p>`
    : `<p class="resenia-texto is-vacio">Sin comentario, solo la calificación.</p>`;

  return `
    <li class="resenia${r.esMia ? " is-mia" : ""}">
      ${juego}
      <div class="resenia-cabecera">
        <span class="avatar" aria-hidden="true">${esc(r.usuario.charAt(0))}</span>
        <div class="resenia-autor">
          <span class="resenia-usuario">${esc(r.usuario)}${r.esMia ? ` <span class="resenia-vos">Vos</span>` : ""}</span>
          <span class="resenia-meta">
            <time datetime="${esc(r.fecha)}">${esc(formatearFechaHora(r.fecha))}</time>
            ${horas}
          </span>
        </div>
        <span class="resenia-puntaje" aria-label="Calificación: ${esc(r.calificacion)} de ${CALIFICACION_MAX}">
          ${esc(r.calificacion)}<small>/${CALIFICACION_MAX}</small>
        </span>
      </div>
      ${texto}
    </li>`;
}
