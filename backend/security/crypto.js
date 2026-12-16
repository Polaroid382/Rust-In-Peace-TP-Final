import crypto from "node:crypto";
import bcrypt from "bcrypt";

const RONDAS_SALT = 12;

export async function hashearContrasena(contrasena) {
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


export function generarCodigoRecuperacion() {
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
