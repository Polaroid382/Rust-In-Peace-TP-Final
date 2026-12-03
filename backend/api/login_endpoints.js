import express from "express";
import { db } from "../db/pool.js";
import { verificarUsuario, crearSesion, DURACION_SESION_MS } from "./login.js";

export const router = express.Router();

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
    const sesion = await crearSesion(usuario.id)
    res.cookie("tokenSesion", sesion.token, { httpOnly: true, sameSite: "lax", maxAge: DURACION_SESION_MS, path: "/" })
    res.status(200).send("sesión iniciada correctamente")
  } catch (err) {
    switch (err.cause) {
      case "USER_NOT_FOUND": res.status(404).send(err.message); return;
      case "INVALID_CREDENTIALS": res.status(401).send(err.message); return;
      default: res.status(500).send(`error interno del servidor: ${err.message}`); return;
    }
  }

})
