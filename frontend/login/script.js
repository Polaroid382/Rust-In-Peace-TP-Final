const form = document.getElementById("login-form");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const inputNombre = event.target.nombre.value;
  const inputContrasena = event.target.contrasena.value;

  await fetch("http://localhost:3000/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    credentials: "include",
    body: JSON.stringify({
      nombre: inputNombre,
      contrasena: inputContrasena
    })
  })

})
