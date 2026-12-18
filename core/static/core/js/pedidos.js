

// MODULO DE CATALOGO Y PEDIDOS


async function cargarCatalogoEn(contenedor, seleccionar = null) {

    contenedor.innerHTML = `
        <p class="text-muted">Cargando catalogo...</p>
    `;

    const datos = await peticionSalon(
        "/api/catalogo-pedidos/"
    );

    if (!contenedor.isConnected) return;

    const platos = datos.platos;

    contenedor.innerHTML = `
        <div class="mb-3">

        <div class="input-group mb-3">

            <span class="input-group-text bg-white">
                <i class="bi bi-search"></i>
            </span>

            <input type="search"
                class="form-control buscador-platos"
                placeholder="Buscar plato o bebida...">

        </div>

        <label class="form-label">
            Categoría
        </label>

            <select class="form-select filtro-categoria">
                <option value="">Todas las categorias</option>
            </select>

        </div>

        <div class="catalogo-platos"></div>
    `;

    const filtro = contenedor.querySelector(
        ".filtro-categoria"
    );

    const catalogo = contenedor.querySelector(
        ".catalogo-platos"
    );

    const buscador = contenedor.querySelector(
    ".buscador-platos"
    );

    const categorias = [...new Set(
        platos.map(plato => plato.categoria)
    )];

    categorias.forEach(categoria => {

        filtro.add(new Option(categoria, categoria));

    });


    function mostrarPlatos() {

        catalogo.innerHTML = "";

        const busqueda = buscador.value
    .trim()
    .toLowerCase();

        const filtrados = platos.filter(plato => {

            const coincideCategoria =
                !filtro.value ||
                plato.categoria === filtro.value;

            const coincideBusqueda =
                plato.nombre.toLowerCase().includes(busqueda) ||
                String(plato.descripcion || "")
                    .toLowerCase()
                    .includes(busqueda);

            return coincideCategoria && coincideBusqueda;

        });

        filtrados.forEach(plato => {

            const tarjeta = document.createElement("div");

            tarjeta.className = "tarjeta-plato";

            tarjeta.innerHTML = `

                <div class="imagen-plato">

                    <i class="bi bi-egg-fried"></i>

                </div>

                <div class="informacion-plato">

                    <small class="text-muted">
                        ${escaparSalon(plato.categoria)}
                    </small>

                    <h5>
                        ${escaparSalon(plato.nombre)}
                    </h5>

                    <p>
                        ${escaparSalon(plato.descripcion || "")}
                    </p>

                    <div class="precio-plato">

                        S/ ${escaparSalon(plato.precio)}

                    </div>

                    <small class="text-muted">

                        <i class="bi bi-clock"></i>

                        ${escaparSalon(
                            plato.tiempo_preparacion_min
                        )} min

                    </small>

                    <div class="mt-3">

                        <span class="badge ${
                            plato.disponible
                            ? "text-bg-success"
                            : "text-bg-secondary"
                        }">

                            ${
                                plato.disponible
                                ? "Disponible"
                                : "No disponible"
                            }

                        </span>

                    </div>

                </div>

            `;

            // CARGAR FOTOGRAFIA REAL DEL PLATO

            if (plato.imagen) {

                const imagen = document.createElement("img");

                imagen.referrerPolicy = "no-referrer";
                
                imagen.src = plato.imagen;

                imagen.alt = plato.nombre;

                imagen.loading = "lazy";

                imagen.addEventListener("error", () => {

                    imagen.remove();

                });

                tarjeta.querySelector(".imagen-plato")
                    .appendChild(imagen);

            }

            if (seleccionar) {

                const boton = document.createElement("button");

                boton.type = "button";

                boton.className = "btn btn-success w-100 mt-3";

                boton.textContent = "Seleccionar plato";

                boton.disabled = !plato.disponible;

                boton.addEventListener("click", () => {

                    seleccionar(plato);

                });

                tarjeta.querySelector(".informacion-plato")
                    .appendChild(boton);

            }

            catalogo.appendChild(tarjeta);

        });

        if (filtrados.length === 0) {

            catalogo.textContent =
                "No hay platos en esta categoria.";

        }

    }

    filtro.addEventListener("change", mostrarPlatos);
    buscador.addEventListener("input", mostrarPlatos);

    mostrarPlatos();

}



// MOSTRAR CATALOGO INDEPENDIENTE


async function mostrarCatalogoPedidos() {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    contenido.innerHTML = `

        <h3 class="titulo-modulo mb-3">
            Menu del restaurante
        </h3>

        <div id="catalogoGeneral"></div>

    `;

    const catalogo = contenido.querySelector(
        "#catalogoGeneral"
    );

    try {

        await cargarCatalogoEn(catalogo);

    } catch (error) {

        catalogo.textContent = error.message;

    }

}

// INTERFAZ POS - REGISTRO DE PEDIDOS


function agregarFormularioPedido(datos, raiz) {

    if (datos.estado_comanda !== "ABIERTA") {
        return;
    }

    const detalle = raiz.querySelector("#detalleMesa");

    raiz.classList.add("salon-en-pos");

    detalle.innerHTML = `

        <section id="posPedidos">

            <div class="pos-cabecera">

                <div>

                    <button type="button"
                            class="btn btn-outline-secondary btn-sm mb-3"
                            id="btnVolverMesas">

                        <i class="bi bi-arrow-left"></i>

                        Volver a mesas

                    </button>

                    <h3>Tomar pedido</h3>

                    <p>

                        Mesa ${escaparSalon(datos.mesa)}

                        · Comanda #${escaparSalon(datos.comanda_id)}

                    </p>

                </div>

                <span class="badge text-bg-success">
                    ABIERTA
                </span>

            </div>

            <div id="mensajePOS"></div>

            <div class="pos-contenedor">

                <!-- COLUMNA IZQUIERDA: CATALOGO -->

                <div class="pos-catalogo">

                    <div class="pos-panel">

                        <div class="pos-titulo-panel">

                            <i class="bi bi-book"></i>

                            <h5>Catálogo de platos</h5>

                        </div>

                        <div id="catalogoPOS"></div>

                    </div>

                </div>

                <!-- COLUMNA DERECHA: PEDIDO -->

                <aside class="pos-pedido">

                    <div class="pos-panel">

                        <div class="pos-titulo-panel">

                            <i class="bi bi-cart3"></i>

                            <h5>Pedido actual</h5>

                        </div>

                        <div id="listaPedidoPOS"></div>

                        <hr>

                        <!-- NUEVO PLATO -->

                        <form id="formPlatoPOS">

                            <h6 class="fw-bold">
                                Agregar producto
                            </h6>

                            <div class="mb-3">

                                <input type="text"
                                       class="form-control"
                                       id="platoSeleccionadoPOS"
                                       placeholder="Selecciona un plato"
                                       readonly>

                            </div>

                            <label for="cantidadPOS"
                                   class="form-label">

                                Cantidad

                            </label>

                            <div class="input-group mb-3">

                                <button type="button"
                                        class="btn btn-outline-secondary"
                                        id="btnMenosPOS">

                                    <i class="bi bi-dash-lg"></i>

                                </button>

                                <input type="number"
                                       class="form-control text-center"
                                       id="cantidadPOS"
                                       min="1"
                                       step="1"
                                       value="1"
                                       required>

                                <button type="button"
                                        class="btn btn-outline-secondary"
                                        id="btnMasPOS">

                                    <i class="bi bi-plus-lg"></i>

                                </button>

                            </div>

                            <label for="observacionPOS"
                                   class="form-label">

                                Observaciones

                            </label>

                            <textarea id="observacionPOS"
                                      class="form-control mb-3"
                                      rows="2"
                                      placeholder="Ejemplo: sin cebolla"></textarea>

                            <div class="pos-subtotal">

                                <span>Subtotal</span>

                                <strong id="subtotalPOS">
                                    S/ 0.00
                                </strong>

                            </div>

                            <button type="submit"
                                    id="btnAgregarPOS"
                                    class="btn btn-pos-primario w-100"
                                    disabled>

                                <i class="bi bi-plus-circle"></i>

                                Agregar al pedido

                            </button>

                        </form>

                        <hr>

                        <!-- TOTAL DE LA COMANDA -->

                        <div class="pos-total">

                            <span>TOTAL DEL PEDIDO</span>

                            <strong id="totalPedidoPOS">
                                S/ 0.00
                            </strong>

                        </div>

                        <button type="button"
                                id="btnEnviarPOS"
                                class="btn btn-success w-100 mt-3"
                                disabled>

                            <i class="bi bi-send-fill"></i>

                            Enviar a cocina

                        </button>

                    </div>

                </aside>

            </div>

        </section>

    `;


  
    // VARIABLES Y ELEMENTOS
    

    const pos = detalle.querySelector("#posPedidos");

    let comandaActual = datos;

    let platoSeleccionado = null;

    let procesando = false;

    let requiereActualizar = false;

    const formulario = pos.querySelector("#formPlatoPOS");

    const cantidad = pos.querySelector("#cantidadPOS");

    const observacion = pos.querySelector("#observacionPOS");

    const botonAgregar = pos.querySelector("#btnAgregarPOS");

    const botonEnviar = pos.querySelector("#btnEnviarPOS");

    const listaPedido = pos.querySelector("#listaPedidoPOS");



    // FORMATO DE MONEDA
    

    function moneda(valor) {

        return "S/ " + Number(valor).toFixed(2);

    }


    
    // MOSTRAR MENSAJES
    

    function mensajePOS(texto, tipo = "danger") {

        const contenedor = pos.querySelector("#mensajePOS");

        contenedor.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        contenedor.appendChild(alerta);

    }



    // CONTROLAR BOTONES
    

    function actualizarBotones() {

        const bloqueado =
            procesando || requiereActualizar;

        botonAgregar.disabled =
            bloqueado || !platoSeleccionado;

        botonEnviar.disabled =
            bloqueado ||
            !comandaActual.platos.some(
                plato => plato.estado === "PENDIENTE"
            );

        cantidad.disabled = bloqueado;

        observacion.disabled = bloqueado;

        pos.querySelector("#btnMasPOS").disabled = bloqueado;

        pos.querySelector("#btnMenosPOS").disabled = bloqueado;
        
        pos.querySelectorAll(".pos-control-linea")
            .forEach(control => {

                control.disabled = bloqueado;

        });
    }


    
    // MOSTRAR PRODUCTOS REGISTRADOS
    

    
function mostrarPedido() {

    listaPedido.innerHTML = "";

    if (comandaActual.platos.length === 0) {

        listaPedido.innerHTML = `

            <div class="pos-pedido-vacio">

                <i class="bi bi-cart-x"></i>

                <p>No hay productos registrados.</p>

            </div>

        `;

    }

    comandaActual.platos.forEach(plato => {

        const item = document.createElement("div");

        item.className = "pos-linea-registrada";

        item.innerHTML = `

            <div class="pos-item-pedido">

                <div class="pos-item-informacion">

                    <h6>
                        ${escaparSalon(plato.plato)}
                    </h6>

                    <small class="text-muted">

                        ${escaparSalon(plato.cantidad)}
                        unidad(es)

                    </small>

                    <p class="pos-observacion">

                        ${escaparSalon(
                            plato.observacion ||
                            "Sin observaciones"
                        )}

                    </p>

                </div>

                <div class="text-end">

                    <strong>
                        ${moneda(plato.subtotal)}
                    </strong>

                    <small class="d-block text-muted">

                        ${escaparSalon(plato.estado)}

                    </small>

                    <div class="pos-acciones-linea">

                        <button type="button"
                                title="Editar plato"
                                aria-label="Editar plato"
                                class="btn btn-sm btn-outline-primary
                                       btn-editar-linea pos-control-linea">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                                title="Eliminar plato"
                                aria-label="Eliminar plato"
                                class="btn btn-sm btn-outline-danger
                                       btn-eliminar-linea pos-control-linea">

                            <i class="bi bi-trash"></i>

                        </button>

                    </div>

                </div>

            </div>

            <form class="pos-editar-linea" hidden>

                <h6 class="fw-bold">
                    Editar producto
                </h6>

                <label class="form-label">

                    Nueva cantidad

                    <input type="number"
                           class="form-control editar-cantidad
                                  pos-control-linea"
                           min="1"
                           step="1"
                           required>

                </label>

                <label class="form-label d-block">

                    Observaciones

                    <textarea class="form-control editar-observacion
                                     pos-control-linea"
                              rows="2"></textarea>

                </label>

                <div class="d-flex gap-2 mt-2">

                    <button type="submit"
                            class="btn btn-success btn-sm
                                   pos-control-linea">

                        <i class="bi bi-check-lg"></i>
                        Guardar

                    </button>

                    <button type="button"
                            class="btn btn-outline-secondary btn-sm
                                   btn-cancelar-edicion pos-control-linea">

                        Cancelar

                    </button>

                </div>

            </form>

        `;

        const editor = item.querySelector(
            ".pos-editar-linea"
        );

        const botonEditar = item.querySelector(
            ".btn-editar-linea"
        );

        const botonEliminar = item.querySelector(
            ".btn-eliminar-linea"
        );

        const inputCantidad = editor.querySelector(
            ".editar-cantidad"
        );

        const inputObservacion = editor.querySelector(
            ".editar-observacion"
        );

        // VALIDAR ESTADO DE LA LINEA

        if (
            comandaActual.estado_comanda !== "ABIERTA" ||
            plato.estado !== "PENDIENTE"
        ) {

            item.querySelector(
                ".pos-acciones-linea"
            ).remove();

            editor.remove();

            listaPedido.appendChild(item);

            return;

        }

        // MOSTRAR FORMULARIO DE EDICION

        botonEditar.addEventListener("click", () => {

            if (procesando || requiereActualizar) return;

            inputCantidad.value = plato.cantidad;

            inputObservacion.value =
                plato.observacion || "";

            editor.hidden = false;

            inputCantidad.focus();

        });

        // CANCELAR EDICION

        editor.querySelector(
            ".btn-cancelar-edicion"
        ).addEventListener("click", () => {

            editor.hidden = true;

        });

        // GUARDAR MODIFICACION

        editor.addEventListener("submit", async event => {

            event.preventDefault();

            if (procesando || requiereActualizar) return;

            const unidades = Number(
                inputCantidad.value
            );

            if (!Number.isInteger(unidades) ||
                unidades < 1) {

                mensajePOS(
                    "Ingresa una cantidad válida."
                );

                return;

            }

            await ejecutarOperacion(

                () => peticionSalon(

                    `/api/comandas/${comandaActual.comanda_id}/lineas/${plato.linea_id}/`,

                    "PATCH",

                    {
                        cantidad: unidades,
                        observacion: inputObservacion.value.trim()
                    }

                ),

                "Producto actualizado correctamente.",

                false

            );

        });

        // ELIMINAR PRODUCTO

        botonEliminar.addEventListener("click", async () => {

            if (procesando || requiereActualizar) return;

            const confirmar = window.confirm(

                `¿Eliminar ${plato.plato} del pedido?`

            );

            if (!confirmar) return;

            await ejecutarOperacion(

                () => peticionSalon(

                    `/api/comandas/${comandaActual.comanda_id}/lineas/${plato.linea_id}/`,

                    "DELETE"

                ),

                "Producto eliminado correctamente.",

                false

            );

        });

        listaPedido.appendChild(item);

    });

    pos.querySelector(
        "#totalPedidoPOS"
    ).textContent = moneda(comandaActual.total);

    actualizarBotones();

}


    // CALCULAR SUBTOTAL
    

    function calcularSubtotal() {

        const unidades = Number(cantidad.value);

        let subtotal = 0;

        if (
            platoSeleccionado &&
            Number.isInteger(unidades) &&
            unidades > 0
        ) {

            subtotal =
                Number(platoSeleccionado.precio) *
                unidades;

        }

        pos.querySelector(
            "#subtotalPOS"
        ).textContent = moneda(subtotal);

    }


    
    // SELECCIONAR PLATO
    

    cargarCatalogoEn(

        pos.querySelector("#catalogoPOS"),

        plato => {

            if (procesando || requiereActualizar) return;

            platoSeleccionado = plato;

            pos.querySelector(
                "#platoSeleccionadoPOS"
            ).value = plato.nombre;

            cantidad.value = 1;

            observacion.value = "";

            calcularSubtotal();

            actualizarBotones();

            cantidad.focus();

        }

    ).catch(error => {

        if (pos.isConnected) {
            mensajePOS(error.message);
        }

    });



    // AUMENTAR Y DISMINUIR CANTIDAD
    

    pos.querySelector("#btnMenosPOS")
        .addEventListener("click", () => {

            cantidad.value = Math.max(

                1,

                (parseInt(cantidad.value, 10) || 1) - 1

            );

            calcularSubtotal();

        });


    pos.querySelector("#btnMasPOS")
        .addEventListener("click", () => {

            cantidad.value = Math.max(

                1,

                parseInt(cantidad.value, 10) || 1

            ) + 1;

            calcularSubtotal();

        });


    cantidad.addEventListener(
        "input",
        calcularSubtotal
    );


    
    // CONSULTAR LA COMANDA ACTUALIZADA
    

    async function actualizarPedido() {

        const respuesta = await peticionSalon(

            `/api/mesas/${comandaActual.mesa_id}/comanda-activa/`

        );

        if (!pos.isConnected) return;

        if (

            !respuesta.comanda_activa ||

            respuesta.estado_comanda !== "ABIERTA" ||

            respuesta.comanda_id !== comandaActual.comanda_id

        ) {

            raiz.classList.remove("salon-en-pos");

            mostrarDetalleComanda(respuesta, raiz);

            return;

        }

        comandaActual = respuesta;

        mostrarPedido();

    }



    // EJECUTAR OPERACIONES DEL PEDIDO
    

   async function ejecutarOperacion(operacion, mensaje, limpiarFormulario = true) { 

        if (procesando || requiereActualizar) return;

        procesando = true;

        actualizarBotones();

        let registrado = false;

        try {

            await operacion();

            registrado = true;

            if (!pos.isConnected) return;

            await actualizarPedido();

            if (!pos.isConnected) return;

            if (limpiarFormulario) {

                platoSeleccionado = null;

                formulario.reset();

                pos.querySelector(
                    "#platoSeleccionadoPOS"
                ).value = "";

                calcularSubtotal();

            }

            mensajePOS(mensaje, "success");

        } catch (error) {

            if (!pos.isConnected) return;

            if (registrado) {

                requiereActualizar = true;

                mensajePOS(

                    "Operación registrada. Vuelve a mesas " +
                    "y consulta nuevamente la comanda.",

                    "warning"

                );

            } else {

                mensajePOS(error.message);

            }

        } finally {

            procesando = false;

            if (pos.isConnected) {

                actualizarBotones();

            }

        }

    }

    // AGREGAR PRODUCTO


    formulario.addEventListener("submit", async event => {

        event.preventDefault();

        if (!platoSeleccionado || procesando) return;

        const unidades = Number(cantidad.value);

        if (!Number.isInteger(unidades) || unidades < 1) {

            mensajePOS("Ingresa una cantidad válida.");

            return;

        }

        const producto = {

            plato_id: platoSeleccionado.plato_id,

            cantidad: unidades,

            observacion: observacion.value.trim()

        };

        await ejecutarOperacion(

            () => peticionSalon(

                `/api/comandas/${comandaActual.comanda_id}/platos/`,

                "POST",

                producto

            ),

            "Producto agregado correctamente."

        );

    });


    
    // ENVIAR PEDIDO A COCINA
    

    botonEnviar.addEventListener("click", async () => {

        if (procesando || requiereActualizar) return;

        const linea = comandaActual.platos.find(

            plato => plato.estado === "PENDIENTE"

        );

        if (!linea) {

            mensajePOS("No hay productos pendientes.");

            return;

        }

        if (!window.confirm("¿Enviar el pedido a cocina?")) {

            return;

        }

        await ejecutarOperacion(

            () => peticionSalon(

                `/api/lineas/${linea.linea_id}/enviar-cocina/`,

                "POST"

            ),

            "Pedido enviado correctamente a cocina."

        );

    });


    
    // REGRESAR AL PLANO DE MESAS
    
    pos.querySelector("#btnVolverMesas")
        .addEventListener("click", () => {

            if (!procesando) {

                cargarMesas();

            }

        });


    // CARGA INICIAL DEL PEDIDO

    mostrarPedido();

    calcularSubtotal();

}


    