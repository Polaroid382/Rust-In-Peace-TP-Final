const BASE_URL = window.BASE_URL ?? "http://localhost:3000";
const API = `${BASE_URL}/api/editoriales`;
const API_PERFIL = `${BASE_URL}/perfil`;
const FETCH_OPTS = { credentials: "include" };

const state = {
  editoriales: [],
  query: "",
  loading: true,
  loadError: false,
  logueado: false,
  editingId: null,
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
  form: $("editorial-form"),
  formError: $("form-error"),
  cancelBtn: $("cancel-btn"),
  saveBtn: $("save-btn"),
};
els.form.elements.anio_fundacion.max = String(new Date().getFullYear());

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function leerRespuesta(response) {
  const texto = await response.text();
  if (!texto.trim()) return {};

  try {
    const data = JSON.parse(texto);
    if (typeof data === "string") {
      return response.ok ? { mensaje: data } : { error: data };
    }
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // Algunas respuestas del servidor pueden ser texto plano.
  }

  return response.ok ? { mensaje: texto } : { error: texto };
}

function enlaceWeb(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function setStatus(message, type = "") {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", type === "error");
  els.status.classList.toggle("is-success", type === "success");
}

function renderEditorial(editorial) {
  const sitioWeb = enlaceWeb(editorial.sitioWeb);
  const sitioWebHtml = sitioWeb
    ? `<a href="${esc(sitioWeb)}" target="_blank" rel="noopener noreferrer">${esc(editorial.sitioWeb)}</a>`
    : esc(editorial.sitioWeb) || "—";
  const correoHtml = editorial.correo
    ? `<a href="mailto:${esc(editorial.correo)}">${esc(editorial.correo)}</a>`
    : "—";
  const acciones = state.logueado
    ? `<div class="editorial-actions">
         <button type="button" class="game-link" data-edit="${esc(editorial.id)}" aria-label="Editar ${esc(editorial.nombre)}">Editar</button>
       </div>`
    : "";

  return `
    <article class="editorial-card">
      <span class="editorial-id">Editorial #${esc(editorial.id)}</span>
      <h2>${esc(editorial.nombre)}</h2>
      <dl class="editorial-details">
        <dt>Nacionalidad</dt>
        <dd>${esc(editorial.nacionalidad) || "—"}</dd>
        <dt>Año de fundación</dt>
        <dd>${esc(editorial.anioFundacion) || "—"}</dd>
        <dt>Sitio web</dt>
        <dd>${sitioWebHtml}</dd>
        <dt>Correo</dt>
        <dd>${correoHtml}</dd>
      </dl>
      ${acciones}
    </article>`;
}

function render() {
  const query = state.query.trim().toLocaleLowerCase();
  const visibles = state.editoriales.filter((editorial) =>
    [editorial.nombre, editorial.nacionalidad]
      .filter(Boolean)
      .some((value) => value.toLocaleLowerCase().includes(query)),
  );

  els.grid.innerHTML = visibles.map(renderEditorial).join("");
  els.empty.hidden = state.loading || state.loadError || visibles.length > 0;
  els.emptyTitle.textContent = query
    ? "No encontramos editoriales"
    : "Todavía no hay editoriales";
  els.emptyDescription.textContent = query
    ? "Probá con otro nombre o país."
    : "Cuando se agreguen, van a aparecer en esta página.";

  if (!state.loading && !state.loadError) {
    setStatus(
      `${visibles.length} ${visibles.length === 1 ? "editorial" : "editoriales"}`,
    );
  }
}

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
  setStatus("Cargando editoriales...");
  render();

  try {
    const response = await fetch(API, FETCH_OPTS);
    if (!response.ok) throw new Error(`Error ${response.status}`);
    state.editoriales = await response.json();
  } catch (error) {
    console.error("No se pudieron cargar las editoriales:", error);
    state.editoriales = [];
    state.loadError = true;
    setStatus("No se pudieron cargar las editoriales. Revisá que el servidor esté encendido.", "error");
  } finally {
    state.loading = false;
    render();
    if (state.loadError) {
      setStatus("No se pudieron cargar las editoriales. Revisá que el servidor esté encendido.", "error");
    }
  }
}

function mostrarError(message) {
  els.formError.textContent = message;
  els.formError.hidden = !message;
}

function abrirFormulario(editorial = null) {
  state.editingId = editorial ? String(editorial.id) : null;
  els.form.reset();
  mostrarError("");
  els.dialog.querySelector("#dialog-title").textContent = editorial
    ? "Editar editorial"
    : "Agregar editorial";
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

els.search.addEventListener("input", () => {
  state.query = els.search.value;
  render();
});

els.addBtn.addEventListener("click", () => {
  abrirFormulario();
});

els.cancelBtn.addEventListener("click", () => els.dialog.close());

els.grid.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit]");
  if (!editButton || !state.logueado) return;

  const editorial = state.editoriales.find(
    (item) => String(item.id) === editButton.dataset.edit,
  );
  if (editorial) abrirFormulario(editorial);
});

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  mostrarError("");

  if (!els.form.reportValidity()) return;

  els.saveBtn.disabled = true;
  try {
    const body = Object.fromEntries(new FormData(els.form).entries());
    const editing = state.editingId !== null;
    const response = await fetch(
      editing ? `${API}/${encodeURIComponent(state.editingId)}` : API,
      {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        ...FETCH_OPTS,
      },
    );

    const data = await leerRespuesta(response);
    if (!response.ok) {
      if (response.status === 401) {
        state.logueado = false;
        els.addBtn.hidden = true;
        render();
      }
      mostrarError(data.error || `No se pudo ${editing ? "editar" : "agregar"} la editorial.`);
      return;
    }

    if (!Number.isInteger(data.id) || typeof data.nombre !== "string") {
      state.query = "";
      els.search.value = "";
      els.dialog.close();
      els.form.reset();
      state.editingId = null;
      await loadEditoriales();
      if (!state.loadError) {
        setStatus(
          `Editorial ${editing ? "actualizada" : "agregada"} correctamente.`,
          "success",
        );
      }
      return;
    }

    if (editing) {
      const index = state.editoriales.findIndex(
        (editorial) => String(editorial.id) === state.editingId,
      );
      if (index !== -1) state.editoriales[index] = data;
    } else {
      state.editoriales.push(data);
    }
    state.editoriales.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    state.query = "";
    els.search.value = "";
    els.dialog.close();
    els.form.reset();
    state.editingId = null;
    render();
    setStatus(
      `Editorial ${editing ? "actualizada" : "agregada"} correctamente.`,
      "success",
    );
  } catch (error) {
    console.error(
      `No se pudo ${state.editingId ? "editar" : "agregar"} la editorial:`,
      error,
    );
    mostrarError("No se pudo conectar con el servidor.");
  } finally {
    els.saveBtn.disabled = false;
  }
});

// Se vuelve a dibujar cuando están las dos cosas: si la sesión se verificaba después
// de cargar las editoriales, las tarjetas quedaban sin el botón de Editar.
Promise.all([checkSession(), loadEditoriales()]).then(() => render());
