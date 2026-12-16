import { db } from "../db/pool.js";
import { generarToken, verificarContrasena, codigosRecuperacion } from "../security/crypto.js";

export const DURACION_RECORDARME_MS = 1000 * 60 * 60 * 24 * 7; // 7 días
const DURACION_CORTA_MS = 1000 * 60 * 60 * 12; // 12 horas

export async function verificarUsuario(nombre, contrasena) {

  const resultado = await db.query(
    "SELECT user_id, nombre, pass_hash FROM users WHERE nombre = $1",
    [nombre]
  );

  if (resultado.rowCount === 0) {
    throw new Error("Usuario o contraseña incorrectos.", { cause : "USER_NOT_FOUND" });
  }

  const usuario = resultado.rows[0];
  const esValido = await verificarContrasena(contrasena, usuario.pass_hash);

  if (!esValido) throw new Error("Usuario o contraseña incorrectos.", { cause: "INVALID_CREDENTIALS" });

  return { id: usuario.user_id, nombre: usuario.nombre };
}

export async function crearSesion(userId, recordarme) {
  const token = generarToken();
  const fechaExpiracion = () => {
    if (recordarme) {
      return new Date(Date.now() + DURACION_RECORDARME_MS);
    } else {
      return new Date(Date.now() + DURACION_CORTA_MS);
    }
  }
  await db.query(
    `INSERT INTO sesiones (token, user_id, expira_en)
     VALUES ($1, $2, $3)`,
    [token, userId, fechaExpiracion()]
  );
  return { token };
}
