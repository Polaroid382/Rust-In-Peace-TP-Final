import { activarToggle } from "./funciones_compartidas.js";

activarToggle(pass, toggle);
const botonVolver = document.getElementById("Volver");

botonVolver.addEventListener("click", () => {
  if (window.history.length > 1) {
    history.back();
  } else {
    window.location.href = "/inicio";
  }
});
