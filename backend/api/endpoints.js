import express from "express";
import { db } from "../db/pool.js";
import { verificarUsuario, crearSesion, DURACION_RECORDARME_MS } from "./login.js";
import { hashearContrasena, generarCodigoRecuperacion, verificarCodigoRecuperacion } from "../security/crypto.js";
import { rateLimit } from "express-rate-limit";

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

const limiteRecuperacion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { mensaje: "Demasiados intentos. Probá de nuevo en unos minutos." },
});

export const router = express.Router();

async function validarCookie(cookie) {
  const token = cookie.tokenSesion;
  console.log(cookie)
  if (token === undefined) {
    throw new Error("No se recibió la cookie de sesión.", { cause: "NO_COOKIE" });
    //Si no hay cookie de sesión hay que manejarlo acá
  }
  const fecha = Date.now();//si la cookie existe en la db con esto valido q no haya expirado.
  const resultado = await db.query(
    `SELECT s.user_id, s.expira_en, u.nombre
     FROM sesiones s
     JOIN users u ON s.user_id = u.user_id
     WHERE s.token = $1`,
    [token]
    //me traigo la cookie de la db y el nombre del usuario
  );

  if (resultado.rowCount === 0) {
    throw new Error("La cookie de sesión no es válida.", { cause: "INVALID_COOKIE" });
    //la db no devolvió resultado por lo tanto la cookie no existe
  }
  const sesion = resultado.rows[0];
  if (fecha > sesion.expira_en) {
    await db.query("DELETE FROM sesiones WHERE token = $1", [token])
    throw new Error("La cookie de sesión ha expirado.", { cause: "EXPIRED_COOKIE" });
  }

  return sesion;
};

function validarEntradaLogin(body) {
  if (body === undefined) {
    return "No se recibió el cuerpo de la solicitud.";
 }
  switch (true) {
    case body.nombre === undefined || body.contrasena === undefined:
      return "Nombre y contraseña son obligatorios";
    case typeof body.nombre !== "string" || body.nombre.trim().length < 3 || body.nombre.trim().length > 50:
      return "El nombre tiene que ser un texto entre 3 y 50 caracteres.";
    case typeof body.contrasena !== "string" || body.contrasena.length < 5 || body.contrasena.length > 72://este 72 sale de bcrypt es el límite de encriptación.
      return "La contraseña tiene que ser un texto entre 5 y 72 caracteres";
    case true: return null;
  }
}

router.post("/", limiteLogin, async (req, res) => {
  const error = validarEntradaLogin(req.body)
  if (error !== null) {
    res.status(400).send(error);
    return
  }
  try {
    const usuario = await verificarUsuario(req.body.nombre, req.body.contrasena)
    const recordarme = req.body.recordarme;
    const sesion = await crearSesion(usuario.id, recordarme)
    const opcionesCookie = {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
    }
    if (recordarme) {
      opcionesCookie.maxAge = DURACION_RECORDARME_MS;
    }
    res.cookie("tokenSesion", sesion.token, opcionesCookie)
    res.status(200).send("sesión iniciada correctamente")
  } catch (err) {
    switch (err.cause) {
      case "USER_NOT_FOUND": res.status(404).send(err.message); return;
      case "INVALID_CREDENTIALS": res.status(401).send(err.message); return;
      default: res.status(500).send(`error interno del servidor: ${err.message}`); return;
    }
  }

})

router.get("/", async (req, res) => {
  const cookie = req.cookies;
  try {
    await validarCookie(cookie);
  } catch (err) {
    switch (err.cause) {
      case "INVALID_COOKIE": res.status(401).send(err.message); return;
      case "EXPIRED_COOKIE": res.status(401).cookie("tokenSesion", 0, { httpOnly: true, sameSite: "lax", maxAge: -1, path: "/" }).send(err.message); return;
      default: res.status(500).send(`error interno del servidor: ${err.message}`); return;
    }
  }
  res.status(200).send("Cookie recibida correctamente.");
})

// Valida la cookie de sesión en la DB y devuelve el nombre del usuario si está autenticado
router.get("/perfil", async (req, res) => {
  try {
    const sesion = await validarCookie(req.cookies);
    res.status(200).json({ logueado: true, nombre: sesion.nombre });
  } catch (err) {
    switch (err.cause) {
      case "NO_COOKIE":
        res.status(401)
          .json({ logueado: false, mensaje: "No se recibió la cookie de sesión." });
        return;
      case "INVALID_COOKIE":
        res.status(401)
          .json({ logueado: false, mensaje: "La cookie de sesión no es válida." });
        return;
      case "EXPIRED_COOKIE":
        res.status(401)
          .cookie("tokenSesion", "", { httpOnly: true, sameSite: "lax", maxAge: -1, path: "/" })
          .json({ logueado: false, mensaje: "La cookie de sesión ha expirado." });
        return;
      default:
        res.status(500).json({ error: `Error interno del servidor: ${err.message}` });
        return;
    }
  }
});

router.post("/logout", async (req, res) => {
  const token = req.cookies?.tokenSesion;

  try {
    //Si existe un token, lo borra de la base de datos
    if (token) {
      await db.query("DELETE FROM sesiones WHERE token = $1", [token]);
    }

    //Elimina la cookie usando las mismas opciones con las que fue creada
    res.clearCookie("tokenSesion", {
      httpOnly: true,
      sameSite: "lax",
      path: "/"
    });

    res.status(200).json({ mensaje: "Sesión cerrada correctamente" });
  } catch (err) {
    console.error("Error al cerrar sesión:", err);
    res.status(500).json({ error: "Error interno al cerrar sesión" });
  }
});

//Registro de nuevos usuarios

async function registrarUsuario(nombre, contrasena) {
  const hashContrasena = await hashearContrasena(contrasena);
  const codigoRecuperacion = generarCodigoRecuperacion();
  const hashRecuperacion = await hashearContrasena(codigoRecuperacion);
    const resultado = await db.query(
      `INSERT INTO users (nombre, pass_hash, hash_codigo_recuperacion)
        VALUES ($1,$2,$3)
        RETURNING nombre`, [nombre, hashContrasena, hashRecuperacion]
    );
    if (resultado.rowCount !== 0) {
      return { nombre: resultado.rows[0].nombre , codigo: codigoRecuperacion };
    }
}

router.post("/registrar", limiteRegistro, async (req, res) => {
  const nuevoUsuario = req.body;
  const validacion = validarEntradaLogin(nuevoUsuario);
  if (validacion !== null) {
    res.status(400).send(validacion);
    return;
  }
  try {
    const nuevoUsuarioJSON = await registrarUsuario(nuevoUsuario.nombre, nuevoUsuario.contrasena);
    res.status(201).json({ mensaje : `Usuario ${nuevoUsuarioJSON.nombre} registrado correctamente.`, codigo: nuevoUsuarioJSON.codigo });
  } catch (err) {
    switch (true) {
      case err.code === "23505":
        res.status(409).send("El nombre de usuario ya está en uso.");
        break;
      default:
        res.status(500).send(`Error interno del servidor: ${err.message}`);
    }
  }
})


//Recuperar contraseña.

router.post("/recuperar", limiteRecuperacion, async (req, res) => {

  switch (true) {
    case req.body === undefined:
      res.status(400).json({ mensaje: "No se recibió el cuerpo de la solicitud." });
      return;
    case req.body.nombre === undefined:
      res.status(400).json({ mensaje: "El nombre de usuario es obligatorio." });
      return;
    case typeof req.body.nombre !== "string" || req.body.nombre.trim().length < 3 || req.body.nombre.trim().length > 50:
      res.status(400).json({ mensaje: "El nombre de usuario debe ser una cadena de entre 3 y 50 caracteres." });
      return;
    default: break;
  }
  const usuario = req.body.nombre.trim();
  try {
    const respuestaDB = await db.query(
      `SELECT hash_codigo_recuperacion FROM users WHERE nombre = $1`,[usuario]
    );
    if (respuestaDB.rowCount === 0) {
      res.status(404).json({mensaje:"El usuario no existe."});
      return;
    }
    res.status(200).json({ mensaje: "Usuario encontrado.", nombre: usuario});
  } catch (error){
    res.status(500).json({ mensaje: `Error interno del servidor: ${error.message}` });
  }
});
function validarEntradaRecuperacion(body) {
  if (body === undefined) return "No se recibió el cuerpo de la solicitud.";
  if (typeof body.nombre !== "string" || body.nombre.trim().length < 3 || body.nombre.trim().length > 50) {
    return "El nombre de usuario debe ser un texto entre 3 y 50 caracteres.";
  }
  if (typeof body.codigo !== "string" || body.codigo.trim().length !== 67) {
    return "El código de recuperación debe tener 67 caracteres.";
  }
  return null;
}

// Devuelve el user_id si el código es correcto, si no lanza un error con cause.
async function verificarCodigoDeUsuario(nombre, codigo) {
  const resultado = await db.query(
    "SELECT user_id, hash_codigo_recuperacion FROM users WHERE nombre = $1",
    [nombre]
  );
  if (resultado.rowCount === 0) {
    throw new Error("Usuario o código de recuperación incorrectos.", { cause: "INVALID_CODE" });
  }
  const { user_id, hash_codigo_recuperacion } = resultado.rows[0];
  const esValido = await verificarCodigoRecuperacion(codigo, hash_codigo_recuperacion);
  if (!esValido) {
    throw new Error("Usuario o código de recuperación incorrectos.", { cause: "INVALID_CODE" });
  }
  return user_id;
}

router.post("/verificar", limiteRecuperacion, async (req, res) => {
  const error = validarEntradaRecuperacion(req.body);
  if (error !== null) {
    res.status(400).json({ mensaje: error });
    return;
  }
  const nombre = req.body.nombre.trim();
  const codigo = req.body.codigo.trim();
  try {
    await verificarCodigoDeUsuario(nombre, codigo);
    res.status(200).json({ mensaje: "Código verificado. Podés cambiar tu contraseña.", nombre });
  } catch (err) {
    if (err.cause === "INVALID_CODE") {
      res.status(401).json({ mensaje: err.message });
      return;
    }
    res.status(500).json({ mensaje: `Error interno del servidor: ${err.message}` });
  }
});

router.post("/cambiar-contrasena", limiteRecuperacion, async (req, res) => {
  const error = validarEntradaRecuperacion(req.body);
  if (error !== null) {
    res.status(400).json({ mensaje: error });
    return;
  }
  const { nuevaContrasena } = req.body;
  if (typeof nuevaContrasena !== "string" || nuevaContrasena.length < 5 || nuevaContrasena.length > 72) {
    res.status(400).json({ mensaje: "La contraseña tiene que ser un texto entre 5 y 72 caracteres" });
    return;
  }
  const nombre = req.body.nombre.trim();
  const codigo = req.body.codigo.trim();

  let client;
  try {
    client = await db.connect();
    const userId = await verificarCodigoDeUsuario(nombre, codigo);

    const hashContrasena = await hashearContrasena(nuevaContrasena);
    const nuevoCodigo = generarCodigoRecuperacion();
    const hashNuevoCodigo = await hashearContrasena(nuevoCodigo);

    await client.query("BEGIN");
    await client.query(
      "UPDATE users SET pass_hash = $1, hash_codigo_recuperacion = $2 WHERE user_id = $3",
      [hashContrasena, hashNuevoCodigo, userId]
    );
    await client.query("DELETE FROM sesiones WHERE user_id = $1", [userId]);
    await client.query("COMMIT");

    res.status(200).json({ mensaje: "Contraseña actualizada correctamente.", codigo: nuevoCodigo });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.cause === "INVALID_CODE") {
      res.status(401).json({ mensaje: err.message });
      return;
    }
    res.status(500).json({ mensaje: `Error interno del servidor: ${err.message}` });
  } finally {
    client?.release();
  }
});
