//funciones compartidas por varios html y scripts

export function activarToggle(pass, toggle) {
  const icono = toggle.querySelector("img");
  toggle.addEventListener("click", () => {
    const visible = pass.type === "text";
    pass.type = visible ? "password" : "text";
    toggle.setAttribute(
      "aria-label",
      visible ? "Mostrar contraseña" : "Ocultar contraseña",
    );
    icono.src = visible
      ? "/icons/pass-visible-icono.svg"
      : "/icons/pass-novisible-icono.svg";
  });
}
