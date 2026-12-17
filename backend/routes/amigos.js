// Rutas de amistades. Todas exigen sesión: "yo" es siempre el usuario de la cookie
// (req.usuario.user_id), nunca un id que mande el cliente.
import express from "express";
import { exigirSesion } from "../middleware/sesion.js";
import { leerId } from "../utils/validaciones.js";
import {
  buscarUsuarios,
  listarRelaciones,
  enviarSolicitud,
  aceptarSolicitud,
  rechazarSolicitud,
  cancelarSolicitud,
  eliminarAmigo,
  bloquearUsuario,
  desbloquearUsuario,
} from "../services/amigos.js";

export const amigosRouter = express.Router();

amigosRouter.use(exigirSesion);

// Lee el :id de la URL; si no es válido responde 400 y devuelve null.
function idDeUsuario(req, res) {
  const id = leerId(req.params.id);
  if (id === null) res.status(400).json({ error: "Id de usuario inválido." });
  return id;
}

// Buscar usuarios: GET /api/amigos/usuarios?q=texto
amigosRouter.get("/usuarios", async (req, res) => {
  const texto = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (texto.length < 2 || texto.length > 50) {
    res.status(400).json({ error: "Escribí entre 2 y 50 caracteres para buscar." });
    return;
  }
  res.json(await buscarUsuarios(req.usuario.user_id, texto));
});

// Amigos, solicitudes y bloqueados: { amigos, recibidas, enviadas, bloqueados }
amigosRouter.get("/", async (req, res) => {
  res.json(await listarRelaciones(req.usuario.user_id));
});

const STATUS_POR_CAUSA = {
  MISMO_USUARIO: 400,
  USUARIO_NO_EXISTE: 404,
  YA_AMIGOS: 409,
  YA_ENVIADA: 409,
  YA_RECIBIDA: 409,
  BLOQUEADO: 409,
  NO_DISPONIBLE: 409,
};

// Traduce los errores conocidos del servicio a su status; los demás siguen al manejador global.
function responderError(err, res) {
  const status = STATUS_POR_CAUSA[err.cause];
  if (!status) throw err;
  res.status(status).json({ error: err.message });
}

// Mandar solicitud: POST /api/amigos/solicitudes  { receptorId }
amigosRouter.post("/solicitudes", async (req, res) => {
  const receptorId = leerId(req.body?.receptorId);
  if (receptorId === null) {
    res.status(400).json({ error: "Falta el usuario al que querés mandarle la solicitud." });
    return;
  }
  try {
    const receptor = await enviarSolicitud(req.usuario.user_id, receptorId);
    res.status(201).json({ ...receptor, relacion: "enviada" });
  } catch (err) {
    responderError(err, res);
  }
});

// Aceptar la solicitud que me mandó :id
amigosRouter.post("/solicitudes/:id/aceptar", async (req, res) => {
  const id = idDeUsuario(req, res);
  if (id === null) return;
  if (!(await aceptarSolicitud(req.usuario.user_id, id))) {
    res.status(404).json({ error: "No tenés una solicitud pendiente de este usuario." });
    return;
  }
  res.json({ id, relacion: "amigos" });
});

// Rechazar la solicitud que me mandó :id (se borra)
amigosRouter.post("/solicitudes/:id/rechazar", async (req, res) => {
  const id = idDeUsuario(req, res);
  if (id === null) return;
  if (!(await rechazarSolicitud(req.usuario.user_id, id))) {
    res.status(404).json({ error: "No tenés una solicitud pendiente de este usuario." });
    return;
  }
  res.status(204).end();
});

// Cancelar la solicitud que le mandé a :id (se borra)
amigosRouter.delete("/solicitudes/:id", async (req, res) => {
  const id = idDeUsuario(req, res);
  if (id === null) return;
  if (!(await cancelarSolicitud(req.usuario.user_id, id))) {
    res.status(404).json({ error: "No le mandaste una solicitud pendiente a este usuario." });
    return;
  }
  res.status(204).end();
});

// Eliminar de mis amigos a :id (se borra la amistad)
amigosRouter.delete("/:id", async (req, res) => {
  const id = idDeUsuario(req, res);
  if (id === null) return;
  if (!(await eliminarAmigo(req.usuario.user_id, id))) {
    res.status(404).json({ error: "Este usuario no está entre tus amigos." });
    return;
  }
  res.status(204).end();
});

// Bloquear: POST /api/amigos/bloqueos  { usuarioId }. Borra la amistad o las solicitudes
// que hubiera; el bloqueado deja de ver a quien lo bloqueó.
amigosRouter.post("/bloqueos", async (req, res) => {
  const usuarioId = leerId(req.body?.usuarioId);
  if (usuarioId === null) {
    res.status(400).json({ error: "Falta el usuario que querés bloquear." });
    return;
  }
  try {
    await bloquearUsuario(req.usuario.user_id, usuarioId);
    res.status(201).json({ id: usuarioId, relacion: "bloqueado" });
  } catch (err) {
    responderError(err, res);
  }
});

// Desbloquear a :id
amigosRouter.delete("/bloqueos/:id", async (req, res) => {
  const id = idDeUsuario(req, res);
  if (id === null) return;
  if (!(await desbloquearUsuario(req.usuario.user_id, id))) {
    res.status(404).json({ error: "No tenés bloqueado a este usuario." });
    return;
  }
  res.status(204).end();
});
