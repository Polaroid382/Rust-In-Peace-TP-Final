import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth.js";
import { juegosRouter } from "./routes/juegos.js";
import { editorialesRouter } from "./routes/editoriales.js";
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
app.use("/uploads", express.static(UPLOADS_DIR)); // sirve las portadas
app.use("/", authRouter); // login, perfil, logout, registro y recuperación

app.listen(PUERTO, () => {
  console.log(`Backend levantado en http://localhost:${PUERTO}`);
});
