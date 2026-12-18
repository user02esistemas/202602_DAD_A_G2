

// ADMINISTRACION DE INVENTARIO
// EL RINCON CRIOLLO


function cargarInventario() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloInventario">

            <div class="cabecera-caja">

                <div>
                    <h3>Inventario de insumos</h3>
                    <p>Control de existencias y unidades de medida</p>
                </div>

                <div class="d-flex gap-2">

                    <button type="button"
                            id="btnActualizarInventario"
                            class="btn btn-outline-secondary">
                        <i class="bi bi-arrow-clockwise"></i>
                    </button>

                    <button type="button"
                            id="btnNuevoInventario"
                            class="btn btn-pos-primario">
                        <i class="bi bi-plus-lg"></i>
                        Nuevo insumo
                    </button>

                </div>

            </div>

            <div id="mensajeInventario"></div>

            <div id="indicadoresInventario"
                 class="menu-indicadores mb-4"></div>

            <div id="alertasInventario"></div>

            <div class="caja-panel">

                <div class="menu-pestanas">

                    <button type="button"
                            class="menu-pestana activa"
                            data-tab="insumos">
                        <i class="bi bi-box-seam"></i>
                        Insumos
                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-tab="unidades">
                        <i class="bi bi-rulers"></i>
                        Unidades de medida
                    </button>

                </div>

                <div class="row g-3 my-3">

                    <div class="col-md-8">

                        <div class="input-group">

                            <span class="input-group-text bg-white">
                                <i class="bi bi-search"></i>
                            </span>

                            <input type="search"
                                   id="buscarInventario"
                                   class="form-control"
                                   placeholder="Buscar insumo...">

                        </div>

                    </div>

                    <div class="col-md-4">

                        <select id="filtroStock"
                                class="form-select">

                            <option value="">Todos los estados</option>
                            <option value="NORMAL">Stock normal</option>
                            <option value="BAJO">Stock bajo</option>
                            <option value="AGOTADO">Agotados</option>

                        </select>

                    </div>

                </div>

                <div class="table-responsive"
                     id="tablaInventario"></div>

            </div>

            <dialog id="modalInventario"
                    class="modal-menu-admin">

                <form id="formInventario">

                    <div class="modal-menu-cabecera">

                        <h5 id="tituloModalInventario"></h5>

                        <button type="button"
                                class="btn-close"
                                id="btnCerrarInventario"
                                aria-label="Cerrar"></button>

                    </div>

                    <div id="errorModalInventario"></div>

                    <div id="camposInventario"
                         class="modal-menu-cuerpo"></div>

                    <div class="modal-menu-pie">

                        <button type="button"
                                class="btn btn-outline-secondary"
                                id="btnCancelarInventario">
                            Cancelar
                        </button>

                        <button type="submit"
                                class="btn btn-pos-primario"
                                id="btnGuardarInventario">

                            <i class="bi bi-check-lg"></i>
                            Guardar

                        </button>

                    </div>

                </form>

            </dialog>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloInventario");

    const modal = raiz.querySelector("#modalInventario");

    const formulario = raiz.querySelector("#formInventario");

    const tabla = raiz.querySelector("#tablaInventario");

    const buscador = raiz.querySelector("#buscarInventario");

    const filtro = raiz.querySelector("#filtroStock");

    let insumos = [];
    let unidades = [];

    let pestana = "insumos";
    let tipoEditor = "insumos";
    let registroActual = null;

    let procesando = false;
    let datosListos = false;


    
    // FUNCIONES AUXILIARES
    

    function campo(selector) {

        return raiz.querySelector(selector);

    }

    function moneda(valor) {

        return "S/ " + Number(valor).toFixed(2);

    }

    function cantidad(valor) {

        return Number(valor).toLocaleString("es-PE", {

            maximumFractionDigits: 3

        });

    }

    function mensaje(texto, tipo = "danger", enModal = false) {

        const destino = campo(
            enModal
                ? "#errorModalInventario"
                : "#mensajeInventario"
        );

        destino.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }



    // INDICADORES
    

    function mostrarIndicadores() {

        const normales = insumos.filter(
            i => i.estado_stock === "NORMAL"
        ).length;

        const bajos = insumos.filter(
            i => i.estado_stock === "BAJO"
        ).length;

        const agotados = insumos.filter(
            i => i.estado_stock === "AGOTADO"
        ).length;

        const datos = [

            ["Total de insumos", insumos.length,
                "boxes", "indicador-azul"],

            ["Stock normal", normales,
                "check-circle", "indicador-verde"],

            ["Stock bajo", bajos,
                "exclamation-triangle", "indicador-amarillo"],

            ["Agotados", agotados,
                "slash-circle", "indicador-rojo"]

        ];

        campo("#indicadoresInventario").innerHTML =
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

        // ALERTAS DE EXISTENCIAS

        const criticos = insumos.filter(
            i => i.estado_stock !== "NORMAL"
        );

        campo("#alertasInventario").innerHTML =

            criticos.length

                ? `

                    <div class="alert alert-warning">

                        <i class="bi bi-exclamation-triangle"></i>

                        <strong>Alerta de inventario:</strong>

                        ${criticos.length} insumo(s)
                        requieren atención.

                        <div class="small mt-2">

                            ${criticos.map(i =>
                                escaparSalon(i.nombre)
                            ).join(", ")}

                        </div>

                    </div>

                `

                : "";

    }


    
    // TABLA DE INSUMOS
    

    function mostrarInsumos() {

        const texto = buscador.value.trim().toLowerCase();

        const filtrados = insumos.filter(i =>

            i.nombre.toLowerCase().includes(texto) &&

            (!filtro.value || i.estado_stock === filtro.value)

        );

        tabla.innerHTML = `

            <table class="table tabla-inventario align-middle">

                <thead>

                    <tr>

                        <th>Insumo</th>
                        <th>Unidad</th>
                        <th>Stock físico</th>
                        <th>Comprometido</th>
                        <th>Disponible</th>
                        <th>Stock mínimo</th>
                        <th>Costo unitario</th>
                        <th>Estado</th>
                        <th>Acciones</th>

                    </tr>

                </thead>

                <tbody></tbody>

            </table>

        `;

        const cuerpo = tabla.querySelector("tbody");

        filtrados.forEach(insumo => {

            const fila = document.createElement("tr");

            const estados = {

                NORMAL: ["Normal", "text-bg-success"],

                BAJO: ["Stock bajo", "text-bg-warning"],

                AGOTADO: ["Agotado", "text-bg-danger"]

            };

            const estado = estados[insumo.estado_stock];

            fila.innerHTML = `

                <td class="fw-bold">

                    <i class="bi bi-box-seam text-muted me-2"></i>

                    ${escaparSalon(insumo.nombre)}

                </td>

                <td>${escaparSalon(insumo.abreviatura)}</td>

                <td class="fw-bold">

                    ${cantidad(insumo.stock_actual)}

                </td>

                <td class="text-warning fw-semibold">

                    ${cantidad(insumo.stock_comprometido)}

                </td>

                <td class="fw-bold ${
                    Number(insumo.stock_disponible) > 0
                        ? "text-success"
                        : "text-danger"
                }">

                    ${cantidad(insumo.stock_disponible)}

                </td>

                <td>${cantidad(insumo.stock_minimo)}</td>

                <td>${moneda(insumo.costo_unitario)}</td>

                <td>

                    <span class="badge ${estado[1]}">

                        ${estado[0]}

                    </span>

                </td>

                <td>

                    <div class="acciones-menu-admin">

                        <button type="button"
                                class="btn btn-sm btn-outline-primary
                                       btn-editar-insumo"
                                title="Editar insumo">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                                class="btn btn-sm btn-outline-success
                                       btn-ajustar-insumo"
                                title="Ajustar stock">

                            <i class="bi bi-box-arrow-in-down"></i>

                        </button>

                    </div>

                </td>

            `;

            fila.querySelector(".btn-editar-insumo")
                .addEventListener("click", () => {

                    abrirEditor("insumos", insumo);

                });

            fila.querySelector(".btn-ajustar-insumo")
                .addEventListener("click", () => {

                    abrirEditor("ajuste", insumo);

                });

            cuerpo.appendChild(fila);

        });

        if (!filtrados.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="9"
                        class="text-center text-muted py-4">

                        No se encontraron insumos.

                    </td>

                </tr>

            `;

        }

    }


    
    // TABLA DE UNIDADES
    

    function mostrarUnidades() {

        const texto = buscador.value.trim().toLowerCase();

        const filtradas = unidades.filter(u =>

            (u.nombre + " " + u.abreviatura)
                .toLowerCase().includes(texto)

        );

        tabla.innerHTML = `

            <table class="table tabla-menu-admin align-middle">

                <thead>

                    <tr>
                        <th>Unidad de medida</th>
                        <th>Abreviatura</th>
                        <th>Unidad base</th>
                        <th>Insumos asociados</th>
                        <th>Acciones</th>
                    </tr>

                </thead>

                <tbody></tbody>

            </table>

        `;

        const cuerpo = tabla.querySelector("tbody");

        filtradas.forEach(unidad => {

            const fila = document.createElement("tr");

            fila.innerHTML = `

                <td class="fw-bold">

                    ${escaparSalon(unidad.nombre)}

                </td>

                <td>${escaparSalon(unidad.abreviatura)}</td>

                <td>${unidad.es_base ? "Sí" : "No"}</td>

                <td>

                    ${insumos.filter(i =>
                        i.unidad === unidad.id
                    ).length}

                </td>

                <td>

                    <button type="button"
                            class="btn btn-sm btn-outline-primary">

                        <i class="bi bi-pencil-square"></i>

                    </button>

                </td>

            `;

            fila.querySelector("button")
                .addEventListener("click", () => {

                    abrirEditor("unidades", unidad);

                });

            cuerpo.appendChild(fila);

        });

        if (!filtradas.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="5"
                        class="text-center text-muted py-4">

                        No hay unidades registradas.

                    </td>

                </tr>

            `;

        }

    }


    
    // MOSTRAR PESTANA
    

    function mostrarTabla() {

        filtro.hidden = pestana !== "insumos";

        buscador.placeholder = pestana === "insumos"

            ? "Buscar insumo..."

            : "Buscar unidad...";

        campo("#btnNuevoInventario").innerHTML =

            pestana === "insumos"

                ? `<i class="bi bi-plus-lg"></i> Nuevo insumo`

                : `<i class="bi bi-plus-lg"></i> Nueva unidad`;

        if (pestana === "insumos") {

            mostrarInsumos();

        } else {

            mostrarUnidades();

        }

    }



    // FORMULARIOS MODALES
    

    function abrirEditor(tipo, registro = null) {

        if (procesando || !datosListos) return;

        tipoEditor = tipo;

        registroActual = registro;

        campo("#errorModalInventario").innerHTML = "";

        const campos = campo("#camposInventario");

        const titulo = campo("#tituloModalInventario");

        // FORMULARIO DE UNIDADES

        if (tipo === "unidades") {

            titulo.textContent = registro

                ? "Editar unidad"

                : "Nueva unidad de medida";

            campos.innerHTML = `

                <label class="form-label">Nombre</label>

                <input type="text"
                       id="nombreInventario"
                       class="form-control mb-3"
                       maxlength="50"
                       required>

                <label class="form-label">Abreviatura</label>

                <input type="text"
                       id="abreviaturaInventario"
                       class="form-control mb-3"
                       maxlength="10"
                       placeholder="kg, L, g, und"
                       required>

                <div class="form-check form-switch">

                    <input type="checkbox"
                           id="unidadBaseInventario"
                           class="form-check-input">

                    <label class="form-check-label">

                        Unidad base

                    </label>

                </div>

            `;

            campo("#nombreInventario").value =
                registro?.nombre || "";

            campo("#abreviaturaInventario").value =
                registro?.abreviatura || "";

            campo("#unidadBaseInventario").checked =
                registro?.es_base ?? false;

        }

        // FORMULARIO DE INSUMOS

        else if (tipo === "insumos") {

            titulo.textContent = registro

                ? "Editar insumo"

                : "Registrar insumo";

            campos.innerHTML = `

                <label class="form-label">Nombre del insumo</label>

                <input type="text"
                       id="nombreInventario"
                       class="form-control mb-3"
                       maxlength="100"
                       required>

                <label class="form-label">Unidad de medida</label>

                <select id="unidadInventario"
                        class="form-select mb-3"
                        required></select>

                <label class="form-label">Stock inicial / actual</label>

                <input type="number"
                       id="stockInventario"
                       class="form-control mb-3"
                       min="0"
                       max="99999999.99"
                       step="0.01"
                       required>

                <label class="form-label">Stock mínimo</label>

                <input type="number"
                       id="minimoInventario"
                       class="form-control mb-3"
                       min="0"
                       max="99999999.99"
                       step="0.01"
                       required>

                <label class="form-label">Costo unitario (S/)</label>

                <input type="number"
                       id="costoInventario"
                       class="form-control mb-3"
                       min="0"
                       max="99999999.99"
                       step="0.01"
                       required>

                <small class="text-muted">

                    Para modificar las existencias de un insumo
                    registrado utiliza la opción Ajustar stock.

                </small>

            `;

            const select = campo("#unidadInventario");

            select.add(new Option(
                "Selecciona una unidad", ""
            ));

            unidades.forEach(unidad => {

                select.add(new Option(

                    `${unidad.nombre} (${unidad.abreviatura})`,

                    unidad.id

                ));

            });

            campo("#nombreInventario").value =
                registro?.nombre || "";

            select.value = registro?.unidad || "";

            campo("#stockInventario").value =
                registro?.stock_actual ?? 0;

            campo("#minimoInventario").value =
                registro?.stock_minimo ?? 0;

            campo("#costoInventario").value =
                registro?.costo_unitario ?? 0;

            select.disabled = Boolean(registro);

            campo("#stockInventario").disabled =
                Boolean(registro);

        }

        // FORMULARIO DE AJUSTE DE STOCK

        else {

            titulo.textContent =
                "Ajustar stock - " + registro.nombre;

            campos.innerHTML = `

                <div class="stock-ajuste-resumen">

                    <small>Stock físico actual</small>

                    <h2>

                        ${cantidad(registro.stock_actual)}

                        ${escaparSalon(registro.abreviatura)}

                    </h2>

                    <small>

                        Comprometido:

                        ${cantidad(registro.stock_comprometido)}

                        ${escaparSalon(registro.abreviatura)}

                    </small>

                </div>

                <label class="form-label mt-3">

                    Tipo de movimiento

                </label>

                <select id="tipoAjusteInventario"
                        class="form-select mb-3">

                    <option value="ENTRADA">
                        Entrada de stock
                    </option>

                    <option value="SALIDA">
                        Salida de stock
                    </option>

                </select>

                <label class="form-label">

                    Cantidad (${escaparSalon(registro.abreviatura)})

                </label>

                <input type="number"
                       id="cantidadAjusteInventario"
                       class="form-control"
                       min="0.001"
                       max="99999999.999"
                       step="0.001"
                       required>

                <div class="stock-ajuste-resumen mt-3">

                    <small>Stock resultante estimado</small>

                    <h3 id="stockResultanteInventario">

                        ${cantidad(registro.stock_actual)}

                    </h3>

                    <p id="avisoAjusteInventario"
                       class="small mb-0"></p>

                </div>

            `;

            function calcularAjuste() {

                const movimiento = Number(
                    campo("#cantidadAjusteInventario").value
                );

                const entrada =
                    campo("#tipoAjusteInventario").value
                    === "ENTRADA";

                const stock = Math.round(
                        Number(registro.stock_actual) * 1000
                    );

                    const ajuste = Math.round(movimiento * 1000);

                    const nuevo = (

                        entrada ? stock + ajuste : stock - ajuste

                    ) / 1000;

                campo("#stockResultanteInventario").textContent =

                    cantidad(nuevo) + " " + registro.abreviatura;

                const invalido =

                    nuevo < 0 ||

                    (!entrada &&
                        nuevo < Number(registro.stock_comprometido)) ||

                    nuevo > 99999999.999;

                campo("#avisoAjusteInventario").textContent =

                    invalido

                        ? "El movimiento supera el stock permitido."

                        : "";

                campo("#avisoAjusteInventario").className =
                    "small mb-0 text-danger";

                campo("#btnGuardarInventario").disabled =

                    procesando || invalido || movimiento <= 0;

            }

            campo("#tipoAjusteInventario")
                .addEventListener("change", calcularAjuste);

            campo("#cantidadAjusteInventario")
                .addEventListener("input", calcularAjuste);

        }

        campo("#btnGuardarInventario").disabled =
            tipo === "ajuste";

        modal.showModal();

    }


    
    // GUARDAR REGISTROS Y AJUSTES
    

    formulario.addEventListener("submit", async event => {

        event.preventDefault();

        if (procesando || !datosListos) return;

        procesando = true;

        const boton = campo("#btnGuardarInventario");

        boton.disabled = true;

        let url;
        let datos;

        let metodo = registroActual ? "PATCH" : "POST";

        let guardado = false;

        try {

            if (tipoEditor === "unidades") {

                url = "/api/admin/unidades/";

                if (registroActual) {
                    url += `${registroActual.id}/`;
                }

                datos = {

                    nombre: campo("#nombreInventario").value.trim(),

                    abreviatura: campo(
                        "#abreviaturaInventario"
                    ).value.trim(),

                    es_base: campo(
                        "#unidadBaseInventario"
                    ).checked

                };

            } else if (tipoEditor === "insumos") {

                url = "/api/admin/insumos/";

                if (registroActual) {
                    url += `${registroActual.id}/`;
                }

                datos = {

                    nombre: campo("#nombreInventario").value.trim(),

                    stock_minimo: campo("#minimoInventario").value,

                    costo_unitario: campo("#costoInventario").value

                };

                if (!registroActual) {

                    datos.unidad = Number(
                        campo("#unidadInventario").value
                    );

                    datos.stock_actual = campo(
                        "#stockInventario"
                    ).value;

                }

            } else {

                url = `/api/admin/insumos/${registroActual.id}/ajustar-stock/`;

                metodo = "POST";

                datos = {

                    tipo: campo("#tipoAjusteInventario").value,

                    cantidad: campo("#cantidadAjusteInventario").value

                };

            }

            const respuesta = await peticionSalon(
                url,
                metodo,
                datos
            );

            guardado = true;

            if (!raiz.isConnected) return;

            modal.close();

            mensaje(

                respuesta.platos_desactivados > 0

                    ? `Stock actualizado. Se desactivaron
                       ${respuesta.platos_desactivados} plato(s)
                       por falta de ingredientes.`

                    : "Registro guardado correctamente.",

                "success"

            );

            await consultarInventario();

        } catch (error) {

            if (!raiz.isConnected) return;

            if (guardado) {

                datosListos = false;

                mensaje(
                    "Registro guardado. Actualiza el inventario.",
                    "warning"
                );

            } else {

                mensaje(error.message, "danger", true);

            }

        } finally {

            procesando = false;

            boton.disabled = false;

        }

    });


    
    // CONSULTAR INFORMACION REAL
    

    async function consultarInventario() {

        const resultados = await Promise.all([

            peticionSalon("/api/admin/insumos/"),

            peticionSalon("/api/admin/unidades/")

        ]);

        if (!raiz.isConnected) return;

        insumos = resultados[0];

        unidades = resultados[1];

        datosListos = true;

        mostrarIndicadores();

        mostrarTabla();

    }

    async function actualizarInventario() {

        if (
            procesando ||
            !raiz.isConnected ||
            modal.open
        ) return;

        procesando = true;

        try {

            await consultarInventario();

        } catch (error) {

            datosListos = false;

            if (raiz.isConnected) {
                mensaje(error.message);
            }

        } finally {

            procesando = false;

        }

    }


    
    // EVENTOS
    

    raiz.querySelectorAll(".menu-pestana")
        .forEach(boton => {

            boton.addEventListener("click", () => {

                if (procesando) return;

                pestana = boton.dataset.tab;

                buscador.value = "";

                raiz.querySelectorAll(".menu-pestana")
                    .forEach(item => {

                        item.classList.toggle(
                            "activa",
                            item === boton
                        );

                    });

                mostrarTabla();

            });

        });

    campo("#btnNuevoInventario")
        .addEventListener("click", () => {

            abrirEditor(pestana);

        });

    campo("#btnActualizarInventario")
        .addEventListener("click", actualizarInventario);

    campo("#btnCerrarInventario")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    campo("#btnCancelarInventario")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    modal.addEventListener("cancel", event => {

        if (procesando) event.preventDefault();

    });

    buscador.addEventListener("input", mostrarTabla);

    filtro.addEventListener("change", mostrarTabla);


    // ACTUALIZACION AUTOMATICA

    const intervalo = setInterval(() => {

        if (!raiz.isConnected) {

            clearInterval(intervalo);

            return;

        }

        actualizarInventario();

    }, 5000);

    actualizarInventario();

}
