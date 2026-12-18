// Reseñas de juegos contra la tabla calficaciones_juegos.
// Su clave es (juego_id, user_id): cada usuario tiene como mucho UNA reseña por juego,
// así que "escribir una reseña" es crearla o, si ya existe, editarla.
import { db } from "../db/pool.js";

const SELECT_RESENIAS = `
  SELECT c.juego_id, j.nombre AS juego, j.portada, c.user_id, u.nombre AS usuario,
         c.calificacion, c.reseña AS texto, c.horas_jugadas, c.fecha
    FROM calficaciones_juegos c
    JOIN juegos j ON j.juego_id = c.juego_id
    JOIN users u ON u.user_id = c.user_id`;

// "yo" puede ser null (sin sesión): entonces ninguna reseña es "mía".
function aResenia(row, yo) {
  return {
    juegoId: row.juego_id,
    juego: row.juego,
    portada: row.portada,
    usuarioId: row.user_id,
    usuario: row.usuario,
    calificacion: row.calificacion,
    texto: row.texto,
    horasJugadas: row.horas_jugadas,
    fecha: row.fecha, // Date: en el JSON sale como "2026-08-11T00:47:00.000Z" (UTC)
    esMia: row.user_id === yo,
  };
}

const ORDENES = {
  recientes: "c.fecha DESC, c.juego_id, c.user_id",
  mejores: "c.calificacion DESC, c.fecha DESC, c.juego_id, c.user_id",
};

// filtros: { juegoId, autor: "todas" | "mias" | "amigos", calificacionMin, orden, limite }
// Las rutas ya validaron los filtros; "mias" y "amigos" solo llegan con sesión.
export async function listarResenias(yo, filtros) {
  const condiciones = [];
  const valores = [];
  const param = (valor) => {
    valores.push(valor);
    return `$${valores.length}`;
  };

  if (filtros.juegoId) condiciones.push(`c.juego_id = ${param(filtros.juegoId)}`);
  if (filtros.calificacionMin) condiciones.push(`c.calificacion >= ${param(filtros.calificacionMin)}`);
  if (filtros.autor === "mias") condiciones.push(`c.user_id = ${param(yo)}`);
  if (filtros.autor === "amigos") {
    const p = param(yo);
    condiciones.push(`EXISTS (
      SELECT 1 FROM amigos a
       WHERE a.estado_solicitud = 'aceptada'
         AND ((a.solicitante_id = ${p} AND a.receptor_id = c.user_id)
           OR (a.receptor_id = ${p} AND a.solicitante_id = c.user_id)))`);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
  const { rows } = await db.query(
    `${SELECT_RESENIAS} ${where} ORDER BY ${ORDENES[filtros.orden]} LIMIT ${param(filtros.limite)}`,
    valores,
  );
  return rows.map((row) => aResenia(row, yo));
}

async function buscarResenia(yo, juegoId) {
  const { rows } = await db.query(`${SELECT_RESENIAS} WHERE c.juego_id = $1 AND c.user_id = $2`, [
    juegoId,
    yo,
  ]);
  return rows[0] ? aResenia(rows[0], yo) : null;
}

// Crea mi reseña del juego o, si ya tenía una, la reemplaza. La fecha queda la de
// creación: editar no la cambia. Devuelve { resenia, creada }.
export async function guardarResenia(yo, juegoId, { calificacion, texto, horasJugadas }) {
  let resultado;
  try {
    resultado = await db.query(
      `INSERT INTO calficaciones_juegos (juego_id, user_id, calificacion, reseña, horas_jugadas)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (juego_id, user_id) DO UPDATE
          SET calificacion = EXCLUDED.calificacion,
              reseña = EXCLUDED.reseña,
              horas_jugadas = EXCLUDED.horas_jugadas
       RETURNING (xmax = 0) AS creada`, // xmax = 0 solo en una fila recién insertada
      [juegoId, yo, calificacion, texto, horasJugadas],
    );
  } catch (err) {
    if (err.code === "23503") throw new Error("El juego no existe.", { cause: "JUEGO_NO_EXISTE" });
    throw err;
  }
  return { resenia: await buscarResenia(yo, juegoId), creada: resultado.rows[0].creada };
}

// Borra mi reseña del juego. Devuelve false si no tenía.
export async function borrarResenia(yo, juegoId) {
  const { rowCount } = await db.query(
    "DELETE FROM calficaciones_juegos WHERE juego_id = $1 AND user_id = $2",
    [juegoId, yo],
  );
  return rowCount > 0;
}
