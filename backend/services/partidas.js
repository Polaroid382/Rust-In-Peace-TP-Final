// Lógica de partidas contra las tablas partidas y jugadores_partidas.
//
// Visibilidad: veo una partida si participo en ella o si participa al menos un amigo
// mío (amistad aceptada, en cualquier dirección; solo cuentan jugadores registrados).
// Editar y borrar siguen siendo solo del dueño (creador_id).
import { db } from "../db/pool.js";

// Condición de visibilidad, usada en listado, detalle, edición y borrado.
// Espera que la partida esté alias "p" y que $1 sea "yo".
const CONDICION_VISIBLE = `(
  EXISTS (SELECT 1 FROM jugadores_partidas jp
           WHERE jp.partida_id = p.partida_id AND jp.user_id = $1)
  OR EXISTS (SELECT 1 FROM jugadores_partidas jp
               JOIN amigos a ON a.estado_solicitud = 'aceptada'
                            AND ((a.solicitante_id = $1 AND a.receptor_id = jp.user_id)
                              OR (a.receptor_id = $1 AND a.solicitante_id = jp.user_id))
              WHERE jp.partida_id = p.partida_id)
)`;

// Condición "participo yo" (sin amigos), para saber si puedo editar o si aparece en mis partidas.
const CONDICION_PARTICIPO = `EXISTS (SELECT 1 FROM jugadores_partidas jp
                                      WHERE jp.partida_id = p.partida_id AND jp.user_id = $1)`;

// Filtro "de": qué partidas listar.
const CONDICION_POR_FILTRO = {
  mias: CONDICION_PARTICIPO,
  amigos: `EXISTS (SELECT 1 FROM jugadores_partidas jp
                    JOIN amigos a ON a.estado_solicitud = 'aceptada'
                                 AND ((a.solicitante_id = $1 AND a.receptor_id = jp.user_id)
                                   OR (a.receptor_id = $1 AND a.solicitante_id = jp.user_id))
                   WHERE jp.partida_id = p.partida_id)`,
  todas: CONDICION_VISIBLE,
};

// Amigos (registrados) que participan en la partida, sin duplicados y ordenados.
const SUBCONSULTA_AMIGOS_QUE_JUGARON = `COALESCE((
  SELECT array_agg(DISTINCT u.nombre ORDER BY u.nombre)
    FROM jugadores_partidas jp
    JOIN users u ON u.user_id = jp.user_id
    JOIN amigos a ON a.estado_solicitud = 'aceptada'
                 AND ((a.solicitante_id = $1 AND a.receptor_id = jp.user_id)
                   OR (a.receptor_id = $1 AND a.solicitante_id = jp.user_id))
   WHERE jp.partida_id = p.partida_id
), '{}')`;

// Listado de partidas según el filtro "de" (mias | amigos | todas).
export async function listarPartidas(yo, limite, filtro) {
  const resultado = await db.query(
    `SELECT p.partida_id, p.juego_id, j.nombre AS juego, p.creador_id,
            p.fecha::text AS fecha, to_char(p.duracion, 'HH24:MI') AS duracion,
            p.cant_jugadores, p.detalles,
            (SELECT jp.puntaje FROM jugadores_partidas jp
              WHERE jp.partida_id = p.partida_id AND jp.user_id = $1) AS mi_puntaje,
            COALESCE((SELECT array_agg(COALESCE(u.nombre, jp.nombre_inv)
                                       ORDER BY COALESCE(u.nombre, jp.nombre_inv))
                        FROM jugadores_partidas jp
                        LEFT JOIN users u ON u.user_id = jp.user_id
                       WHERE jp.partida_id = p.partida_id AND jp.es_ganador = true), '{}') AS ganadores,
            ${CONDICION_PARTICIPO} AS participa_yo,
            ${SUBCONSULTA_AMIGOS_QUE_JUGARON} AS amigos_que_jugaron
       FROM partidas p
       JOIN juegos j ON j.juego_id = p.juego_id
      WHERE ${CONDICION_POR_FILTRO[filtro]}
      ORDER BY p.fecha DESC, p.partida_id DESC
      LIMIT $2`,
    [yo, limite],
  );
  return resultado.rows.map((fila) => ({
    id: fila.partida_id,
    juegoId: fila.juego_id,
    juego: fila.juego,
    fecha: fila.fecha,
    duracion: fila.duracion,
    cantJugadores: Number(fila.cant_jugadores),
    detalles: fila.detalles,
    ganadores: fila.ganadores,
    miPuntaje: fila.mi_puntaje === null ? null : Number(fila.mi_puntaje),
    esCreador: fila.creador_id === yo,
    participaYo: fila.participa_yo === true,
    amigosQueJugaron: fila.amigos_que_jugaron,
  }));
}

// Detalle de una partida visible para "yo". Devuelve null si no existe o no es visible.
export async function obtenerPartida(yo, id) {
  const cabecera = await db.query(
    `SELECT p.partida_id, p.juego_id, p.creador_id, j.nombre AS juego, j.portada,
            p.fecha::text AS fecha, to_char(p.duracion, 'HH24:MI') AS duracion,
            p.cant_jugadores, p.detalles, u.nombre AS creador,
            ${CONDICION_PARTICIPO} AS participa_yo
       FROM partidas p
       JOIN juegos j ON j.juego_id = p.juego_id
       JOIN users u ON u.user_id = p.creador_id
      WHERE p.partida_id = $2
        AND ${CONDICION_VISIBLE}`,
    [yo, id],
  );
  const fila = cabecera.rows[0];
  if (!fila) return null;

  // Orden: dueño primero, después usuarios registrados, después invitados.
  const jugadores = await db.query(
    `SELECT jp.user_id, COALESCE(u.nombre, jp.nombre_inv) AS nombre,
            jp.puntaje, jp.es_ganador, jp.faccion_o_personaje,
            EXISTS (SELECT 1 FROM amigos a
                     WHERE a.estado_solicitud = 'aceptada'
                       AND ((a.solicitante_id = $1 AND a.receptor_id = jp.user_id)
                         OR (a.receptor_id = $1 AND a.solicitante_id = jp.user_id))) AS es_amigo
       FROM jugadores_partidas jp
       LEFT JOIN users u ON u.user_id = jp.user_id
      WHERE jp.partida_id = $2
      ORDER BY COALESCE(jp.user_id = $3, false) DESC,
               (jp.user_id IS NOT NULL) DESC,
               nombre`,
    [yo, id, fila.creador_id],
  );

  return {
    id: fila.partida_id,
    juegoId: fila.juego_id,
    juego: fila.juego,
    portada: fila.portada,
    fecha: fila.fecha,
    duracion: fila.duracion,
    cantJugadores: Number(fila.cant_jugadores),
    detalles: fila.detalles,
    creador: fila.creador,
    esCreador: fila.creador_id === yo,
    participaYo: fila.participa_yo === true,
    jugadores: jugadores.rows.map((j) => ({
      tipo: j.user_id === null ? "invitado" : "usuario",
      nombre: j.nombre,
      puntaje: j.puntaje === null ? null : Number(j.puntaje),
      esGanador: j.es_ganador === true,
      faccion: j.faccion_o_personaje,
      esYo: j.user_id === yo,
      esAmigo: j.user_id !== null && j.es_amigo === true,
    })),
  };
}

// Validaciones que dependen de la base, compartidas por alta y edición.
// Devuelve la lista de jugadores con user_id resuelto.
async function validarDatosPartida(yo, datos) {
  const juego = await db.query(
    "SELECT min_jugadores, max_jugadores FROM juegos WHERE juego_id = $1",
    [datos.juegoId],
  );
  if (juego.rowCount === 0) {
    throw new Error("El juego elegido no existe.", { cause: "JUEGO_NO_EXISTE" });
  }
  const { min_jugadores: min, max_jugadores: max } = juego.rows[0];
  const total = datos.jugadores.length + 1; // +1: el dueño
  if (total < min || total > max) {
    throw new Error(
      `Este juego admite entre ${min} y ${max} jugadores; la partida tiene ${total}.`,
      { cause: "JUGADORES_FUERA_DE_RANGO" },
    );
  }

  // "No futura" se compara en SQL: la zona horaria está configurada en la base.
  const { rows: [{ futura }] } = await db.query("SELECT $1::date > CURRENT_DATE AS futura", [
    datos.fecha,
  ]);
  if (futura) throw new Error("La fecha no puede ser futura.", { cause: "FECHA_FUTURA" });

  // Usuarios registrados por nombre exacto (una sola consulta).
  const nombresUsuarios = datos.jugadores.filter((j) => j.tipo === "usuario").map((j) => j.nombre);
  const porNombre = new Map();
  if (nombresUsuarios.length > 0) {
    const usuarios = await db.query("SELECT user_id, nombre FROM users WHERE nombre = ANY($1)", [
      nombresUsuarios,
    ]);
    for (const u of usuarios.rows) porNombre.set(u.nombre, u.user_id);
  }
  const faltantes = nombresUsuarios.filter((n) => !porNombre.has(n));
  if (faltantes.length > 0) {
    throw new Error(`No existe el usuario: ${faltantes.join(", ")}.`, {
      cause: "USUARIO_NO_EXISTE",
    });
  }

  const ids = [...porNombre.values()];
  if (ids.includes(yo)) {
    throw new Error("Ya figurás como jugador: no hace falta agregarte.", {
      cause: "JUGADOR_REPETIDO",
    });
  }

  // Bloqueo en cualquier dirección: mensaje genérico, sin revelar quién bloqueó a quién.
  if (ids.length > 0) {
    const bloqueo = await db.query(
      `SELECT 1 FROM amigos
        WHERE estado_solicitud = 'bloqueada'
          AND ((solicitante_id = $1 AND receptor_id = ANY($2))
            OR (receptor_id = $1 AND solicitante_id = ANY($2)))`,
      [yo, ids],
    );
    if (bloqueo.rowCount > 0) {
      throw new Error("No se puede agregar a ese usuario.", { cause: "NO_DISPONIBLE" });
    }
  }

  return {
    total,
    participantes: [
      {
        userId: yo,
        nombreInv: null,
        puntaje: datos.yo.puntaje,
        esGanador: datos.yo.esGanador,
        faccion: datos.yo.faccion,
      },
      ...datos.jugadores.map((j) => ({
        userId: j.tipo === "usuario" ? porNombre.get(j.nombre) : null,
        nombreInv: j.tipo === "invitado" ? j.nombre : null,
        puntaje: j.puntaje,
        esGanador: j.esGanador,
        faccion: j.faccion,
      })),
    ],
  };
}

// Reemplaza todas las filas de jugadores de una partida (dentro de una transacción).
async function escribirParticipantes(client, partidaId, participantes) {
  for (const p of participantes) {
    await client.query(
      `INSERT INTO jugadores_partidas
         (partida_id, user_id, nombre_inv, puntaje, es_ganador, faccion_o_personaje)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [partidaId, p.userId, p.nombreInv, p.puntaje, p.esGanador, p.faccion],
    );
  }
}

// Alta: "yo" queda como dueño. Todo en una transacción.
export async function crearPartida(yo, datos) {
  const { total, participantes } = await validarDatosPartida(yo, datos);

  let partidaId;
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const nueva = await client.query(
      `INSERT INTO partidas (juego_id, creador_id, cant_jugadores, detalles, fecha, duracion)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING partida_id`,
      [datos.juegoId, yo, total, datos.detalles, datos.fecha, datos.duracion],
    );
    partidaId = nueva.rows[0].partida_id;
    await escribirParticipantes(client, partidaId, participantes);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return obtenerPartida(yo, partidaId);
}

// Edición: solo el dueño. Reemplaza datos y jugadores; creador_id no cambia.
// No visible → NO_ENCONTRADA (404). Visible pero no dueño → NO_ES_CREADOR (403).
export async function actualizarPartida(yo, id, datos) {
  const { total, participantes } = await validarDatosPartida(yo, datos);

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const partida = await client.query(
      `SELECT p.creador_id FROM partidas p
        WHERE p.partida_id = $2 AND ${CONDICION_VISIBLE}
        FOR UPDATE OF p`,
      [yo, id],
    );
    if (partida.rowCount === 0) {
      throw new Error("Partida no encontrada.", { cause: "NO_ENCONTRADA" });
    }
    if (partida.rows[0].creador_id !== yo) {
      throw new Error("Solo quien creó la partida puede editarla.", {
        cause: "NO_ES_CREADOR_EDITAR",
      });
    }
    await client.query(
      `UPDATE partidas
          SET juego_id = $1, cant_jugadores = $2, detalles = $3, fecha = $4, duracion = $5
        WHERE partida_id = $6`,
      [datos.juegoId, total, datos.detalles, datos.fecha, datos.duracion, id],
    );
    await client.query("DELETE FROM jugadores_partidas WHERE partida_id = $1", [id]);
    await escribirParticipantes(client, id, participantes);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return obtenerPartida(yo, id);
}

// Borrado: solo el dueño. Mismo orden de comprobación que la edición.
export async function eliminarPartida(yo, id) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const partida = await client.query(
      `SELECT p.creador_id FROM partidas p
        WHERE p.partida_id = $2 AND ${CONDICION_VISIBLE}
        FOR UPDATE OF p`,
      [yo, id],
    );
    if (partida.rowCount === 0) {
      throw new Error("Partida no encontrada.", { cause: "NO_ENCONTRADA" });
    }
    if (partida.rows[0].creador_id !== yo) {
      throw new Error("Solo quien creó la partida puede eliminarla.", { cause: "NO_ES_CREADOR" });
    }
    await client.query("DELETE FROM jugadores_partidas WHERE partida_id = $1", [id]);
    await client.query("DELETE FROM partidas WHERE partida_id = $1", [id]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
