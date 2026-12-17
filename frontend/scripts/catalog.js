// Catalogo conectado a la API: lee juegos de PostgreSQL y permite agregar, editar y eliminar.

const BASE_URL = window.BASE_URL ?? 'http://localhost:3000'; // viene de config.js
const API = `${BASE_URL}/api/juegos`;
// Tu router de login esta montado en "/" (app.use("/", router)), asi que /perfil queda en la raiz.
const API_PERFIL = `${BASE_URL}/perfil`;

// Las cookies de sesion solo viajan al backend (otro puerto) si se pide "include".
const FETCH_OPTS = { credentials: 'include' };

const state = {
  games: [],
  editoriales: [],
  editorial: 'Todos', // filtro activo (nombre de editorial)
  query: '',
  favorites: new Set(),
  editingId: null, // null = agregando, un id = editando
  logueado: false,
  loadError: false,
};

const $ = (id) => document.getElementById(id);
const els = {
  subtitle: $('subtitle'),
  search: $('search-input'),
  filters: $('filters'),
  grid: $('games-grid'),
  empty: $('empty'),
  addBtn: $('add-game-btn'),
  dialog: $('game-dialog'),
  form: $('game-form'),
  dialogTitle: $('dialog-title'),
  formError: $('form-error'),
  editorialSelect: $('editorial-select'),
  coverInput: $('cover-input'),
  coverPreview: $('cover-preview'),
  cancelBtn: $('cancel-btn'),
  saveBtn: $('save-btn'),
};

// ---------- Utilidades ----------
// Escapa texto antes de meterlo en HTML (los datos vienen de la base de datos).
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function heartIcon(filled) {
  const fill = filled ? '#F2A27F' : 'none';
  const stroke = filled ? '#F2A27F' : '#F3EDE6';
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 3 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.1C19.5 16.4 12 21 12 21z"/></svg>`;
}

function textoJugadores(g) {
  const n = g.minJugadores === g.maxJugadores ? `${g.minJugadores}` : `${g.minJugadores}–${g.maxJugadores}`;
  return `${n} ${g.maxJugadores === 1 ? 'jugador' : 'jugadores'}`;
}

function urlPortada(g) {
  return g.portada ? `${BASE_URL}/uploads/${encodeURIComponent(g.portada)}` : null;
}

// ---------- Dibujo ----------
function renderGameCard(game, isFavorite) {
  const id = esc(game.id);
  const favLabel = `${isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito'}: ${game.nombre}`;
  const cover = urlPortada(game);
  // Sin portada: patron de color de reemplazo
  const coverStyle = cover ? '' : ' style="background: repeating-linear-gradient(45deg, #5b3a8c 0 16px, #46296f 16px 32px)"';
  const coverImg = cover ? `<img src="${esc(cover)}" alt="Portada de ${esc(game.nombre)}">` : '';
  const rating = game.promedio === null ? '–' : game.promedio.toFixed(1);
  const meta = [textoJugadores(game), game.anio].filter(Boolean).join(' · ');

  // Editar y eliminar solo aparecen con sesion iniciada
  const acciones = state.logueado
    ? `<div class="game-actions">
         <button type="button" class="game-link" data-edit="${id}" aria-label="Editar ${esc(game.nombre)}">Editar</button>
         <button type="button" class="game-link is-danger" data-delete="${id}" aria-label="Eliminar ${esc(game.nombre)}">Eliminar</button>
       </div>`
    : '';

  return `
    <article class="game-card">
      <div class="game-cover"${coverStyle}>
        ${coverImg}
        <span class="game-rating">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#F2A27F"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>
          ${esc(rating)}
        </span>
        <button type="button" class="game-fav" data-fav="${id}" aria-label="${esc(favLabel)}" aria-pressed="${isFavorite}">
          <span>${heartIcon(isFavorite)}</span>
        </button>
        <div class="game-quick">
          <button type="button" class="game-add" data-add="${id}">+ Agregar a colección</button>
        </div>
      </div>
      <div class="game-info">
        <h2 class="game-title">${esc(game.nombre)}</h2>
        <p class="game-meta">${esc(meta)}</p>
        <span class="game-tag">${esc(game.editorial)}</span>
        ${acciones}
      </div>
    </article>`;
}

function visibleGames() {
  const q = state.query.trim().toLowerCase();
  return state.games.filter(
    (g) =>
      (state.editorial === 'Todos' || g.editorial === state.editorial) &&
      (!q || String(g.nombre).toLowerCase().includes(q))
  );
}

// Los filtros salen de las editoriales que realmente tienen juegos cargados.
function drawFilters() {
  const nombres = ['Todos', ...new Set(state.games.map((g) => g.editorial))];
  if (!nombres.includes(state.editorial)) state.editorial = 'Todos';
  els.filters.innerHTML = nombres
    .map((nombre) => {
      const active = nombre === state.editorial;
      return `<button type="button" class="chip${active ? ' is-active' : ''}" data-editorial="${esc(nombre)}" aria-pressed="${active}">${esc(nombre)}</button>`;
    })
    .join('');
}

function drawGrid() {
  const visible = visibleGames();
  els.grid.innerHTML = visible.map((g) => renderGameCard(g, state.favorites.has(String(g.id)))).join('');
  els.empty.hidden = visible.length > 0 || state.loadError;
  els.subtitle.textContent = state.loadError
    ? 'No se pudo cargar el catálogo. Revisá que el servidor esté encendido.'
    : `${visible.length} juegos para sumar a tu colección o anotar en una partida.`;
}

// ---------- Datos (API) ----------
async function loadGames() {
  try {
    const res = await fetch(API, FETCH_OPTS);
    if (!res.ok) throw new Error(`Error ${res.status}`);
    state.games = await res.json();
    state.loadError = false;
  } catch (err) {
    console.error('No se pudieron cargar los juegos', err);
    state.games = [];
    state.loadError = true;
  }
  drawFilters();
  drawGrid();
}

async function loadEditoriales() {
  try {
    const res = await fetch(`${BASE_URL}/api/editoriales`, FETCH_OPTS);
    if (!res.ok) throw new Error(`Error ${res.status}`);
    state.editoriales = await res.json();
  } catch (err) {
    console.error('No se pudieron cargar las editoriales', err);
    state.editoriales = [];
  }
  els.editorialSelect.innerHTML = state.editoriales
    .map((e) => `<option value="${esc(e.id)}">${esc(e.nombre)}</option>`)
    .join('');
}

// Pregunta al backend si hay sesion iniciada (usa tu endpoint GET /perfil).
async function checkSession() {
  try {
    const res = await fetch(API_PERFIL, FETCH_OPTS);
    state.logueado = res.ok;
  } catch (err) {
    state.logueado = false;
  }
  els.addBtn.hidden = !state.logueado;
}

async function deleteGame(id) {
  const game = state.games.find((g) => String(g.id) === id);
  if (!game || !confirm(`¿Eliminar "${game.nombre}"? Esta acción no se puede deshacer.`)) return;

  const res = await fetch(`${API}/${id}`, { method: 'DELETE', ...FETCH_OPTS });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error || 'No se pudo eliminar el juego.');
    return;
  }
  await loadGames();
}

// ---------- Formulario (agregar / editar) ----------
function showError(message) {
  els.formError.textContent = message;
  els.formError.hidden = !message;
}

function showPreview(src) {
  els.coverPreview.hidden = !src;
  if (src) els.coverPreview.src = src;
}

function openDialog(game = null) {
  state.editingId = game ? String(game.id) : null;
  els.form.reset();
  showError('');
  els.dialogTitle.textContent = game ? 'Editar juego' : 'Agregar juego';

  if (game) {
    const f = els.form.elements;
    f.nombre.value = game.nombre;
    f.editorial_id.value = game.editorialId;
    f.anio_lanzamiento.value = game.anio ?? '';
    f.diseniador.value = game.diseniador ?? '';
    f.min_jugadores.value = game.minJugadores;
    f.max_jugadores.value = game.maxJugadores;
    f.puntos_victoria.value = game.puntosVictoria ?? '';
    f.descripcion.value = game.descripcion ?? '';
    f.admite_empate.checked = game.admiteEmpate;
  }
  showPreview(game ? urlPortada(game) : null); // al editar se ve la portada actual
  els.dialog.showModal();
}

async function submitForm(ev) {
  ev.preventDefault();
  showError('');

  if (!els.form.checkValidity()) {
    els.form.reportValidity();
    return;
  }

  // FormData arma el multipart con los campos y el archivo.
  // Importante: NO poner el header Content-Type a mano; el navegador agrega el "boundary" solo.
  const body = new FormData(els.form);
  const editing = state.editingId !== null;

  els.saveBtn.disabled = true;
  try {
    const res = await fetch(editing ? `${API}/${state.editingId}` : API, {
      method: editing ? 'PUT' : 'POST',
      body,
      ...FETCH_OPTS,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showError(data.error || 'No se pudo guardar el juego.');
      return;
    }
    els.dialog.close();
    await loadGames();
  } catch (err) {
    showError('No hay conexión con el servidor.');
  } finally {
    els.saveBtn.disabled = false;
  }
}

// ---------- Eventos ----------
els.filters.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-editorial]');
  if (!btn) return;
  state.editorial = btn.dataset.editorial;
  drawFilters();
  drawGrid();
});

els.search.addEventListener('input', () => {
  state.query = els.search.value;
  drawGrid();
});

els.grid.addEventListener('click', (ev) => {
  const favBtn = ev.target.closest('[data-fav]');
  if (favBtn) {
    const id = favBtn.dataset.fav;
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    drawGrid();
    els.grid.querySelector(`[data-fav="${CSS.escape(id)}"]`)?.focus();
    return; // TODO: guardar en la tabla colecciones (columna es_favorito)
  }

  const editBtn = ev.target.closest('[data-edit]');
  if (editBtn) {
    const game = state.games.find((g) => String(g.id) === editBtn.dataset.edit);
    if (game) openDialog(game);
    return;
  }

  const deleteBtn = ev.target.closest('[data-delete]');
  if (deleteBtn) {
    deleteGame(deleteBtn.dataset.delete);
    return;
  }
  // [data-add] (agregar a coleccion) queda para conectarlo con la tabla colecciones
});

els.addBtn.addEventListener('click', () => openDialog());
els.cancelBtn.addEventListener('click', () => els.dialog.close());
els.form.addEventListener('submit', submitForm);

els.coverInput.addEventListener('change', () => {
  const file = els.coverInput.files[0];
  if (file) showPreview(URL.createObjectURL(file));
});

// ---------- Inicio ----------
// Primero la sesion, para que la primera vez que se dibujan las tarjetas ya sepan si mostrar Editar/Eliminar.
(async function init() {
  await Promise.all([checkSession(), loadEditoriales()]);
  await loadGames();
})();