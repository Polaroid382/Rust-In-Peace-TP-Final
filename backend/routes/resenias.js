// Rutas de reseñas. Leerlas es público; escribir y borrar exige sesión, y siempre sobre
// la reseña del usuario de la cookie (req.usuario.user_id), nunca la de otro.
import express from "express";
import { exigirSesion, leerSesionOpcional } from "../middleware/sesion.js";
import { leerId, enteroOpcional, leerTextoOpcional } from "../utils/validaciones.js";
import { listarResenias, guardarResenia, borrarResenia } from "../services/resenias.js";

export const reseniasRouter = express.Router();

const AUTORES = ["todas", "mias", "amigos"];
const ORDENES = ["recientes", "mejores"];
const CALIFICACION_MIN = 1;
const CALIFICACION_MAX = 10;
const HORAS_MAX = 100_000;
const TEXTO_MAX = 2000;
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAX = 100;

// Valor de la query string: los vacíos cuentan como "no vino".
function query(req, nombre) {
  const valor = req.query[nombre];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null;
}

// Lee los filtros de GET /. Devuelve { filtros } o { error }.
function leerFiltros(req) {
  const filtros = {
    juegoId: null,
    autor: query(req, "autor") ?? "todas",
    calificacionMin: null,
    orden: query(req, "orden") ?? "recientes",
    limite: LIMITE_POR_DEFECTO,
  };

  if (query(req, "juegoId") !== null) {
    filtros.juegoId = leerId(query(req, "juegoId"));
    if (filtros.juegoId === null) return { error: "Id de juego inválido." };
  }
  if (!AUTORES.includes(filtros.autor)) return { error: "El autor tiene que ser todas, mias o amigos." };
  if (!ORDENES.includes(filtros.orden)) return { error: "El orden tiene que ser recientes o mejores." };
  if (query(req, "calificacionMin") !== null) {
    const min = Number(query(req, "calificacionMin"));
    if (!Number.isInteger(min) || min < CALIFICACION_MIN || min > CALIFICACION_MAX) {
      return { error: `La calificación mínima tiene que ser un entero entre ${CALIFICACION_MIN} y ${CALIFICACION_MAX}.` };
    }
    filtros.calificacionMin = min;
  }
  if (query(req, "limite") !== null) {
    const limite = Number(query(req, "limite"));
    if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAX) {
      return { error: `El límite tiene que ser un entero entre 1 y ${LIMITE_MAX}.` };
    }
    filtros.limite = limite;
  }
  return { filtros };
}

// Valida el cuerpo de PUT. Devuelve { datos } o { error }.
function leerResenia(body = {}) {
  const calificacion = Number(body.calificacion);
  if (!Number.isInteger(calificacion) || calificacion < CALIFICACION_MIN || calificacion > CALIFICACION_MAX) {
    return { error: `La calificación tiene que ser un entero entre ${CALIFICACION_MIN} y ${CALIFICACION_MAX}.` };
  }
  const texto = leerTextoOpcional(body.texto, "La reseña", TEXTO_MAX);
  if (texto.error) return { error: texto.error };
  const horasJugadas = enteroOpcional(body.horasJugadas);
  if (Number.isNaN(horasJugadas) || (horasJugadas !== null && (horasJugadas < 0 || horasJugadas > HORAS_MAX))) {
    return { error: `Las horas jugadas tienen que ser un entero entre 0 y ${HORAS_MAX}.` };
  }
  return { datos: { calificacion, texto: texto.valor, horasJugadas } };
}

function idDeJuego(req, res) {
  const id = leerId(req.params.juegoId);
  if (id === null) res.status(400).json({ error: "Id de juego inválido." });
  return id;
}

// Listar: GET /api/resenias?juegoId=&autor=todas|mias|amigos&calificacionMin=&orden=recientes|mejores&limite=
reseniasRouter.get("/", leerSesionOpcional, async (req, res) => {
  const { filtros, error } = leerFiltros(req);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  if (filtros.autor !== "todas" && !req.usuario) {
    res.status(401).json({ error: "Tenés que iniciar sesión para ver tus reseñas o las de tus amigos." });
    return;
  }
  res.json(await listarResenias(req.usuario?.user_id ?? null, filtros));
});

// Crear o editar mi reseña: PUT /api/resenias/:juegoId  { calificacion, texto, horasJugadas }
reseniasRouter.put("/:juegoId", exigirSesion, async (req, res) => {
  const juegoId = idDeJuego(req, res);
  if (juegoId === null) return;
  const { datos, error } = leerResenia(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  try {
    const { resenia, creada } = await guardarResenia(req.usuario.user_id, juegoId, datos);
    res.status(creada ? 201 : 200).json(resenia);
  } catch (err) {
    if (err.cause !== "JUEGO_NO_EXISTE") throw err;
    res.status(404).json({ error: err.message });
  }
});

// Borrar mi reseña: DELETE /api/resenias/:juegoId
reseniasRouter.delete("/:juegoId", exigirSesion, async (req, res) => {
  const juegoId = idDeJuego(req, res);
  if (juegoId === null) return;
  if (!(await borrarResenia(req.usuario.user_id, juegoId))) {
    res.status(404).json({ error: "No tenés una reseña de este juego." });
    return;
  }
  res.status(204).end();
});
