
const formulario = document.getElementById("formLogin");
const mensaje = document.getElementById("mensaje");
const boton = document.getElementById("btnLogin");

formulario.addEventListener("submit", async function (event) {

    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    mensaje.classList.add("d-none");

    boton.disabled = true;
    boton.textContent = "Verificando...";

    try {

        // 1. AUTENTICACION JWT

        const respuesta = await fetch("/api/auth/login/", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                username: username,
                password: password
            })

        });

        const datos = await respuesta.json();

        if (!respuesta.ok || !datos.access) {

            throw new Error(
                datos.detail || "Usuario o contraseña incorrectos."
            );

        }

        // 2. CONSULTAR PERFIL DEL USUARIO

        const respuestaPerfil = await fetch("/api/mi-perfil/", {

            headers: {
                "Authorization": `Bearer ${datos.access}`
            }

        });

        const perfil = await respuestaPerfil.json();

        if (!respuestaPerfil.ok) {

            throw new Error(
                perfil.error || "No se pudo identificar el perfil."
            );

        }

        // 3. VALIDAR ROL

        const roles = ["ADMIN", "MOZO", "COCINERO", "CAJERO"];

        if (!roles.includes(perfil.rol)) {

            throw new Error("Rol de usuario no autorizado.");

        }

        // 4. GUARDAR SESION

        sessionStorage.setItem("access", datos.access);

        sessionStorage.removeItem("refresh");

        if (datos.refresh) {
            sessionStorage.setItem("refresh", datos.refresh);
        }

        // 5. REDIRIGIR AL PANEL

        window.location.replace("/web/panel/");

    } catch (error) {

        sessionStorage.removeItem("access");
        sessionStorage.removeItem("refresh");

        mensaje.classList.remove("d-none", "alert-success");
        mensaje.classList.add("alert-danger");

        mensaje.textContent = error.message;

    } finally {

        boton.disabled = false;
        boton.textContent = "Iniciar sesión";

    }

});
