import { activarToggle } from "./funciones_compartidas.js";

const form = document.getElementById("login-form");
const statusSesion = document.getElementById("login-status");
const pass = document.getElementById("pass");
const toggle = document.getElementById("toggle");
const iconoToggle = toggle.querySelector("img");
const testCookie = document.getElementById("testCookie");

activarToggle(pass, toggle);

testCookie.addEventListener("click", async (event) => {
  event.preventDefault();
  console.log("clic en testCookie");
  const res = await fetch("http://localhost:3000/", {
    method: "GET",
    credentials: "include",
  });
  const wea = await res.text();
  mostrarEstado(wea || "No se pudo iniciar sesión.", res.ok);
});

function mostrarEstado(mensaje, fueExitoso) {
  statusSesion.textContent = mensaje;
  statusSesion.classList.toggle("is-success", fueExitoso);
  statusSesion.classList.toggle("is-error", !fueExitoso);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const inputNombre = event.target.usuario.value;
  const inputContrasena = event.target.contrasena.value;
  const recordarme = event.target.recordarme.checked;

  mostrarEstado("Verificando credenciales...", false);

  try {
    const res = await fetch("http://localhost:3000/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        nombre: inputNombre,
        contrasena: inputContrasena,
        recordarme: recordarme
      }),
    });

    const mensaje = await res.text();

    if (res.ok) {
      mostrarEstado(mensaje || "Sesión iniciada correctamente.", true);
      window.location.assign("/");
    } else {
      mostrarEstado(mensaje || "No se pudo iniciar sesión.", false);
    }
  } catch {
    mostrarEstado("No se pudo conectar con el servidor.", false);
  }
});
