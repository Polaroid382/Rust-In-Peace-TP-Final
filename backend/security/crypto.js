import crypto from "node:crypto";
import bcrypt from "bcrypt";

const RONDAS_SALT = 12;

export async function hashearContrasena(contrasena) {
  return bcrypt.hash(contrasena, RONDAS_SALT);
}

export async function verificarContrasena(contrasena, hashAlmacenado) {
  if (typeof contrasena !== "string" || !contrasena || typeof hashAlmacenado !== "string" || !hashAlmacenado) {
    return false;
  }
  return bcrypt.compare(contrasena, hashAlmacenado);
}

export async function verificarCodigoRecuperacion(codigo, hashAlmacenado) {
  if (typeof codigo !== "string" || !codigo || typeof hashAlmacenado !== "string" || !hashAlmacenado) {
    return false;
  }
  return bcrypt.compare(codigo, hashAlmacenado);
};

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
