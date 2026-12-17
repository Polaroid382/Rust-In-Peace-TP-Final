import express from "express";
import { db } from "../db/pool.js";
import { exigirSesion } from "../middleware/sesion.js";
import { subirPortada, borrarPortada, esErrorDeSubida } from "../middleware/portadas.js";
import { leerId, enteroOpcional, ENTERO_MAX } from "../utils/validaciones.js";

// Express 5 manda solo los errores de los handlers async al manejador de errores,
// así que no hace falta envolverlos en try/catch salvo para casos puntuales.
export const juegosRouter = express.Router();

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
  const admiteEmpate = body.admite_empate === "on" || body.admite_empate === "true";

  if (!nombre || nombre.length > 50)
    return { error: "El nombre es obligatorio (máximo 50 caracteres)." };
  if (!Number.isInteger(editorialId) || editorialId < 1 || editorialId > ENTERO_MAX)
    return { error: "Elegí una editorial." };
  if (!Number.isInteger(min) || min < 1 || min > 100)
    return { error: "El mínimo de jugadores debe ser un entero entre 1 y 100." };
  if (!Number.isInteger(max) || max < min || max > 100)
    return { error: "El máximo de jugadores debe estar entre el mínimo y 100." };
  if (Number.isNaN(anio) || (anio !== null && (anio < 1000 || anio > new Date().getFullYear() + 1)))
    return { error: "El año de lanzamiento no es válido." };
  if (Number.isNaN(puntos) || (puntos !== null && (puntos < 0 || puntos > ENTERO_MAX)))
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

// READ (público): todos los juegos
juegosRouter.get("/", async (req, res) => {
  const resultado = await db.query(`${SELECT_JUEGOS} ORDER BY j.juego_id DESC`);
  res.json(resultado.rows.map(aJuego));
});

// READ (público): editoriales, para el desplegable del formulario
juegosRouter.get("/editoriales", async (req, res) => {
  const resultado = await db.query("SELECT editorial_id, nombre FROM editoriales ORDER BY nombre");
  res.json(resultado.rows.map((r) => ({ id: r.editorial_id, nombre: r.nombre })));
});

// CREATE: exigirSesion va ANTES de subirPortada, así nadie sin sesión puede subir archivos
juegosRouter.post("/", exigirSesion, subirPortada, async (req, res) => {
  const { error, valores: v } = leerJuego(req.body);
  if (error) {
    await borrarPortada(req.file?.filename);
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
        v.nombre, v.anio, v.editorialId, v.diseniador, v.min,
        v.max, v.descripcion, v.puntos, v.admiteEmpate, req.file?.filename ?? null,
      ],
    );
    res.status(201).json({ id: resultado.rows[0].juego_id });
  } catch (err) {
    if (err.code === "23503") {
      // la editorial no existe
      await borrarPortada(req.file?.filename);
      res.status(400).json({ error: "La editorial elegida no existe." });
      return;
    }
    throw err;
  }
});

// UPDATE: si llega una portada nueva, reemplaza a la anterior
juegosRouter.put("/:id", exigirSesion, subirPortada, async (req, res) => {
  const id = leerId(req.params.id);
  const { error, valores: v } = leerJuego(req.body);
  if (id === null || error) {
    await borrarPortada(req.file?.filename);
    res.status(400).json({ error: error ?? "Id inválido." });
    return;
  }

  // La portada vieja se lee y se reemplaza en una sola consulta (sin carrera entre dos PUT).
  let resultado;
  try {
    resultado = await db.query(
      `UPDATE juegos j
          SET nombre = $1, anio_lanzamiento = $2, editorial_id = $3, diseniador = $4,
              min_jugadores = $5, max_jugadores = $6, decripcion = $7, puntos_victoria = $8,
              admite_empate = $9, portada = COALESCE($10, j.portada)
         FROM (SELECT portada FROM juegos WHERE juego_id = $11 FOR UPDATE) AS previo
        WHERE j.juego_id = $11
        RETURNING previo.portada AS portada_vieja`,
      [
        v.nombre, v.anio, v.editorialId, v.diseniador, v.min,
        v.max, v.descripcion, v.puntos, v.admiteEmpate, req.file?.filename ?? null, id,
      ],
    );
  } catch (err) {
    if (err.code === "23503") {
      await borrarPortada(req.file?.filename);
      res.status(400).json({ error: "La editorial elegida no existe." });
      return;
    }
    throw err;
  }
  if (resultado.rowCount === 0) {
    await borrarPortada(req.file?.filename);
    res.status(404).json({ error: "Juego no encontrado." });
    return;
  }
  // Recién ahora, con la base ya actualizada, se borra la portada reemplazada.
  if (req.file) await borrarPortada(resultado.rows[0].portada_vieja);
  res.json({ id });
});

// DELETE: borra la fila y su archivo de portada
juegosRouter.delete("/:id", exigirSesion, async (req, res) => {
  const id = leerId(req.params.id);
  if (id === null) {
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
    await borrarPortada(resultado.rows[0].portada);
    res.status(204).end();
  } catch (err) {
    // Hay partidas, calificaciones o colecciones que usan este juego
    if (err.code === "23503") {
      res.status(409).json({
        error: "No se puede eliminar: el juego tiene partidas, reseñas o colecciones asociadas.",
      });
      return;
    }
    throw err;
  }
});

// Errores de este router: si algo falla después de subir la imagen, no dejamos el archivo
// huérfano. Los errores de subida son 400; el resto sigue al manejador global de app.js.
juegosRouter.use(async (err, req, res, next) => {
  await borrarPortada(req.file?.filename).catch(() => {});
  const mensaje = esErrorDeSubida(err);
  if (mensaje) {
    res.status(400).json({ error: mensaje });
    return;
  }
  next(err);
});
