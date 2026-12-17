// Ayudas de validación compartidas por las rutas.

// Máximo de una columna INTEGER de PostgreSQL: más grande que esto la base tira error.
export const ENTERO_MAX = 2_147_483_647;

// Id positivo de la URL (/:id). Devuelve null si no es válido.
export function leerId(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id >= 1 && id <= ENTERO_MAX ? id : null;
}

// Entero opcional de un formulario: null si vino vacío, NaN si no es entero.
export function enteroOpcional(valor) {
  if (valor === undefined || valor === null || String(valor).trim() === "") return null;
  const n = Number(valor);
  return Number.isInteger(n) ? n : NaN;
}

// Texto opcional: { valor } (null si vino vacío) o { error }.
export function leerTextoOpcional(valor, etiqueta, maximo) {
  if (valor === undefined || valor === null) return { valor: null };
  if (typeof valor !== "string") return { error: `${etiqueta} debe ser texto.` };

  const texto = valor.trim();
  if (!texto) return { valor: null };
  if (texto.length > maximo) return { error: `${etiqueta} admite hasta ${maximo} caracteres.` };
  return { valor: texto };
}

// Nombre de usuario: texto de 3 a 50 caracteres. Devuelve el mensaje de error o null.
export function validarNombreUsuario(nombre) {
  if (typeof nombre !== "string" || nombre.trim().length < 3 || nombre.trim().length > 50) {
    return "El nombre tiene que ser un texto entre 3 y 50 caracteres.";
  }
  return null;
}

// Contraseña: texto de 5 a 72 caracteres (72 es el límite de bcrypt).
export function validarContrasena(contrasena) {
  if (typeof contrasena !== "string" || contrasena.length < 5 || contrasena.length > 72) {
    return "La contraseña tiene que ser un texto entre 5 y 72 caracteres";
  }
  return null;
}
