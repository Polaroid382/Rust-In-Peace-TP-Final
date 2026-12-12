//funciones compartidas por varios html y scripts

export function activarToggle(pass, toggle) {
  const icono = toggle.querySelector("img");

  function actualizarEstado() {
    const visible = pass.type === "text";
    toggle.setAttribute(
      "aria-label",
      visible ? "Ocultar contraseña" : "Mostrar contraseña",
    );
    icono.src = visible
      ? "/icons/pass-visible-icono.svg"
      : "/icons/pass-novisible-icono.svg";
  }

  toggle.addEventListener("click", () => {
    pass.type = pass.type === "text" ? "password" : "text";
    actualizarEstado();
  });

  actualizarEstado();
}
