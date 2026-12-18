

// ADMINISTRACION DE USUARIOS
// EL RINCON CRIOLLO


function cargarUsuarios() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloUsuarios">

            <div class="cabecera-caja">

                <div>
                    <h3>Gestión de usuarios</h3>
                    <p>Administración del personal del restaurante</p>
                </div>

                <button type="button"
                        id="btnNuevoUsuario"
                        class="btn btn-pos-primario">

                    <i class="bi bi-person-plus"></i>
                    Nuevo usuario

                </button>

            </div>

            <div id="mensajeUsuarios"></div>

            <div id="indicadoresUsuarios"
                 class="dashboard-indicadores mb-4"></div>

            <div class="caja-panel">

                <div class="row g-3 mb-4">

                    <div class="col-md-6">

                        <div class="input-group">

                            <span class="input-group-text bg-white">

                                <i class="bi bi-search"></i>

                            </span>

                            <input type="search"
                                   id="buscarUsuario"
                                   class="form-control"
                                   placeholder="Buscar nombre, usuario o DNI...">

                        </div>

                    </div>

                    <div class="col-md-3">

                        <select id="filtroRolUsuario"
                                class="form-select">

                            <option value="">Todos los roles</option>
                            <option value="ADMIN">Administrador</option>
                            <option value="MOZO">Mozo</option>
                            <option value="COCINERO">Cocinero</option>
                            <option value="CAJERO">Cajero</option>

                        </select>

                    </div>

                    <div class="col-md-3">

                        <select id="filtroEstadoUsuario"
                                class="form-select">

                            <option value="">Todos los estados</option>
                            <option value="activo">Activos</option>
                            <option value="inactivo">Inactivos</option>

                        </select>

                    </div>

                </div>

                <div class="table-responsive">

                    <table class="table tabla-usuarios align-middle">

                        <thead>

                            <tr>
                                <th>Usuario</th>
                                <th>DNI</th>
                                <th>Correo electrónico</th>
                                <th>Rol</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>

                        </thead>

                        <tbody id="tablaUsuarios"></tbody>

                    </table>

                </div>

            </div>

            <dialog id="modalUsuario"
                    class="modal-menu-admin">

                <form id="formUsuario">

                    <div class="modal-menu-cabecera">

                        <h5 id="tituloModalUsuario"></h5>

                        <button type="button"
                                class="btn-close"
                                id="btnCerrarUsuario"></button>

                    </div>

                    <div id="errorModalUsuario"></div>

                    <div id="camposUsuario"
                         class="modal-menu-cuerpo"></div>

                    <div class="modal-menu-pie">

                        <button type="button"
                                id="btnCancelarUsuario"
                                class="btn btn-outline-secondary">

                            Cancelar

                        </button>

                        <button type="submit"
                                id="btnGuardarUsuario"
                                class="btn btn-pos-primario">

                            <i class="bi bi-check-lg"></i>
                            Guardar

                        </button>

                    </div>

                </form>

            </dialog>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloUsuarios");

    const campo = selector => raiz.querySelector(selector);

    const modal = campo("#modalUsuario");

    const formulario = campo("#formUsuario");

    let usuarios = [];

    let usuarioActual = null;

    let modo = "nuevo";

    let procesando = false;

    let datosListos = false;

    let puedeGestionarAdmin = false;


    
    // CONFIGURACION DE ROLES
    

    const roles = {

        ADMIN: ["Administrador", "rol-admin"],

        MOZO: ["Mozo", "rol-mozo"],

        COCINERO: ["Cocinero", "rol-cocinero"],

        CAJERO: ["Cajero", "rol-cajero"]

    };


    
    // MENSAJES
    

    function mensaje(texto, tipo = "danger", enModal = false) {

        const destino = campo(

            enModal

                ? "#errorModalUsuario"

                : "#mensajeUsuarios"

        );

        destino.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }


    
    // INDICADORES
    

    function mostrarIndicadores() {

        const activos = usuarios.filter(
            item => item.activo
        ).length;

        const administradores = usuarios.filter(
            item => item.rol === "ADMIN"
        ).length;

        const indicadores = [

            ["Usuarios registrados", usuarios.length,
                "people", "indicador-azul"],

            ["Usuarios activos", activos,
                "person-check", "indicador-verde"],

            ["Administradores", administradores,
                "shield-check", "indicador-amarillo"],

            ["Usuarios inactivos", usuarios.length - activos,
                "person-x", "indicador-rojo"]

        ];

        campo("#indicadoresUsuarios").innerHTML =

            indicadores.map(item => `

                <div class="indicador-turno">

                    <div class="icono-indicador-turno ${item[3]}">

                        <i class="bi bi-${item[2]}"></i>

                    </div>

                    <div>

                        <small>${item[0]}</small>

                        <h4>${item[1]}</h4>

                    </div>

                </div>

            `).join("");

    }



    // TABLA Y FILTROS
    

    function mostrarUsuarios() {

        const texto = campo("#buscarUsuario")
            .value.trim().toLowerCase();

        const rol = campo("#filtroRolUsuario").value;

        const estado = campo("#filtroEstadoUsuario").value;

        const filtrados = usuarios.filter(usuario => {

            const datos = [

                usuario.nombre,

                usuario.username,

                usuario.dni,

                usuario.email

            ].join(" ").toLowerCase();

            return (

                datos.includes(texto) &&

                (!rol || usuario.rol === rol) &&

                (!estado ||

                    (estado === "activo"
                        ? usuario.activo
                        : !usuario.activo))

            );

        });

        const tabla = campo("#tablaUsuarios");

        tabla.innerHTML = "";

        filtrados.forEach(usuario => {

            const fila = document.createElement("tr");

            const rolActual = roles[usuario.rol] ||

                [usuario.rol, "rol-desconocido"];

            const inicial = (

                usuario.nombre || usuario.username

            ).charAt(0).toUpperCase();

            fila.innerHTML = `

                <td>

                    <div class="usuario-identidad">

                        <div class="usuario-avatar">

                            ${escaparSalon(inicial)}

                        </div>

                        <div>

                            <strong>

                                ${escaparSalon(
                                    usuario.nombre || usuario.username
                                )}

                            </strong>

                            <small>

                                @${escaparSalon(usuario.username)}

                                ${usuario.es_propio
                                    ? " · Mi cuenta"
                                    : ""}

                            </small>

                        </div>

                    </div>

                </td>

                <td>${escaparSalon(usuario.dni)}</td>

                <td>${escaparSalon(usuario.email || "—")}</td>

                <td>

                    <span class="usuario-rol ${rolActual[1]}">

                        ${escaparSalon(rolActual[0])}

                    </span>

                </td>

                <td>

                    <span class="badge ${
                        usuario.activo
                            ? "text-bg-success"
                            : "text-bg-secondary"
                    }">

                        ${usuario.activo ? "Activo" : "Inactivo"}

                    </span>

                </td>

                <td>

                    <div class="acciones-menu-admin">

                        <button type="button"
                                class="btn btn-sm btn-outline-primary
                                       editar-usuario"
                                title="Editar usuario">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                                class="btn btn-sm btn-outline-warning
                                       clave-usuario"
                                title="Cambiar contraseña">

                            <i class="bi bi-key"></i>

                        </button>

                        <button type="button"
                                class="btn btn-sm
                                    ${usuario.activo
                                        ? "btn-outline-danger"
                                        : "btn-outline-success"}
                                    estado-usuario"
                                title="Activar o desactivar">

                            <i class="bi bi-power"></i>

                        </button>

                    </div>

                </td>

            `;

            const editar = fila.querySelector(".editar-usuario");

            const clave = fila.querySelector(".clave-usuario");

            const cambiarEstado = fila.querySelector(".estado-usuario");

            editar.disabled = usuario.protegido || procesando;

            clave.disabled = usuario.protegido || procesando;

            cambiarEstado.disabled =

                usuario.protegido ||

                usuario.es_propio ||

                procesando;

            editar.addEventListener("click", () => {

                abrirEditor("editar", usuario);

            });

            clave.addEventListener("click", () => {

                abrirEditor("password", usuario);

            });

            cambiarEstado.addEventListener("click", () => {

                cambiarEstadoUsuario(usuario);

            });

            tabla.appendChild(fila);

        });

        if (!filtrados.length) {

            tabla.innerHTML = `

                <tr>

                    <td colspan="6"
                        class="text-center text-muted py-4">

                        No se encontraron usuarios.

                    </td>

                </tr>

            `;

        }

    }


    
    // FORMULARIO ADMINISTRATIVO
    

    function abrirEditor(tipo, usuario = null) {

        if (procesando || !datosListos) return;

        if (usuario?.protegido) return;

        modo = tipo;

        usuarioActual = usuario;

        campo("#errorModalUsuario").innerHTML = "";

        const campos = campo("#camposUsuario");

        // CAMBIO DE CONTRASENA

        if (tipo === "password") {

            campo("#tituloModalUsuario").textContent =

                "Cambiar contraseña";

            campos.innerHTML = `

                <div class="alert alert-info">

                    Usuario:

                    <strong>
                        ${escaparSalon(usuario.username)}
                    </strong>

                </div>

                <label class="form-label">

                    Nueva contraseña

                </label>

                <input type="password"
                       id="passwordUsuario"
                       class="form-control mb-3"
                       minlength="8"
                       maxlength="128"
                       autocomplete="new-password"
                       required>

                <label class="form-label">

                    Confirmar contraseña

                </label>

                <input type="password"
                       id="confirmarPasswordUsuario"
                       class="form-control mb-3"
                       minlength="8"
                       maxlength="128"
                       autocomplete="new-password"
                       required>

                <small class="text-muted">

                    Utiliza una contraseña segura de
                    al menos ocho caracteres.

                </small>

            `;

        } else {

            campo("#tituloModalUsuario").textContent =

                usuario ? "Editar usuario" : "Nuevo usuario";

            campos.innerHTML = `

                <div class="row g-3">

                    <div class="col-md-6">

                        <label class="form-label">Nombres</label>

                        <input type="text"
                               id="nombresUsuario"
                               class="form-control"
                               maxlength="150"
                               required>

                    </div>

                    <div class="col-md-6">

                        <label class="form-label">Apellidos</label>

                        <input type="text"
                               id="apellidosUsuario"
                               class="form-control"
                               maxlength="150"
                               required>

                    </div>

                    <div class="col-md-6">

                        <label class="form-label">DNI</label>

                        <input type="text"
                               id="dniUsuario"
                               class="form-control"
                               inputmode="numeric"
                               maxlength="8"
                               pattern="[0-9]{8}"
                               required>

                    </div>

                    <div class="col-md-6">

                        <label class="form-label">

                            Nombre de usuario

                        </label>

                        <input type="text"
                               id="usernameUsuario"
                               class="form-control"
                               maxlength="150"
                               autocomplete="off"
                               required>

                    </div>

                    <div class="col-12">

                        <label class="form-label">

                            Correo electrónico

                        </label>

                        <input type="email"
                               id="emailUsuario"
                               class="form-control"
                               maxlength="254">

                    </div>

                    <div class="col-md-6">

                        <label class="form-label">Rol</label>

                        <select id="rolUsuario"
                                class="form-select"
                                required></select>

                    </div>

                    <div class="col-md-6">

                        <label class="form-label">Estado</label>

                        <select id="estadoUsuario"
                                class="form-select">

                            <option value="true">Activo</option>

                            <option value="false">Inactivo</option>

                        </select>

                    </div>

                    ${!usuario ? `

                        <div class="col-12">

                            <label class="form-label">

                                Contraseña inicial

                            </label>

                            <input type="password"
                                   id="passwordUsuario"
                                   class="form-control"
                                   minlength="8"
                                   maxlength="128"
                                   autocomplete="new-password"
                                   required>

                        </div>

                        <div class="col-12">

                            <label class="form-label">

                                Confirmar contraseña

                            </label>

                            <input type="password"
                                   id="confirmarPasswordUsuario"
                                   class="form-control"
                                   minlength="8"
                                   maxlength="128"
                                   autocomplete="new-password"
                                   required>

                        </div>

                    ` : ""}

                </div>

            `;

            const select = campo("#rolUsuario");

            Object.entries(roles).forEach(([clave, datos]) => {

                if (

                    clave === "ADMIN" &&

                    !puedeGestionarAdmin &&

                    usuario?.rol !== "ADMIN"

                ) return;

                select.add(new Option(datos[0], clave));

            });

            campo("#nombresUsuario").value =
                usuario?.first_name || "";

            campo("#apellidosUsuario").value =
                usuario?.last_name || "";

            campo("#dniUsuario").value =
                usuario?.dni || "";

            campo("#usernameUsuario").value =
                usuario?.username || "";

            campo("#emailUsuario").value =
                usuario?.email || "";

            campo("#rolUsuario").value =
                usuario?.rol || "MOZO";

            campo("#estadoUsuario").value =
                String(usuario?.activo ?? true);

            if (usuario?.es_propio) {

                campo("#rolUsuario").disabled = true;

                campo("#estadoUsuario").disabled = true;

            }

        }

        campo("#btnGuardarUsuario").disabled = false;

        modal.showModal();

    }


    
    // GUARDAR USUARIO
    

    formulario.addEventListener("submit", async event => {

        event.preventDefault();

        if (procesando || !datosListos) return;

        let datos = {};

        let url = "/api/admin/usuarios/";

        let metodo = "POST";

        if (usuarioActual) {

            url += `${usuarioActual.id}/`;

            metodo = "PATCH";

        }

        if (modo !== "password") {

            datos = {

                username: campo("#usernameUsuario").value.trim(),

                first_name: campo("#nombresUsuario").value.trim(),

                last_name: campo("#apellidosUsuario").value.trim(),

                dni: campo("#dniUsuario").value.trim(),

                email: campo("#emailUsuario").value.trim()

            };

            if (!campo("#rolUsuario").disabled) {

                datos.rol = campo("#rolUsuario").value;

            }

            if (!campo("#estadoUsuario").disabled) {

                datos.activo =
                    campo("#estadoUsuario").value === "true";

            }

        }

        if (modo === "nuevo" || modo === "password") {

            const password = campo("#passwordUsuario").value;

            const confirmacion = campo(
                "#confirmarPasswordUsuario"
            ).value;

            if (password !== confirmacion) {

                mensaje(

                    "Las contraseñas no coinciden.",

                    "danger",

                    true

                );

                return;

            }

            datos.password = password;

        }

        procesando = true;

        campo("#btnGuardarUsuario").disabled = true;

        let guardado = false;

        try {

            await peticionSalon(url, metodo, datos);

            guardado = true;

            if (!raiz.isConnected) return;

            formulario.reset();

            modal.close();

            if (

                modo === "password" &&

                usuarioActual?.es_propio

            ) {

                window.alert(
                    "Contraseña actualizada. Inicia sesión nuevamente."
                );

                cerrarSesion();

                return;

            }

            mensaje(

                modo === "password"

                    ? "Contraseña actualizada correctamente."

                    : "Usuario guardado correctamente.",

                "success"

            );

            await consultarUsuarios();

        } catch (error) {

            if (!raiz.isConnected) return;

            if (guardado) {

                datosListos = false;

                mensaje(
                    "Usuario guardado. Vuelve a abrir el módulo.",
                    "warning"
                );

            } else {

                mensaje(error.message, "danger", true);

            }

        } finally {

            procesando = false;

            campo("#btnGuardarUsuario").disabled = false;

            if (raiz.isConnected) mostrarUsuarios();

        }

    });


    
    // ACTIVAR O DESACTIVAR CUENTA
    

    async function cambiarEstadoUsuario(usuario) {

        if (

            procesando ||

            !datosListos ||

            usuario.es_propio ||

            usuario.protegido

        ) return;

        const accion = usuario.activo

            ? "desactivar"

            : "activar";

        if (!window.confirm(

            `¿Deseas ${accion} la cuenta de ${usuario.username}?`

        )) return;

        procesando = true;

        mostrarUsuarios();

        let guardado = false;

        try {

            await peticionSalon(

                `/api/admin/usuarios/${usuario.id}/`,

                "PATCH",

                {

                    activo: !usuario.activo

                }

            );

            guardado = true;

            if (!raiz.isConnected) return;

            mensaje(

                "Estado de usuario actualizado.",

                "success"

            );

            await consultarUsuarios();

        } catch (error) {

            if (raiz.isConnected) {

                if (guardado) datosListos = false;

                mensaje(

                    guardado

                        ? "Estado guardado. Vuelve a abrir el módulo."

                        : error.message,

                    guardado ? "warning" : "danger"

                );

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) mostrarUsuarios();

        }

    }


    
    // CONSULTAR USUARIOS
    

    async function consultarUsuarios() {

        const datos = await peticionSalon(

            "/api/admin/usuarios/"

        );

        if (!raiz.isConnected) return;

        usuarios = datos.usuarios;

        puedeGestionarAdmin =
            datos.puede_gestionar_admin;

        datosListos = true;

        mostrarIndicadores();

        mostrarUsuarios();

    }


    
    // EVENTOS
    

    campo("#btnNuevoUsuario")
        .addEventListener("click", () => {

            abrirEditor("nuevo");

        });

    campo("#buscarUsuario")
        .addEventListener("input", mostrarUsuarios);

    campo("#filtroRolUsuario")
        .addEventListener("change", mostrarUsuarios);

    campo("#filtroEstadoUsuario")
        .addEventListener("change", mostrarUsuarios);

    function cerrarModal() {

        if (procesando) return;

        formulario.reset();

        modal.close();

    }

    campo("#btnCerrarUsuario")
        .addEventListener("click", cerrarModal);

    campo("#btnCancelarUsuario")
        .addEventListener("click", cerrarModal);

    modal.addEventListener("cancel", event => {

        if (procesando) event.preventDefault();

        else formulario.reset();

    });

    consultarUsuarios().catch(error => {

        if (raiz.isConnected) {

            mensaje(error.message);

        }

    });

}


