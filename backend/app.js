import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth.js";
import { juegosRouter } from "./routes/juegos.js";
import { editorialesRouter } from "./routes/editoriales.js";
import { amigosRouter } from "./routes/amigos.js";
import { reseniasRouter } from "./routes/resenias.js";
import { partidasRouter } from "./routes/partidas.js";
import { UPLOADS_DIR, prepararPortadas } from "./middleware/portadas.js";

const PUERTO = 3000;
const FRONT_PORT = process.env.FRONT_PORT ?? 8080;

await prepararPortadas(); // crea uploads/ y copia las portadas de la seed

const app = express();

app.use(cors({ origin: `http://localhost:${FRONT_PORT}`, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use("/api/juegos", juegosRouter);
app.use("/api/editoriales", editorialesRouter);
app.use("/api/amigos", amigosRouter);
app.use("/api/resenias", reseniasRouter);
app.use("/api/partidas", partidasRouter);
app.use("/uploads", express.static(UPLOADS_DIR)); // sirve las portadas
app.use("/", authRouter); // login, perfil, logout, registro y recuperación

// Ninguna ruta coincidió.
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

// Manejador de errores global. Express 5 manda acá los errores de los handlers async.
// Nunca devuelve el mensaje interno al cliente: solo lo deja en los logs.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    res.status(400).json({ error: "El cuerpo de la solicitud no es JSON válido." });
    return;
  }
  console.error(`Error en ${req.method} ${req.originalUrl}:`, err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: "Error interno del servidor." });
});

app.listen(PUERTO, () => {
  console.log(`Backend levantado en http://localhost:${PUERTO}`);
});
