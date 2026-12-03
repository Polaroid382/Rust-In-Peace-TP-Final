import crypto from "node:crypto";
import bcrypt from "bcrypt";

const RONDAS_SALT = 12;

export async function hashearContrasena(contrasena) {
  if (typeof contrasena !== "string" || !contrasena) {
    throw new Error("La contraseña debe ser un texto no vacío.");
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
