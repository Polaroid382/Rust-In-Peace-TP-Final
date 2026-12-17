import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { router } from "./api/endpoints.js";
import { editorialesRouter } from "./api/editoriales.js";
import { router as juegosRouter, UPLOADS_DIR } from "./api/juegos.js";

const frontPort = process.env.FRONT_PORT ?? 8080;


const app = express();
const port = 3000;

app.use(
  cors({
    origin: `http://localhost:${frontPort}`,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use("/api/juegos", juegosRouter);        // CRUD de juegos
app.use("/api/editoriales", editorialesRouter); // API independiente de editoriales
app.use("/uploads", express.static(UPLOADS_DIR)); // sirve las portadas
app.use("/", router);

app.listen(port, () => {
  console.log(`Backend levantado en http://localhost:${port}`);
});