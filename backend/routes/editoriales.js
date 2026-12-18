import express from "express";
import { db } from "../db/pool.js";
import { exigirSesion } from "../middleware/sesion.js";
import { leerId, leerTextoOpcional } from "../utils/validaciones.js";

export const editorialesRouter = express.Router();

// Cada editorial con la cantidad de juegos que la usan (sirve para saber si se puede borrar).
const SELECT_EDITORIALES = `
  SELECT e.editorial_id, e.nombre, e.nacionalidad, e.anio_fundacion, e.sitio_web, e.correo,
         COUNT(j.juego_id) AS cant_juegos
    FROM editoriales e
    LEFT JOIN juegos j ON j.editorial_id = e.editorial_id`;

function aEditorial(row) {
  return {
    id: row.editorial_id,
    nombre: row.nombre,
    nacionalidad: row.nacionalidad,
    anioFundacion: row.anio_fundacion,
    sitioWeb: row.sitio_web,
    correo: row.correo,
    cantJuegos: Number(row.cant_juegos),
  };
}

async function buscarEditorial(id) {
  const resultado = await db.query(
    `${SELECT_EDITORIALES} WHERE e.editorial_id = $1 GROUP BY e.editorial_id`,
    [id],
  );
  return resultado.rows[0] ? aEditorial(resultado.rows[0]) : null;
}

// El UNIQUE de la base distingue mayúsculas ("Devir" y "devir" serían distintas),
// así que se compara acá sin distinguirlas. exceptoId deja afuera a la que se edita.
async function nombreEnUso(nombre, exceptoId = null) {
  const resultado = await db.query(
    `SELECT 1 FROM editoriales
      WHERE LOWER(nombre) = LOWER($1) AND editorial_id IS DISTINCT FROM $2::int`,
    [nombre, exceptoId],
  );
  return resultado.rowCount > 0;
}

function leerEditorial(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Los datos de la editorial no son válidos." };
  }

  const nombre = typeof body.nombre === "string" ? body.nombre.trim() : "";
  if (!nombre || nombre.length > 50) {
    return { error: "El nombre es obligatorio (máximo 50 caracteres)." };
  }

  const nacionalidad = leerTextoOpcional(body.nacionalidad, "La nacionalidad", 45);
  if (nacionalidad.error) return nacionalidad;

  const sitioWeb = leerTextoOpcional(body.sitio_web, "El sitio web", 255);
  if (sitioWeb.error) return sitioWeb;
  if (sitioWeb.valor) {
    try {
      const url = new URL(sitioWeb.valor);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch {
      return { error: "Ingresá una URL válida que empiece con http:// o https://." };
    }
  }

  const correo = leerTextoOpcional(body.correo, "El correo", 60);
  if (correo.error) return correo;
  if (correo.valor && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.valor)) {
    return { error: "Ingresá un correo electrónico válido." };
  }

  let anioFundacion = null;
  const anioIngresado = body.anio_fundacion;
  if (anioIngresado !== undefined && anioIngresado !== null) {
    if (typeof anioIngresado !== "string" && typeof anioIngresado !== "number") {
      return { error: "El año de fundación debe ser un número entero válido." };
    }
    const textoAnio = String(anioIngresado).trim();
    if (textoAnio) {
      anioFundacion = Number(textoAnio);
      if (
        !Number.isInteger(anioFundacion) ||
        anioFundacion < 1000 ||
        anioFundacion > new Date().getFullYear()
      ) {
        return { error: "El año de fundación debe ser un año válido (ni futuro, ni menor a mil)." };
      }
    }
  }

  // En el orden de las columnas del INSERT y el UPDATE: valores[0] es el nombre.
  return {
    valores: [nombre, nacionalidad.valor, anioFundacion, sitioWeb.valor, correo.valor],
  };
}

const NOMBRE_REPETIDO = "Ya existe una editorial con ese nombre.";

// READ (público): todas las editoriales. También lo usa el desplegable del formulario de juegos.
editorialesRouter.get("/", async (req, res) => {
  const resultado = await db.query(`${SELECT_EDITORIALES} GROUP BY e.editorial_id ORDER BY e.nombre`);
  res.json(resultado.rows.map(aEditorial));
});

// READ (público): una editorial
editorialesRouter.get("/:id", async (req, res) => {
  const id = leerId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Id de editorial inválido." });
    return;
  }
  const editorial = await buscarEditorial(id);
  if (!editorial) {
    res.status(404).json({ error: "Editorial no encontrada." });
    return;
  }
  res.json(editorial);
});

// CREATE
editorialesRouter.post("/", exigirSesion, async (req, res) => {
  const { error, valores } = leerEditorial(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  if (await nombreEnUso(valores[0])) {
    res.status(409).json({ error: NOMBRE_REPETIDO });
    return;
  }
  try {
    const resultado = await db.query(
      `INSERT INTO editoriales (nombre, nacionalidad, anio_fundacion, sitio_web, correo)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING editorial_id`,
      valores,
    );
    res.status(201).json(await buscarEditorial(resultado.rows[0].editorial_id));
  } catch (err) {
    // Dos altas simultáneas con el mismo nombre: la segunda choca con el UNIQUE.
    if (err.code !== "23505") throw err;
    res.status(409).json({ error: NOMBRE_REPETIDO });
  }
});

// UPDATE
editorialesRouter.put("/:id", exigirSesion, async (req, res) => {
  const id = leerId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Id de editorial inválido." });
    return;
  }
  const { error, valores } = leerEditorial(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  if (await nombreEnUso(valores[0], id)) {
    res.status(409).json({ error: NOMBRE_REPETIDO });
    return;
  }
  try {
    const resultado = await db.query(
      `UPDATE editoriales
          SET nombre = $1, nacionalidad = $2, anio_fundacion = $3, sitio_web = $4, correo = $5
        WHERE editorial_id = $6`,
      [...valores, id],
    );
    if (resultado.rowCount === 0) {
      res.status(404).json({ error: "Editorial no encontrada." });
      return;
    }
    res.json(await buscarEditorial(id));
  } catch (err) {
    if (err.code !== "23505") throw err;
    res.status(409).json({ error: NOMBRE_REPETIDO });
  }
});

// DELETE: solo si ningún juego la usa (la clave foránea de juegos lo impide).
editorialesRouter.delete("/:id", exigirSesion, async (req, res) => {
  const id = leerId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "Id de editorial inválido." });
    return;
  }
  try {
    const resultado = await db.query("DELETE FROM editoriales WHERE editorial_id = $1", [id]);
    if (resultado.rowCount === 0) {
      res.status(404).json({ error: "Editorial no encontrada." });
      return;
    }
    res.status(204).end();
  } catch (err) {
    if (err.code !== "23503") throw err;
    res.status(409).json({
      error: "No se puede eliminar: hay juegos de esta editorial. Reasignalos o eliminalos primero.",
    });
  }
});
