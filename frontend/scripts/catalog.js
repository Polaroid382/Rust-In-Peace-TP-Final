// Catalogo: filtros, busqueda, favoritos y tarjetas. Todo en un solo modulo.

const GENRES = ["Todos", "Estrategia", "Cartas", "Dados", "Clásico"];

// Datos de ejemplo. coverUrl es la portada real; coverBackground es un reemplazo en CSS.
// El Ajedrez usa tu imagen de prueba (la ruta es relativa a la pagina, igual que en el HTML).
const SAMPLE_GAMES = [
  {
    id: "ajedrez",
    title: "Ajedrez",
    genre: "Estrategia",
    players: "2 jugadores",
    duration: "30–90 min",
    rating: "4.8",
    coverUrl: "../img(prueba)/images.jpeg",
  },
  {
    id: "truco",
    title: "Truco",
    genre: "Cartas",
    players: "2–6 jugadores",
    duration: "30 min",
    rating: "4.6",
    coverBackground:
      "radial-gradient(circle at 30% 22%, #E8794A 0 17%, transparent 18%), radial-gradient(circle at 70% 74%, #F1C27A 0 21%, transparent 22%), #3a1d2e",
  },
  {
    id: "domino",
    title: "Dominó",
    genre: "Clásico",
    players: "2–4 jugadores",
    duration: "20 min",
    rating: "4.1",
    coverBackground:
      "radial-gradient(circle, #f5efe6 0 6px, transparent 7px) 0 0 / 44px 44px, #2a2a40",
  },
  {
    id: "backgammon",
    title: "Backgammon",
    genre: "Estrategia",
    players: "2 jugadores",
    duration: "30 min",
    rating: "4.3",
    coverBackground:
      "linear-gradient(135deg, #B94E24 25%, transparent 25%) -30px 0 / 60px 60px, linear-gradient(225deg, #B94E24 25%, transparent 25%) -30px 0 / 60px 60px, linear-gradient(315deg, #e9dfd2 25%, transparent 25%) 0 0 / 60px 60px, linear-gradient(45deg, #e9dfd2 25%, #2c2140 25%) 0 0 / 60px 60px",
  },
  {
    id: "go",
    title: "Go",
    genre: "Estrategia",
    players: "2 jugadores",
    duration: "60 min",
    rating: "4.7",
    coverBackground:
      "linear-gradient(#0000 calc(100% - 2px), #2a1d10 0) 0 0 / 34px 34px, linear-gradient(90deg, #0000 calc(100% - 2px), #2a1d10 0) 0 0 / 34px 34px, #d9a85c",
  },
  {
    id: "damas",
    title: "Damas",
    genre: "Clásico",
    players: "2 jugadores",
    duration: "20 min",
    rating: "3.9",
    coverBackground:
      "conic-gradient(#B94E24 25%, #1c1429 0 50%, #B94E24 0 75%, #1c1429 0) 0 0 / 64px 64px",
  },
  {
    id: "generala",
    title: "Generala",
    genre: "Dados",
    players: "2–6 jugadores",
    duration: "25 min",
    rating: "4.4",
    coverBackground:
      "radial-gradient(circle, #f3ece2 0 9px, transparent 10px) 0 0 / 70px 70px, radial-gradient(circle, #f3ece2 0 9px, transparent 10px) 35px 35px / 70px 70px, #6a2f8a",
  },
  {
    id: "mus",
    title: "Mus",
    genre: "Cartas",
    players: "4 jugadores",
    duration: "40 min",
    rating: "4.2",
    coverBackground:
      "repeating-linear-gradient(45deg, #5b3a8c 0 16px, #46296f 16px 32px)",
  },
];

// AQUI se conecta la base de datos / API. Tiene que devolver un array de juegos
// con la forma de SAMPLE_GAMES. Ejemplo: const res = await fetch('/api/juegos'); return res.json();
async function loadGames() {
  return SAMPLE_GAMES;
}

// Ganchos para guardar en el backend.
function onToggleFavorite(id, isFavorite) {
  // Ejemplo: fetch(`/api/favoritos/${id}`, { method: isFavorite ? 'POST' : 'DELETE' });
}
function onAddToCollection(id) {
  // Ejemplo: fetch('/api/coleccion', { method: 'POST', body: JSON.stringify({ id }) });
}

// Escapa texto antes de meterlo en HTML (los datos vienen de la base de datos).
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function heartIcon(filled) {
  const fill = filled ? "#F2A27F" : "none";
  const stroke = filled ? "#F2A27F" : "#F3EDE6";
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 3 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.6 0 5.7 3.7 4.2 7.1C19.5 16.4 12 21 12 21z"/></svg>`;
}

function renderGameCard(game, isFavorite) {
  const id = esc(game.id);
  const favLabel = `${isFavorite ? "Quitar de favoritos" : "Marcar como favorito"}: ${game.title}`;
  const coverStyle = game.coverUrl
    ? ""
    : ` style="background: ${esc(game.coverBackground || "#2a2040")}"`;
  const coverImg = game.coverUrl
    ? `<img src="${esc(game.coverUrl)}" alt="Portada de ${esc(game.title)}">`
    : "";

  return `
    <article class="game-card">
      <div class="game-cover"${coverStyle}>
        ${coverImg}
        <span class="game-rating">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#F2A27F"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>
          ${esc(game.rating)}
        </span>
        <button type="button" class="game-fav" data-fav="${id}" aria-label="${esc(favLabel)}" aria-pressed="${isFavorite}">
          <span>${heartIcon(isFavorite)}</span>
        </button>
        <div class="game-quick">
          <button type="button" class="game-add" data-add="${id}">+ Agregar a colección</button>
        </div>
      </div>
      <div class="game-info">
        <h2 class="game-title">${esc(game.title)}</h2>
        <p class="game-meta">${esc(game.players)} · ${esc(game.duration)}</p>
        <span class="game-tag">${esc(game.genre)}</span>
      </div>
    </article>`;
}

function renderFilters(selected) {
  return GENRES.map((genre) => {
    const active = genre === selected;
    return `<button type="button" class="chip${active ? " is-active" : ""}" data-genre="${esc(genre)}" aria-pressed="${active}">${esc(genre)}</button>`;
  }).join("");
}

function initCatalog(games) {
  const list = Array.isArray(games) ? games : [];
  const state = { genre: "Todos", query: "", favorites: new Set() };

  const subtitle = document.getElementById("subtitle");
  const search = document.getElementById("search-input");
  const filters = document.getElementById("filters");
  const grid = document.getElementById("games-grid");
  const empty = document.getElementById("empty");
  if (!grid || !filters || !search || !subtitle || !empty) return;

  function visibleGames() {
    const q = state.query.trim().toLowerCase();
    return list.filter(
      (g) =>
        (state.genre === "Todos" || g.genre === state.genre) &&
        (!q || String(g.title).toLowerCase().includes(q)),
    );
  }

  function drawFilters() {
    filters.innerHTML = renderFilters(state.genre);
  }

  function drawGrid() {
    const visible = visibleGames();
    grid.innerHTML = visible
      .map((g) => renderGameCard(g, state.favorites.has(String(g.id))))
      .join("");
    empty.hidden = visible.length > 0;
    subtitle.textContent = `${visible.length} juegos para sumar a tu colección o anotar en una partida.`;
  }

  filters.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-genre]");
    if (!btn) return;
    state.genre = btn.dataset.genre;
    drawFilters();
    drawGrid();
  });

  search.addEventListener("input", () => {
    state.query = search.value;
    drawGrid();
  });

  grid.addEventListener("click", (ev) => {
    const favBtn = ev.target.closest("[data-fav]");
    if (favBtn) {
      const id = favBtn.dataset.fav;
      const isFavorite = !state.favorites.has(id);
      if (isFavorite) state.favorites.add(id);
      else state.favorites.delete(id);
      drawGrid();
      grid.querySelector(`[data-fav="${CSS.escape(id)}"]`)?.focus();
      onToggleFavorite(id, isFavorite);
      return;
    }
    const addBtn = ev.target.closest("[data-add]");
    if (addBtn) onAddToCollection(addBtn.dataset.add);
  });

  drawFilters();
  drawGrid();
}

loadGames()
  .then(initCatalog)
  .catch((err) => {
    console.error("No se pudieron cargar los juegos", err);
    initCatalog([]);
  });
