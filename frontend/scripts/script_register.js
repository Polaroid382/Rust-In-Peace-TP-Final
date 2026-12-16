import { activarToggle } from "./funciones_compartidas.js";

const pass = document.getElementById("pass");
const toggle = document.getElementById("toggle");
const form = document.getElementById("register-form");

activarToggle(pass, toggle);
const botonVolver = document.getElementById("Volver");

botonVolver.addEventListener("click", () => {
  if (window.history.length > 1) {
    history.back();
  } else {
    window.location.href = "/inicio";
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const inputNombre = event.target.usuario.value;
  const inputContrasena = event.target.contrasena.value;

  try {
    const res = await fetch("http://localhost:3000/registrar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nombre: inputNombre,
        contrasena: inputContrasena,
      }),
    });

    const mensaje = await res.text();

    console.log("Respuesta del servidor:", mensaje);
  } catch (error) {
    console.log(error.message);
  }
});
