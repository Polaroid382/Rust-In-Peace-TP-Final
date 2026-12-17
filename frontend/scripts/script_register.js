import { activarToggle } from "./funciones_compartidas.js";

const backend = window.BASE_URL;

const pass = document.getElementById("pass");
const toggle = document.getElementById("toggle");
const form = document.getElementById("register-form");
const statusRegistro = document.getElementById("login-status");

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

  statusRegistro.textContent = "Creando cuenta...";

  try {
    const res = await fetch(`${backend}/registrar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nombre: inputNombre,
        contrasena: inputContrasena,
      }),
    });

    const cuerpo = await res.text();

    if (!res.ok) {
      statusRegistro.textContent = cuerpo || "No se pudo registrar el usuario.";
      return;
    }

    let respuesta;
    try {
      respuesta = JSON.parse(cuerpo);
    } catch {
      statusRegistro.textContent = "El servidor devolvió una respuesta inválida.";
      return;
    }

    statusRegistro.textContent = "";
    mostrarVentanaCodigoRecuperacion(respuesta.codigo)

  } catch {
    statusRegistro.textContent = "No se pudo conectar con el servidor.";
  }
});

const ventanaCodigoRecuperacion = document.getElementById("ventana-recuperacion");
const elementoCodigo = document.getElementById("valor-codigo-recuperacion");
const botonCopiar = document.getElementById("boton-copiar-codigo");
const estadoCopiado = document.getElementById("estado-copiado");
const botonContinuar = document.getElementById("boton-continuar");

function mostrarVentanaCodigoRecuperacion(codigo) {
  elementoCodigo.textContent = codigo;
  estadoCopiado.textContent = "";
  estadoCopiado.classList.remove("is-success");
  botonContinuar.disabled = true;
  ventanaCodigoRecuperacion.showModal();
}

function confirmarCodigoCopiado() {
  estadoCopiado.textContent = "¡Código copiado!";
  estadoCopiado.classList.add("is-success");
  botonContinuar.disabled = false;
}

document.addEventListener("copy", () => {
  const seleccion = window.getSelection();
  const codigo = elementoCodigo.textContent;

  if (
    ventanaCodigoRecuperacion.open &&
    codigo &&
    seleccion?.toString().includes(codigo)
  ) {
    confirmarCodigoCopiado();
  }
});

botonCopiar.addEventListener("click", async () => {
  const codigo = elementoCodigo.textContent;
  try {
    await navigator.clipboard.writeText(codigo);
    confirmarCodigoCopiado();
  } catch {
    estadoCopiado.textContent = "No se pudo copiar automáticamente; seleccioná el código y copialo manualmente.";
    estadoCopiado.classList.remove("is-success");
  }
});

botonContinuar.addEventListener("click", () => {
  if (botonContinuar.disabled) return;
  ventanaCodigoRecuperacion.close();
  window.location.href = "/inicio";
});

ventanaCodigoRecuperacion.addEventListener("cancel", (evento) => {
  evento.preventDefault();
});
