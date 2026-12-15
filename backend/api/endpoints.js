import express from "express";
import { db } from "../db/pool.js";
import { verificarUsuario, crearSesion, DURACION_RECORDARME_MS } from "./login.js";


export const router = express.Router();

export async function validarCookie(cookie) {
  const token = cookie.tokenSesion;
  console.log(cookie)
  if (token === undefined) {
    throw new Error("No se recibió la cookie de sesión.");
    //Si no hay cookie de sesión hay que manejarlo acá
  }
  const fecha = Date.now();//si la cookie existe en la db con esto valido q no haya expirado.
  const resultado = await db.query(
    "SELECT user_id, expira_en FROM sesiones WHERE token = $1",
    [token]
    //me traigo la cookie de la db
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
};

export async function registrarUsuario(nombre, contrasena) {
  try {
    const hash = hashearContrasena(contrasena);
    await db.query(
      `INSERT INTO users (nombre, pass_hash)
        VALUES ($1,$2)`, [nombre, hash]
  )
  } catch (err) {
    switch (err.cause) {
      case "PASS_TOO_LONG": return err.message;
      case "PASS_TOO_SHORT": return err.message;
      case "INVALID_PASS_TYPE": return err.message;
      default : return err.message
    }
  };
 }

function validarEntradaLogin(body) {
  if (body === undefined) {
    return "Faltó el body";
 }
  switch (true) {
    case body.nombre === undefined || body.contrasena === undefined:
      return "nombre y contraseña son obligatorios";
    case typeof body.nombre !== "string" || body.nombre.trim().length < 3 || body.nombre.trim().length > 50:
      return "nombre tiene que ser una string de entre 3 y 50 caracteres.";
    case typeof body.contrasena !== "string" || body.contrasena.length < 5 || body.contrasena.length > 72:
      return "La contraseña tiene que ser una string entre 5 y 72 caracteres";
    case true: return null;
  }
}

router.post("/", async (req, res) => {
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
