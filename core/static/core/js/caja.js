

// MODULO DE CAJA - EL RINCON CRIOLLO


function cargarCaja() {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    contenido.innerHTML = `

        <section id="moduloCaja">

            <div class="cabecera-caja">

                <div>
                    <h3>Caja y cobros</h3>
                    <p>Procesamiento de pagos del restaurante</p>
                </div>

                <div class="d-flex gap-2 align-items-center">

                    <span id="estadoCajaActual"
                          class="badge text-bg-secondary">

                        Consultando...

                    </span>

                    <button type="button"
                            id="btnActualizarCaja"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-arrow-clockwise"></i>

                    </button>

                </div>

            </div>

            <div id="mensajeCaja"></div>

            <div id="aperturaCaja"></div>

            <div id="operacionesCaja" hidden>

                <div class="caja-distribucion">

                    <!-- COLUMNA IZQUIERDA -->

                    <div class="caja-panel">

                        <div class="caja-titulo-panel">

                            <i class="bi bi-receipt-cutoff"></i>

                            <h5>Comandas por cobrar</h5>

                            <span id="contadorComandasCaja"
                                  class="badge text-bg-danger">
                                0
                            </span>

                        </div>

                        <div class="input-group mb-3">

                            <span class="input-group-text bg-white">
                                <i class="bi bi-search"></i>
                            </span>

                            <input type="search"
                                   id="buscarComandaCaja"
                                   class="form-control"
                                   placeholder="Buscar mesa o comanda...">

                        </div>

                        <small class="text-muted">

                            <i class="bi bi-broadcast"></i>

                            Actualización automática cada 5 s

                        </small>

                        <div id="listaComandasCaja"
                             class="mt-3"></div>

                    </div>

                    <!-- COLUMNA DERECHA -->

                    <div class="caja-panel">

                        <div class="caja-titulo-panel">

                            <i class="bi bi-wallet2"></i>

                            <h5>Ticket y pago</h5>

                        </div>

                        <div id="detalleCobroCaja"></div>

                    </div>

                </div>

            </div>

        </section>

    `;


    
    // VARIABLES DEL MODULO
    

    const raiz = contenido.querySelector("#moduloCaja");

    const lista = raiz.querySelector("#listaComandasCaja");

    const detalle = raiz.querySelector("#detalleCobroCaja");

    const buscador = raiz.querySelector("#buscarComandaCaja");

    let comandas = [];

    let seleccionada = null;

    let cajaActual = null;

    let procesando = false;

    let requiereActualizar = false;


    
    // FORMATO MONETARIO
    

    function moneda(valor) {

        return "S/ " + Number(valor).toFixed(2);

    }

    function centimos(valor) {

        return Math.round(Number(valor) * 100);

    }



    // MOSTRAR MENSAJES
    

    function mensajeCaja(texto, tipo = "danger") {

        const contenedor = raiz.querySelector("#mensajeCaja");

        contenedor.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        contenedor.appendChild(alerta);

    }



    // MOSTRAR COMANDAS DISPONIBLES
    
    function mostrarComandas() {

        lista.innerHTML = "";

        const texto = buscador.value.trim().toLowerCase();

        const filtradas = comandas.filter(comanda =>

            `mesa ${comanda.mesa} comanda ${comanda.comanda_id}`
                .toLowerCase()
                .includes(texto)

        );

        raiz.querySelector(
            "#contadorComandasCaja"
        ).textContent = comandas.length;

        filtradas.forEach(comanda => {

            const boton = document.createElement("button");

            boton.type = "button";

            boton.className = "tarjeta-cobro";

            if (
                seleccionada &&
                seleccionada.comanda_id === comanda.comanda_id
            ) {

                boton.classList.add("cobro-seleccionado");

            }

            boton.disabled = procesando;

            boton.innerHTML = `

                <div class="d-flex justify-content-between">

                    <h5>
                        Mesa ${escaparSalon(comanda.mesa)}
                    </h5>

                    <strong class="importe-comanda">

                        ${moneda(comanda.total)}

                    </strong>

                </div>

                <p>

                    Comanda #${escaparSalon(comanda.comanda_id)}

                </p>

                <small>

                    <i class="bi bi-person"></i>

                    ${escaparSalon(comanda.mozo)}

                </small>

                <div class="estado-cobro">

                    <i class="bi bi-check-circle-fill"></i>

                    Lista para cobrar

                </div>

            `;

            boton.addEventListener("click", () => {

                if (procesando || requiereActualizar) return;

                if (
                    seleccionada &&
                    seleccionada.comanda_id === comanda.comanda_id
                ) return;

                seleccionada = comanda;

                mostrarComandas();

                mostrarTicket();

            });

            lista.appendChild(boton);

        });

        if (filtradas.length === 0) {

            lista.innerHTML = `

                <div class="caja-vacia">

                    <i class="bi bi-inbox"></i>

                    <p>No hay comandas para mostrar.</p>

                </div>

            `;

        }

    }


    
    // MOSTRAR TICKET
    

    function mostrarTicket() {

        if (!seleccionada) {

            detalle.innerHTML = `

                <div class="caja-vacia">

                    <i class="bi bi-receipt"></i>

                    <p>Selecciona una comanda para cobrar.</p>

                </div>

            `;

            return;

        }

        const comanda = seleccionada;

        const filas = comanda.platos.map(plato => `

            <tr>

                <td>

                    <strong>
                        ${escaparSalon(plato.plato)}
                    </strong>

                    <small class="d-block text-muted">
                        ${moneda(plato.precio_unitario)} c/u
                    </small>

                </td>

                <td class="text-center">

                    ${escaparSalon(plato.cantidad)}

                </td>

                <td class="text-end">

                    ${moneda(plato.subtotal)}

                </td>

            </tr>

        `).join("");

        detalle.innerHTML = `

            <div class="ticket-cabecera">

                <h5>EL RINCÓN CRIOLLO</h5>

                <p>Ticket de consumo</p>

                <small>

                    Mesa ${escaparSalon(comanda.mesa)}

                    · Comanda #${escaparSalon(comanda.comanda_id)}

                </small>

            </div>

            <div class="table-responsive">

                <table class="table ticket-tabla">

                    <thead>

                        <tr>
                            <th>Producto</th>
                            <th>Cant.</th>
                            <th class="text-end">Importe</th>
                        </tr>

                    </thead>

                    <tbody>${filas}</tbody>

                </table>

            </div>

            <div class="caja-total">

                <span>TOTAL A PAGAR</span>

                <strong>${moneda(comanda.total)}</strong>

            </div>

            <form id="formCobroCaja">

                <label class="form-label mt-4">
                    Método de pago
                </label>

                <div class="metodos-pago">

                    <button type="button"
                            class="metodo-pago activo"
                            data-metodo="EFECTIVO">

                        <i class="bi bi-cash-stack"></i>
                        Efectivo

                    </button>

                    <button type="button"
                            class="metodo-pago"
                            data-metodo="TARJETA">

                        <i class="bi bi-credit-card"></i>
                        Tarjeta

                    </button>

                    <button type="button"
                            class="metodo-pago"
                            data-metodo="YAPE">

                        <i class="bi bi-phone"></i>
                        Yape

                    </button>

                    <button type="button"
                            class="metodo-pago"
                            data-metodo="PLIN">

                        <i class="bi bi-phone-fill"></i>
                        Plin

                    </button>

                </div>

                <label for="montoRecibidoCaja"
                       class="form-label mt-3">

                    Monto recibido (S/)

                </label>

                <input type="number"
                       id="montoRecibidoCaja"
                       class="form-control"
                       min="0.01"
                       max="99999999.99"
                       step="0.01"
                       required>

                <div class="montos-rapidos mt-2">

                    <button type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-monto="EXACTO">

                        Exacto

                    </button>

                    <button type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-monto="50">

                        S/ 50

                    </button>

                    <button type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-monto="100">

                        S/ 100

                    </button>

                    <button type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-monto="200">

                        S/ 200

                    </button>

                </div>

                <div id="bloqueReferenciaCaja"
                     class="mt-3" hidden>

                    <label for="referenciaPagoCaja"
                           class="form-label">

                        Referencia de operación

                    </label>

                    <input type="text"
                           id="referenciaPagoCaja"
                           maxlength="100"
                           class="form-control"
                           placeholder="Número de operación">

                </div>

                <div class="caja-vuelto mt-3">

                    <span>VUELTO</span>

                    <strong id="vueltoCaja">
                        S/ 0.00
                    </strong>

                </div>

                <div id="validacionPagoCaja"
                     class="text-danger small mt-2"></div>

                <button type="submit"
                        id="btnConfirmarCobro"
                        class="btn btn-success w-100 mt-3"
                        disabled>

                    <i class="bi bi-check-circle-fill"></i>

                    Confirmar cobro

                </button>

            </form>

        `;


        
        // CONFIGURACION DEL PAGO
        

        let metodo = "EFECTIVO";

        const formulario = detalle.querySelector("#formCobroCaja");

        const monto = detalle.querySelector("#montoRecibidoCaja");

        const referencia = detalle.querySelector("#referenciaPagoCaja");

        const botonCobrar = detalle.querySelector("#btnConfirmarCobro");

        const total = centimos(comanda.total);

        monto.value = Number(comanda.total).toFixed(2);


        // CALCULAR VUELTO Y VALIDAR PAGO

        function calcularVuelto() {

            const recibido = centimos(monto.value);

            const valido =
                monto.value !== "" &&
                monto.validity.valid &&
                recibido > 0 &&
                recibido >= total &&
                (metodo === "EFECTIVO" || recibido === total) &&
                (metodo === "EFECTIVO" || referencia.value.trim());

            const vuelto = metodo === "EFECTIVO"

                ? Math.max(0, recibido - total)

                : 0;

            detalle.querySelector(
                "#vueltoCaja"
            ).textContent = moneda(vuelto / 100);

            detalle.querySelector(
                "#validacionPagoCaja"
            ).textContent =

                recibido < total

                ? "El monto recibido es insuficiente."

                : metodo !== "EFECTIVO" && !referencia.value.trim()

                    ? "Ingresa la referencia de la operación."

                    : "";

            botonCobrar.disabled =

                !valido ||
                procesando ||
                requiereActualizar;

        }


        // SELECCIONAR METODO DE PAGO

        detalle.querySelectorAll(".metodo-pago")
            .forEach(boton => {

                boton.addEventListener("click", () => {

                    if (procesando || requiereActualizar) return;

                    metodo = boton.dataset.metodo;

                    detalle.querySelectorAll(".metodo-pago")
                        .forEach(item => {

                            item.classList.toggle(
                                "activo",
                                item === boton
                            );

                        });

                    const efectivo = metodo === "EFECTIVO";

                    monto.readOnly = !efectivo;

                    monto.value = Number(comanda.total).toFixed(2);

                    referencia.value = "";

                    referencia.required = !efectivo;

                    detalle.querySelector(
                        "#bloqueReferenciaCaja"
                    ).hidden = efectivo;

                    detalle.querySelector(
                        ".montos-rapidos"
                    ).hidden = !efectivo;

                    calcularVuelto();

                });

            });


        // BOTONES DE MONTOS RAPIDOS

        detalle.querySelectorAll("[data-monto]")
            .forEach(boton => {

                boton.addEventListener("click", () => {

                    if (procesando || requiereActualizar) return;

                    monto.value = boton.dataset.monto === "EXACTO"

                        ? Number(comanda.total).toFixed(2)

                        : boton.dataset.monto;

                    calcularVuelto();

                });

            });


        monto.addEventListener("input", calcularVuelto);

        referencia.addEventListener("input", calcularVuelto);



        // CONFIRMAR COBRO
        

        formulario.addEventListener("submit", async event => {

            event.preventDefault();

            calcularVuelto();

            if (botonCobrar.disabled) return;

            const confirmar = window.confirm(

                `¿Confirmas el cobro de ${moneda(comanda.total)} ` +

                `mediante ${metodo}?`

            );

            if (!confirmar) return;

            procesando = true;

            const controles = formulario.querySelectorAll(
                "button, input"
            );

            controles.forEach(
                control => control.disabled = true
            );

            mostrarComandas();

            let registrado = false;

            try {

                await peticionSalon(

                    `/api/comandas/${comanda.comanda_id}/pagar/`,

                    "POST",

                    {

                        metodo: metodo,

                        monto: (
                            centimos(monto.value) / 100
                        ).toFixed(2),

                        referencia: metodo === "EFECTIVO"

                            ? null

                            : referencia.value.trim()

                    }

                );

                registrado = true;

                if (!raiz.isConnected) return;

                seleccionada = null;

                mostrarTicket();

                mensajeCaja(

                    `Comanda #${comanda.comanda_id} cobrada correctamente. ` +

                    "Mesa liberada e inventario actualizado.",

                    "success"

                );

                await consultarTableroCaja();

            } catch (error) {

                if (!raiz.isConnected) return;

                requiereActualizar = true;

                mensajeCaja(

                    registrado

                        ? "Pago registrado. Actualiza la lista de comandas."

                        : error.message +

                          " Verifica el estado de la comanda antes de reintentar.",

                    "warning"

                );

            } finally {

                procesando = false;

                controles.forEach(
                    control => control.disabled = false
                );

                if (raiz.isConnected) {

                    mostrarComandas();

                    calcularVuelto();

                }

            }

        });

        calcularVuelto();

    }


    
    // FORMULARIO DE APERTURA DE CAJA
    

    function mostrarApertura() {

        const apertura = raiz.querySelector("#aperturaCaja");

        // NO RECONSTRUIR SI YA ESTA ESCRIBIENDO

        if (apertura.querySelector("form")) return;

        apertura.innerHTML = `

            <div class="caja-panel">

                <div class="alert alert-warning">

                    No tienes una caja abierta.
                    Registra un turno para comenzar a cobrar.

                </div>

                <form id="formAbrirCajaWeb">

                    <label for="nombreTurnoCaja"
                           class="form-label">

                        Nombre del turno

                    </label>

                    <input type="text"
                           id="nombreTurnoCaja"
                           maxlength="20"
                           class="form-control mb-3"
                           placeholder="Ejemplo: TURNO TARDE"
                           required>

                    <label for="saldoInicialCaja"
                           class="form-label">

                        Saldo inicial (S/)

                    </label>

                    <input type="number"
                           id="saldoInicialCaja"
                           min="0"
                           step="0.01"
                           max="99999999.99"
                           class="form-control mb-3"
                           required>

                    <button type="submit"
                            class="btn btn-success">

                        <i class="bi bi-unlock"></i>

                        Abrir caja

                    </button>

                </form>

            </div>

        `;

        const form = apertura.querySelector("form");

        form.addEventListener("submit", async event => {

            event.preventDefault();

            if (procesando || requiereActualizar) return;

            procesando = true;

            const boton = form.querySelector("button");

            boton.disabled = true;

            try {

                await peticionSalon(

                    "/api/caja/abrir/",

                    "POST",

                    {

                        turno: form.querySelector(
                            "#nombreTurnoCaja"
                        ).value.trim(),

                        saldo_inicial: form.querySelector(
                            "#saldoInicialCaja"
                        ).value

                    }

                );

                if (!raiz.isConnected) return;

                mensajeCaja(
                    "Caja abierta correctamente.",
                    "success"
                );

                await consultarTableroCaja();

            } catch (error) {

                if (raiz.isConnected) {

                    mensajeCaja(error.message);

                }

            } finally {

                procesando = false;

                boton.disabled = false;

                if (raiz.isConnected) {
                    mostrarComandas();
                }

            }

        });

    }


    
    // CONSULTAR INFORMACION REAL DEL SERVIDOR
    

    async function consultarTableroCaja() {

        const datos = await peticionSalon(
            "/api/caja/tablero/"
        );

        if (!raiz.isConnected) return;

        const estadoCaja = raiz.querySelector("#estadoCajaActual");

        requiereActualizar = false;

        if (!datos.caja_abierta) {

            cajaActual = null;

            comandas = [];

            seleccionada = null;

            estadoCaja.className = "badge text-bg-danger";

            estadoCaja.textContent = "Caja cerrada";

            raiz.querySelector(
                "#operacionesCaja"
            ).hidden = true;

            mostrarApertura();

            return;

        }

        const cajaCambio =
            !cajaActual ||
            cajaActual.caja_id !== datos.caja.caja_id;

        cajaActual = datos.caja;

        comandas = datos.comandas;

        estadoCaja.className = "badge text-bg-success";

        estadoCaja.textContent =
            `Caja abierta - ${cajaActual.turno}`;

        raiz.querySelector("#aperturaCaja").innerHTML = "";

        raiz.querySelector("#operacionesCaja").hidden = false;

        // MANTENER EL PAGO QUE EL CAJERO ESTA ESCRIBIENDO

        const anterior = seleccionada;

        if (seleccionada && !cajaCambio) {

            seleccionada = comandas.find(

                comanda =>

                    comanda.comanda_id === seleccionada.comanda_id

            ) || null;

        } else {

            seleccionada = null;

        }

        // SOLO RECONSTRUIR TICKET SI EXISTEN CAMBIOS

        if (

            cajaCambio ||

            JSON.stringify(anterior) !==
                JSON.stringify(seleccionada) ||

            detalle.innerHTML === ""

        ) {

            mostrarTicket();

        }

        mostrarComandas();

    }


    
    // ACTUALIZAR AUTOMATICAMENTE
    

    async function actualizarCaja() {

        if (procesando || !raiz.isConnected) return;

        procesando = true;

        try {

            await consultarTableroCaja();

        } catch (error) {

            if (raiz.isConnected) {

                mensajeCaja(error.message);

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                mostrarComandas();

                const monto = detalle.querySelector(
                    "#montoRecibidoCaja"
                );

                if (monto) {

                    monto.dispatchEvent(
                        new Event("input")
                    );

                }

            }

        }

    }


    
    // EVENTOS Y CARGA INICIAL
    

    buscador.addEventListener("input", mostrarComandas);

    raiz.querySelector("#btnActualizarCaja")
        .addEventListener("click", actualizarCaja);

    const intervaloCaja = setInterval(() => {

        if (!raiz.isConnected) {

            clearInterval(intervaloCaja);

            return;

        }

        actualizarCaja();

    }, 5000);

    mostrarTicket();

    actualizarCaja();

}
