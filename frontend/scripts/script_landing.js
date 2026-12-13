async function cargarPerfilUsuario() {
  const userProfileDiv = document.querySelector(".user-profile");

  try {
    const respuesta = await fetch("http://localhost:3000/perfil", {
      method: "GET",
      credentials: "include"
    });

    if (respuesta.ok) {
      const datos = await respuesta.json();
      userProfileDiv.innerHTML = `<span>Hola, ${datos.nombre}</span>`;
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