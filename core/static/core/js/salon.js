

// MODULO DE SALON Y MESAS


async function peticionSalon(url, metodo = "GET", datos = null) {

    const token = sessionStorage.getItem("access");

    if (!token) {
        cerrarSesion();
        throw new Error("Sesion no valida.");
    }

    const opciones = {
        method: metodo,
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(url, opciones);

    if (respuesta.status === 401) {
        cerrarSesion();
        throw new Error("La sesion ha expirado.");
    }

    const resultado = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(
            resultado.error ||
            resultado.detail ||
            JSON.stringify(resultado)
        );
    }

    return resultado;
}


// PROTEGER TEXTOS MOSTRADOS EN HTML

function escaparSalon(valor) {

    const elemento = document.createElement("div");

    elemento.textContent = String(valor ?? "");

    return elemento.innerHTML;

}


// CONFIGURACION DE ESTADOS

const estadosMesa = {

    LIBRE: {
        clase: "mesa-libre",
        icono: "check-circle"
    },

    OCUPADA: {
        clase: "mesa-ocupada",
        icono: "people-fill"
    },

    RESERVADA: {
        clase: "mesa-reservada",
        icono: "calendar-check"
    },

    LIMPIEZA: {
        clase: "mesa-limpieza",
        icono: "stars"
    }

};



// CARGAR PLANO DE MESAS


async function cargarMesas(mesaSeleccionadaId = null) {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `
        <div id="moduloSalon">

            <div class="d-flex justify-content-between
                        align-items-center mb-4">

                <div>
                    <h3 class="titulo-modulo">Plano de mesas</h3>
                    <p class="text-muted mb-0">
                        Gestión del salón del restaurante
                    </p>

                    <small class="text-success">
                        <i class="bi bi-broadcast"></i>
                        Actualización automática cada 5 segundos
                    </small>
                </div>

                <button type="button"
                        id="btnActualizarMesas"
                        class="btn btn-outline-success">

                    <i class="bi bi-arrow-clockwise"></i>
                    Actualizar

                </button>

            </div>

            <div class="row g-3 mb-4" id="resumenMesas"></div>

            <div id="mensajeSalon"></div>

            <div class="plano-mesas" id="planoMesas">

                <p class="text-muted">Cargando mesas...</p>

            </div>

            <div id="detalleMesa" class="mt-4"></div>

        </div>
    `;

    const raiz = document.getElementById("moduloSalon");

    raiz.querySelector("#btnActualizarMesas")
        .addEventListener("click", () => cargarMesas());

    try {

        const datos = await peticionSalon(
            "/api/mesas/estado-actual/"
        );

        const mesas = Array.isArray(datos)
            ? datos
            : datos.mesas ?? datos.results ?? datos.data;

        if (!Array.isArray(mesas)) {
            throw new Error("Formato de mesas no reconocido.");
        }

        if (!raiz.isConnected) return;

        mostrarResumenMesas(mesas, raiz);

        mostrarPlanoMesas(mesas, raiz);

        activarActualizacionSalon(raiz, mesas);

        if (mesaSeleccionadaId !== null) {

    const mesaSeleccionada = mesas.find(

        mesa => String(mesa.id ?? mesa.mesa_id) ===
                String(mesaSeleccionadaId)

    );

    if (
        mesaSeleccionada &&
        mesaSeleccionada.estado === "OCUPADA"
    ) {

        await seleccionarMesa(mesaSeleccionada, raiz);

    }

}

    } catch (error) {

        if (!raiz.isConnected) return;

        raiz.querySelector("#planoMesas").innerHTML = "";

        mostrarErrorSalon(error.message, raiz);

    }

}



// RESUMEN DE ESTADOS


function mostrarResumenMesas(mesas, raiz) {

    const resumen = raiz.querySelector("#resumenMesas");

    resumen.innerHTML = "";

    Object.keys(estadosMesa).forEach(estado => {

        const cantidad = mesas.filter(
            mesa => mesa.estado === estado
        ).length;

        const columna = document.createElement("div");

        columna.className = "col-6 col-lg-3";

        columna.innerHTML = `
            <div class="resumen-mesa ${estadosMesa[estado].clase}">

                <i class="bi bi-${estadosMesa[estado].icono}"></i>

                <div>

                    <small>${estado}</small>

                    <h3>${cantidad}</h3>

                </div>

            </div>
        `;

        resumen.appendChild(columna);

    });

}



// MOSTRAR TARJETAS DE MESAS


function mostrarPlanoMesas(mesas, raiz) {

    const plano = raiz.querySelector("#planoMesas");

    plano.innerHTML = "";

    mesas.forEach(mesa => {

        const configuracion = estadosMesa[mesa.estado];

        const clase = configuracion
            ? configuracion.clase
            : "mesa-limpieza";

        const numero = mesa.numero ?? mesa.numero_mesa;

        const zona = typeof mesa.zona === "object"
            ? mesa.zona?.nombre
            : mesa.zona;

        const tarjeta = document.createElement("button");

        tarjeta.type = "button";

        tarjeta.className = `tarjeta-mesa ${clase}`;

        tarjeta.innerHTML = `
            <div class="icono-mesa">
                <i class="bi bi-grid-3x3-gap-fill"></i>
            </div>

            <h5>Mesa ${escaparSalon(numero)}</h5>

            <p>
                <i class="bi bi-people"></i>
                ${escaparSalon(mesa.capacidad)} personas
            </p>

            <small>${escaparSalon(zona ?? "Salon")}</small>

            <span class="estado-mesa">
                ${escaparSalon(mesa.estado)}
            </span>
        `;

        tarjeta.addEventListener("click", () => {
            seleccionarMesa(mesa, raiz);
        });

        plano.appendChild(tarjeta);

    });

    if (mesas.length === 0) {
        plano.textContent = "No hay mesas registradas.";
    }

}



// SELECCIONAR MESA


async function seleccionarMesaInterna(mesa, raiz) {

    const mesaId = mesa.id ?? mesa.mesa_id;

    const numero = mesa.numero ?? mesa.numero_mesa;

    const detalle = raiz.querySelector("#detalleMesa");

    raiz.querySelector("#mensajeSalon").innerHTML = "";

    if (mesaId === undefined || mesaId === null) {
        mostrarErrorSalon("No se encontro el ID de la mesa.", raiz);
        return;
    }

    if (mesa.estado === "LIBRE") {

        const confirmar = window.confirm(
            `¿Deseas abrir una comanda para la mesa ${numero}?`
        );

        if (!confirmar) return;

        const botones = raiz.querySelectorAll(".tarjeta-mesa");

        botones.forEach(boton => boton.disabled = true);

        try {

            await peticionSalon(
                "/api/comandas/",
                "POST",
                {
                    mesa_id: mesaId
                }
            );

            if (!raiz.isConnected) return;

            alert("Comanda abierta correctamente.");

            await cargarMesas(MesasId);

        } catch (error) {

            if (raiz.isConnected) {
                mostrarErrorSalon(error.message, raiz);
            }

        } finally {

            botones.forEach(boton => boton.disabled = false);

        }

    } else if (mesa.estado === "OCUPADA") {

        detalle.innerHTML = `
            <p class="text-muted">
                Consultando comanda activa...
            </p>
        `;

        try {

            const datos = await peticionSalon(
                `/api/mesas/${mesaId}/comanda-activa/`
            );

            if (!raiz.isConnected) return;

            mostrarDetalleComanda(datos, raiz);

        } catch (error) {

            detalle.innerHTML = "";

            mostrarErrorSalon(error.message, raiz);

        }

    } else if (mesa.estado === "RESERVADA") {

        detalle.innerHTML = `
            <div class="alert alert-warning">
                La mesa ${escaparSalon(numero)} esta reservada.
            </div>
        `;

    } else if (mesa.estado === "LIMPIEZA") {

        detalle.innerHTML = `
            <div class="alert alert-secondary">
                La mesa ${escaparSalon(numero)} esta en limpieza.
            </div>
        `;

    }

}



// MOSTRAR COMANDA ACTIVA


function mostrarDetalleComanda(datos, raiz, desplazar = true) {

    raiz.dataset.detalleActual = JSON.stringify(datos);

    raiz.dataset.comandaVisible = datos.comanda_id ?? "";

    const detalle = raiz.querySelector("#detalleMesa");

    if (!datos.comanda_activa) {

        detalle.innerHTML = `
            <div class="alert alert-warning">
                La mesa no tiene una comanda activa.
            </div>
        `;

        return;

    }

    const filas = datos.platos.map(plato => `

        <tr>

            <td>${escaparSalon(plato.plato)}</td>

            <td>${escaparSalon(plato.cantidad)}</td>

            <td>${escaparSalon(plato.observacion || "-")}</td>

            <td>${escaparSalon(plato.estado)}</td>

            <td>S/ ${escaparSalon(plato.subtotal)}</td>

        </tr>

    `).join("");

    detalle.innerHTML = `

        <div class="card border-0 shadow-sm">

            <div class="card-body p-4">

                <div class="d-flex justify-content-between
                            align-items-center mb-3">

                    <div>

                        <h4>Mesa ${escaparSalon(datos.mesa)}</h4>

                        <p class="text-muted mb-0">

                            Comanda N° ${escaparSalon(datos.comanda_id)}

                        </p>

                    </div>

                    <span class="badge text-bg-success">

                        ${escaparSalon(datos.estado_comanda)}

                    </span>

                </div>

                <div class="table-responsive">

                    <table class="table align-middle">

                        <thead>

                            <tr>
                                <th>Plato</th>
                                <th>Cantidad</th>
                                <th>Observacion</th>
                                <th>Estado</th>
                                <th>Subtotal</th>
                            </tr>

                        </thead>

                        <tbody>

                            ${filas || `
                                <tr>
                                    <td colspan="5"
                                        class="text-center text-muted">
                                        Todavia no hay platos registrados.
                                    </td>
                                </tr>
                            `}

                        </tbody>

                    </table>

                </div>

                <div class="text-end">

                    <h4 class="text-success">

                        Total: S/ ${escaparSalon(datos.total)}

                    </h4>

                </div>

            </div>

        </div>

    `;
    
    agregarFormularioPedido(datos, raiz);
    
    if (desplazar) {

    detalle.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
    }

}



// MOSTRAR ERRORES


function mostrarErrorSalon(mensaje, raiz) {

    const contenedor = raiz.querySelector("#mensajeSalon");

    contenedor.innerHTML = `
        <div class="alert alert-danger" role="alert">
            ${escaparSalon(mensaje)}
        </div>
    `;

}


async function seleccionarMesa(mesa, raiz) {

    if (!raiz.isConnected ||
        raiz.dataset.operando === "1") {
        return;
    }

    raiz.dataset.operando = "1";

    raiz.dataset.versionSeleccion = String(
        Number(raiz.dataset.versionSeleccion || 0) + 1
    );

    const mesaId = mesa.id ?? mesa.mesa_id;

    if (mesa.estado === "OCUPADA") {

        raiz.dataset.mesaActiva = String(mesaId);

    } else {

        delete raiz.dataset.mesaActiva;

        raiz.querySelector("#detalleMesa").innerHTML = "";

    }

    try {

        await seleccionarMesaInterna(mesa, raiz);

    } finally {

        raiz.dataset.operando = "0";

    }

}




// ACTUALIZACION AUTOMATICA DEL SALON


function activarActualizacionSalon(raiz, mesasIniciales) {

    let actualizando = false;

    let estadoAnterior = JSON.stringify(mesasIniciales);


    // COMPROBAR SI ES SEGURO ACTUALIZAR

    function puedeActualizar() {

        return raiz.isConnected &&

            raiz.dataset.operando !== "1" &&

            !raiz.classList.contains("salon-en-pos");

    }


    // CONSULTAR MESAS Y COMANDAS

    async function actualizarSalon() {

        if (actualizando || !puedeActualizar()) {
            return;
        }

        actualizando = true;

        const version = raiz.dataset.versionSeleccion;


        function consultaVigente() {

            return puedeActualizar() &&

                raiz.dataset.versionSeleccion === version;

        }


        try {

            // 1. CONSULTAR ESTADOS DE LAS MESAS

            const datos = await peticionSalon(
                "/api/mesas/estado-actual/"
            );

            if (!consultaVigente()) return;

            const mesas = Array.isArray(datos)

                ? datos

                : datos.mesas ??
                  datos.results ??
                  datos.data;

            if (!Array.isArray(mesas)) {

                throw new Error(
                    "Formato de mesas no reconocido."
                );

            }


            // 2. ACTUALIZAR SOLO SI EXISTEN CAMBIOS

            const estadoActual = JSON.stringify(mesas);

            if (estadoActual !== estadoAnterior) {

                mostrarResumenMesas(mesas, raiz);

                mostrarPlanoMesas(mesas, raiz);

                estadoAnterior = estadoActual;

            }


            // 3. IDENTIFICAR LA MESA CONSULTADA

            const mesaId = raiz.dataset.mesaActiva;

            if (!mesaId) return;

            const mesa = mesas.find(item =>

                String(item.id ?? item.mesa_id) === mesaId

            );

            const detalle = raiz.querySelector(
                "#detalleMesa"
            );


            // 4. VERIFICAR SI LA MESA FUE LIBERADA

            if (!mesa || mesa.estado !== "OCUPADA") {

                delete raiz.dataset.mesaActiva;

                delete raiz.dataset.detalleActual;

                delete raiz.dataset.comandaVisible;

                detalle.innerHTML = `

                    <div class="alert alert-info">

                        <i class="bi bi-info-circle"></i>

                        La comanda ya no está activa.
                        Consulta el nuevo estado de la mesa.

                    </div>

                `;

                return;

            }


            // 5. CONSULTAR ESTADO DE LA COMANDA

            const comanda = await peticionSalon(

                `/api/mesas/${mesaId}/comanda-activa/`

            );

            if (!consultaVigente()) return;


            // 6. COMPROBAR QUE SIGA SIENDO LA MISMA COMANDA

            if (

                !comanda.comanda_activa ||

                (
                    raiz.dataset.comandaVisible &&

                    String(comanda.comanda_id) !==
                    raiz.dataset.comandaVisible
                )

            ) {

                delete raiz.dataset.mesaActiva;

                delete raiz.dataset.detalleActual;

                delete raiz.dataset.comandaVisible;

                detalle.innerHTML = `

                    <div class="alert alert-info">

                        La comanda anterior ya no está activa.

                        Selecciona nuevamente la mesa.

                    </div>

                `;

                return;

            }


            // 7. ACTUALIZAR DETALLE SI CAMBIARON LOS ESTADOS

            const detalleActual = JSON.stringify(comanda);

            if (

                detalleActual !== raiz.dataset.detalleActual

            ) {

                mostrarDetalleComanda(
                    comanda,
                    raiz,
                    false
                );

            }

        } catch (error) {

            console.error(
                "Error al actualizar el salón:",
                error.message
            );

        } finally {

            actualizando = false;

        }

    }


    // 8. ACTUALIZAR CADA CINCO SEGUNDOS

    const intervaloSalon = setInterval(() => {

        // DETENER INTERVALO AL SALIR DEL MODULO

        if (!raiz.isConnected) {

            clearInterval(intervaloSalon);

            return;

        }

        actualizarSalon();

    }, 5000);

}


