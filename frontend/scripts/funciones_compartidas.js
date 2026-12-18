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

export function activarMostrarContrasenas(contrasenas, checkbox) {
  function actualizarVisibilidad() {
    contrasenas.forEach((contrasena) => {
      contrasena.type = checkbox.checked ? "text" : "password";
    });
  }

  checkbox.addEventListener("change", actualizarVisibilidad);
  actualizarVisibilidad();
}

// Activa el copiado del código de recuperación y habilita "Continuar" cuando se copia.
// estaVisible: función que indica si el código se está mostrando en ese momento.
export function activarCopiadoCodigo({
  elementoCodigo,
  botonCopiar,
  estadoCopiado,
  botonContinuar,
  estaVisible,
}) {
  function confirmarCopiado() {
    estadoCopiado.textContent = "¡Código copiado!";
    estadoCopiado.classList.add("is-success");
    botonContinuar.disabled = false;
  }

  // Copia manual (selección + Ctrl/Cmd+C)
  document.addEventListener("copy", () => {
    const codigo = elementoCodigo.textContent;
    if (estaVisible() && codigo && window.getSelection()?.toString().includes(codigo)) {
      confirmarCopiado();
    }
  });

  // Botón "Copiar código"
  botonCopiar.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(elementoCodigo.textContent);
      confirmarCopiado();
    } catch {
      estadoCopiado.textContent =
        "No se pudo copiar automáticamente; seleccioná el código y copialo manualmente.";
      estadoCopiado.classList.remove("is-success");
    }
  });
}
