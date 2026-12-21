// Página Partidas: listado con filtro (mías / de amigos / todas), detalle, alta y edición.
// Todo exige sesión. El backend decide qué partidas se ven y quién puede editarlas o borrarlas.

const BASE_URL = window.BASE_URL ?? "http://localhost:3000"; // viene de config.js
const API = `${BASE_URL}/api/partidas`;
const API_JUEGOS = `${BASE_URL}/api/juegos`;
const API_PERFIL = `${BASE_URL}/perfil`;
const API_AMIGOS = `${BASE_URL}/api/amigos`;
// Las cookies de sesión solo viajan al backend (otro puerto) si se pide "include".
const FETCH_OPTS = { credentials: "include" };
const LIMITE = 100;
const MAX_JUGADORES = 20;
const MIN_BUSQUEDA = 3;
const DEBOUNCE_MS = 300;
const FILTROS = ["mias", "amigos", "todas"];
const FILTRO_POR_DEFECTO = "mias";

const MENSAJES_VACIO = {
  mias: "Todavía no registraste partidas.",
  amigos: "Tus amigos todavía no jugaron partidas.",
  todas: "Todavía no hay partidas para mostrar.",
};

const state = {
  partidas: [],
  juegos: [],
  yo: "",
  filtro: FILTRO_POR_DEFECTO,
  cargaId: 0, // descarta respuestas viejas al cambiar de filtro
  detalleId: null, // partida abierta en el detalle
  detalle: null, // último detalle cargado
  editingId: null, // null = alta, un id = edición
};

const $ = (id) => document.getElementById(id);
const els = {
  status: $("partidas-status"),
  sinSesion: $("sin-sesion"),
  contenido: $("contenido"),
  filtro: $("filtro-partidas"),
  lista: $("lista-partidas"),
  vacio: $("vacio-partidas"),
  vacioTexto: $("vacio-partidas-texto"),
  nota: $("nota-partidas"),
  btnRegistrar: $("btn-registrar"),
  dialog: $("partida-dialog"),
  dialogTitulo: $("titulo-partida"),
  form: $("partida-form"),
  juego: $("select-juego"),
  rango: $("rango-jugadores"),
  fecha: $("input-fecha"),
  horas: $("input-horas"),
  minutos: $("input-minutos"),
  filas: $("filas-jugadores"),
  agregarUsuario: $("agregar-usuario"),
  agregarInvitado: $("agregar-invitado"),
  formError: $("partida-error"),
  cancelar: $("cancelar-partida"),
  guardar: $("guardar-partida"),
  detalle: $("detalle-dialog"),
  detalleContenido: $("detalle-contenido"),
  detalleError: $("detalle-error"),
  detalleEditar: $("detalle-editar"),
  detalleEliminar: $("detalle-eliminar"),
  detalleCerrar: $("detalle-cerrar"),
};

// ---------- Utilidades ----------
// Escapa texto antes de meterlo en HTML (los nombres y detalles los escribe cada usuario).
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// "2026-10-10" → "10/10/2026". Se arma a mano para que la zona horaria no corra el día.
function formatearFecha(iso) {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString("es-AR");
}

// "01:25" → "1 h 25 min"; "00:45" → "45 min"; "02:00" → "2 h". Sin valor, cadena vacía.
function formatearDuracion(hhmm) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  if (h > 0 && m > 0) return `${h} h ${m} min`;
  if (h > 0) return `${h} h`;
  return `${m} min`;
}

// Pasa horas y minutos de los inputs a "HH:MM". Ambos vacíos → null.
// Si uno está vacío se toma como 0; el total tiene que ser mayor a cero.
function armarDuracion(horasTxt, minutosTxt) {
  if (horasTxt === "" && minutosTxt === "") return { valor: null };
  const horas = horasTxt === "" ? 0 : Number(horasTxt);
  const minutos = minutosTxt === "" ? 0 : Number(minutosTxt);
  if (horas === 0 && minutos === 0) {
    return { error: "La duración tiene que ser mayor a cero." };
  }
  const hh = String(horas).padStart(2, "0");
  const mm = String(minutos).padStart(2, "0");
  return { valor: `${hh}:${mm}` };
}

// Separa "HH:MM" en horas y minutos para prefillar el formulario de edición.
function separarDuracion(hhmm) {
  if (!hhmm) return { horas: "", minutos: "" };
  const [h, m] = hhmm.split(":").map(Number);
  return { horas: String(h), minutos: String(m) };
}

// Fecha de hoy en formato AAAA-MM-DD, según la hora local del navegador.
function hoyISO() {
  const ahora = new Date();
  return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function setStatus(message, type = "") {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", type === "error");
  els.status.classList.toggle("is-success", type === "success");
}

function mostrarSinSesion() {
  els.contenido.hidden = true;
  els.btnRegistrar.hidden = true;
  els.sinSesion.hidden = false;
  setStatus("Necesitás una cuenta para usar esta sección.");
}

// Pide algo a la API. Devuelve { ok, status, data }; un 401 muestra la vista sin sesión.
async function pedir(url, opciones = {}) {
  const res = await fetch(url, { ...FETCH_OPTS, ...opciones });
  const texto = await res.text();
  let data = {};
  try {
    data = texto ? JSON.parse(texto) : {};
  } catch {
    data = { error: texto };
  }
  if (res.status === 401) mostrarSinSesion();
  return { ok: res.ok, status: res.status, data };
}

// ---------- Filtro (URL) ----------
function leerFiltroDeLaUrl() {
  const valor = new URLSearchParams(location.search).get("de");
  state.filtro = FILTROS.includes(valor) ? valor : FILTRO_POR_DEFECTO;
}

function guardarFiltroEnLaUrl() {
  const params = new URLSearchParams();
  if (state.filtro !== FILTRO_POR_DEFECTO) params.set("de", state.filtro);
  const query = params.toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

function dibujarFiltro() {
  for (const chip of els.filtro.querySelectorAll("[data-de]")) {
    const activo = chip.dataset.de === state.filtro;
    chip.classList.toggle("is-active", activo);
    chip.setAttribute("aria-pressed", String(activo));
  }
}

// ---------- Lista ----------
function textoConAmigos(p) {
  if (!p.amigosQueJugaron.length) return "";
  return `Con: ${esc(p.amigosQueJugaron.join(", "))}`;
}

function renderPartida(p) {
  const ganadores = p.ganadores.length ? `Ganó: ${esc(p.ganadores.join(", "))}` : "Sin ganador";
  const duracion = formatearDuracion(p.duracion);
  const insignias = [
    p.esCreador ? '<span class="partida-insignia">Creada por vos</span>' : "",
    !p.participaYo && p.amigosQueJugaron.length
      ? '<span class="partida-insignia partida-insignia-amigo">Jugaron tus amigos</span>'
      : "",
  ].join("");
  const con = textoConAmigos(p);

  return `
    <li class="partida-card">
      <div class="partida-cabecera">
        <h3>${esc(p.juego)}</h3>
        ${insignias}
      </div>
      <p class="partida-meta">${esc(formatearFecha(p.fecha))} · ${esc(p.cantJugadores)} jugadores${duracion ? ` · ${esc(duracion)}` : ""}</p>
      <p class="partida-ganador">${ganadores}</p>
      ${con ? `<p class="partida-meta">${con}</p>` : ""}
      <button type="button" class="btn-ghost btn-sm" data-detalle="${esc(p.id)}">Ver detalle</button>
    </li>`;
}

function renderLista() {
  const lista = state.partidas;
  els.lista.innerHTML = lista.map(renderPartida).join("");
  els.vacio.hidden = lista.length > 0;
  els.vacioTexto.textContent = MENSAJES_VACIO[state.filtro];
  els.nota.hidden = lista.length < LIMITE;
  els.nota.textContent = `Se muestran solo las últimas ${LIMITE} partidas.`;
  setStatus(lista.length === 1 ? "1 partida" : `${lista.length} partidas`);
}

// Devuelve false si la sesión venció. Descarta respuestas viejas si cambió el filtro.
async function cargarPartidas() {
  const cargaId = ++state.cargaId;
  const { ok, status, data } = await pedir(
    `${API}?limite=${LIMITE}&de=${encodeURIComponent(state.filtro)}`,
  );
  if (cargaId !== state.cargaId) return true;
  if (status === 401) return false;
  if (!ok) throw new Error(data.error || "No se pudieron cargar las partidas.");
  state.partidas = data;
  renderLista();
  return true;
}

// ---------- Detalle ----------
function mostrarErrorDetalle(message) {
  els.detalleError.textContent = message;
  els.detalleError.hidden = !message;
}

function renderDetalle(p) {
  const jugadores = p.jugadores
    .map(
      (j) => `
      <li class="jugador">
        <span class="jugador-nombre">
          ${esc(j.nombre)}
          ${j.tipo === "invitado" ? '<small class="jugador-tag">Invitado</small>' : ""}
          ${j.esAmigo ? '<small class="jugador-tag jugador-tag-amigo">Amigo</small>' : ""}
          ${j.esYo ? '<span class="partida-insignia">Vos</span>' : ""}
        </span>
        <span class="jugador-datos">
          ${esc(j.faccion ?? "—")} · ${esc(j.puntaje ?? "—")} pts
          ${j.esGanador ? '<strong class="tag-ganador">Ganador</strong>' : ""}
        </span>
      </li>`,
    )
    .join("");

  const duracion = formatearDuracion(p.duracion);
  const avisoNoParticipo = p.participaYo
    ? ""
    : '<p class="partida-aviso">No participaste en esta partida; la ves porque jugó un amigo.</p>';

  els.detalleContenido.innerHTML = `
    <p class="partida-meta">${esc(formatearFecha(p.fecha))}${duracion ? ` · ${esc(duracion)}` : ""} · creada por ${esc(p.creador)}</p>
    ${avisoNoParticipo}
    ${p.detalles ? `<p class="partida-detalles">${esc(p.detalles)}</p>` : ""}
    <h3 class="jugadores-titulo">${esc(p.juego)} · ${esc(p.cantJugadores)} jugadores</h3>
    <ul class="jugadores">${jugadores}</ul>`;
}

async function abrirDetalle(id) {
  state.detalleId = id;
  state.detalle = null;
  mostrarErrorDetalle("");
  els.detalleEditar.hidden = true;
  els.detalleEliminar.hidden = true;
  els.detalleContenido.textContent = "Cargando...";
  els.detalle.showModal();

  const { ok, status, data } = await pedir(`${API}/${id}`);
  if (status === 401) {
    els.detalle.close();
    return;
  }
  if (!ok) {
    els.detalleContenido.textContent = "";
    mostrarErrorDetalle(data.error || "No se pudo cargar la partida.");
    return;
  }
  state.detalle = data;
  renderDetalle(data);
  // Editar y eliminar solo aparecen para el dueño; el backend lo verifica igual.
  els.detalleEditar.hidden = !data.esCreador;
  els.detalleEliminar.hidden = !data.esCreador;
}

async function eliminarPartida() {
  if (!confirm("¿Eliminar esta partida? Se borran también sus jugadores.")) return;
  const { ok, status, data } = await pedir(`${API}/${state.detalleId}`, { method: "DELETE" });
  if (status === 401) return;
  if (!ok) {
    mostrarErrorDetalle(data.error || "No se pudo eliminar la partida.");
    return;
  }
  els.detalle.close();
  await cargarPartidas();
  setStatus("Partida eliminada.", "success");
}

// ---------- Autocompletado de usuarios ----------
// Cada fila de tipo "usuario" tiene su propio combobox. Solo es válida si se eligió
// una sugerencia (data-elegido). Un único listener delegado atiende todas las filas.

let temporizadorBusqueda = null;
let contadorBusqueda = 0; // descarta respuestas de búsquedas viejas

async function cargarAmigos() {
  if (state.amigos !== null) return;
  const { ok, data } = await pedir(API_AMIGOS);
  // Si falla, el formulario sigue andando: solo faltan las sugerencias iniciales.
  state.amigos = ok && Array.isArray(data.amigos) ? data.amigos : [];
}

// Usuarios que ya están en el formulario (para excluirlos de las sugerencias).
function nombresYaAgregados(exceptoFila = null) {
  return new Set(
    [...els.filas.querySelectorAll(".jugador-fila[data-tipo='usuario']")]
      .filter((fila) => fila !== exceptoFila)
      .map((fila) => fila.dataset.elegido)
      .filter(Boolean),
  );
}

function renderSugerencias(fila, items, estado = "") {
  const listbox = fila.querySelector(".sugerencias");
  const estadoEl = fila.querySelector(".sugerencias-estado");
  const input = fila.querySelector(".nombre");
  listbox.innerHTML = items
    .map((u, i) => {
      const etiqueta =
        u.relacion === "amigos"
          ? '<small class="jugador-tag jugador-tag-amigo">Amigo</small>'
          : '<small class="jugador-tag jugador-tag-no-amigo">No es tu amigo</small>';
      return `
      <li role="option" id="${fila.dataset.uid}-op-${i}" data-nombre="${esc(u.nombre)}"
          aria-selected="false" class="sugerencia">
        ${esc(u.nombre)} ${etiqueta}
      </li>`;
    })
    .join("");
  estadoEl.textContent = estado;
  const abierta = items.length > 0 || estado !== "";
  listbox.hidden = !abierta;
  input.setAttribute("aria-expanded", String(abierta));
  input.removeAttribute("aria-activedescendant");
}
// Opciones para el texto vacío o corto: amigos (hasta 8), sin los ya agregados.
function sugerenciasIniciales(fila) {
  const excluir = nombresYaAgregados(fila);
  return (state.amigos ?? [])
    .filter((a) => !excluir.has(a.nombre) && a.relacion !== "bloqueado")
    .slice(0, MAX_SUGERENCIAS_AMIGOS);
}

async function buscarUsuarios(fila) {
  const texto = fila.querySelector(".nombre").value.trim();
  const id = ++contadorBusqueda;
  if (texto.length < MIN_BUSQUEDA) {
    renderSugerencias(fila, [], "Escribí al menos 3 letras.");
    return;
  }
  const { ok, status, data } = await pedir(
    `${API_AMIGOS}/usuarios?q=${encodeURIComponent(texto)}`,
  );
  if (status === 401 || id !== contadorBusqueda) return;
  if (!ok) {
    renderSugerencias(fila, [], "No se pudo buscar.");
    return;
  }
  const excluir = nombresYaAgregados(fila);
  const items = data
    .filter((u) => !excluir.has(u.nombre) && u.relacion !== "bloqueado")
    .sort((a, b) => (a.relacion === "amigos" ? 0 : 1) - (b.relacion === "amigos" ? 0 : 1));
  renderSugerencias(fila, items, items.length ? "" : "No hay usuarios que coincidan.");
}

function elegirSugerencia(fila, nombre) {
  const input = fila.querySelector(".nombre");
  input.value = nombre;
  fila.dataset.elegido = nombre;
  cerrarSugerencias(fila);
  fila.classList.remove("is-invalida");
}

function cerrarSugerencias(fila) {
  const input = fila.querySelector(".nombre");
  fila.querySelector(".sugerencias").hidden = true;
  fila.querySelector(".sugerencias-estado").textContent = "";
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

function cerrarTodasLasSugerencias() {
  els.filas
    .querySelectorAll(".jugador-fila[data-tipo='usuario']")
    .forEach(cerrarSugerencias);
}

function opcionesDe(fila) {
  return [...fila.querySelectorAll(".sugerencias [role='option']")];
}

function moverActiva(fila, direccion) {
  const opciones = opcionesDe(fila);
  if (!opciones.length) return;
  const input = fila.querySelector(".nombre");
  const actual = opciones.findIndex((o) => o.getAttribute("aria-selected") === "true");
  const siguiente =
    actual === -1
      ? direccion > 0 ? 0 : opciones.length - 1
      : (actual + direccion + opciones.length) % opciones.length;
  opciones.forEach((o, i) => o.setAttribute("aria-selected", String(i === siguiente)));
  input.setAttribute("aria-activedescendant", opciones[siguiente].id);
  opciones[siguiente].scrollIntoView({ block: "nearest" });
}

// ---------- Formulario (alta y edición) ----------
function mostrarErrorForm(message) {
  els.formError.textContent = message;
  els.formError.hidden = !message;
}

function juegoElegido() {
  return state.juegos.find((j) => String(j.id) === els.juego.value);
}

function textoRangoJugadores(min, max) {
  if (min !== max) return `Este juego admite entre ${min} y ${max} jugadores.`;
  return max === 1
    ? "Este juego es para 1 jugador."
    : `Este juego es para ${max} jugadores.`;
}

function actualizarRango() {
  const juego = juegoElegido();
  els.rango.textContent = juego
    ? textoRangoJugadores(juego.minJugadores, juego.maxJugadores)
    : "";
}

let contadorFilas = 0;

// Dibuja las filas de jugadores. La primera es "yo" (fija); las demás se pueden quitar.
// Las de tipo "usuario" llevan combobox de autocompletado.
function renderFilas(filas) {
  els.filas.innerHTML = filas
    .map((f, i) => {
      const esYo = f.tipo === "yo";
      const uid = `fila-${++contadorFilas}`;
      const elegido = f.tipo === "usuario" && f.nombre ? f.nombre : "";
      let nombre;
      if (esYo) {
        nombre = `<span class="jugador-yo">Vos (${esc(state.yo)})</span>`;
      } else if (f.tipo === "usuario") {
        nombre = `
          <div class="combobox">
            <input class="nombre" type="text" maxlength="50" role="combobox"
              aria-autocomplete="list" aria-expanded="false"
              aria-controls="${uid}-lista" placeholder="Buscar usuario"
              value="${esc(f.nombre)}" autocomplete="off" />
            <ul class="sugerencias" id="${uid}-lista" role="listbox" hidden></ul>
            <p class="sugerencias-estado" aria-live="polite"></p>
          </div>`;
      } else {
        nombre = `<input class="nombre" type="text" maxlength="75"
             placeholder="Nombre del invitado" value="${esc(f.nombre)}" />`;
      }
      const quitar = esYo
        ? ""
        : `<button type="button" class="btn-quiet" data-quitar="${i}">Quitar</button>`;
      return `
        <div class="jugador-fila" data-tipo="${f.tipo}" data-uid="${uid}"
             ${elegido ? `data-elegido="${esc(elegido)}"` : ""}>
          ${nombre}
          <input class="puntaje" type="number" step="1" placeholder="Pts" value="${esc(f.puntaje)}" />
          <input class="faccion" type="text" maxlength="50" placeholder="Facción" value="${esc(f.faccion)}" />
          <label class="ganador-check">
            <input class="es-ganador" type="checkbox" ${f.esGanador ? "checked" : ""} /> Ganó
          </label>
          ${quitar}
        </div>`;
    })
    .join("");
}

// Lee lo que el usuario escribió en las filas (para no perderlo al agregar o quitar).
function leerFilas() {
  return [...els.filas.querySelectorAll(".jugador-fila")].map((fila) => {
    const tipo = fila.dataset.tipo;
    const nombreInput = fila.querySelector(".nombre");
    return {
      tipo,
      nombre: tipo === "usuario" ? (fila.dataset.elegido ?? "") : (nombreInput?.value ?? ""),
      textoUsuario: tipo === "usuario" ? (nombreInput?.value ?? "") : "",
      puntaje: fila.querySelector(".puntaje").value,
      faccion: fila.querySelector(".faccion").value,
      esGanador: fila.querySelector(".es-ganador").checked,
    };
  });
}

function agregarFila(tipo) {
  const filas = leerFilas();
  if (filas.length >= MAX_JUGADORES) {
    mostrarErrorForm(`Como máximo ${MAX_JUGADORES} jugadores por partida.`);
    return;
  }
  filas.push({ tipo, nombre: "", puntaje: "", faccion: "", esGanador: false });
  renderFilas(filas);
  if (tipo === "usuario") {
    const nueva = els.filas.querySelector(".jugador-fila:last-child .nombre");
    nueva?.focus();
  }
}

// Resetea el formulario completo para alta (sin partida) o edición (con partida cargada).
function prepararFormulario(partida) {
  els.form.reset();
  mostrarErrorForm("");
  els.filas.innerHTML = "";
  contadorBusqueda++; // descarta búsquedas en curso de un uso anterior

  if (!partida) {
    state.editingId = null;
    els.dialogTitulo.textContent = "Registrar partida";
    els.guardar.textContent = "Guardar";
    const hoy = hoyISO();
    els.fecha.value = hoy;
    els.fecha.max = hoy; // no se pueden cargar partidas futuras
    els.horas.value = "";
    els.minutos.value = "";
    els.juego.value = state.juegos[0] ? String(state.juegos[0].id) : "";
    renderFilas([{ tipo: "yo", nombre: state.yo, puntaje: "", faccion: "", esGanador: false }]);
  } else {
    state.editingId = partida.id;
    els.dialogTitulo.textContent = "Editar partida";
    els.guardar.textContent = "Guardar cambios";
    els.juego.value = String(partida.juegoId);
    els.fecha.value = partida.fecha;
    els.fecha.max = hoyISO();
    const { horas, minutos } = separarDuracion(partida.duracion);
    els.horas.value = horas;
    els.minutos.value = minutos;
    els.form.elements.detalles.value = partida.detalles ?? "";

    const yo = partida.jugadores.find((j) => j.esYo);
    const otros = partida.jugadores
      .filter((j) => !j.esYo)
      .map((j) => ({
        tipo: j.tipo === "usuario" ? "usuario" : "invitado",
        nombre: j.nombre,
        puntaje: j.puntaje ?? "",
        faccion: j.faccion ?? "",
        esGanador: j.esGanador,
      }));
    renderFilas([
      {
        tipo: "yo",
        nombre: state.yo,
        puntaje: yo?.puntaje ?? "",
        faccion: yo?.faccion ?? "",
        esGanador: yo?.esGanador ?? false,
      },
      ...otros,
    ]);
  }
  actualizarRango();
}

function abrirFormulario(partida = null) {
  // El formulario de edición necesita las sugerencias iniciales cargadas.
  cargarAmigos();
  prepararFormulario(partida);
  els.dialog.showModal();
}

// Valida el formulario y arma el body. Devuelve { body } o { error, fila }.
function armarBody() {
  const juego = juegoElegido();
  const filas = leerFilas();

  if (!els.juego.value) return { error: "Elegí un juego." };
  if (juego && (filas.length < juego.minJugadores || filas.length > juego.maxJugadores)) {
    const admite =
      juego.minJugadores === juego.maxJugadores
        ? `es para ${juego.minJugadores}`
        : `admite entre ${juego.minJugadores} y ${juego.maxJugadores}`;
    return { error: `Hay ${filas.length} jugadores y este juego ${admite}.` };
  }

  // Filas de usuario sin una sugerencia elegida: error y marcar la fila.
  const invalida = [...els.filas.querySelectorAll(".jugador-fila[data-tipo='usuario']")].find(
    (fila) => !fila.dataset.elegido,
  );
  if (invalida) {
    invalida.classList.add("is-invalida");
    return { error: "Elegí un usuario de la lista.", fila: invalida };
  }

  const duracion = armarDuracion(els.horas.value, els.minutos.value);
  if (duracion.error) return { error: duracion.error };

  // Vacío → null; si no, número. Así el 0 se conserva.
  const aNumero = (valor) => (valor === "" ? null : Number(valor));
  const [yo, ...resto] = filas;
  return {
    body: {
      juegoId: Number(els.juego.value),
      fecha: els.fecha.value,
      duracion: duracion.valor,
      detalles: els.form.elements.detalles.value,
      yo: { puntaje: aNumero(yo.puntaje), esGanador: yo.esGanador, faccion: yo.faccion },
      jugadores: resto.map((f) => ({
        tipo: f.tipo,
        nombre: f.nombre,
        puntaje: aNumero(f.puntaje),
        esGanador: f.esGanador,
        faccion: f.faccion,
      })),
    },
  };
}

async function guardarPartida(event) {
  event.preventDefault();
  mostrarErrorForm("");
  if (!els.form.reportValidity()) return;

  const { body, error } = armarBody();
  if (error) {
    mostrarErrorForm(error);
    return;
  }

  const editando = state.editingId !== null;
  els.guardar.disabled = true;
  try {
    const { ok, status, data } = await pedir(editando ? `${API}/${state.editingId}` : API, {
      method: editando ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (status === 401) {
      els.dialog.close();
      return;
    }
    if (!ok) {
      mostrarErrorForm(data.error || `No se pudo ${editando ? "actualizar" : "registrar"} la partida.`);
      return;
    }
    els.dialog.close();
    await cargarPartidas();
    setStatus(editando ? "Partida actualizada." : "Partida registrada.", "success");
  } catch (err) {
    console.error("No se pudo guardar la partida:", err);
    mostrarErrorForm("No se pudo conectar con el servidor.");
  } finally {
    els.guardar.disabled = false;
  }
}

function editarDesdeDetalle() {
  if (!state.detalle?.esCreador) return;
  els.detalle.close();
  abrirFormulario(state.detalle);
}

// ---------- Eventos ----------
els.filtro.addEventListener("click", async (event) => {
  const chip = event.target.closest("[data-de]");
  if (!chip || chip.dataset.de === state.filtro) return;
  state.filtro = chip.dataset.de;
  dibujarFiltro();
  guardarFiltroEnLaUrl();
  setStatus("Cargando...");
  try {
    await cargarPartidas();
  } catch (err) {
    console.error("No se pudieron cargar las partidas:", err);
    setStatus("No se pudieron cargar las partidas.", "error");
  }
});

els.lista.addEventListener("click", (event) => {
  const boton = event.target.closest("[data-detalle]");
  if (boton) abrirDetalle(boton.dataset.detalle);
});

els.detalleEditar.addEventListener("click", editarDesdeDetalle);
els.detalleEliminar.addEventListener("click", eliminarPartida);
els.detalleCerrar.addEventListener("click", () => els.detalle.close());

els.btnRegistrar.addEventListener("click", () => abrirFormulario(null));
els.juego.addEventListener("change", actualizarRango);
els.agregarUsuario.addEventListener("click", () => agregarFila("usuario"));
els.agregarInvitado.addEventListener("click", () => agregarFila("invitado"));
els.cancelar.addEventListener("click", () => els.dialog.close());
els.form.addEventListener("submit", guardarPartida);

// Minutos: 60 se convierte en +1 hora y 0 minutos; cualquier otro valor se topea en 59.
els.minutos.addEventListener("input", () => {
  if (els.minutos.value === "") return;
  let minutos = Number(els.minutos.value);
  if (minutos <= 59) return;
  const horas = els.horas.value === "" ? 0 : Number(els.horas.value);
  if (minutos === 60 && horas < 23) {
    els.horas.value = String(horas + 1);
    minutos = 0;
  } else {
    minutos = 59;
  }
  els.minutos.value = String(minutos);
});

// Quitar fila (delegado).
els.filas.addEventListener("click", (event) => {
  const quitar = event.target.closest("[data-quitar]");
  if (!quitar) return;
  const filas = leerFilas();
  filas.splice(Number(quitar.dataset.quitar), 1);
  renderFilas(filas);
});

// Autocompletado (delegado): escribir, enfocar, teclado y elegir con el mouse.
els.filas.addEventListener("input", (event) => {
  const input = event.target.closest(".jugador-fila[data-tipo='usuario'] .nombre");
  if (!input) return;
  const fila = input.closest(".jugador-fila");
  // Si el texto cambia después de elegir, la selección se invalida.
  if (fila.dataset.elegido !== undefined && input.value !== fila.dataset.elegido) {
    delete fila.dataset.elegido;
  }
  clearTimeout(temporizadorBusqueda);
  temporizadorBusqueda = setTimeout(() => buscarUsuarios(fila), DEBOUNCE_MS);
});

els.filas.addEventListener("focusin", (event) => {
  const input = event.target.closest(".jugador-fila[data-tipo='usuario'] .nombre");
  if (!input) return;
  cerrarTodasLasSugerencias();
  buscarUsuarios(input.closest(".jugador-fila"));
});

// mousedown antes del blur, para que la elección no se pierda.
els.filas.addEventListener("mousedown", (event) => {
  const opcion = event.target.closest(".sugerencias [role='option']");
  if (!opcion) return;
  event.preventDefault();
  const fila = opcion.closest(".jugador-fila");
  elegirSugerencia(fila, opcion.dataset.nombre);
});

els.filas.addEventListener("keydown", (event) => {
  const input = event.target.closest(".jugador-fila[data-tipo='usuario'] .nombre");
  if (!input) return;
  const fila = input.closest(".jugador-fila");
  const abierta = !fila.querySelector(".sugerencias").hidden;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!abierta) return;
    moverActiva(fila, event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key === "Enter" && abierta) {
    const activa = opcionesDe(fila).find((o) => o.getAttribute("aria-selected") === "true");
    if (activa) {
      event.preventDefault();
      elegirSugerencia(fila, activa.dataset.nombre);
    }
  } else if (event.key === "Escape" && abierta) {
    event.preventDefault();
    cerrarSugerencias(fila);
  }
});

// Click afuera o pérdida de foco: cerrar las listas abiertas.
document.addEventListener("click", (event) => {
  if (!event.target.closest(".combobox")) cerrarTodasLasSugerencias();
});
els.filas.addEventListener("focusout", (event) => {
  if (event.target.closest(".combobox") && !event.relatedTarget?.closest?.(".combobox")) {
    const fila = event.target.closest(".jugador-fila");
    if (fila) cerrarSugerencias(fila);
  }
});

// ---------- Inicio ----------
async function iniciar() {
  try {
    const perfil = await pedir(API_PERFIL);
    if (!perfil.ok) {
      mostrarSinSesion();
      return;
    }
    state.yo = perfil.data.nombre;

    leerFiltroDeLaUrl();
    dibujarFiltro();

    const resJuegos = await fetch(API_JUEGOS, FETCH_OPTS);
    if (!resJuegos.ok) throw new Error(`Error ${resJuegos.status}`);
    state.juegos = (await resJuegos.json()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es"),
    );
    els.juego.innerHTML = state.juegos
      .map((j) => `<option value="${esc(j.id)}">${esc(j.nombre)}</option>`)
      .join("");

    els.sinSesion.hidden = true;
    els.contenido.hidden = false;
    els.btnRegistrar.hidden = false;
    guardarFiltroEnLaUrl();
    await cargarPartidas();
  } catch (error) {
    console.error("No se pudo cargar la página de partidas:", error);
    setStatus("No se pudieron cargar tus partidas. Revisá que el servidor esté encendido.", "error");
  }
}

iniciar();
