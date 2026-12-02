import bcrypt from "bcryptjs";
import { db } from "./db/pool.js";
import crypto from "node:crypto";

const rondasSalt = 12;

const DURACION_SESION_MS = 1000 * 60 * 60 * 24 * 7; //7 días

export async function verificarUsuario(user, pass) {
  const cleanUser = typeof username === "string" ? username.trim() : "";
  if (!cleanUser || typeof password !== "string" || !password) return null;

  const result = await db.query(
      "SELECT user_id, nombre, pass FROM users WHERE nombre = $1",
      [cleanUser]
  );

  if(result.rowCount === 0) {
    return null;
  }
  const user = result.rows[0];
  const esValido = await bcrypt.compare(pass, user.pass);

  if (!esValido) return null;

  return { id: user.user_id, nombre: user.nombre };
}

async function crearSesion(user_id) {

  const token = crypto.randomBytes(32).toString("hex"); //genero una string de 32bytes en hexadecimal como token

  const expiresAt = new Date(Date.now() + DURACION_SESION_MS); //genero una fecha de expiración para la sesión.

  await db.query(
    `INSERT INTO sesiones (token, user_id, expira_en)
     VALUES ($1, $2, $3)`,
    [token, user_id, expiresAt]
  );

  return { token, expiresAt };
}

export async function login(req, res) {
  try {
    const { username, password } = req.body ?? {};
    const user = await verificarUsuario(username, password);

    if (!user) {
      return res.status(401).json({
        ok: false,
        error: "Usuario o contraseña incorrectos.",
      });
    }

    const { token, expiresAt } = await crearSesion(user.user_id);

    res.cookie("sid", token, {
      httpOnly: true,
      sameSite: "lax",
      expires: expiresAt,
      path: "/"
    });

    return res.status(200).json({
      ok: true,
      user,
    });
  } catch (err) {
    console.error("Error en login:", err);
    return res.status(500).json({
      ok: false,
      error: "Error interno del servidor.",
    });
  }
}
