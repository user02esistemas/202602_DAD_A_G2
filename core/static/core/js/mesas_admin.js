

// ADMINISTRACION DE MESAS Y ZONAS
// EL RINCON CRIOLLO


function cargarGestionMesas() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloMesasAdmin">

            <div class="cabecera-caja">

                <div>

                    <h3>Gestión de mesas y zonas</h3>

                    <p>Distribución y capacidad del restaurante</p>

                </div>

                <div class="d-flex flex-wrap gap-2">

                    <button type="button"
                            id="btnSalonOperativo"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-grid-3x3-gap"></i>
                        Ver salón

                    </button>

                    <button type="button"
                            id="btnActualizarMesasAdmin"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-arrow-clockwise"></i>

                    </button>

                    <button type="button"
                            id="btnNuevaMesaAdmin"
                            class="btn btn-pos-primario">

                        <i class="bi bi-plus-lg"></i>
                        Nueva mesa

                    </button>

                </div>

            </div>

            <div id="mensajeMesasAdmin"></div>

            <div id="indicadoresMesasAdmin"
                 class="dashboard-indicadores mb-4"></div>

            <div class="caja-panel">

                <div class="menu-pestanas">

                    <button type="button"
                            class="menu-pestana activa"
                            data-tab="mesas">

                        <i class="bi bi-grid"></i>
                        Mesas

                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-tab="zonas">

                        <i class="bi bi-building"></i>
                        Zonas

                    </button>

                </div>

                <div class="row g-3 my-3">

                    <div class="col-md-4">

                        <input type="search"
                               id="buscarMesaAdmin"
                               class="form-control"
                               placeholder="Buscar mesa...">

                    </div>

                    <div class="col-md-4">

                        <select id="filtroZonaAdmin"
                                class="form-select"></select>

                    </div>

                    <div class="col-md-4">

                        <select id="filtroEstadoMesaAdmin"
                                class="form-select">

                            <option value="">Todos los estados</option>
                            <option value="LIBRE">Libres</option>
                            <option value="OCUPADA">Ocupadas</option>
                            <option value="RESERVADA">Reservadas</option>
                            <option value="LIMPIEZA">En limpieza</option>

                        </select>

                    </div>

                </div>

                <div id="listaMesasAdmin"></div>

            </div>

            <dialog id="modalMesasAdmin"
                    class="modal-menu-admin">

                <form id="formMesasAdmin">

                    <div class="modal-menu-cabecera">

                        <h5 id="tituloModalMesasAdmin"></h5>

                        <button type="button"
                                id="btnCerrarMesaAdmin"
                                class="btn-close"
                                aria-label="Cerrar"></button>

                    </div>

                    <div id="errorModalMesasAdmin"></div>

                    <div id="camposMesasAdmin"
                         class="modal-menu-cuerpo"></div>

                    <div class="modal-menu-pie">

                        <button type="button"
                                id="btnCancelarMesaAdmin"
                                class="btn btn-outline-secondary">

                            Cancelar

                        </button>

                        <button type="submit"
                                id="btnGuardarMesaAdmin"
                                class="btn btn-pos-primario">

                            <i class="bi bi-check-lg"></i>
                            Guardar

                        </button>

                    </div>

                </form>

            </dialog>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloMesasAdmin");

    const campo = selector => raiz.querySelector(selector);

    const modal = campo("#modalMesasAdmin");

    const formulario = campo("#formMesasAdmin");

    let mesas = [];

    let zonas = [];

    let pestana = "mesas";

    let registroActual = null;

    let tipoEditor = "mesas";

    let procesando = false;

    let consultando = false;

    let datosListos = false;


    const estados = {

        LIBRE: ["Libre", "mesa-admin-libre"],

        OCUPADA: ["Ocupada", "mesa-admin-ocupada"],

        RESERVADA: ["Reservada", "mesa-admin-reservada"],

        LIMPIEZA: ["Limpieza", "mesa-admin-limpieza"]

    };


    
    // MENSAJES
    

    function mensaje(texto, tipo = "danger", enModal = false) {

        const destino = campo(

            enModal
                ? "#errorModalMesasAdmin"
                : "#mensajeMesasAdmin"

        );

        destino.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }


    
    // INDICADORES
    

    function mostrarIndicadores() {

        const libres = mesas.filter(
            mesa => mesa.estado === "LIBRE"
        ).length;

        const ocupadas = mesas.filter(
            mesa => mesa.estado === "OCUPADA"
        ).length;

        const capacidad = mesas.reduce(
            (suma, mesa) => suma + Number(mesa.capacidad),
            0
        );

        const datos = [

            ["Total de mesas", mesas.length,
                "grid-3x3-gap", "indicador-azul"],

            ["Mesas libres", libres,
                "check-circle", "indicador-verde"],

            ["Mesas ocupadas", ocupadas,
                "people", "indicador-rojo"],

            ["Capacidad total", capacidad,
                "person", "indicador-amarillo"]

        ];

        campo("#indicadoresMesasAdmin").innerHTML =

            datos.map(item => `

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



    // FILTRO DE ZONAS
    

    function cargarFiltroZonas() {

        const select = campo("#filtroZonaAdmin");

        const seleccionado = select.value;

        select.innerHTML = "";

        select.add(new Option("Todas las zonas", ""));

        zonas.forEach(zona => {

            select.add(new Option(
                zona.nombre,
                zona.id
            ));

        });

        if (
            zonas.some(
                zona => String(zona.id) === seleccionado
            )
        ) {

            select.value = seleccionado;

        }

    }


    
    // MOSTRAR MESAS
    

    function mostrarMesas() {

        const texto = campo("#buscarMesaAdmin")
            .value.trim().toLowerCase();

        const zona = campo("#filtroZonaAdmin").value;

        const estado = campo("#filtroEstadoMesaAdmin").value;

        const filtradas = mesas.filter(mesa => {

            const descripcion =

                `mesa ${mesa.numero} ${mesa.zona_nombre}`

                .toLowerCase();

            return (

                descripcion.includes(texto) &&

                (!zona || String(mesa.zona) === zona) &&

                (!estado || mesa.estado === estado)

            );

        });

        const lista = campo("#listaMesasAdmin");

        lista.className = "mesas-admin-grid";

        lista.innerHTML = "";

        filtradas.forEach(mesa => {

            const estadoMesa = estados[mesa.estado] ||

                ["Desconocido", "mesa-admin-limpieza"];

            const bloqueada =

                mesa.tiene_comanda_activa ||

                mesa.estado === "OCUPADA";

            const tarjeta = document.createElement("article");

            tarjeta.className =
                `mesa-admin-tarjeta ${estadoMesa[1]}`;

            tarjeta.innerHTML = `

                <div class="mesa-admin-icono">

                    <i class="bi bi-grid-3x3-gap"></i>

                </div>

                <h5>Mesa ${mesa.numero}</h5>

                <small>

                    ${escaparSalon(mesa.zona_nombre)}

                </small>

                <div class="mesa-admin-capacidad">

                    <i class="bi bi-people"></i>

                    ${mesa.capacidad} personas

                </div>

                <span class="mesa-admin-estado">

                    ${estadoMesa[0]}

                </span>

                <button type="button"
                        class="btn btn-sm btn-outline-secondary
                               w-100 mt-3">

                    <i class="bi ${
                        bloqueada
                            ? "bi-lock"
                            : "bi-pencil-square"
                    }"></i>

                    ${bloqueada ? "Bloqueada" : "Editar mesa"}

                </button>

            `;

            const boton = tarjeta.querySelector("button");

            boton.disabled = bloqueada || procesando;

            boton.addEventListener("click", () => {

                abrirEditor("mesas", mesa);

            });

            lista.appendChild(tarjeta);

        });

        if (!filtradas.length) {

            lista.textContent = "No se encontraron mesas.";

        }

    }



    // MOSTRAR ZONAS
    

    function mostrarZonas() {

        const texto = campo("#buscarMesaAdmin")
            .value.trim().toLowerCase();

        const filtradas = zonas.filter(zona =>

            zona.nombre.toLowerCase().includes(texto)

        );

        const lista = campo("#listaMesasAdmin");

        lista.className = "table-responsive";

        lista.innerHTML = `

            <table class="table tabla-menu-admin align-middle">

                <thead>

                    <tr>
                        <th>Zona</th>
                        <th>Descripción</th>
                        <th>Total de mesas</th>
                        <th>Capacidad</th>
                        <th>Acciones</th>
                    </tr>

                </thead>

                <tbody></tbody>

            </table>

        `;

        const cuerpo = lista.querySelector("tbody");

        filtradas.forEach(zona => {

            const capacidad = mesas

                .filter(mesa => mesa.zona === zona.id)

                .reduce(

                    (suma, mesa) =>
                        suma + Number(mesa.capacidad),

                    0

                );

            const fila = document.createElement("tr");

            fila.innerHTML = `

                <td class="fw-bold">

                    <i class="bi bi-building me-2"></i>

                    ${escaparSalon(zona.nombre)}

                </td>

                <td>

                    ${escaparSalon(zona.descripcion || "—")}

                </td>

                <td>${zona.total_mesas}</td>

                <td>${capacidad} personas</td>

                <td>

                    <button type="button"
                            class="btn btn-sm btn-outline-primary"
                            title="Editar zona">

                        <i class="bi bi-pencil-square"></i>

                    </button>

                </td>

            `;

            fila.querySelector("button")
                .addEventListener("click", () => {

                    abrirEditor("zonas", zona);

                });

            cuerpo.appendChild(fila);

        });

        if (!filtradas.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="5"
                        class="text-center text-muted py-4">

                        No hay zonas registradas.

                    </td>

                </tr>

            `;

        }

    }


    
    // CONTROLAR PESTANAS
    

    function mostrarContenido() {

        const esMesa = pestana === "mesas";

        campo("#filtroZonaAdmin").hidden = !esMesa;

        campo("#filtroEstadoMesaAdmin").hidden = !esMesa;

        campo("#buscarMesaAdmin").placeholder = esMesa

            ? "Buscar mesa..."

            : "Buscar zona...";

        campo("#btnNuevaMesaAdmin").innerHTML = esMesa

            ? `<i class="bi bi-plus-lg"></i> Nueva mesa`

            : `<i class="bi bi-plus-lg"></i> Nueva zona`;

        if (esMesa) {

            mostrarMesas();

        } else {

            mostrarZonas();

        }

    }



    // FORMULARIOS MODALES
    

    function abrirEditor(tipo, registro = null) {

        if (
            procesando ||
            consultando ||
            !datosListos
        ) return;

        tipoEditor = tipo;

        registroActual = registro;

        campo("#errorModalMesasAdmin").innerHTML = "";

        const campos = campo("#camposMesasAdmin");

        const titulo = campo("#tituloModalMesasAdmin");

        if (tipo === "zonas") {

            titulo.textContent = registro

                ? "Editar zona"

                : "Nueva zona";

            campos.innerHTML = `

                <label class="form-label">Nombre de la zona</label>

                <input type="text"
                       id="nombreZonaAdmin"
                       class="form-control mb-3"
                       maxlength="50"
                       placeholder="Ej. Terraza"
                       required>

                <label class="form-label">Descripción</label>

                <textarea id="descripcionZonaAdmin"
                          class="form-control"
                          rows="3"></textarea>

            `;

            campo("#nombreZonaAdmin").value =
                registro?.nombre || "";

            campo("#descripcionZonaAdmin").value =
                registro?.descripcion || "";

        } else {

            if (!zonas.length) {

                mensaje(
                    "Primero debes registrar una zona.",
                    "warning"
                );

                return;

            }

            if (

                registro?.tiene_comanda_activa ||

                registro?.estado === "OCUPADA"

            ) {

                mensaje(
                    "La mesa tiene operaciones activas."
                );

                return;

            }

            titulo.textContent = registro

                ? "Editar mesa"

                : "Nueva mesa";

            campos.innerHTML = `

                <label class="form-label">Número de mesa</label>

                <input type="number"
                       id="numeroMesaAdmin"
                       class="form-control mb-3"
                       min="1"
                       max="2147483647"
                       step="1"
                       required>

                <label class="form-label">Capacidad (personas)</label>

                <input type="number"
                       id="capacidadMesaAdmin"
                       class="form-control mb-3"
                       min="1"
                       max="100"
                       step="1"
                       required>

                <label class="form-label">Zona</label>

                <select id="zonaMesaAdmin"
                        class="form-select mb-3"
                        required></select>

                <label class="form-label">Estado</label>

                <select id="estadoMesaAdmin"
                        class="form-select mb-3">

                    <option value="LIBRE">Libre</option>

                    <option value="RESERVADA">Reservada</option>

                    <option value="LIMPIEZA">Limpieza</option>

                </select>

                <small class="text-muted">

                    El estado Ocupada se asigna
                    automáticamente al abrir una comanda.

                </small>

            `;

            const select = campo("#zonaMesaAdmin");

            zonas.forEach(zona => {

                select.add(new Option(
                    zona.nombre,
                    zona.id
                ));

            });

            campo("#numeroMesaAdmin").value =

                registro?.numero ??

                Math.max(0, ...mesas.map(m => m.numero)) + 1;

            campo("#capacidadMesaAdmin").value =
                registro?.capacidad ?? 4;

            campo("#estadoMesaAdmin").value =
                registro?.estado || "LIBRE";

            if (registro) {

                select.value = registro.zona;

                campo("#numeroMesaAdmin").disabled =
                    registro.tiene_historial;

            }

        }

        modal.showModal();

    }



    // GUARDAR MESA O ZONA
    

    formulario.addEventListener("submit", async event => {

        event.preventDefault();

        if (procesando) return;

        let url = tipoEditor === "mesas"

            ? "/api/admin/mesas/"

            : "/api/admin/zonas/";

        let metodo = "POST";

        if (registroActual) {

            url += `${registroActual.id}/`;

            metodo = "PATCH";

        }

        let datos;

        if (tipoEditor === "zonas") {

            datos = {

                nombre: campo(
                    "#nombreZonaAdmin"
                ).value.trim(),

                descripcion: campo(
                    "#descripcionZonaAdmin"
                ).value.trim()

            };

        } else {

            datos = {

                capacidad: Number(
                    campo("#capacidadMesaAdmin").value
                ),

                zona: Number(
                    campo("#zonaMesaAdmin").value
                ),

                estado: campo("#estadoMesaAdmin").value

            };

            if (!campo("#numeroMesaAdmin").disabled) {

                datos.numero = Number(
                    campo("#numeroMesaAdmin").value
                );

            }

        }

        procesando = true;

        campo("#btnGuardarMesaAdmin").disabled = true;

        let guardado = false;

        try {

            await peticionSalon(url, metodo, datos);

            guardado = true;

            if (!raiz.isConnected) return;

            modal.close();

            mensaje(

                tipoEditor === "mesas"

                    ? "Mesa guardada correctamente."

                    : "Zona guardada correctamente.",

                "success"

            );

            await consultarDatos();

        } catch (error) {

            if (!raiz.isConnected) return;

            if (guardado) {

                datosListos = false;

                mensaje(
                    "Registro guardado. Actualiza el módulo.",
                    "warning"
                );

            } else {

                mensaje(error.message, "danger", true);

            }

        } finally {

            procesando = false;

            campo("#btnGuardarMesaAdmin").disabled = false;

            if (raiz.isConnected) {

                mostrarContenido();

            }

        }

    });



    // CONSULTAR DATOS REALES
    

    async function consultarDatos() {

        const datos = await Promise.all([

            peticionSalon("/api/admin/mesas/"),

            peticionSalon("/api/admin/zonas/")

        ]);

        if (!raiz.isConnected) return;

        mesas = datos[0];

        zonas = datos[1];

        datosListos = true;

        cargarFiltroZonas();

        mostrarIndicadores();

        mostrarContenido();

    }

    async function actualizarDatos() {

        if (

            procesando ||

            consultando ||

            modal.open ||

            !raiz.isConnected

        ) return;

        consultando = true;

        try {

            await consultarDatos();

        } catch (error) {

            datosListos = false;

            if (raiz.isConnected) {

                mensaje(error.message);

            }

        } finally {

            consultando = false;

        }

    }


    
    // EVENTOS
    

    raiz.querySelectorAll(".menu-pestana")
        .forEach(boton => {

            boton.addEventListener("click", () => {

                if (procesando) return;

                pestana = boton.dataset.tab;

                campo("#buscarMesaAdmin").value = "";

                raiz.querySelectorAll(".menu-pestana")
                    .forEach(item => {

                        item.classList.toggle(
                            "activa",
                            item === boton
                        );

                    });

                mostrarContenido();

            });

        });

    campo("#btnNuevaMesaAdmin")
        .addEventListener("click", () => {

            abrirEditor(pestana);

        });

    campo("#btnSalonOperativo")
        .addEventListener("click", () => {

            if (!procesando) cargarMesas();

        });

    campo("#btnActualizarMesasAdmin")
        .addEventListener("click", actualizarDatos);

    campo("#buscarMesaAdmin")
        .addEventListener("input", mostrarContenido);

    campo("#filtroZonaAdmin")
        .addEventListener("change", mostrarMesas);

    campo("#filtroEstadoMesaAdmin")
        .addEventListener("change", mostrarMesas);

    campo("#btnCerrarMesaAdmin")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    campo("#btnCancelarMesaAdmin")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    modal.addEventListener("cancel", event => {

        if (procesando) event.preventDefault();

    });



    // ACTUALIZACION AUTOMATICA
    

    const intervalo = intervaloTiempoReal(

        ["mesas", "comandas", "cobro"],

        () => {

            if (!raiz.isConnected) {

                clearInterval(intervalo);

                return;

            }

            return actualizarDatos();

        },

        5000

    );

    actualizarDatos();

}
