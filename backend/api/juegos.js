import express from "express";
import multer from "multer";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "../db/pool.js";
import { exigirSesion } from "./sesion.js";

export const router = express.Router();

// Express 4 no atrapa los errores de funciones async: sin esto, un error de la base
// tira abajo todo el servidor. "manejar" los manda al manejador de errores del final.
const manejar = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// ---------- Subida de imágenes ----------
// Las portadas se guardan como archivos en backend/uploads/ y en la tabla juegos
// solo va el NOMBRE del archivo (columna portada).
export const UPLOADS_DIR = fileURLToPath(
  new URL("../uploads", import.meta.url),
);
await fs.mkdir(UPLOADS_DIR, { recursive: true });

// Portadas de los juegos de la seed: viven en backend/seed-images/ (van en Git) y al arrancar
// se copian a uploads/ si todavia no estan. Nunca pisa archivos que ya existan.
const SEED_IMAGES_DIR = fileURLToPath(
  new URL("../seed-images", import.meta.url),
);
await fs
  .cp(SEED_IMAGES_DIR, UPLOADS_DIR, {
    recursive: true,
    force: false,
    errorOnExist: false,
  })
  .catch((err) => {
    if (err.code !== "ENOENT") throw err; // si la carpeta seed-images no existe, no pasa nada
  });

const EXTENSIONES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    // El nombre lo genera el servidor, nunca el que manda el usuario.
    filename: (req, file, cb) =>
      cb(null, crypto.randomUUID() + EXTENSIONES[file.mimetype]),
  }),
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB
  fileFilter: (req, file, cb) => {
    if (EXTENSIONES[file.mimetype]) cb(null, true);
    else
      cb(
        new Error("Formato de imagen no permitido. Usá JPG, PNG o WEBP.", {
          cause: "FORMATO",
        }),
      );
  },
});

async function borrarArchivo(nombre) {
  if (!nombre) return;
  // basename evita que un nombre raro apunte fuera de uploads/
  await fs.rm(path.join(UPLOADS_DIR, path.basename(nombre)), { force: true });
}

// ---------- Ayudas ----------
// Trae cada juego con el nombre de su editorial y el promedio de sus calificaciones.
const SELECT_JUEGOS = `
  SELECT j.juego_id, j.nombre, j.anio_lanzamiento, j.diseniador, j.min_jugadores, j.max_jugadores,
         j.decripcion, j.puntos_victoria, j.admite_empate, j.portada, j.editorial_id,
         e.nombre AS editorial,
         ROUND(AVG(c.calificacion), 1) AS promedio,
         COUNT(c.calificacion) AS cant_calificaciones
    FROM juegos j
    JOIN editoriales e ON e.editorial_id = j.editorial_id
    LEFT JOIN calficaciones_juegos c ON c.juego_id = j.juego_id
   GROUP BY j.juego_id, e.nombre`;

function aJuego(row) {
  return {
    id: row.juego_id,
    nombre: row.nombre,
    anio: row.anio_lanzamiento,
    diseniador: row.diseniador,
    minJugadores: row.min_jugadores,
    maxJugadores: row.max_jugadores,
    descripcion: row.decripcion,
    puntosVictoria: row.puntos_victoria,
    admiteEmpate: row.admite_empate === true,
    portada: row.portada, // nombre del archivo; el frontend arma la URL con BASE_URL
    editorialId: row.editorial_id,
    editorial: row.editorial,
    promedio: row.promedio === null ? null : Number(row.promedio),
    cantCalificaciones: Number(row.cant_calificaciones),
  };
}

function enteroOpcional(valor) {
  if (valor === undefined || String(valor).trim() === "") return null;
  const n = Number(valor);
  return Number.isInteger(n) ? n : NaN;
}

// Valida lo que manda el formulario. Nunca confiar solo en la validación del navegador.
function leerJuego(body = {}) {
  const nombre = String(body.nombre ?? "").trim();
  const editorialId = Number(body.editorial_id);
  const min = Number(body.min_jugadores);
  const max = Number(body.max_jugadores);
  const anio = enteroOpcional(body.anio_lanzamiento);
  const puntos = enteroOpcional(body.puntos_victoria);
  const diseniador = String(body.diseniador ?? "").trim();
  const descripcion = String(body.descripcion ?? "").trim();
  const admiteEmpate =
    body.admite_empate === "on" || body.admite_empate === "true";

  if (!nombre || nombre.length > 50)
    return { error: "El nombre es obligatorio (máximo 50 caracteres)." };
  if (!Number.isInteger(editorialId) || editorialId < 1)
    return { error: "Elegí una editorial." };
  if (!Number.isInteger(min) || min < 1)
    return { error: "El mínimo de jugadores debe ser un entero desde 1." };
  if (!Number.isInteger(max) || max < min)
    return {
      error: "El máximo de jugadores no puede ser menor que el mínimo.",
    };
  if (Number.isNaN(anio) || (anio !== null && (anio < 1000 || anio > 2100)))
    return { error: "El año de lanzamiento no es válido." };
  if (Number.isNaN(puntos) || (puntos !== null && puntos < 0))
    return { error: "Los puntos de victoria deben ser un entero desde 0." };
  if (diseniador.length > 50)
    return { error: "El diseñador admite hasta 50 caracteres." };
  if (descripcion.length > 2000)
    return { error: "La descripción admite hasta 2000 caracteres." };

  return {
    valores: {
      nombre,
      editorialId,
      anio,
      min,
      max,
      puntos,
      admiteEmpate,
      diseniador: diseniador || null,
      descripcion: descripcion || null,
    },
  };
}

// ---------- Rutas ----------
// READ (público): todos los juegos
router.get(
  "/",
  manejar(async (req, res) => {
    const resultado = await db.query(
      `${SELECT_JUEGOS} ORDER BY j.juego_id DESC`,
    );
    res.json(resultado.rows.map(aJuego));
  }),
);

// READ (público): editoriales, para el desplegable del formulario
router.get(
  "/editoriales",
  manejar(async (req, res) => {
    const resultado = await db.query(
      "SELECT editorial_id, nombre FROM editoriales ORDER BY nombre",
    );
    res.json(
      resultado.rows.map((r) => ({ id: r.editorial_id, nombre: r.nombre })),
    );
  }),
);

// CREATE: exigirSesion va ANTES de upload, así nadie sin sesión puede subir archivos
router.post(
  "/",
  exigirSesion,
  upload.single("portada"),
  manejar(async (req, res) => {
    const { error, valores: v } = leerJuego(req.body);
    if (error) {
      await borrarArchivo(req.file?.filename);
      res.status(400).json({ error });
      return;
    }
    try {
      // $1, $2... son parámetros: así lo que escribe el usuario nunca se ejecuta como SQL.
      const resultado = await db.query(
        `INSERT INTO juegos (nombre, anio_lanzamiento, editorial_id, diseniador, min_jugadores,
                           max_jugadores, decripcion, puntos_victoria, admite_empate, portada)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING juego_id`,
        [
          v.nombre,
          v.anio,
          v.editorialId,
          v.diseniador,
          v.min,
          v.max,
          v.descripcion,
          v.puntos,
          v.admiteEmpate,
          req.file?.filename ?? null,
        ],
      );
      res.status(201).json({ id: resultado.rows[0].juego_id });
    } catch (err) {
      if (err.code === "23503") {
        // la editorial no existe
        await borrarArchivo(req.file?.filename);
        res.status(400).json({ error: "La editorial elegida no existe." });
        return;
      }
      throw err;
    }
  }),
);

// UPDATE: si llega una portada nueva, reemplaza a la anterior
router.put(
  "/:id",
  exigirSesion,
  upload.single("portada"),
  manejar(async (req, res) => {
    const id = Number(req.params.id);
    const { error, valores: v } = leerJuego(req.body);
    if (!Number.isInteger(id) || error) {
      await borrarArchivo(req.file?.filename);
      res.status(400).json({ error: error ?? "Id inválido." });
      return;
    }

    const previo = await db.query(
      "SELECT portada FROM juegos WHERE juego_id = $1",
      [id],
    );
    if (previo.rowCount === 0) {
      await borrarArchivo(req.file?.filename);
      res.status(404).json({ error: "Juego no encontrado." });
      return;
    }
    const portadaVieja = previo.rows[0].portada;

    try {
      await db.query(
        `UPDATE juegos
          SET nombre = $1, anio_lanzamiento = $2, editorial_id = $3, diseniador = $4,
              min_jugadores = $5, max_jugadores = $6, decripcion = $7, puntos_victoria = $8,
              admite_empate = $9, portada = $10
        WHERE juego_id = $11`,
        [
          v.nombre,
          v.anio,
          v.editorialId,
          v.diseniador,
          v.min,
          v.max,
          v.descripcion,
          v.puntos,
          v.admiteEmpate,
          req.file?.filename ?? portadaVieja,
          id,
        ],
      );
    } catch (err) {
      if (err.code === "23503") {
        await borrarArchivo(req.file?.filename);
        res.status(400).json({ error: "La editorial elegida no existe." });
        return;
      }
      throw err;
    }
    if (req.file) await borrarArchivo(portadaVieja); // recién ahora, con la base ya actualizada
    res.json({ id });
  }),
);

// DELETE: borra la fila y su archivo de portada
router.delete(
  "/:id",
  exigirSesion,
  manejar(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "Id inválido." });
      return;
    }
    try {
      const resultado = await db.query(
        "DELETE FROM juegos WHERE juego_id = $1 RETURNING portada",
        [id],
      );
      if (resultado.rowCount === 0) {
        res.status(404).json({ error: "Juego no encontrado." });
        return;
      }
      await borrarArchivo(resultado.rows[0].portada);
      res.status(204).end();
    } catch (err) {
      // Hay partidas, calificaciones o colecciones que usan este juego
      if (err.code === "23503") {
        res.status(409).json({
          error:
            "No se puede eliminar: el juego tiene partidas, reseñas o colecciones asociadas.",
        });
        return;
      }
      throw err;
    }
  }),
);

// Errores de este router. Si algo falla después de subir la imagen, no dejamos el archivo huérfano.
router.use(async (err, req, res, next) => {
  await borrarArchivo(req.file?.filename);
  if (err instanceof multer.MulterError) {
    const mensaje =
      err.code === "LIMIT_FILE_SIZE"
        ? "La imagen supera los 3 MB."
        : err.message;
    res.status(400).json({ error: mensaje });
    return;
  }
  if (err.cause === "FORMATO") {
    res.status(400).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor." });
});
