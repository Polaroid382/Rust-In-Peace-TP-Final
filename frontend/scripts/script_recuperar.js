import {
  activarCopiadoCodigo,
  activarMostrarContrasenas,
} from "./funciones_compartidas.js";

const backend = window.BASE_URL;

const formRecuperacion = document.getElementById("recovery-form");
const ventanaRecuperacion = document.getElementById("ventana-recuperacion");
const usuarioARecuperar = document.getElementById("usuario-recuperar");
const formVerificacion = document.getElementById("recovery-form-modal");
const formNuevaContrasena = document.getElementById("recovery-form-nueva");
const mostrarContrasenas = document.getElementById("mostrar-contrasenas");
const camposContrasena = [
  formNuevaContrasena.elements.nuevaContrasena,
  formNuevaContrasena.elements.confirmar,
];
const pasoNuevoCodigo = document.getElementById("paso-nuevo-codigo");
const elementoCodigo = document.getElementById("valor-nuevo-codigo");
const botonCopiar = document.getElementById("boton-copiar-codigo");
const estadoCopiado = document.getElementById("estado-copiado");
const botonContinuar = document.getElementById("boton-continuar");

let nombreVerificado = "";
let codigoVerificado = "";

activarMostrarContrasenas(camposContrasena, mostrarContrasenas);

formRecuperacion.addEventListener("submit", async (event) => {
  event.preventDefault();
  const inputNombre = event.target.usuario.value;

  const statusRecuperacion = document.getElementById("recovery-status");
  statusRecuperacion.textContent = "Verificando usuario...";

  try {
    const res = await fetch(`${backend}/recuperar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nombre: inputNombre,
      }),
    });

    const contenido = await res.json();

    if (!res.ok) {
      statusRecuperacion.textContent = contenido.mensaje || "Ocurrió un error al solicitar la recuperación";
      console.log(res.status, contenido.mensaje);
      return;
    }
    usuarioARecuperar.textContent = contenido.nombre;
    statusRecuperacion.textContent = "";
    ventanaRecuperacion.showModal();
  } catch (error) {
    console.log(error);
    statusRecuperacion.textContent = "No se pudo conectar con el servidor.";
  }
});

formVerificacion.addEventListener("submit", async (event) => {
  event.preventDefault();
  const statusVerificacion = document.getElementById("status-verificacion");
  statusVerificacion.textContent = "Verificando código de recuperación...";

  const nombre = usuarioARecuperar.textContent;
  const codigo = event.target.codigoRecuperacion.value.trim();

  try {
    const res = await fetch(`${backend}/verificar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, codigo }),
    });
    const contenido = await res.json();

    if (!res.ok) {
      statusVerificacion.textContent = contenido.mensaje || "Ocurrió un error al verificar el código de recuperación";
      return;
    }

    nombreVerificado = nombre;
    codigoVerificado = codigo;
    statusVerificacion.textContent = "";
    formVerificacion.hidden = true;
    document.getElementById("usuario-nueva").textContent = nombre;
    formNuevaContrasena.hidden = false;
  } catch {
    statusVerificacion.textContent = "No se pudo conectar con el servidor.";
  }
});

formNuevaContrasena.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.getElementById("status-nueva");
  const nuevaContrasena = event.target.nuevaContrasena.value;

  if (nuevaContrasena !== event.target.confirmar.value) {
    status.textContent = "Las contraseñas no coinciden.";
    return;
  }

  status.textContent = "Actualizando contraseña...";
  try {
    const res = await fetch(`${backend}/cambiar-contrasena`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: nombreVerificado, codigo: codigoVerificado, nuevaContrasena }),
    });
    const contenido = await res.json();

    if (!res.ok) {
      status.textContent = contenido.mensaje || "No se pudo cambiar la contraseña.";
      return;
    }

    // Limpio lo sensible de memoria
    codigoVerificado = "";
    status.textContent = "";
    formNuevaContrasena.hidden = true;
    mostrarCodigoNuevo(contenido.codigo);
  } catch {
    status.textContent = "No se pudo conectar con el servidor.";
  }
});

function mostrarCodigoNuevo(codigo) {
  elementoCodigo.textContent = codigo;
  estadoCopiado.textContent = "";
  estadoCopiado.classList.remove("is-success");
  botonContinuar.disabled = true;
  pasoNuevoCodigo.hidden = false;
}

activarCopiadoCodigo({
  elementoCodigo,
  botonCopiar,
  estadoCopiado,
  botonContinuar,
  estaVisible: () => pasoNuevoCodigo.hidden === false,
});

botonContinuar.addEventListener("click", () => {
  if (botonContinuar.disabled) return;
  window.location.href = "/inicio";
});

ventanaRecuperacion.addEventListener("cancel", (e) => {
  if (!pasoNuevoCodigo.hidden) e.preventDefault();
  if (!formNuevaContrasena.hidden) e.preventDefault(); //estas dos sentencias impiden que los modal se cierren si el usuario apreta esc por error
});
