const backend = window.BASE_URL;

const formRecuperacion = document.getElementById("recovery-form");
const ventanaRecuperacion = document.getElementById("ventana-recuperacion");
const usuarioARecuperar = document.getElementById("usuario-recuperar");
const formVerificacion = document.getElementById("recovery-form-modal");
const formNuevaContrasena = document.getElementById("recovery-form-nueva");
const pasoNuevoCodigo = document.getElementById("paso-nuevo-codigo");


// Se guardan en memoria entre el paso 1 y el 2
let nombreVerificado = "";
let codigoVerificado = "";


formRecuperacion.addEventListener("submit", async (event) => {
  event.preventDefault();
  const inputNombre = event.target.usuario.value;

  const statusRecuperacion = document.getElementById("recovery-status");
  statusRecuperacion.textContent = "Verificando usuario...";

  try {
    const res = await fetch("http://localhost:3000/recuperar", {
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
  } catch (error) { console.log(error) };
});

formVerificacion.addEventListener("submit", async (event) => {
  event.preventDefault();
  const statusVerificacion = document.getElementById("status-verificacion");
  statusVerificacion.textContent = "Verificando código de recuperación...";

  const nombre = usuarioARecuperar.textContent;
  const codigo = event.target.codigoRecuperacion.value.trim();

  try {
    const res = await fetch("http://localhost:3000/verificar", {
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
    const res = await fetch("http://localhost:3000/cambiar-contrasena", {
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
    document.getElementById("valor-nuevo-codigo").textContent = contenido.codigo;
    pasoNuevoCodigo.hidden = false;
  } catch {
    status.textContent = "No se pudo conectar con el servidor.";
  }
});

document.getElementById("boton-ir-login").addEventListener("click", () => {
  window.location.href = "/inicio";
});

// Que no se pueda cerrar el modal con Esc mientras se muestra el código nuevo
ventanaRecuperacion.addEventListener("cancel", (e) => {
  if (!pasoNuevoCodigo.hidden) e.preventDefault();
});
