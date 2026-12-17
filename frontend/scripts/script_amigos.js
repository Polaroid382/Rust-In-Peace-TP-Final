// Página de amigos: buscar usuarios, mandar solicitudes, aceptarlas o rechazarlas,
// cancelar las enviadas, ver y eliminar amigos, y bloquear o desbloquear usuarios.
// Todo exige sesión iniciada.

const BASE_URL = window.BASE_URL ?? "http://localhost:3000"; // viene de config.js
const API = `${BASE_URL}/api/amigos`;
const API_PERFIL = `${BASE_URL}/perfil`;
// Las cookies de sesión solo viajan al backend (otro puerto) si se pide "include".
const FETCH_OPTS = { credentials: "include" };
const MIN_BUSQUEDA = 2;

const state = {
  relaciones: { amigos: [], recibidas: [], enviadas: [], bloqueados: [] },
  query: "",
  resultados: [], // usuarios encontrados, cada uno con su relación conmigo
  busquedaId: 0, // para descartar respuestas de búsquedas viejas
};

const $ = (id) => document.getElementById(id);
const els = {
  status: $("amigos-status"),
  sinSesion: $("sin-sesion"),
  contenido: $("contenido"),
  search: $("search-input"),
  hint: $("search-hint"),
  resultados: $("resultados"),
  listas: {
    recibidas: { ul: $("lista-recibidas"), vacio: $("vacio-recibidas"), count: $("count-recibidas") },
    enviadas: { ul: $("lista-enviadas"), vacio: $("vacio-enviadas"), count: $("count-enviadas") },
    amigos: { ul: $("lista-amigos"), vacio: $("vacio-amigos"), count: $("count-amigos") },
    bloqueados: { ul: $("lista-bloqueados"), vacio: $("vacio-bloqueados"), count: $("count-bloqueados") },
  },
};

// ---------- Utilidades ----------
// Escapa texto antes de meterlo en HTML (los nombres los elige cada usuario).
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// "2026-06-08" → "8/6/2026". Se arma la fecha a mano para que la zona horaria no la corra un día.
function formatearFecha(iso) {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString("es-AR");
}

function setStatus(message, type = "") {
  els.status.textContent = message;
  els.status.classList.toggle("is-error", type === "error");
  els.status.classList.toggle("is-success", type === "success");
}

function resumen() {
  const { amigos, recibidas } = state.relaciones;
  const partes = [`${amigos.length} ${amigos.length === 1 ? "amigo" : "amigos"}`];
  if (recibidas.length) {
    partes.push(`${recibidas.length} ${recibidas.length === 1 ? "solicitud nueva" : "solicitudes nuevas"}`);
  }
  return partes.join(" · ");
}

// Pide algo a la API. Devuelve { ok, status, data }; un 401 muestra la vista sin sesión.
async function pedir(ruta, opciones = {}) {
  const response = await fetch(`${API}${ruta}`, { ...FETCH_OPTS, ...opciones });
  const texto = await response.text();
  let data = {};
  try {
    data = texto ? JSON.parse(texto) : {};
  } catch {
    data = { error: texto };
  }
  if (response.status === 401) mostrarSinSesion();
  return { ok: response.ok, status: response.status, data };
}

// ---------- Dibujo ----------
// Botones de una fila según la relación con esa persona. Cada botón dice qué acción hace
// (data-accion) y sobre quién (data-id): los atiende un único listener (ver Eventos).
function botonesSegun(persona, relacion) {
  const id = esc(persona.id);
  const nombre = esc(persona.nombre);
  const boton = (accion, texto, clase, etiqueta) =>
    `<button type="button" class="${clase} btn-sm" data-accion="${accion}" data-id="${id}" aria-label="${etiqueta} ${nombre}">${texto}</button>`;

  const bloquear = boton("bloquear", "Bloquear", "btn-quiet", "Bloquear a");

  switch (relacion) {
    case "ninguna":
      return boton("enviar", "Enviar solicitud", "btn-accent", "Enviar solicitud de amistad a") + bloquear;
    case "recibida":
      return (
        boton("aceptar", "Aceptar", "btn-accent", "Aceptar la solicitud de") +
        boton("rechazar", "Rechazar", "btn-ghost", "Rechazar la solicitud de") +
        bloquear
      );
    case "enviada":
      return boton("cancelar", "Cancelar", "btn-ghost", "Cancelar la solicitud a");
    case "amigos":
      return boton("eliminar", "Eliminar", "btn-ghost", "Eliminar de tus amigos a") + bloquear;
    case "bloqueado":
      return boton("desbloquear", "Desbloquear", "btn-ghost", "Desbloquear a");
    default:
      return "";
  }
}

const META_POR_RELACION = {
  ninguna: () => "",
  amigos: () => "Ya son amigos",
  enviada: () => "Solicitud enviada",
  recibida: () => "Te mandó una solicitud",
  bloqueado: () => "Lo bloqueaste",
};

function renderPersona(persona, relacion, meta) {
  return `
    <li class="persona">
      <span class="avatar" aria-hidden="true">${esc(persona.nombre.charAt(0))}</span>
      <div class="persona-info">
        <span class="persona-nombre">${esc(persona.nombre)}</span>
        ${meta ? `<span class="persona-meta">${esc(meta)}</span>` : ""}
      </div>
      <div class="persona-acciones">${botonesSegun(persona, relacion)}</div>
    </li>`;
}

function renderResultados() {
  const texto = state.query.trim();
  if (texto.length < MIN_BUSQUEDA) {
    els.resultados.innerHTML = "";
    els.hint.textContent = `Escribí al menos ${MIN_BUSQUEDA} letras para buscar.`;
    els.hint.hidden = false;
    return;
  }
  els.resultados.innerHTML = state.resultados
    .map((u) => renderPersona(u, u.relacion, META_POR_RELACION[u.relacion]?.() ?? ""))
    .join("");
  els.hint.hidden = state.resultados.length > 0;
  els.hint.textContent = `No hay usuarios que coincidan con "${texto}".`;
}

function renderListas() {
  const { recibidas, enviadas, amigos, bloqueados } = state.relaciones;
  const dibujar = (clave, items, relacion, meta) => {
    const lista = els.listas[clave];
    lista.ul.innerHTML = items.map((u) => renderPersona(u, relacion, meta(u))).join("");
    lista.vacio.hidden = items.length > 0;
    lista.count.textContent = items.length ? String(items.length) : "";
  };
  dibujar("recibidas", recibidas, "recibida", (u) => `Te la mandó el ${formatearFecha(u.fecha)}`);
  dibujar("enviadas", enviadas, "enviada", (u) => `Enviada el ${formatearFecha(u.fecha)}`);
  dibujar("amigos", amigos, "amigos", (u) => `Amigos desde el ${formatearFecha(u.fecha)}`);
  dibujar("bloqueados", bloqueados, "bloqueado", (u) => `Bloqueado el ${formatearFecha(u.fecha)}`);
}

function mostrarSinSesion() {
  els.contenido.hidden = true;
  els.sinSesion.hidden = false;
  setStatus("Necesitás una cuenta para usar esta sección.");
}

// ---------- Datos (API) ----------
// Devuelve false si la sesión venció (pedir ya mostró la vista sin sesión).
async function cargarRelaciones() {
  const { ok, status, data } = await pedir("");
  if (status === 401) return false;
  if (!ok) throw new Error(data.error || "No se pudieron cargar tus amigos.");
  state.relaciones = data;
  renderListas();
  return true;
}

async function buscar() {
  const texto = state.query.trim();
  const id = ++state.busquedaId;
  if (texto.length < MIN_BUSQUEDA) {
    state.resultados = [];
    renderResultados();
    return;
  }
  const { ok, data } = await pedir(`/usuarios?q=${encodeURIComponent(texto)}`);
  if (id !== state.busquedaId) return; // llegó tarde: ya se escribió otra cosa
  state.resultados = ok ? data : [];
  renderResultados();
  if (!ok) setStatus(data.error || "No se pudo buscar.", "error");
}

// Cada acción: qué pedido hace, qué mensaje muestra si sale bien y, si es delicada,
// qué pregunta antes de hacerla.
const ACCIONES = {
  enviar: {
    pedido: (id) => ({
      ruta: "/solicitudes",
      opciones: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receptorId: Number(id) }),
      },
    }),
    exito: (nombre) => `Le mandaste una solicitud a ${nombre}.`,
  },
  aceptar: {
    pedido: (id) => ({ ruta: `/solicitudes/${id}/aceptar`, opciones: { method: "POST" } }),
    exito: (nombre) => `Ahora sos amigo de ${nombre}.`,
  },
  rechazar: {
    pedido: (id) => ({ ruta: `/solicitudes/${id}/rechazar`, opciones: { method: "POST" } }),
    exito: (nombre) => `Rechazaste la solicitud de ${nombre}.`,
  },
  cancelar: {
    pedido: (id) => ({ ruta: `/solicitudes/${id}`, opciones: { method: "DELETE" } }),
    exito: (nombre) => `Cancelaste la solicitud a ${nombre}.`,
  },
  eliminar: {
    confirmar: (nombre) => `¿Eliminar a ${nombre} de tus amigos?`,
    pedido: (id) => ({ ruta: `/${id}`, opciones: { method: "DELETE" } }),
    exito: (nombre) => `Eliminaste a ${nombre} de tus amigos.`,
  },
  bloquear: {
    confirmar: (nombre) =>
      `¿Bloquear a ${nombre}? Si son amigos o hay una solicitud entre ustedes, se borra, y no te va a poder encontrar ni mandarte solicitudes.`,
    pedido: (id) => ({
      ruta: "/bloqueos",
      opciones: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId: Number(id) }),
      },
    }),
    exito: (nombre) => `Bloqueaste a ${nombre}.`,
  },
  desbloquear: {
    pedido: (id) => ({ ruta: `/bloqueos/${id}`, opciones: { method: "DELETE" } }),
    exito: (nombre) => `Desbloqueaste a ${nombre}.`,
  },
};

function nombreDe(id) {
  const { amigos, recibidas, enviadas, bloqueados } = state.relaciones;
  const persona = [...state.resultados, ...amigos, ...recibidas, ...enviadas, ...bloqueados].find(
    (u) => String(u.id) === String(id),
  );
  return persona?.nombre ?? "ese usuario";
}

async function ejecutarAccion(boton) {
  const accion = ACCIONES[boton.dataset.accion];
  const id = boton.dataset.id;
  if (!accion) return;
  const nombre = nombreDe(id);
  if (accion.confirmar && !confirm(accion.confirmar(nombre))) return;

  // Mientras se procesa, se deshabilitan los botones de esa persona en toda la página.
  const botones = document.querySelectorAll(`[data-id="${CSS.escape(id)}"]`);
  botones.forEach((b) => (b.disabled = true));
  try {
    const { ruta, opciones } = accion.pedido(id);
    const { ok, status, data } = await pedir(ruta, opciones);
    if (status === 401) return;
    // Con o sin éxito se recarga todo: si falló, casi siempre es porque la relación
    // cambió desde otro lado (por ejemplo, el otro ya aceptó o canceló).
    await Promise.all([cargarRelaciones(), buscar()]);
    if (ok) {
      setStatus(accion.exito(nombre), "success");
    } else {
      setStatus(data.error || "No se pudo completar la acción.", "error");
    }
  } catch (error) {
    console.error("Error en la acción de amistad:", error);
    setStatus("No se pudo conectar con el servidor.", "error");
  } finally {
    botones.forEach((b) => (b.disabled = false));
  }
}

// ---------- Eventos ----------
// Búsqueda con una pausa de 300 ms, para no pedir una vez por cada tecla.
let temporizador;
els.search.addEventListener("input", () => {
  state.query = els.search.value;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    buscar().catch((error) => {
      console.error("Error al buscar usuarios:", error);
      setStatus("No se pudo conectar con el servidor.", "error");
    });
  }, 300);
});

// Un solo listener para todos los botones de la página (las listas se redibujan seguido).
els.contenido.addEventListener("click", (event) => {
  const boton = event.target.closest("[data-accion]");
  if (boton && !boton.disabled) ejecutarAccion(boton);
});

// ---------- Inicio ----------
async function iniciar() {
  try {
    const perfil = await fetch(API_PERFIL, FETCH_OPTS);
    if (!perfil.ok) {
      mostrarSinSesion();
      return;
    }
    if (!(await cargarRelaciones())) return;
    els.contenido.hidden = false;
    renderResultados();
    setStatus(resumen());
  } catch (error) {
    console.error("No se pudo cargar la página de amigos:", error);
    setStatus("No se pudieron cargar tus amigos. Revisá que el servidor esté encendido.", "error");
  }
}

iniciar();
