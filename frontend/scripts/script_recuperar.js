const formRecuperacion = document.getElementById("recovery-form");
const ventanaRecuperacion = document.getElementById("ventana-recuperacion");
const usuarioARecuperar = document.getElementById("usuario-recuperar");
const formVerificacion = document.getElementById("recovery-form-modal");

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
  const inputNombre = document.getElementById("usuario-recuperar").textContent;
  const statusVerificacion = document.getElementById("status-verificacion");
  statusVerificacion.textContent = "Verificando codigo de recuparación...";
  try {

    const res = await fetch("http://localhost:3000/verificar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nombre: inputNombre,
        codigo: event.target.codigoRecuperacion.value,
      }),
    });
    const contenido = await res.json();
    if (!res.ok) {
      statusVerificacion.textContent = contenido.mensaje || "Ocurrió un error al verificar el código de recuperación";
      console.log(res.status, contenido.mensaje);
      return;
    }
    statusVerificacion.textContent = ""
    console.log("Código de recuperación verificado correctamente para el usuario:", contenido.nombre, contenido.mensaje);
  } catch (error) { console.log(error) };
  });
