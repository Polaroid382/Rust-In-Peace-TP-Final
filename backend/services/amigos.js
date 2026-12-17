// Lógica de amistades contra la tabla amigos.
//
// Cada fila es un par (solicitante_id, receptor_id) con un estado:
//   - 'pendiente': el solicitante mandó la solicitud y el receptor todavía no respondió.
//   - 'aceptada':  son amigos.
//   - 'bloqueada': el solicitante bloqueó al receptor. En este estado las columnas
//     significan "quién bloqueó" (solicitante_id) y "a quién" (receptor_id).
// El esquema no tiene estado "rechazada": rechazar, cancelar o eliminar BORRA la fila, así
// después se puede volver a mandar. El índice idx_amigos impide tener A→B y B→A a la vez,
// así que entre dos usuarios hay como mucho una fila.
//
// Desde el punto de vista de un usuario ("yo"), la relación con otro es una de:
//   'ninguna' | 'amigos' | 'enviada' (yo la mandé) | 'recibida' (me la mandaron)
//   | 'bloqueado' (yo lo bloqueé)
// Si el otro me bloqueó a mí, para mí ese usuario no aparece en ningún lado.
import { db } from "../db/pool.js";

const MAX_RESULTADOS = 20;

// Relación con el otro vista desde yo. null = el otro me bloqueó (no se le muestra a yo).
function relacionDesde(yo, fila) {
  const estado = fila?.estado_solicitud;
  const laInicieYo = fila?.solicitante_id === yo;
  if (!estado) return "ninguna";
  if (estado === "aceptada") return "amigos";
  if (estado === "bloqueada") return laInicieYo ? "bloqueado" : null;
  return laInicieYo ? "enviada" : "recibida";
}

// Para LIKE, % y _ son comodines: se escapan para que el texto se busque tal cual.
function escaparLike(texto) {
  return texto.replace(/[\\%_]/g, "\\$&");
}

// Usuarios cuyo nombre contiene el texto (sin distinguir mayúsculas), menos uno mismo y
// los que me bloquearon, cada uno con su relación conmigo. Primero la coincidencia exacta,
// después alfabético.
export async function buscarUsuarios(yo, texto) {
  const resultado = await db.query(
    `SELECT u.user_id, u.nombre, a.estado_solicitud, a.solicitante_id
       FROM users u
       LEFT JOIN amigos a
              ON (a.solicitante_id = $1 AND a.receptor_id = u.user_id)
              OR (a.receptor_id = $1 AND a.solicitante_id = u.user_id)
      WHERE u.user_id <> $1
        AND u.nombre ILIKE $2 ESCAPE '\\'
        AND (a.estado_solicitud IS DISTINCT FROM 'bloqueada' OR a.solicitante_id = $1)
      ORDER BY LOWER(u.nombre) = LOWER($3) DESC, u.nombre
      LIMIT ${MAX_RESULTADOS}`,
    [yo, `%${escaparLike(texto)}%`, texto],
  );
  return resultado.rows.map((fila) => ({
    id: fila.user_id,
    nombre: fila.nombre,
    relacion: relacionDesde(yo, fila),
  }));
}

// Amigos, solicitudes pendientes (recibidas y enviadas) y usuarios que bloqueé, los más
// recientes primero. Las filas donde me bloquearon a mí no se devuelven.
export async function listarRelaciones(yo) {
  const resultado = await db.query(
    `SELECT u.user_id, u.nombre, a.estado_solicitud, a.solicitante_id, a.fecha::text AS fecha
       FROM amigos a
       JOIN users u
         ON u.user_id = CASE WHEN a.solicitante_id = $1 THEN a.receptor_id ELSE a.solicitante_id END
      WHERE (a.solicitante_id = $1 OR a.receptor_id = $1)
        AND (a.estado_solicitud <> 'bloqueada' OR a.solicitante_id = $1)
      ORDER BY a.fecha DESC, u.nombre`,
    [yo],
  );
  const listas = { amigos: [], recibidas: [], enviadas: [], bloqueados: [] };
  const listaPorRelacion = { amigos: "amigos", recibida: "recibidas", enviada: "enviadas", bloqueado: "bloqueados" };
  for (const fila of resultado.rows) {
    const usuario = { id: fila.user_id, nombre: fila.nombre, fecha: fila.fecha };
    listas[listaPorRelacion[relacionDesde(yo, fila)]].push(usuario);
  }
  return listas;
}

// La fila que une a dos usuarios (en cualquier dirección), o null.
async function buscarRelacion(yo, otro) {
  const resultado = await db.query(
    `SELECT estado_solicitud, solicitante_id FROM amigos
      WHERE (solicitante_id = $1 AND receptor_id = $2)
         OR (solicitante_id = $2 AND receptor_id = $1)`,
    [yo, otro],
  );
  return resultado.rows[0] ?? null;
}

const ERRORES_RELACION = {
  amigos: ["Ya son amigos.", "YA_AMIGOS"],
  enviada: ["Ya le mandaste una solicitud a este usuario.", "YA_ENVIADA"],
  recibida: ["Este usuario ya te mandó una solicitud: aceptala desde tus solicitudes.", "YA_RECIBIDA"],
  bloqueado: ["Bloqueaste a este usuario: desbloquealo para mandarle una solicitud.", "BLOQUEADO"],
};
// Si el otro me bloqueó, el mensaje no lo dice: bloquear no le avisa al bloqueado.
const NO_DISPONIBLE = ["No podés mandarle una solicitud a este usuario.", "NO_DISPONIBLE"];

// Manda una solicitud de yo a otro. Devuelve { id, nombre } del receptor o lanza un error
// con cause MISMO_USUARIO, USUARIO_NO_EXISTE, YA_AMIGOS, YA_ENVIADA, YA_RECIBIDA,
// BLOQUEADO (yo lo bloqueé) o NO_DISPONIBLE (él me bloqueó).
export async function enviarSolicitud(yo, otro) {
  if (yo === otro) {
    throw new Error("No podés mandarte una solicitud a vos mismo.", { cause: "MISMO_USUARIO" });
  }
  const receptor = await db.query("SELECT user_id, nombre FROM users WHERE user_id = $1", [otro]);
  if (receptor.rowCount === 0) {
    throw new Error("El usuario no existe.", { cause: "USUARIO_NO_EXISTE" });
  }

  const existente = await buscarRelacion(yo, otro);
  if (existente) {
    const relacion = relacionDesde(yo, existente);
    const [mensaje, causa] = relacion ? ERRORES_RELACION[relacion] : NO_DISPONIBLE;
    throw new Error(mensaje, { cause: causa });
  }

  try {
    // estado_solicitud ('pendiente') y fecha (hoy) salen de los DEFAULT de la tabla.
    await db.query("INSERT INTO amigos (solicitante_id, receptor_id) VALUES ($1, $2)", [yo, otro]);
  } catch (err) {
    // 23505: la clave primaria o idx_amigos. Pasa si el otro mandó una solicitud (o me
    // bloqueó) entre la consulta de arriba y este INSERT.
    if (err.code !== "23505") throw err;
    throw new Error("Ya existe una relación con este usuario.", { cause: "YA_ENVIADA" });
  }
  return { id: receptor.rows[0].user_id, nombre: receptor.rows[0].nombre };
}

// Acepta la solicitud que otro le mandó a yo. Devuelve false si no había ninguna pendiente.
export async function aceptarSolicitud(yo, otro) {
  const resultado = await db.query(
    `UPDATE amigos SET estado_solicitud = 'aceptada', fecha = CURRENT_DATE
      WHERE solicitante_id = $1 AND receptor_id = $2 AND estado_solicitud = 'pendiente'`,
    [otro, yo],
  );
  return resultado.rowCount > 0;
}

// Borra una solicitud pendiente de solicitante a receptor. La usan rechazar (yo soy el
// receptor) y cancelar (yo soy el solicitante). Devuelve false si no existía.
async function borrarPendiente(solicitante, receptor) {
  const resultado = await db.query(
    `DELETE FROM amigos
      WHERE solicitante_id = $1 AND receptor_id = $2 AND estado_solicitud = 'pendiente'`,
    [solicitante, receptor],
  );
  return resultado.rowCount > 0;
}

export const rechazarSolicitud = (yo, otro) => borrarPendiente(otro, yo);
export const cancelarSolicitud = (yo, otro) => borrarPendiente(yo, otro);

// Termina una amistad, sin importar quién mandó la solicitud original. Se borra la fila,
// así cualquiera de los dos puede volver a mandar una solicitud. False si no eran amigos.
export async function eliminarAmigo(yo, otro) {
  const resultado = await db.query(
    `DELETE FROM amigos
      WHERE ((solicitante_id = $1 AND receptor_id = $2) OR (solicitante_id = $2 AND receptor_id = $1))
        AND estado_solicitud = 'aceptada'`,
    [yo, otro],
  );
  return resultado.rowCount > 0;
}

// Bloquea a otro: borra lo que hubiera entre los dos (amistad o solicitudes) y deja una fila
// 'bloqueada' con yo como solicitante. Si ya lo había bloqueado, no hace nada. Lanza un error
// con cause MISMO_USUARIO, USUARIO_NO_EXISTE o NO_DISPONIBLE (el otro ya me bloqueó: con una
// sola fila por par no se puede guardar un bloqueo de cada lado).
export async function bloquearUsuario(yo, otro) {
  if (yo === otro) {
    throw new Error("No podés bloquearte a vos mismo.", { cause: "MISMO_USUARIO" });
  }
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    // FOR UPDATE bloquea la fila del par hasta el COMMIT: nadie la cambia en el medio.
    const existente = await client.query(
      `SELECT estado_solicitud, solicitante_id FROM amigos
        WHERE (solicitante_id = $1 AND receptor_id = $2)
           OR (solicitante_id = $2 AND receptor_id = $1)
        FOR UPDATE`,
      [yo, otro],
    );
    const fila = existente.rows[0];
    if (fila?.estado_solicitud === "bloqueada") {
      await client.query("ROLLBACK");
      if (fila.solicitante_id === yo) return; // ya estaba bloqueado
      throw new Error("No se puede bloquear a este usuario.", { cause: "NO_DISPONIBLE" });
    }
    await client.query(
      `DELETE FROM amigos
        WHERE (solicitante_id = $1 AND receptor_id = $2)
           OR (solicitante_id = $2 AND receptor_id = $1)`,
      [yo, otro],
    );
    await client.query(
      "INSERT INTO amigos (solicitante_id, receptor_id, estado_solicitud) VALUES ($1, $2, 'bloqueada')",
      [yo, otro],
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23503") {
      throw new Error("El usuario no existe.", { cause: "USUARIO_NO_EXISTE" });
    }
    if (err.code === "23505") {
      // Otro pedido creó una fila para este par al mismo tiempo.
      throw new Error("No se puede bloquear a este usuario.", { cause: "NO_DISPONIBLE" });
    }
    throw err;
  } finally {
    client.release();
  }
}

// Quita el bloqueo que yo le puse a otro: quedan sin relación. False si no estaba bloqueado.
export async function desbloquearUsuario(yo, otro) {
  const resultado = await db.query(
    `DELETE FROM amigos
      WHERE solicitante_id = $1 AND receptor_id = $2 AND estado_solicitud = 'bloqueada'`,
    [yo, otro],
  );
  return resultado.rowCount > 0;
}
