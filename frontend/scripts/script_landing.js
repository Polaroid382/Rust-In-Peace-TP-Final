//si tiene iniciado sesion muestra el nombre al costado.
//de lo contrario muestra Log in y Sign up

async function cargarPerfilUsuario() {
  const userProfileDiv = document.querySelector(".user-profile");

  try {
    const respuesta = await fetch(`${window.BASE_URL}/perfil`, {
      method: "GET",
      credentials: "include"
    });

    if (respuesta.ok) {
      const datos = await respuesta.json();
      userProfileDiv.innerHTML = `<span>${datos.nombre}</span>`;
    } else {
      userProfileDiv.innerHTML = `
        <a href="../login/login.html">Log In</a>
        <a href="../login/register.html">Sign Up</a>
      `;
    }
  } catch (error) {
    console.error("Error al verificar sesión:", error);
    userProfileDiv.innerHTML = `
      <a href="../login/login.html">Log In</a>
      <a href="../login/register.html">Sign Up</a>
    `;
  }
}

document.addEventListener("DOMContentLoaded", cargarPerfilUsuario);