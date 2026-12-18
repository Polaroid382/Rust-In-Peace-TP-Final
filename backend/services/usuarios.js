// Lógica de usuarios y sesiones: todo lo que habla con la base para autenticar.
// Las rutas (routes/auth.js) solo validan la entrada y traducen errores a códigos HTTP.
import { db } from "../db/pool.js";
import {
  generarToken,
  hashearContrasena,
  verificarContrasena,
  generarCodigoRecuperacion,
  verificarCodigoRecuperacion,
} from "../security/crypto.js";

export const DURACION_RECORDARME_MS = 1000 * 60 * 60 * 24 * 7; // 7 días
const DURACION_CORTA_MS = 1000 * 60 * 60 * 12; // 12 horas

// Devuelve { id, nombre } o lanza un error con cause "INVALID_CREDENTIALS".
// Mismo error si el usuario no existe o si la contraseña está mal: así no se puede
// averiguar qué usuarios existen probando el login.
export async function verificarUsuario(nombre, contrasena) {
  const resultado = await db.query(
    "SELECT user_id, nombre, pass_hash FROM users WHERE nombre = $1",
    [nombre],
  );
  const usuario = resultado.rows[0];
  const esValido = usuario && (await verificarContrasena(contrasena, usuario.pass_hash));
  if (!esValido) {
    throw new Error("Usuario o contraseña incorrectos.", { cause: "INVALID_CREDENTIALS" });
  }
  return { id: usuario.user_id, nombre: usuario.nombre };
}

export async function crearSesion(userId, recordarme) {
  const token = generarToken();
  const duracion = recordarme ? DURACION_RECORDARME_MS : DURACION_CORTA_MS;
  await db.query(
    "INSERT INTO sesiones (token, user_id, expira_en) VALUES ($1, $2, $3)",
    [token, userId, new Date(Date.now() + duracion)],
  );
  return { token };
}

export async function cerrarSesion(token) {
  await db.query("DELETE FROM sesiones WHERE token = $1", [token]);
}

// Crea el usuario y devuelve { nombre, codigo } con el código de recuperación en claro
// (se muestra una sola vez). Si el nombre ya existe, la base tira el error 23505.
export async function registrarUsuario(nombre, contrasena) {
  const codigo = generarCodigoRecuperacion();
  const [hashContrasena, hashRecuperacion] = await Promise.all([
    hashearContrasena(contrasena),
    hashearContrasena(codigo),
  ]);
  const resultado = await db.query(
    `INSERT INTO users (nombre, pass_hash, hash_codigo_recuperacion)
     VALUES ($1, $2, $3)
     RETURNING nombre`,
    [nombre, hashContrasena, hashRecuperacion],
  );
  return { nombre: resultado.rows[0].nombre, codigo };
}

export async function existeUsuario(nombre) {
  const resultado = await db.query("SELECT 1 FROM users WHERE nombre = $1", [nombre]);
  return resultado.rowCount > 0;
}

// Devuelve { userId, hashCodigo } si el código es correcto; si no, lanza un error con
// cause "INVALID_CODE".
export async function verificarCodigoDeUsuario(nombre, codigo) {
  const resultado = await db.query(
    "SELECT user_id, hash_codigo_recuperacion FROM users WHERE nombre = $1",
    [nombre],
  );
  const usuario = resultado.rows[0];
  const esValido =
    usuario && (await verificarCodigoRecuperacion(codigo, usuario.hash_codigo_recuperacion));
  if (!esValido) {
    throw new Error("Usuario o código de recuperación incorrectos.", { cause: "INVALID_CODE" });
  }
  return { userId: usuario.user_id, hashCodigo: usuario.hash_codigo_recuperacion };
}

// Cambia la contraseña, invalida el código usado (genera uno nuevo) y cierra todas las
// sesiones del usuario. Devuelve el código nuevo en claro.
export async function cambiarContrasena(nombre, codigo, nuevaContrasena) {
  const { userId, hashCodigo } = await verificarCodigoDeUsuario(nombre, codigo);

  const nuevoCodigo = generarCodigoRecuperacion();
  const [hashContrasena, hashNuevoCodigo] = await Promise.all([
    hashearContrasena(nuevaContrasena),
    hashearContrasena(nuevoCodigo),
  ]);

  // La conexión se pide recién acá, para no tenerla ocupada mientras corre bcrypt.
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // El WHERE con el hash viejo hace que el código sirva una sola vez: si otro pedido
    // lo usó mientras tanto, no se actualiza nada.
    const actualizado = await client.query(
      `UPDATE users SET pass_hash = $1, hash_codigo_recuperacion = $2
        WHERE user_id = $3 AND hash_codigo_recuperacion = $4`,
      [hashContrasena, hashNuevoCodigo, userId, hashCodigo],
    );
    if (actualizado.rowCount === 0) {
      throw new Error("Usuario o código de recuperación incorrectos.", { cause: "INVALID_CODE" });
    }
    await client.query("DELETE FROM sesiones WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return nuevoCodigo;
}
