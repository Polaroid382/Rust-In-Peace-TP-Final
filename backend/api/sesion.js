import { db } from "../db/pool.js";

// Misma validación que ya tenés en endpoints.js (validarCookie), pero exportada
// y en formato middleware, para proteger cualquier ruta con una sola línea.
export async function validarCookie(cookies) {
  const token = cookies?.tokenSesion;
  if (token === undefined) {
    throw new Error("No se recibió la cookie de sesión.", { cause: "NO_COOKIE" });
  }

  const resultado = await db.query(
    `SELECT s.user_id, s.expira_en, u.nombre
     FROM sesiones s
     JOIN users u ON s.user_id = u.user_id
     WHERE s.token = $1`,
    [token]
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

// Uso:  router.post("/", exigirSesion, ...)
// Si hay sesión válida, deja el usuario en req.usuario y sigue; si no, responde 401.
export async function exigirSesion(req, res, next) {
  // req.cookies existe porque app.js usa cookieParser()
  try {
    req.usuario = await validarCookie(req.cookies);
    next();
  } catch (err) {
    switch (err.cause) {
      case "NO_COOKIE":
      case "INVALID_COOKIE":
      case "EXPIRED_COOKIE":
        res.status(401).json({ error: "Tenés que iniciar sesión para hacer esto." });
        return;
      default:
        res.status(500).json({ error: `Error interno del servidor: ${err.message}` });
    }
  }
}