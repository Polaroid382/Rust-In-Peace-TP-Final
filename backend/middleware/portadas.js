import multer from "multer";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Las portadas se guardan como archivos en backend/uploads/ y en la tabla juegos
// solo va el NOMBRE del archivo (columna portada). uploads/ no va en Git.
export const UPLOADS_DIR = fileURLToPath(new URL("../uploads", import.meta.url));

// Portadas de los juegos de la seed: viven en backend/seed-images/ (van en Git).
const SEED_IMAGES_DIR = fileURLToPath(new URL("../seed-images", import.meta.url));

// Se llama una vez al arrancar (desde app.js): crea uploads/ y copia las portadas
// de la seed que falten. Nunca pisa archivos que ya existan.
export async function prepararPortadas() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs
    .cp(SEED_IMAGES_DIR, UPLOADS_DIR, { recursive: true, force: false, errorOnExist: false })
    .catch((err) => {
      if (err.code !== "ENOENT") throw err; // si no existe seed-images, no pasa nada
    });
}

const EXTENSIONES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Middleware de multer para un único archivo en el campo "portada".
export const subirPortada = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    // El nombre lo genera el servidor, nunca el que manda el usuario.
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXTENSIONES[file.mimetype]),
  }),
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB
  fileFilter: (req, file, cb) => {
    if (EXTENSIONES[file.mimetype]) cb(null, true);
    else cb(new Error("Formato de imagen no permitido. Usá JPG, PNG o WEBP.", { cause: "FORMATO" }));
  },
}).single("portada");

export async function borrarPortada(nombre) {
  if (!nombre) return;
  // basename evita que un nombre raro apunte fuera de uploads/
  await fs.rm(path.join(UPLOADS_DIR, path.basename(nombre)), { force: true });
}

// Traduce los errores de subida a un 400; cualquier otro error sigue de largo.
export function esErrorDeSubida(err) {
  if (err instanceof multer.MulterError) {
    return err.code === "LIMIT_FILE_SIZE" ? "La imagen supera los 3 MB." : err.message;
  }
  if (err?.cause === "FORMATO") return err.message;
  return null;
}
