// Rutas de cuenta: login, perfil, logout, registro y recuperación de contraseña.
// Ojo con los formatos de respuesta, porque el frontend depende de ellos:
//   - POST / y POST /registrar responden los errores como TEXTO plano.
//   - /recuperar, /verificar y /cambiar-contrasena responden siempre JSON con "mensaje".
import express from "express";
import { rateLimit } from "express-rate-limit";
import { validarCookie, OPCIONES_COOKIE } from "../middleware/sesion.js";
import {
  verificarUsuario,
  crearSesion,
  cerrarSesion,
  registrarUsuario,
  existeUsuario,
  verificarCodigoDeUsuario,
  cambiarContrasena,
  DURACION_RECORDARME_MS,
} from "../services/usuarios.js";
import { validarNombreUsuario, validarContrasena } from "../utils/validaciones.js";

export const authRouter = express.Router();

const ERROR_INTERNO = "Error interno del servidor.";

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true, // solo cuentan los intentos fallidos
  standardHeaders: true,
  legacyHeaders: false,
  message: "Demasiados intentos. Probá de nuevo en unos minutos.",
});

const limiteRegistro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Demasiados registros desde esta IP. Probá más tarde.",
});

// Una sola instancia para las tres rutas de recuperación: el contador es compartido.
const limiteRecuperacion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { mensaje: "Demasiados intentos. Probá de nuevo en unos minutos." },
});

function validarEntradaLogin(body) {
  if (!body || typeof body !== "object") return "No se recibió el cuerpo de la solicitud.";
  if (body.nombre === undefined || body.contrasena === undefined) {
    return "Nombre y contraseña son obligatorios";
  }
  return validarNombreUsuario(body.nombre) ?? validarContrasena(body.contrasena);
}

function validarEntradaRecuperacion(body) {
  if (!body || typeof body !== "object") return "No se recibió el cuerpo de la solicitud.";
  const errorNombre = validarNombreUsuario(body.nombre);
  if (errorNombre) return errorNombre;
  if (typeof body.codigo !== "string" || body.codigo.trim().length !== 67) {
    return "El código de recuperación debe tener 67 caracteres.";
  }
  return null;
}

// Login
authRouter.post("/", limiteLogin, async (req, res) => {
  const error = validarEntradaLogin(req.body);
  if (error !== null) {
    res.status(400).send(error);
    return;
  }
  const recordarme = Boolean(req.body.recordarme);
  try {
    const usuario = await verificarUsuario(req.body.nombre, req.body.contrasena);
    const sesion = await crearSesion(usuario.id, recordarme);
    // Sin "recordarme" la cookie es de sesión: se borra al cerrar el navegador.
    const opcionesCookie = recordarme
      ? { ...OPCIONES_COOKIE, maxAge: DURACION_RECORDARME_MS }
      : OPCIONES_COOKIE;
    res.cookie("tokenSesion", sesion.token, opcionesCookie);
    res.status(200).send("sesión iniciada correctamente");
  } catch (err) {
    switch (err.cause) {
      case "USER_NOT_FOUND": res.status(404).send(err.message); return;
      case "INVALID_CREDENTIALS": res.status(401).send(err.message); return;
    }
    console.error("Error en el login:", err);
    res.status(500).send(ERROR_INTERNO);
  }
});

// Valida la cookie de sesión en la DB y devuelve el nombre del usuario si está autenticado
authRouter.get("/perfil", async (req, res) => {
  try {
    const sesion = await validarCookie(req.cookies);
    res.status(200).json({ logueado: true, nombre: sesion.nombre });
  } catch (err) {
    switch (err.cause) {
      case "NO_COOKIE":
      case "INVALID_COOKIE":
        res.status(401).json({ logueado: false, mensaje: err.message });
        return;
      case "EXPIRED_COOKIE":
        res.status(401)
          .clearCookie("tokenSesion", OPCIONES_COOKIE)
          .json({ logueado: false, mensaje: err.message });
        return;
      default:
        console.error("Error al validar la sesión:", err);
        res.status(500).json({ error: ERROR_INTERNO });
    }
  }
});

authRouter.post("/logout", async (req, res) => {
  const token = req.cookies?.tokenSesion;
  if (token) await cerrarSesion(token); // si falla, lo atrapa el manejador global
  res.clearCookie("tokenSesion", OPCIONES_COOKIE);
  res.status(200).json({ mensaje: "Sesión cerrada correctamente" });
});

// Registro de nuevos usuarios
authRouter.post("/registrar", limiteRegistro, async (req, res) => {
  const error = validarEntradaLogin(req.body);
  if (error !== null) {
    res.status(400).send(error);
    return;
  }
  try {
    const nuevo = await registrarUsuario(req.body.nombre, req.body.contrasena);
    res.status(201).json({
      mensaje: `Usuario ${nuevo.nombre} registrado correctamente.`,
      codigo: nuevo.codigo,
    });
  } catch (err) {
    if (err.code === "23505") {
      res.status(409).send("El nombre de usuario ya está en uso.");
      return;
    }
    console.error("Error en el registro:", err);
    res.status(500).send(ERROR_INTERNO);
  }
});

// Recuperar contraseña, paso 1: comprobar que el usuario existe.
authRouter.post("/recuperar", limiteRecuperacion, async (req, res) => {
  if (!req.body || typeof req.body !== "object") {
    res.status(400).json({ mensaje: "No se recibió el cuerpo de la solicitud." });
    return;
  }
  const errorNombre = validarNombreUsuario(req.body.nombre);
  if (errorNombre) {
    res.status(400).json({ mensaje: errorNombre });
    return;
  }
  const nombre = req.body.nombre.trim();
  try {
    if (!(await existeUsuario(nombre))) {
      res.status(404).json({ mensaje: "El usuario no existe." });
      return;
    }
    res.status(200).json({ mensaje: "Usuario encontrado.", nombre });
  } catch (err) {
    console.error("Error en /recuperar:", err);
    res.status(500).json({ mensaje: ERROR_INTERNO });
  }
});

// Paso 2: verificar el código de recuperación.
authRouter.post("/verificar", limiteRecuperacion, async (req, res) => {
  const error = validarEntradaRecuperacion(req.body);
  if (error !== null) {
    res.status(400).json({ mensaje: error });
    return;
  }
  const nombre = req.body.nombre.trim();
  try {
    await verificarCodigoDeUsuario(nombre, req.body.codigo.trim());
    res.status(200).json({ mensaje: "Código verificado. Podés cambiar tu contraseña.", nombre });
  } catch (err) {
    if (err.cause === "INVALID_CODE") {
      res.status(401).json({ mensaje: err.message });
      return;
    }
    console.error("Error en /verificar:", err);
    res.status(500).json({ mensaje: ERROR_INTERNO });
  }
});

// Paso 3: cambiar la contraseña. Devuelve un código de recuperación nuevo.
authRouter.post("/cambiar-contrasena", limiteRecuperacion, async (req, res) => {
  const error = validarEntradaRecuperacion(req.body) ?? validarContrasena(req.body.nuevaContrasena);
  if (error !== null) {
    res.status(400).json({ mensaje: error });
    return;
  }
  try {
    const codigo = await cambiarContrasena(
      req.body.nombre.trim(),
      req.body.codigo.trim(),
      req.body.nuevaContrasena,
    );
    res.status(200).json({ mensaje: "Contraseña actualizada correctamente.", codigo });
  } catch (err) {
    if (err.cause === "INVALID_CODE") {
      res.status(401).json({ mensaje: err.message });
      return;
    }
    console.error("Error en /cambiar-contrasena:", err);
    res.status(500).json({ mensaje: ERROR_INTERNO });
  }
});
