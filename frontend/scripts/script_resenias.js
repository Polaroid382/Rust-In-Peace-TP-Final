// Página Reseñas: todas las reseñas de todos los juegos, con filtros. Leerlas no exige
// sesión; con sesión se puede filtrar por "Mías" y "De mis amigos". Para escribir o
// editar una reseña, el nombre del juego lleva a su panel en el catálogo (/?juego=ID).
import { API_RESENIAS, renderResenia, textoCantidad } from "./resenias_comun.js";

const BASE_URL = window.BASE_URL ?? "http://localhost:3000"; // viene de config.js
const API_JUEGOS = `${BASE_URL}/api/juegos`;
const API_PERFIL = `${BASE_URL}/perfil`;
// Las cookies de sesión solo viajan al backend (otro puerto) si se pide "include".
const FETCH_OPTS = { credentials: "include" };
const LIMITE = 100; // el máximo que devuelve la API por pedido

const state = {
  logueado: false,
  // Los filtros también viven en la URL (?autor=mias&juego=3...): se pueden compartir
  // y sobreviven a recargar la página.
  filtros: { autor: "todas", juego: "", calificacion: "", orden: "recientes" },
  resenias: [],
  cargaId: 0, // para descartar respuestas viejas si se cambia un filtro rápido
};

const $ = (id) => document.getElementById(id);
const els = {
  subtitulo: $("resenias-subtitulo"),
  autor: $("filtro-autor"),
  juego: $("filtro-juego"),
  calificacion: $("filtro-calificacion"),
  orden: $("filtro-orden"),
  lista: $("lista-resenias"),
  vacio: $("resenias-vacio"),
  vacioTitulo: $("vacio-titulo"),
  vacioTexto: $("vacio-texto"),
  nota: $("resenias-nota"),
};

function setSubtitulo(texto, esError = false) {
  els.subtitulo.textContent = texto;
  els.subtitulo.classList.toggle("is-error", esError);
}

// ---------- Filtros <-> URL ----------
const PARAMS = { autor: "autor", juego: "juego", calificacion: "calificacion", orden: "orden" };

function leerFiltrosDeLaUrl() {
  const params = new URLSearchParams(location.search);
  for (const [clave, param] of Object.entries(PARAMS)) {
    const valor = params.get(param);
    if (valor) state.filtros[clave] = valor;
  }
}

function guardarFiltrosEnLaUrl() {
  const params = new URLSearchParams();
  const porDefecto = { autor: "todas", juego: "", calificacion: "", orden: "recientes" };
  for (const [clave, param] of Object.entries(PARAMS)) {
    if (state.filtros[clave] !== porDefecto[clave]) params.set(param, state.filtros[clave]);
  }
  const query = params.toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

// Un valor que no está entre las opciones del <select> (por ejemplo, una URL vieja)
// vuelve al valor por defecto.
function elegirEnSelect(select, clave, porDefecto) {
  select.value = state.filtros[clave];
  if (select.value !== state.filtros[clave]) {
    state.filtros[clave] = porDefecto;
    select.value = porDefecto;
  }
}

function dibujarFiltros() {
  // Sin sesión no existen "Mías" ni "De mis amigos".
  if (!state.logueado && state.filtros.autor !== "todas") state.filtros.autor = "todas";
  if (!["todas", "mias", "amigos"].includes(state.filtros.autor)) state.filtros.autor = "todas";
  for (const chip of els.autor.querySelectorAll("[data-autor]")) {
    const activo = chip.dataset.autor === state.filtros.autor;
    chip.classList.toggle("is-active", activo);
    chip.setAttribute("aria-pressed", String(activo));
    if (chip.dataset.autor !== "todas") chip.hidden = !state.logueado;
  }
  elegirEnSelect(els.juego, "juego", "");
  elegirEnSelect(els.calificacion, "calificacion", "");
  elegirEnSelect(els.orden, "orden", "recientes");
}

// ---------- Dibujo ----------
function hayFiltrosDeJuegoOCalificacion() {
  return state.filtros.juego !== "" || state.filtros.calificacion !== "";
}

function mensajeVacio() {
  if (hayFiltrosDeJuegoOCalificacion()) {
    return ["No hay reseñas con estos filtros", "Probá con otro juego u otra calificación."];
  }
  if (state.filtros.autor === "mias") {
    return ["Todavía no escribiste reseñas", "Abrí un juego en el catálogo para calificarlo."];
  }
  if (state.filtros.autor === "amigos") {
    return ["Tus amigos no escribieron reseñas", "Cuando lo hagan, las vas a ver acá."];
  }
  return ["Todavía no hay reseñas", "Abrí un juego en el catálogo y escribí la primera."];
}

function dibujarResenias() {
  const lista = state.resenias;
  els.lista.innerHTML = lista.map((r) => renderResenia(r, { conJuego: true })).join("");
  els.vacio.hidden = lista.length > 0;
  [els.vacioTitulo.textContent, els.vacioTexto.textContent] = mensajeVacio();

  const orden = state.filtros.orden === "mejores" ? "mejor calificadas" : "más recientes";
  setSubtitulo(lista.length === LIMITE ? `Las ${LIMITE} reseñas ${orden}` : textoCantidad(lista.length));
  els.nota.hidden = lista.length < LIMITE;
  els.nota.textContent = `Se muestran solo ${LIMITE} reseñas. Usá los filtros para encontrar otras.`;
}

// ---------- Datos (API) ----------
async function cargarResenias() {
  const cargaId = ++state.cargaId;
  const { autor, juego, calificacion, orden } = state.filtros;
  const params = new URLSearchParams({ autor, orden, limite: String(LIMITE) });
  if (juego) params.set("juegoId", juego);
  if (calificacion) params.set("calificacionMin", calificacion);

  setSubtitulo("Cargando...");
  try {
    const res = await fetch(`${API_RESENIAS}?${params}`, FETCH_OPTS);
    if (cargaId !== state.cargaId) return; // ya se pidió otra cosa
    if (res.status === 401) {
      // La sesión se cerró mientras la página estaba abierta: queda solo "Todas".
      state.logueado = false;
      dibujarFiltros();
      guardarFiltrosEnLaUrl();
      await cargarResenias();
      return;
    }
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const resenias = await res.json();
    if (cargaId !== state.cargaId) return;
    state.resenias = resenias;
    dibujarResenias();
  } catch (error) {
    if (cargaId !== state.cargaId) return;
    console.error("No se pudieron cargar las reseñas:", error);
    state.resenias = [];
    els.lista.innerHTML = "";
    els.vacio.hidden = true;
    els.nota.hidden = true;
    setSubtitulo("No se pudieron cargar las reseñas. Revisá que el servidor esté encendido.", true);
  }
}

// Opciones del filtro de juego, en orden alfabético.
async function cargarJuegos() {
  try {
    const res = await fetch(API_JUEGOS, FETCH_OPTS);
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const juegos = await res.json();
    juegos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    for (const juego of juegos) els.juego.add(new Option(juego.nombre, String(juego.id)));
  } catch (error) {
    // Sin la lista de juegos, la página sigue andando; solo falta ese filtro.
    console.error("No se pudieron cargar los juegos:", error);
  }
}

async function verificarSesion() {
  try {
    state.logueado = (await fetch(API_PERFIL, FETCH_OPTS)).ok;
  } catch {
    state.logueado = false;
  }
}

// ---------- Eventos ----------
function cambiarFiltro(clave, valor) {
  state.filtros[clave] = valor;
  dibujarFiltros();
  guardarFiltrosEnLaUrl();
  cargarResenias();
}

els.autor.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-autor]");
  if (chip) cambiarFiltro("autor", chip.dataset.autor);
});
els.juego.addEventListener("change", () => cambiarFiltro("juego", els.juego.value));
els.calificacion.addEventListener("change", () => cambiarFiltro("calificacion", els.calificacion.value));
els.orden.addEventListener("change", () => cambiarFiltro("orden", els.orden.value));

// ---------- Inicio ----------
(async function iniciar() {
  leerFiltrosDeLaUrl();
  await Promise.all([verificarSesion(), cargarJuegos()]);
  dibujarFiltros();
  guardarFiltrosEnLaUrl();
  await cargarResenias();
})();
