
// CONFIGURACION DE PANELES SEGUN ROL


const paneles = {

    ADMIN: {

        titulo: "Panel del administrador",

        descripcion: "Administra y supervisa las operaciones del restaurante.",

        modulos: [

            ["Inicio", "house-door", "Resumen general del restaurante."],

            ["Mesas", "grid-3x3-gap", "Supervisión del estado de las mesas."],

            ["Menú y categorías", "book", "Administración de platos y categorías."],

            ["Inventario", "boxes", "Control de insumos y stock."],

            ["Recetas", "clipboard-list", "Gestión de ingredientes por plato."],

            ["Reportes", "bar-chart-line", "Ventas, ranking y tiempos de preparación."],

            ["Usuarios", "people", "Administración de usuarios y roles."]

        ]

    },

    MOZO: {

        titulo: "Panel del mozo",

        descripcion: "Gestiona la atención de mesas y los pedidos de los clientes.",

        modulos: [

            ["Inicio", "house-door", "Panel principal de atención."],

            ["Mesas", "grid-3x3-gap", "Consulta y selección de mesas disponibles."],

            ["Comandas", "receipt", "Registro y seguimiento de pedidos."],

            ["Menú", "book", "Catálogo de platos y bebidas."]

        ]

    },

        
    COCINERO: {

        titulo: "Panel de cocina KDS",

        descripcion: "Control y preparación de pedidos del restaurante.",

        modulos: [

            [
                "Inicio",
                "house-door",
                "Panel principal de cocina."
            ],

            [
                "Cocina KDS",
                "fire",
                "Monitor de pedidos pendientes, en preparación y listos."
            ]

        ]

    },


    
CAJERO: {

    titulo: "Panel de caja",

    descripcion: "Gestiona los cobros, turnos y arqueos del restaurante.",

    modulos: [

        [
            "Inicio",
            "house-door",
            "Panel principal de caja."
        ],

        [
            "Caja y cobros",
            "cash-stack",
            "Comandas pendientes de pago y registro de cobros."
        ],

        [
            "Turno de caja",
            "wallet2",
            "Apertura, ventas, arqueo y cierre de turno."
        ]

    ]

}


};



// CERRAR SESION


function cerrarSesion() {

    sessionStorage.removeItem("access");
    sessionStorage.removeItem("refresh");

    window.location.replace("/web/");

}



// VALIDAR USUARIO



async function iniciarPanel() {

    const token = sessionStorage.getItem("access");

    if (!token) {

        cerrarSesion();
        return;

    }

    try {

        const respuesta = await fetch("/api/mi-perfil/", {

            headers: {
                "Authorization": `Bearer ${token}`
            }

        });

        if (!respuesta.ok) {

            throw new Error("Sesión no válida.");

        }

        const perfil = await respuesta.json();

        const configuracion = paneles[perfil.rol];

        if (!configuracion) {

            throw new Error("Rol no autorizado.");

        }

        // REGISTRAR ROL DEL USUARIO

        document.getElementById("sistemaPanel").dataset.rol =
            perfil.rol;

        // DATOS DEL USUARIO

        document.getElementById("nombreSidebar").textContent =
            perfil.nombre;

        document.getElementById("rolSidebar").textContent =
            perfil.rol;

        document.getElementById("rolSuperior").textContent =
            perfil.rol;

        document.getElementById("tituloPanel").textContent =
            configuracion.titulo;

        document.getElementById("bienvenida").textContent =
            `Bienvenido, ${perfil.nombre}`;

        document.getElementById("descripcionPanel").textContent =
            configuracion.descripcion;

        // CREAR MODULOS

        construirMenu(configuracion.modulos);

        document.getElementById("cargando")
            .classList.add("d-none");

        document.getElementById("sistemaPanel")
            .classList.remove("d-none");

        // ABRIR MODULO SEGUN ROL

        try {

            if (perfil.rol === "ADMIN") {

                abrirModulo("Inicio");

            } else if (perfil.rol === "COCINERO") {

                abrirModulo("Cocina KDS");

            }

        } catch (errorModulo) {

            console.error(
                "Error al cargar el módulo:",
                errorModulo
            );

            const contenido = document.getElementById(
                "contenidoModulo"
            );

            contenido.textContent =
                "No se pudo cargar el módulo inicial.";

            document.getElementById("tarjetasModulos")
                .classList.remove("d-none");

        }

    } catch (error) {

        console.error(error);

        cerrarSesion();

    }

}



// CREAR MENU Y TARJETAS


function construirMenu(modulos) {

    const menu = document.getElementById("menuLateral");

    const tarjetas = document.getElementById("tarjetasModulos");

    menu.innerHTML = "";

    tarjetas.innerHTML = "";

    modulos.forEach((modulo, indice) => {

        const [nombre, icono, descripcion] = modulo;

        const opcion = document.createElement("button");

        opcion.className = "menu-opcion";

        if (indice === 0) {

            opcion.classList.add("activa");

        }

        opcion.innerHTML = `
            <i class="bi bi-${icono}"></i>
            <span>${nombre}</span>
        `;

        opcion.addEventListener("click", () => {

            abrirModulo(nombre);

        });

        menu.appendChild(opcion);

        if (nombre !== "Inicio") {

            const columna = document.createElement("div");

            columna.className = "col-12 col-md-6 col-xl-4";

            columna.innerHTML = `
                <button class="tarjeta-modulo">

                    <div class="icono-modulo">
                        <i class="bi bi-${icono}"></i>
                    </div>

                    <h5>${nombre}</h5>

                    <p>${descripcion}</p>

                </button>
            `;

            columna.querySelector("button")
                .addEventListener("click", () => {

                    abrirModulo(nombre);

                });

            tarjetas.appendChild(columna);

        }

    });

}


// NAVEGACION ENTRE MODULOS

function abrirModulo(nombre) {

    const contenido = document.getElementById("contenidoModulo");

    const tarjetas = document.getElementById("tarjetasModulos");

    document.querySelectorAll(".menu-opcion")
        .forEach(opcion => {

            opcion.classList.toggle(
                "activa",
                opcion.textContent.trim() === nombre
            );

        });

    // DASHBOARD EXCLUSIVO DEL ADMINISTRADOR

    if (

        nombre === "Inicio" &&

        document.getElementById(
            "sistemaPanel"
        ).dataset.rol === "ADMIN"

    ) {

        document.getElementById(
            "tarjetasModulos"
        ).classList.add("d-none");

        cargarDashboard();

        return;

    }

    if (nombre === "Inicio") {

        tarjetas.classList.remove("d-none");

        contenido.innerHTML = "";

        return;

    }

    tarjetas.classList.add("d-none");

    // ADMINISTRACION DE MESAS Y ZONAS

    if (

        nombre === "Mesas" &&

        document.getElementById("sistemaPanel")
            .dataset.rol === "ADMIN"

    ) {

        cargarGestionMesas();

        return;

    }


    // SALON OPERATIVO DEL MOZO

    if (nombre === "Mesas" || nombre === "Comandas") {

        cargarMesas();

        return;

    }

    if (nombre === "Menú") {

        mostrarCatalogoPedidos();

        return;

    }

    // ADMINISTRACION DEL MENU

    if (nombre === "Menú y categorías") {

        cargarGestionMenu();

        return;

    }

    // ADMINISTRACION DE INVENTARIO

    if (nombre === "Inventario") {

        cargarInventario();

        return;

    }

    // GESTION DE RECETAS

    if (nombre === "Recetas") {

        cargarRecetas();

        return;

    }

    // ADMINISTRACION DE USUARIOS

    if (nombre === "Usuarios") {

        cargarUsuarios();

        return;

    }

    // REPORTES ESTADISTICOS

    if (nombre === "Reportes") {

        cargarReportes();

        return;

    }

    // MODULO DE CAJA Y COBROS

    if (nombre === "Caja y cobros") {

        cargarCaja();

        return;

    }


    // MODULO DE TURNOS

    if (nombre === "Turno de caja") {

        cargarTurno();

        return;

    }
    // MODULO DE COCINA

    if (nombre === "Cocina KDS") {

    cargarCocina();

    return;

    }

    contenido.innerHTML = `
        <div class="card border-0 shadow-sm">

            <div class="card-body p-4">

                <h3>${nombre}</h3>

                <p class="text-muted mb-0">
                    Módulo pendiente de integración.
                </p>

            </div>

        </div>
    `;

}



// INICIAR APLICACION


document.getElementById("btnSalir")
    .addEventListener("click", cerrarSesion);

iniciarPanel();

