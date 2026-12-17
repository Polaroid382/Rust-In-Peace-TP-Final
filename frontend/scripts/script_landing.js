const backend = window.BASE_URL;

async function cargarPerfilUsuario() {
  const userProfileDiv = document.querySelector(".user-profile");

  try {
    const respuesta = await fetch(`${backend}/perfil`, {
      method: "GET",
      credentials: "include",
    });

    if (respuesta.ok) {
      const datos = await respuesta.json();


      userProfileDiv.innerHTML = `
        <div class="dropdown-usuario">
          <span id="btn-usuario" class="nombre-usuario"></span>
          <div id="menu-usuario" class="dropdown-contenido oculto">
            <div class="dropdown-header">MI CUENTA</div>
            <button id="btn-cerrar-sesion">Cerrar sesión</button>
          </div>
        </div>
      `;

      const btnUsuario = document.getElementById("btn-usuario");
      // El nombre lo elige cada usuario: con textContent se muestra tal cual y nunca
      // se interpreta como HTML (con innerHTML, un nombre como "<img onerror=...>" ejecutaría código).
      btnUsuario.textContent = `${datos.nombre} ▾`;
      const menuUsuario = document.getElementById("menu-usuario");
      const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");

      // Abre o cierra el menú al tocar el nombre
      btnUsuario.addEventListener("click", (e) => {
        e.stopPropagation();
        menuUsuario.classList.toggle("oculto");
      });

      // Cierra el menú si tocas en cualquier otro lado de la pantalla
      document.addEventListener("click", () => {
        menuUsuario.classList.add("oculto");
      });

      // Cierra sesion la toca el boton
     btnCerrarSesion.addEventListener("click", async () => {
      try {
        const res = await fetch(`${backend}/logout`, {
          method: "POST",
          credentials: "include"
        });

          if (res.ok) {
            window.location.reload(); // Recarga y vuelve a mostrar Iniciar Sesión / Registrate!
          }
        } catch (error) {
          console.error("Error al intentar cerrar sesión:", error);
        }
      });
    } else {

      userProfileDiv.innerHTML = `
        <a href="/inicio">Iniciar Sesión</a>
        <a href="/registros">Registrate</a>
      `;
    }
  } catch (error) {
    console.error("Error al verificar sesión:", error);


    userProfileDiv.innerHTML = `
      <a href="/inicio">Iniciar Sesión</a>
      <a href="/registros">Registrate</a>
    `;
  }
}

async function cargarHeader() {
  const header = document.getElementById("site-header");
  if (!header) return;

  const respuesta = await fetch("/landing/header.html");
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar el encabezado: ${respuesta.status}`);
  }

  header.innerHTML = await respuesta.text();
  await cargarPerfilUsuario();
}

document.addEventListener("DOMContentLoaded", () => {
  cargarHeader().catch((error) => {
    console.error("Error al cargar el encabezado:", error);
  });
});
