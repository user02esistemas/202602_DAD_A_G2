

// INTERFAZ GENERAL
// EL RINCON CRIOLLO


(function () {

    
    // MOSTRAR Y OCULTAR CONTRASENA
    

    const password = document.getElementById("password");

    const botonPassword = document.getElementById(
        "btnMostrarPassword"
    );

    const iconoPassword = document.getElementById(
        "iconoPassword"
    );

    if (password && botonPassword && iconoPassword) {

        botonPassword.addEventListener("click", () => {

            const mostrar = password.type === "password";

            password.type = mostrar
                ? "text"
                : "password";

            iconoPassword.className = mostrar
                ? "bi bi-eye-slash"
                : "bi bi-eye";

            botonPassword.setAttribute(
                "aria-label",
                mostrar
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
            );

            botonPassword.setAttribute(
                "aria-pressed",
                String(mostrar)
            );

        });

    }


    
    // RELOJ DEL PANEL
    

    const reloj = document.getElementById(
        "relojSuperior"
    );

    if (reloj) {

        const formatoHora = new Intl.DateTimeFormat(
            "es-PE",
            {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
                timeZone: "America/Lima"
            }
        );

        function actualizarReloj() {

            reloj.textContent = formatoHora.format(
                new Date()
            );

        }

        actualizarReloj();

        setInterval(actualizarReloj, 1000);

    }


    
    // MENU RESPONSIVE
    

    const sidebar = document.getElementById(
        "sidebarRestaurante"
    );

    const botonMenu = document.getElementById(
        "btnMenuMovil"
    );

    const menu = document.getElementById(
        "menuLateral"
    );

    if (sidebar && botonMenu && menu) {

        function cambiarMenu(abierto) {

            sidebar.classList.toggle(
                "rc-menu-abierto",
                abierto
            );

            botonMenu.setAttribute(
                "aria-expanded",
                String(abierto)
            );

            botonMenu.setAttribute(
                "aria-label",
                abierto
                    ? "Cerrar menú"
                    : "Abrir menú"
            );

            botonMenu.innerHTML = abierto

                ? '<i class="bi bi-x-lg"></i>'

                : '<i class="bi bi-list"></i>';

        }

        botonMenu.addEventListener("click", () => {

            cambiarMenu(

                !sidebar.classList.contains(
                    "rc-menu-abierto"
                )

            );

        });

        menu.addEventListener("click", event => {

            if (event.target.closest(".menu-opcion")) {

                cambiarMenu(false);

            }

        });

        document.addEventListener("keydown", event => {

            if (

                event.key === "Escape" &&

                sidebar.classList.contains(
                    "rc-menu-abierto"
                )

            ) {

                cambiarMenu(false);

                botonMenu.focus();

            }

        });

    }

})();
