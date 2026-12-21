// Rutas de partidas. Todas exigen sesión: "yo" es siempre el usuario de la cookie.
// Se ven las partidas propias y las de amigos; editar y borrar son exclusivos del dueño.
import express from "express";
import { rateLimit } from "express-rate-limit";
import { exigirSesion } from "../middleware/sesion.js";
import { leerId, enteroOpcional, leerTextoOpcional } from "../utils/validaciones.js";
import {
  listarPartidas,
  obtenerPartida,
  crearPartida,
  actualizarPartida,
  eliminarPartida,
} from "../services/partidas.js";

export const partidasRouter = express.Router();

partidasRouter.use(exigirSesion);

const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAX = 100;
const FILTROS = ["mias", "amigos", "todas"];
const MAX_JUGADORES = 20; // tope defensivo, incluido el dueño
const NOMBRE_USUARIO_MAX = 50;
const NOMBRE_INVITADO_MAX = 75;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/; // HH:MM

const STATUS_POR_CAUSA = {
  JUEGO_NO_EXISTE: 400,
  USUARIO_NO_EXISTE: 400,
  JUGADORES_FUERA_DE_RANGO: 400,
  FECHA_FUTURA: 400,
  JUGADOR_REPETIDO: 400,
  NO_DISPONIBLE: 400,
  NO_ENCONTRADA: 404,
  NO_ES_CREADOR: 403,
  NO_ES_CREADOR_EDITAR: 403,
};

// Traduce los errores conocidos del servicio a su status; los demás siguen al manejador global.
function responderError(err, res) {
  const status = STATUS_POR_CAUSA[err.cause];
  if (!status) throw err;
  res.status(status).json({ error: err.message });
}

// Lee el :id de la URL; si no es válido responde 400 y devuelve null.
function idDePartida(req, res) {
  const id = leerId(req.params.id);
  if (id === null) res.status(400).json({ error: "Id de partida inválido." });
  return id;
}

// Límite para escrituras (alta y edición): 30 por hora por IP.
const limiteEscritura = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas partidas registradas desde esta IP. Probá más tarde." },
});

// "AAAA-MM-DD" que existe de verdad (descarta cosas como 2026-02-30).
function esFechaValida(texto) {
  if (!FORMATO_FECHA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

// Valida un jugador de la lista. Devuelve { datos } o { error }.
function leerJugador(j) {
  if (!j || typeof j !== "object") return { error: "Hay un jugador con datos inválidos." };
  if (j.tipo !== "usuario" && j.tipo !== "invitado") {
    return { error: "El tipo de jugador tiene que ser usuario o invitado." };
  }
  const maximo = j.tipo === "usuario" ? NOMBRE_USUARIO_MAX : NOMBRE_INVITADO_MAX;
  const nombre = typeof j.nombre === "string" ? j.nombre.trim() : "";
  if (!nombre || nombre.length > maximo) {
    return { error: `Cada jugador necesita un nombre de hasta ${maximo} caracteres.` };
  }
  const puntaje = enteroOpcional(j.puntaje);
  const faccion = leerTextoOpcional(j.faccion, "La facción", 50);
  if (Number.isNaN(puntaje) || faccion.error) {
    return { error: `Revisá los datos de ${nombre}.` };
  }
  return {
    datos: {
      tipo: j.tipo,
      nombre,
      puntaje,
      esGanador: j.esGanador === true,
      faccion: faccion.valor,
    },
  };
}

// Valida el cuerpo de alta y edición (forma). Lo que depende de la base se revisa en el servicio.
// Devuelve { datos } o { error }.
function leerPartida(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Los datos de la partida no son válidos." };
  }

  const juegoId = leerId(body.juegoId);
  if (juegoId === null) return { error: "Elegí un juego." };

  const fecha = typeof body.fecha === "string" ? body.fecha : "";
  if (!esFechaValida(fecha)) {
    return { error: "La fecha tiene que tener el formato AAAA-MM-DD y existir." };
  }

  let duracion = null;
  if (body.duracion !== undefined && body.duracion !== null && body.duracion !== "") {
    if (
      typeof body.duracion !== "string" ||
      !FORMATO_HORA.test(body.duracion) ||
      body.duracion === "00:00"
    ) {
      return { error: "La duración tiene que ser una hora HH:MM mayor a 00:00." };
    }
    duracion = body.duracion;
  }

  const detalles = leerTextoOpcional(body.detalles, "Los detalles", 1000);
  if (detalles.error) return { error: detalles.error };

  const yo = body.yo && typeof body.yo === "object" ? body.yo : {};
  const puntajeYo = enteroOpcional(yo.puntaje);
  const faccionYo = leerTextoOpcional(yo.faccion, "La facción", 50);
  if (Number.isNaN(puntajeYo) || faccionYo.error) {
    return { error: "Revisá tus datos de jugador (puntaje entero y facción)." };
  }

  if (!Array.isArray(body.jugadores)) return { error: "La lista de jugadores no es válida." };
  if (body.jugadores.length + 1 > MAX_JUGADORES) {
    return { error: `Como máximo ${MAX_JUGADORES} jugadores por partida.` };
  }

  const jugadores = [];
  const nombresUsados = new Set();
  for (const j of body.jugadores) {
    const { datos, error } = leerJugador(j);
    if (error) return { error };
    // Un mismo nombre no puede aparecer dos veces (sin distinguir mayúsculas).
    const clave = datos.nombre.toLowerCase();
    if (nombresUsados.has(clave)) return { error: `"${datos.nombre}" aparece más de una vez.` };
    nombresUsados.add(clave);
    jugadores.push(datos);
  }

  return {
    datos: {
      juegoId,
      fecha,
      duracion,
      detalles: detalles.valor,
      yo: { puntaje: puntajeYo, esGanador: yo.esGanador === true, faccion: faccionYo.valor },
      jugadores,
    },
  };
}

// Listar: GET /api/partidas?limite=&de=mias|amigos|todas
partidasRouter.get("/", async (req, res) => {
  let limite = LIMITE_POR_DEFECTO;
  if (req.query.limite !== undefined) {
    limite = Number(req.query.limite);
    if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAX) {
      res.status(400).json({ error: `El límite tiene que ser un entero entre 1 y ${LIMITE_MAX}.` });
      return;
    }
  }
  const filtro = req.query.de === undefined ? "mias" : req.query.de;
  if (!FILTROS.includes(filtro)) {
    res.status(400).json({ error: "El filtro tiene que ser mias, amigos o todas." });
    return;
  }
  res.json(await listarPartidas(req.usuario.user_id, limite, filtro));
});

// Detalle: GET /api/partidas/:id
partidasRouter.get("/:id", async (req, res) => {
  const id = idDePartida(req, res);
  if (id === null) return;
  const partida = await obtenerPartida(req.usuario.user_id, id);
  if (!partida) {
    res.status(404).json({ error: "Partida no encontrada." });
    return;
  }
  res.json(partida);
});

// Crear: POST /api/partidas
partidasRouter.post("/", limiteEscritura, async (req, res) => {
  const { datos, error } = leerPartida(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  try {
    const partida = await crearPartida(req.usuario.user_id, datos);
    res.status(201).json(partida);
  } catch (err) {
    responderError(err, res);
  }
});

// Editar (solo el dueño): PUT /api/partidas/:id
partidasRouter.put("/:id", limiteEscritura, async (req, res) => {
  const id = idDePartida(req, res);
  if (id === null) return;
  const { datos, error } = leerPartida(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  try {
    const partida = await actualizarPartida(req.usuario.user_id, id, datos);
    res.status(200).json(partida);
  } catch (err) {
    // Mensaje de 403 específico de edición, distinto del de borrado.
    responderError(err, res);
  }
});

// Borrar (solo el dueño): DELETE /api/partidas/:id
partidasRouter.delete("/:id", async (req, res) => {
  const id = idDePartida(req, res);
  if (id === null) return;
  try {
    await eliminarPartida(req.usuario.user_id, id);
    res.status(204).end();
  } catch (err) {
    responderError(err, res);
  }
});
