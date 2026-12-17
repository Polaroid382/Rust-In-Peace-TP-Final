import express from "express";
import { db } from "../db/pool.js";
import { exigirSesion } from "./sesion.js";

export const editorialesRouter = express.Router();

const manejar = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function aEditorial(row) {
  return {
    id: row.editorial_id,
    nombre: row.nombre,
    nacionalidad: row.nacionalidad,
    anioFundacion: row.anio_fundacion,
    sitioWeb: row.sitio_web,
    correo: row.correo,
  };
}

function leerTextoOpcional(valor, etiqueta, maximo) {
  if (valor === undefined || valor === null) return { valor: null };
  if (typeof valor !== "string") {
    return { error: `${etiqueta} debe ser texto.` };
  }

  const texto = valor.trim();
  if (!texto) return { valor: null };
  if (texto.length > maximo) {
    return { error: `${etiqueta} admite hasta ${maximo} caracteres.` };
  }
  return { valor: texto };
}

function leerEditorial(body = {}) {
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

  return {
    valores: {
      nombre,
      nacionalidad: nacionalidad.valor,
      anioFundacion,
      sitioWeb: sitioWeb.valor,
      correo: correo.valor,
    },
  };
}

editorialesRouter
  .route("/")
  .get(
    manejar(async (req, res) => {
      const resultado = await db.query(
        `SELECT editorial_id, nombre, nacionalidad, anio_fundacion, sitio_web, correo
           FROM editoriales
          ORDER BY nombre`,
      );
      res.json(resultado.rows.map(aEditorial));
    }),
  )
  .post(
    exigirSesion,
    manejar(async (req, res) => {
      const { error, valores } = leerEditorial(req.body);
      if (error) {
        res.status(400).json({ error });
        return;
      }

      try {
        const resultado = await db.query(
          `INSERT INTO editoriales (nombre, nacionalidad, anio_fundacion, sitio_web, correo)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING editorial_id, nombre, nacionalidad, anio_fundacion, sitio_web, correo`,
          [
            valores.nombre,
            valores.nacionalidad,
            valores.anioFundacion,
            valores.sitioWeb,
            valores.correo,
          ],
        );
        res.status(201).json(aEditorial(resultado.rows[0]));
      } catch (err) {
        if (err.code === "23505") {
          res
            .status(409)
            .json({ error: "Ya existe una editorial con ese nombre." });
          return;
        }
        throw err;
      }
    }),
  );

editorialesRouter.route("/:id").put(
  exigirSesion,
  manejar(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: "Id de editorial inválido." });
      return;
    }

    const { error, valores } = leerEditorial(req.body);
    if (error) {
      res.status(400).json({ error });
      return;
    }

    try {
      const resultado = await db.query(
        `UPDATE editoriales
            SET nombre = $1, nacionalidad = $2, anio_fundacion = $3,
                sitio_web = $4, correo = $5
          WHERE editorial_id = $6
          RETURNING editorial_id, nombre, nacionalidad, anio_fundacion, sitio_web, correo`,
        [
          valores.nombre,
          valores.nacionalidad,
          valores.anioFundacion,
          valores.sitioWeb,
          valores.correo,
          id,
        ],
      );
      if (resultado.rowCount === 0) {
        res.status(404).json({ error: "Editorial no encontrada." });
        return;
      }
      res.json(aEditorial(resultado.rows[0]));
    } catch (err) {
      if (err.code === "23505") {
        res
          .status(409)
          .json({ error: "Ya existe una editorial con ese nombre." });
        return;
      }
      throw err;
    }
  }),
);

editorialesRouter.use((err, req, res, next) => {
  console.error("Error en la API de editoriales:", err);
  res.status(500).json({ error: "No se pudieron procesar las editoriales." });
});
