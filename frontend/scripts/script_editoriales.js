// Página de editoriales: lista, búsqueda y, con sesión iniciada, alta, edición y baja.

const BASE_URL = window.BASE_URL ?? "http://localhost:3000"; // viene de config.js
const API = `${BASE_URL}/api/editoriales`;
const API_PERFIL = `${BASE_URL}/perfil`;
// Las cookies de sesión solo viajan al backend (otro puerto) si se pide "include".
const FETCH_OPTS = { credentials: "include" };

const state = {
  editoriales: [],
  query: "",
  loading: true,
  loadError: false,
  logueado: false,
  editingId: null, // null = agregando, un id = editando
};

const $ = (id) => document.getElementById(id);
const els = {
  status: $("editoriales-status"),
  search: $("search-input"),
  grid: $("editorial-grid"),
  empty: $("empty"),
  emptyTitle: $("empty-title"),
  emptyDescription: $("empty-description"),
  addBtn: $("add-editorial-btn"),
  dialog: $("editorial-dialog"),
  dialogTitle: $("dialog-title"),
  form: $("editorial-form"),
  formError: $("form-error"),
  cancelBtn: $("cancel-btn"),
  saveBtn: $("save-btn"),
};
els.form.elements.anio_fundacion.max = String(new Date().getFullYear());

// ---------- Utilidades ----------
// Escapa texto antes de meterlo en HTML (los datos vienen de la base de datos).
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Lee el cuerpo de una respuesta de la API: JSON, vacío (204) o texto plano.
async function leerRespuesta(response) {
  const texto = await response.text();
  if (!texto.trim()) return {};
  try {
    const data = JSON.parse(texto);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // no era JSON
  }
  return response.ok ? { mensaje: texto } : { error: texto };
}

// Solo se enlazan URLs http(s), para no generar links javascript: o similares.
// El texto visible va sin "https://", "www." ni la barra final: más corto y legible.
function enlaceWeb(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const ruta = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return { href: url.href, texto: url.host.replace(/^www\./, "") + ruta };
  } catch {
    return null;
  }
}

function plural(n, singular, pluralTexto) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

function setStatus(message, type = "") {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", type === "error");
  els.status.classList.toggle("is-success", type === "success");
}

function ordenarEditoriales() {
  state.editoriales.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

function buscarEditorial(id) {
  return state.editoriales.find((editorial) => String(editorial.id) === String(id));
}

// La sesión venció o se cerró en otra pestaña: se ocultan las acciones.
function perderSesion() {
  state.logueado = false;
  els.addBtn.hidden = true;
  render();
}

// ---------- Dibujo ----------
function renderEditorial(editorial) {
  const id = esc(editorial.id);
  const nombre = esc(editorial.nombre);
  const sitioWeb = enlaceWeb(editorial.sitioWeb);
  const sitioWebHtml = sitioWeb
    ? `<a href="${esc(sitioWeb.href)}" target="_blank" rel="noopener noreferrer">${esc(sitioWeb.texto)}</a>`
    : esc(editorial.sitioWeb) || "—";
  const correoHtml = editorial.correo
    ? `<a href="mailto:${esc(editorial.correo)}">${esc(editorial.correo)}</a>`
    : "—";
  const acciones = state.logueado
    ? `<div class="editorial-actions">
         <button type="button" class="game-link" data-edit="${id}" aria-label="Editar ${nombre}">Editar</button>
         <button type="button" class="game-link is-danger" data-delete="${id}" aria-label="Eliminar ${nombre}">Eliminar</button>
       </div>`
    : "";

  return `
    <article class="editorial-card">
      <span class="editorial-id">Editorial #${id}</span>
      <h2>${nombre}</h2>
      <dl class="editorial-details">
        <dt>Nacionalidad</dt>
        <dd>${esc(editorial.nacionalidad) || "—"}</dd>
        <dt>Año de fundación</dt>
        <dd>${esc(editorial.anioFundacion) || "—"}</dd>
        <dt>Sitio web</dt>
        <dd>${sitioWebHtml}</dd>
        <dt>Correo</dt>
        <dd>${correoHtml}</dd>
        <dt>Juegos</dt>
        <dd>${esc(plural(editorial.cantJuegos, "juego", "juegos"))}</dd>
      </dl>
      ${acciones}
    </article>`;
}

function editorialesVisibles() {
  const query = state.query.trim().toLocaleLowerCase();
  if (!query) return state.editoriales;
  return state.editoriales.filter((editorial) =>
    [editorial.nombre, editorial.nacionalidad]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase().includes(query)),
  );
}

// Dibuja la grilla. Con actualizarEstado = false no pisa un mensaje recién mostrado.
function render({ actualizarEstado = true } = {}) {
  const visibles = editorialesVisibles();
  const hayBusqueda = state.query.trim() !== "";

  els.grid.innerHTML = visibles.map(renderEditorial).join("");
  els.empty.hidden = state.loading || state.loadError || visibles.length > 0;
  els.emptyTitle.textContent = hayBusqueda
    ? "No encontramos editoriales"
    : "Todavía no hay editoriales";
  els.emptyDescription.textContent = hayBusqueda
    ? "Probá con otro nombre o país."
    : "Cuando se agreguen, van a aparecer en esta página.";

  if (!actualizarEstado || state.loading) return;
  if (state.loadError) {
    setStatus("No se pudieron cargar las editoriales. Revisá que el servidor esté encendido.", "error");
  } else {
    setStatus(plural(visibles.length, "editorial", "editoriales"));
  }
}

// ---------- Datos (API) ----------
async function checkSession() {
  try {
    const response = await fetch(API_PERFIL, FETCH_OPTS);
    state.logueado = response.ok;
  } catch {
    state.logueado = false;
  }
  els.addBtn.hidden = !state.logueado;
}

async function loadEditoriales() {
  state.loading = true;
  state.loadError = false;
  try {
    const response = await fetch(API, FETCH_OPTS);
    if (!response.ok) throw new Error(`Error ${response.status}`);
    state.editoriales = await response.json();
  } catch (error) {
    console.error("No se pudieron cargar las editoriales:", error);
    state.editoriales = [];
    state.loadError = true;
  } finally {
    state.loading = false;
  }
}

async function eliminarEditorial(editorial) {
  // El backend no deja borrar una editorial con juegos: se avisa sin hacer el pedido.
  if (editorial.cantJuegos > 0) {
    setStatus(
      `No se puede eliminar "${editorial.nombre}": tiene ${plural(editorial.cantJuegos, "juego", "juegos")}. ` +
        "Reasignalos a otra editorial o eliminalos primero.",
      "error",
    );
    return;
  }
  if (!confirm(`¿Eliminar la editorial "${editorial.nombre}"? Esta acción no se puede deshacer.`)) {
    return;
  }

  try {
    const response = await fetch(`${API}/${encodeURIComponent(editorial.id)}`, {
      method: "DELETE",
      ...FETCH_OPTS,
    });
    const data = await leerRespuesta(response);

    // 404: alguien ya la borró; igual se saca de la lista.
    if (response.ok || response.status === 404) {
      state.editoriales = state.editoriales.filter((item) => item.id !== editorial.id);
      render({ actualizarEstado: false });
      setStatus(`Editorial "${editorial.nombre}" eliminada.`, "success");
      return;
    }
    if (response.status === 401) perderSesion();
    setStatus(data.error || "No se pudo eliminar la editorial.", "error");
  } catch (error) {
    console.error("No se pudo eliminar la editorial:", error);
    setStatus("No se pudo conectar con el servidor.", "error");
  }
}

// ---------- Formulario ----------
function mostrarError(message) {
  els.formError.textContent = message;
  els.formError.hidden = !message;
}

function abrirFormulario(editorial = null) {
  state.editingId = editorial ? editorial.id : null;
  els.form.reset();
  mostrarError("");
  els.dialogTitle.textContent = editorial ? "Editar editorial" : "Agregar editorial";
  els.saveBtn.textContent = editorial ? "Guardar cambios" : "Guardar";

  if (editorial) {
    const campos = els.form.elements;
    campos.nombre.value = editorial.nombre;
    campos.nacionalidad.value = editorial.nacionalidad ?? "";
    campos.anio_fundacion.value = editorial.anioFundacion ?? "";
    campos.sitio_web.value = editorial.sitioWeb ?? "";
    campos.correo.value = editorial.correo ?? "";
  }

  els.dialog.showModal();
}

async function guardarFormulario(event) {
  event.preventDefault();
  mostrarError("");
  if (!els.form.reportValidity()) return;

  const editing = state.editingId !== null;
  els.saveBtn.disabled = true;
  try {
    const response = await fetch(editing ? `${API}/${encodeURIComponent(state.editingId)}` : API, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(els.form))),
      ...FETCH_OPTS,
    });
    const data = await leerRespuesta(response);

    if (!response.ok) {
      if (response.status === 401) perderSesion();
      mostrarError(data.error || `No se pudo ${editing ? "editar" : "agregar"} la editorial.`);
      return;
    }

    // La API devuelve la editorial guardada: se actualiza la lista sin volver a pedirla.
    if (editing) {
      state.editoriales = state.editoriales.map((item) => (item.id === data.id ? data : item));
    } else {
      state.editoriales.push(data);
    }
    ordenarEditoriales();
    state.query = "";
    els.search.value = "";
    els.dialog.close();
    render({ actualizarEstado: false });
    setStatus(`Editorial "${data.nombre}" ${editing ? "actualizada" : "agregada"} correctamente.`, "success");
  } catch (error) {
    console.error(`No se pudo ${editing ? "editar" : "agregar"} la editorial:`, error);
    mostrarError("No se pudo conectar con el servidor.");
  } finally {
    els.saveBtn.disabled = false;
  }
}

// ---------- Eventos ----------
els.search.addEventListener("input", () => {
  state.query = els.search.value;
  render();
});

els.addBtn.addEventListener("click", () => abrirFormulario());
els.cancelBtn.addEventListener("click", () => els.dialog.close());
els.dialog.addEventListener("close", () => {
  state.editingId = null;
});
els.form.addEventListener("submit", guardarFormulario);

els.grid.addEventListener("click", (event) => {
  if (!state.logueado) return;
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) {
    const editorial = buscarEditorial(editButton.dataset.edit);
    if (editorial) abrirFormulario(editorial);
  } else if (deleteButton) {
    const editorial = buscarEditorial(deleteButton.dataset.delete);
    if (editorial) eliminarEditorial(editorial);
  }
});

// ---------- Inicio ----------
// Se dibuja recién cuando están las dos cosas: si no, las tarjetas podían aparecer
// sin los botones de Editar/Eliminar porque la sesión todavía no se había verificado.
render();
Promise.all([checkSession(), loadEditoriales()]).then(() => render());
