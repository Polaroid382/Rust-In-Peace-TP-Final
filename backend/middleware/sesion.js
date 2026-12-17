import { db } from "../db/pool.js";

// Opciones de la cookie "tokenSesion". Para borrarla hay que usar las mismas con las que se creó.
export const OPCIONES_COOKIE = { path: "/", httpOnly: true, sameSite: "lax" };

// Busca la sesión de la cookie en la base. Devuelve { user_id, nombre, expira_en } o lanza
// un error con cause NO_COOKIE, INVALID_COOKIE o EXPIRED_COOKIE.
export async function validarCookie(cookies) {
  const token = cookies?.tokenSesion;
  if (!token) {
    throw new Error("No se recibió la cookie de sesión.", { cause: "NO_COOKIE" });
  }

  const resultado = await db.query(
    `SELECT s.user_id, s.expira_en, u.nombre
       FROM sesiones s
       JOIN users u ON s.user_id = u.user_id
      WHERE s.token = $1`,
    [token],
  );

  if (resultado.rowCount === 0) {
    throw new Error("La cookie de sesión no es válida.", { cause: "INVALID_COOKIE" });
  }

  const sesion = resultado.rows[0];
  if (Date.now() > new Date(sesion.expira_en).getTime()) {
    await db.query("DELETE FROM sesiones WHERE token = $1", [token]);
    throw new Error("La cookie de sesión ha expirado.", { cause: "EXPIRED_COOKIE" });
  }

  return sesion;
}

// Middleware para proteger rutas:  router.post("/", exigirSesion, ...)
// Si hay sesión válida, deja el usuario en req.usuario y sigue; si no, responde 401.
// Otros errores (p. ej. la base caída) siguen al manejador global de app.js.
export async function exigirSesion(req, res, next) {
  try {
    req.usuario = await validarCookie(req.cookies);
  } catch (err) {
    if (["NO_COOKIE", "INVALID_COOKIE", "EXPIRED_COOKIE"].includes(err.cause)) {
      res.status(401).json({ error: "Tenés que iniciar sesión para hacer esto." });
      return;
    }
    throw err;
  }
  next();
}

// Para rutas públicas que cambian algo si hay sesión (por ejemplo, marcar "lo mío").
// Deja el usuario en req.usuario, o null si no hay una sesión válida. Nunca responde 401.
export async function leerSesionOpcional(req, res, next) {
  try {
    req.usuario = await validarCookie(req.cookies);
  } catch (err) {
    if (!["NO_COOKIE", "INVALID_COOKIE", "EXPIRED_COOKIE"].includes(err.cause)) throw err;
    req.usuario = null;
  }
  next();
}
