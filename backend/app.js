import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { router } from "./api/endpoints.js";


const app = express();
const port = 3000;

app.use(
  cors({
    origin: "http://localhost:8080",
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use("/", router);

app.listen(port, () => {
  console.log(`Backend levantado en http://localhost:${port}`);
});
