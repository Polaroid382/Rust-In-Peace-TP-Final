import crypto from "node:crypto";
import bcrypt from "bcrypt";

const RONDAS_SALT = 12;

export async function hashearContrasena(contrasena) {
  if (typeof contrasena !== "string" || !contrasena) {
    throw new Error("La contraseña debe ser una string no vacía.", {cause: "INVALID_PASS_TYPE"});
  }
  if (contrasena.len < 5) {//este 5 es arbitrario.
    throw new Error("La contraseña debe contener minimo 5 caracteres.",  {cause: "PASS_TOO_SHORT"})
  } else if (contrasena.len > 72) {//este 72 sale de bcrypt es el límite de encriptación.
    throw new Error ("La contraseña debe contener maximo 72 caracteres.", {cause: "PASS_TOO_LONG"})
  }
  return bcrypt.hash(contrasena, RONDAS_SALT);
}

export async function verificarContrasena(contrasena, storedHash) {
  if (typeof contrasena !== "string" || !contrasena || typeof storedHash !== "string" || !storedHash) {
    return false;
  }
  return bcrypt.compare(contrasena, storedHash);
}

export function generarToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
} //para usar con las cookies de sesión.


export function codigosRecuperacion() {
  let i = 0;
  let codigo = "";
  while (i < 4) {
    if (i === 0) {
      codigo = codigo + crypto.randomBytes(8).toString("hex");
      i = i + 1;
    } else {
      codigo = codigo + "-" + crypto.randomBytes(8).toString("hex");
      i = i + 1;
    }
  }
  return codigo;
}
