// Lógica de amistades contra la tabla amigos.
//
// Cada fila es un par (solicitante_id, receptor_id) con un estado:
//   - 'pendiente': el solicitante mandó la solicitud y el receptor todavía no respondió.
//   - 'aceptada':  son amigos.
//   - 'bloqueada': existe en el esquema pero la app todavía no la usa; se excluye de todo.
// El esquema no tiene estado "rechazada": rechazar o cancelar BORRA la fila, así después
// se puede volver a mandar. El índice idx_amigos impide tener A→B y B→A a la vez.
//
// Desde el punto de vista de un usuario ("yo"), la relación con otro es una de:
//   'ninguna' | 'amigos' | 'enviada' (yo la mandé) | 'recibida' (me la mandaron)
import { db } from "../db/pool.js";

const MAX_RESULTADOS = 20;

function relacionDesde(yo, fila) {
  if (!fila?.estado_solicitud) return "ninguna";
  if (fila.estado_solicitud === "aceptada") return "amigos";
  return fila.solicitante_id === yo ? "enviada" : "recibida";
}

// Para LIKE, % y _ son comodines: se escapan para que el texto se busque tal cual.
function escaparLike(texto) {
  return texto.replace(/[\\%_]/g, "\\$&");
}

// Usuarios cuyo nombre contiene el texto (sin distinguir mayúsculas), menos uno mismo,
// cada uno con su relación conmigo. Primero la coincidencia exacta, después alfabético.
export async function buscarUsuarios(yo, texto) {
  const resultado = await db.query(
    `SELECT u.user_id, u.nombre, a.estado_solicitud, a.solicitante_id
       FROM users u
       LEFT JOIN amigos a
              ON (a.solicitante_id = $1 AND a.receptor_id = u.user_id)
              OR (a.receptor_id = $1 AND a.solicitante_id = u.user_id)
      WHERE u.user_id <> $1
        AND u.nombre ILIKE $2 ESCAPE '\\'
        AND a.estado_solicitud IS DISTINCT FROM 'bloqueada'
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

// Amigos y solicitudes pendientes (recibidas y enviadas), las más recientes primero.
export async function listarRelaciones(yo) {
  const resultado = await db.query(
    `SELECT u.user_id, u.nombre, a.estado_solicitud, a.solicitante_id, a.fecha::text AS fecha
       FROM amigos a
       JOIN users u
         ON u.user_id = CASE WHEN a.solicitante_id = $1 THEN a.receptor_id ELSE a.solicitante_id END
      WHERE (a.solicitante_id = $1 OR a.receptor_id = $1)
        AND a.estado_solicitud <> 'bloqueada'
      ORDER BY a.fecha DESC, u.nombre`,
    [yo],
  );
  const listas = { amigos: [], recibidas: [], enviadas: [] };
  for (const fila of resultado.rows) {
    const usuario = { id: fila.user_id, nombre: fila.nombre, fecha: fila.fecha };
    const relacion = relacionDesde(yo, fila);
    if (relacion === "amigos") listas.amigos.push(usuario);
    else if (relacion === "recibida") listas.recibidas.push(usuario);
    else listas.enviadas.push(usuario);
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
};

// Manda una solicitud de yo a otro. Devuelve { id, nombre } del receptor o lanza un error
// con cause MISMO_USUARIO, USUARIO_NO_EXISTE, YA_AMIGOS, YA_ENVIADA o YA_RECIBIDA.
export async function enviarSolicitud(yo, otro) {
  if (yo === otro) {
    throw new Error("No podés mandarte una solicitud a vos mismo.", { cause: "MISMO_USUARIO" });
  }
  const receptor = await db.query("SELECT user_id, nombre FROM users WHERE user_id = $1", [otro]);
  if (receptor.rowCount === 0) {
    throw new Error("El usuario no existe.", { cause: "USUARIO_NO_EXISTE" });
  }

  const existente = await buscarRelacion(yo, otro);
  if (existente && existente.estado_solicitud !== "bloqueada") {
    const [mensaje, causa] = ERRORES_RELACION[relacionDesde(yo, existente)];
    throw new Error(mensaje, { cause: causa });
  }

  try {
    // estado_solicitud ('pendiente') y fecha (hoy) salen de los DEFAULT de la tabla.
    await db.query("INSERT INTO amigos (solicitante_id, receptor_id) VALUES ($1, $2)", [yo, otro]);
  } catch (err) {
    // 23505: la clave primaria o idx_amigos. Pasa si el otro mandó una solicitud entre la
    // consulta de arriba y este INSERT (o si la relación está bloqueada).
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
