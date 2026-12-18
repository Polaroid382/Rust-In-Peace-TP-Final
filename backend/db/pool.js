import pg from "pg";

export const db = new pg.Pool({
  host: process.env.DB_HOST ?? "localhost",
  port: process.env.DB_PORT ?? 5432,
  user: process.env.DB_USER ?? "australopitecus",
  password: process.env.DB_PASS ?? "esternocleidomastoideo",
  database: process.env.DB_NAME ?? "basededatos",
  ssl: (process.env.DB_SSL === 'true'),
});

db.on("error", (err) => {
  console.error("Error en la conexión con la base:", err.message);
});
