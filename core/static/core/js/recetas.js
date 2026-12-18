

// GESTION ADMINISTRATIVA DE RECETAS
// EL RINCON CRIOLLO


function cargarRecetas() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloRecetas">

            <div class="cabecera-caja">

                <div>
                    <h3>Gestión de recetas</h3>
                    <p>Ingredientes y costos de preparación</p>
                </div>

                <button type="button"
                        id="btnActualizarRecetas"
                        class="btn btn-outline-secondary">

                    <i class="bi bi-arrow-clockwise"></i>
                    Actualizar

                </button>

            </div>

            <div id="mensajeRecetas"></div>

            <div class="recetas-distribucion">

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-egg-fried"></i>
                        <h5>Platos del restaurante</h5>

                    </div>

                    <input type="search"
                           id="buscarPlatoReceta"
                           class="form-control mb-3"
                           placeholder="Buscar plato...">

                    <div id="listaPlatosRecetas"></div>

                </div>

                <div class="caja-panel">

                    <div id="editorReceta">

                        <div class="caja-vacia">

                            <i class="bi bi-journal-text"></i>
                            <p>Selecciona un plato para configurar su receta.</p>

                        </div>

                    </div>

                </div>

            </div>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloRecetas");

    const lista = raiz.querySelector("#listaPlatosRecetas");

    const editor = raiz.querySelector("#editorReceta");

    let platos = [];

    let insumos = [];

    let recetaActual = null;

    let ingredientes = [];

    let procesando = false;

    let cambios = false;


    
    // FUNCIONES AUXILIARES
    

    function moneda(valor) {

        return "S/ " + Number(valor).toFixed(2);

    }

    function mensaje(texto, tipo = "danger") {

        const destino = raiz.querySelector("#mensajeRecetas");

        destino.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }

    function confirmarCambios() {

        return !cambios || window.confirm(
            "Hay cambios sin guardar. ¿Deseas descartarlos?"
        );

    }


    
    // LISTADO DE PLATOS
    

    function mostrarPlatos() {

        const texto = raiz.querySelector(
            "#buscarPlatoReceta"
        ).value.trim().toLowerCase();

        lista.innerHTML = "";

        const filtrados = platos.filter(plato =>

            plato.nombre.toLowerCase().includes(texto)

        );

        filtrados.forEach(plato => {

            const boton = document.createElement("button");

            boton.type = "button";

            boton.className = "tarjeta-receta";

            boton.disabled = procesando;

            if (recetaActual?.plato_id === plato.id) {

                boton.classList.add("receta-seleccionada");

            }

            boton.innerHTML = `

                <div class="receta-foto">
                    <i class="bi bi-egg-fried"></i>
                </div>

                <div class="receta-info">

                    <strong>
                        ${escaparSalon(plato.nombre)}
                    </strong>

                    <small>
                        ${escaparSalon(plato.categoria_nombre)}
                    </small>

                    <small class="${
                        plato.tiene_receta
                            ? "text-success"
                            : "text-warning"
                    }">

                        ${plato.tiene_receta
                            ? "Receta configurada"
                            : "Sin receta"}

                    </small>

                </div>

                <span class="badge ${
                    plato.disponible
                        ? "text-bg-success"
                        : "text-bg-secondary"
                }">

                    ${plato.disponible
                        ? "Activo"
                        : "Inactivo"}

                </span>

            `;

            const url = plato.imagen_url || plato.imagen;

            if (url) {

                const imagen = document.createElement("img");

                imagen.src = url;

                imagen.alt = plato.nombre;

                imagen.referrerPolicy = "no-referrer";

                imagen.addEventListener("error", () => {
                    imagen.remove();
                });

                boton.querySelector(".receta-foto")
                    .appendChild(imagen);

            }

            boton.addEventListener("click", async () => {

                if (procesando || !confirmarCambios()) return;

                await seleccionarPlato(plato.id);

            });

            lista.appendChild(boton);

        });

        if (!filtrados.length) {

            lista.textContent = "No se encontraron platos.";

        }

    }


    
    // CONSULTAR RECETA SELECCIONADA
    

    async function seleccionarPlato(platoId) {

        procesando = true;

        mostrarPlatos();

        try {

            const datos = await peticionSalon(

                `/api/admin/platos/${platoId}/receta/`

            );

            if (!raiz.isConnected) return;

            recetaActual = datos;

            ingredientes = datos.ingredientes.map(item => ({

                insumo_id: item.insumo_id,

                cantidad_por_porcion: item.cantidad_por_porcion

            }));

            cambios = false;

            mostrarEditor();

        } catch (error) {

            if (raiz.isConnected) {
                mensaje(error.message);
            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                mostrarPlatos();

                actualizarControles();

            }

        }

    }


    
    // EDITOR DE RECETA
    

    function mostrarEditor() {

        if (!recetaActual) return;

        editor.innerHTML = `

            <div class="caja-titulo-panel">

                <i class="bi bi-journal-text"></i>

                <h5>
                    ${escaparSalon(recetaActual.plato)}
                </h5>

            </div>

            ${!recetaActual.modificable ? `

                <div class="alert alert-warning">

                    Este plato tiene comandas activas.
                    La receta no se puede modificar todavía.

                </div>

            ` : ""}

            <form id="formIngredienteReceta">

                <div class="row g-2 align-items-end">

                    <div class="col-md-6">

                        <label for="insumoReceta"
                               class="form-label">

                            Ingrediente

                        </label>

                        <select id="insumoReceta"
                                class="form-select"
                                required></select>

                    </div>

                    <div class="col-md-4">

                        <label id="labelCantidadReceta"
                               for="cantidadReceta"
                               class="form-label">

                            Cantidad por porción

                        </label>

                        <input type="number"
                               id="cantidadReceta"
                               class="form-control"
                               min="0.001"
                               max="9999999.999"
                               step="0.001"
                               required>

                    </div>

                    <div class="col-md-2">

                        <button type="submit"
                                class="btn btn-success w-100"
                                title="Agregar ingrediente">

                            <i class="bi bi-plus-lg"></i>

                        </button>

                    </div>

                </div>

            </form>

            <div class="table-responsive mt-4">

                <table class="table tabla-receta align-middle">

                    <thead>

                        <tr>
                            <th>Ingrediente</th>
                            <th>Cantidad</th>
                            <th>Unidad</th>
                            <th>Costo</th>
                            <th>Acción</th>
                        </tr>

                    </thead>

                    <tbody id="ingredientesReceta"></tbody>

                </table>

            </div>

            <div id="alertaStockReceta"></div>

            <div class="resumen-costos-receta">

                <div>
                    <small>Costo de ingredientes</small>
                    <strong id="costoReceta">S/ 0.00</strong>
                </div>

                <div>
                    <small>Precio de venta</small>
                    <strong>
                        ${moneda(recetaActual.precio_venta)}
                    </strong>
                </div>

                <div>
                    <small>Diferencia estimada</small>
                    <strong id="utilidadReceta">S/ 0.00</strong>
                </div>

                <div>
                    <small>Margen sobre ingredientes</small>
                    <strong id="margenReceta">0.00 %</strong>
                </div>

            </div>

            <small class="text-muted d-block mt-2">

                El costo estimado no incluye mano de obra,
                servicios ni gastos generales.

            </small>

            <div class="d-flex flex-wrap gap-2 mt-4">

                <button type="button"
                        id="btnGuardarReceta"
                        class="btn btn-pos-primario">

                    <i class="bi bi-save"></i>
                    Guardar receta

                </button>

                <button type="button"
                        id="btnActivarReceta"
                        class="btn btn-success">

                    <i class="bi bi-check-circle"></i>
                    Habilitar para venta

                </button>

            </div>

        `;

        const select = editor.querySelector("#insumoReceta");

        select.add(new Option(
            "Selecciona un insumo",
            ""
        ));

        insumos.forEach(insumo => {

            select.add(new Option(

                `${insumo.nombre} (${insumo.abreviatura})`,

                insumo.id

            ));

        });

        select.addEventListener("change", () => {

            const insumo = insumos.find(

                item => item.id === Number(select.value)

            );

            editor.querySelector(
                "#labelCantidadReceta"
            ).textContent = insumo

                ? `Cantidad (${insumo.abreviatura})`

                : "Cantidad por porción";

        });

        editor.querySelector("#formIngredienteReceta")
            .addEventListener("submit", event => {

                event.preventDefault();

                if (
                    procesando ||
                    !recetaActual.modificable
                ) return;

                const id = Number(select.value);

                const cantidad = Number(

                    editor.querySelector("#cantidadReceta").value

                );

                if (!id || cantidad <= 0) return;

                if (ingredientes.some(
                    item => item.insumo_id === id
                )) {

                    mensaje("Este insumo ya está en la receta.");

                    return;

                }

                ingredientes.push({

                    insumo_id: id,

                    cantidad_por_porcion: cantidad.toFixed(3)

                });

                cambios = true;

                event.target.reset();

                mostrarIngredientes();

            });

        editor.querySelector("#btnGuardarReceta")
            .addEventListener("click", guardarReceta);

        editor.querySelector("#btnActivarReceta")
            .addEventListener("click", activarPlato);

        mostrarIngredientes();

    }


    
    // MOSTRAR Y EDITAR INGREDIENTES
    

    function mostrarIngredientes() {

        const cuerpo = editor.querySelector(
            "#ingredientesReceta"
        );

        cuerpo.innerHTML = "";

        ingredientes.forEach((item, indice) => {

            const insumo = insumos.find(

                i => i.id === item.insumo_id

            );

            if (!insumo) return;

            const fila = document.createElement("tr");

            fila.innerHTML = `

                <td class="fw-bold">
                    ${escaparSalon(insumo.nombre)}
                </td>

                <td>

                    <input type="number"
                           class="form-control form-control-sm
                                  cantidad-ingrediente"
                           min="0.001"
                           max="9999999.999"
                           step="0.001"
                           required>

                </td>

                <td>
                    ${escaparSalon(insumo.abreviatura)}
                </td>

                <td class="costo-ingrediente">
                    ${moneda(
                        Number(item.cantidad_por_porcion) *
                        Number(insumo.costo_unitario)
                    )}
                </td>

                <td>

                    <button type="button"
                            class="btn btn-sm btn-outline-danger
                                   btn-quitar-ingrediente"
                            title="Quitar ingrediente">

                        <i class="bi bi-trash"></i>

                    </button>

                </td>

            `;

            const input = fila.querySelector("input");

            input.value = item.cantidad_por_porcion;

            input.addEventListener("input", () => {

                item.cantidad_por_porcion = input.value;

                cambios = true;

                fila.querySelector(
                    ".costo-ingrediente"
                ).textContent = moneda(

                    Number(input.value) *
                    Number(insumo.costo_unitario)

                );

                calcularCostos();

            });

            fila.querySelector("button")
                .addEventListener("click", () => {

                    if (
                        procesando ||
                        !recetaActual.modificable
                    ) return;

                    ingredientes.splice(indice, 1);

                    cambios = true;

                    mostrarIngredientes();

                });

            cuerpo.appendChild(fila);

        });

        if (!ingredientes.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="5"
                        class="text-center text-muted py-4">

                        Todavía no hay ingredientes registrados.

                    </td>

                </tr>

            `;

        }

        calcularCostos();

    }


    
    // CALCULAR COSTOS Y MARGEN
    

    function calcularCostos() {

        let costo = 0;

        const insuficientes = [];

        ingredientes.forEach(item => {

            const insumo = insumos.find(

                i => i.id === item.insumo_id

            );

            if (!insumo) return;

            const cantidad = Number(
                item.cantidad_por_porcion
            );

            costo += cantidad *
                Number(insumo.costo_unitario);

            if (
                cantidad >
                Number(insumo.stock_disponible)
            ) {

                insuficientes.push(insumo.nombre);

            }

        });

        const precio = Number(recetaActual.precio_venta);

        const utilidad = precio - costo;

        const margen = precio > 0

            ? utilidad / precio * 100

            : 0;

        editor.querySelector("#costoReceta")
            .textContent = moneda(costo);

        editor.querySelector("#utilidadReceta")
            .textContent = moneda(utilidad);

        editor.querySelector("#margenReceta")
            .textContent = margen.toFixed(2) + " %";

        editor.querySelector("#alertaStockReceta").innerHTML =

            insuficientes.length

                ? `

                    <div class="alert alert-warning">

                        Stock disponible insuficiente:

                        ${insuficientes.map(
                            nombre => escaparSalon(nombre)
                        ).join(", ")}

                    </div>

                `

                : "";

        actualizarControles();

    }


    
    // CONTROLAR BOTONES
    

    function actualizarControles() {

        if (!recetaActual) return;

        const bloqueado =

            procesando ||
            !recetaActual.modificable;

        editor.querySelectorAll(

            "#formIngredienteReceta input, " +
            "#formIngredienteReceta select, " +
            "#formIngredienteReceta button, " +
            ".cantidad-ingrediente, " +
            ".btn-quitar-ingrediente"

        ).forEach(control => {

            control.disabled = bloqueado;

        });

        const cantidadesValidas = ingredientes.every(item => {

            const valor = String(item.cantidad_por_porcion);

            return /^\d+(\.\d{1,3})?$/.test(valor) &&

                Number(valor) >= 0.001 &&

                Number(valor) <= 9999999.999;

        });

        editor.querySelector("#btnGuardarReceta").disabled =

            bloqueado ||

            !cambios ||

            !cantidadesValidas;

        editor.querySelector("#btnActivarReceta").disabled =

            procesando ||

            cambios ||

            recetaActual.disponible ||

            ingredientes.length === 0;

    }


    
    // GUARDAR RECETA EN SQL SERVER
    

    async function guardarReceta() {

        if (procesando || !recetaActual.modificable) return;

        if (!window.confirm(

            "¿Guardar los ingredientes de esta receta? " +
            "El plato deberá habilitarse nuevamente."

        )) return;

        procesando = true;

        actualizarControles();

        mostrarPlatos();

        let guardado = false;

        try {

            const datos = await peticionSalon(

                `/api/admin/platos/${recetaActual.plato_id}/receta/`,

                "PUT",

                {

                    ingredientes: ingredientes.map(item => ({

                        insumo_id: item.insumo_id,

                        cantidad_por_porcion: Number(
                            item.cantidad_por_porcion
                        ).toFixed(3)

                    }))

                }

            );

            guardado = true;

            if (!raiz.isConnected) return;

            recetaActual = datos;

            cambios = false;

            ingredientes = datos.ingredientes.map(item => ({

                insumo_id: item.insumo_id,

                cantidad_por_porcion: item.cantidad_por_porcion

            }));

            mostrarEditor();

            await consultarCatalogos();

            mensaje("Receta guardada correctamente.", "success");

        } catch (error) {

            if (raiz.isConnected) {

                mensaje(

                    guardado

                        ? "Receta guardada. Actualiza el módulo."

                        : error.message,

                    guardado ? "warning" : "danger"

                );

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                actualizarControles();

                mostrarPlatos();

            }

        }

    }


    
    // HABILITAR PLATO PARA VENTA
    

    async function activarPlato() {

        if (procesando || cambios) return;

        if (!window.confirm(

            "¿Habilitar este plato para la venta?"

        )) return;

        procesando = true;

        actualizarControles();

        mostrarPlatos();

        try {

            await peticionSalon(

                `/api/admin/platos/${recetaActual.plato_id}/`,

                "PATCH",

                {
                    disponible: true
                }

            );

            if (!raiz.isConnected) return;

            recetaActual.disponible = true;

            await consultarCatalogos();

            mensaje(

                "Plato habilitado para la venta.",

                "success"

            );

        } catch (error) {

            if (raiz.isConnected) {

                mensaje(error.message);

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                actualizarControles();

                mostrarPlatos();

            }

        }

    }


    
    // CONSULTAR PLATOS E INSUMOS
    

    async function consultarCatalogos() {

        const datos = await Promise.all([

            peticionSalon("/api/admin/platos/"),

            peticionSalon("/api/admin/insumos/")

        ]);

        if (!raiz.isConnected) return;

        platos = datos[0];

        insumos = datos[1];

        mostrarPlatos();

        if (recetaActual) {

            calcularCostos();

        }

    }



    // ACTUALIZIZAR MODULO
    

    async function actualizarRecetas() {

        if (procesando || !confirmarCambios()) return;

        procesando = true;

        const platoId = recetaActual?.plato_id;

        try {

            await consultarCatalogos();

            if (!raiz.isConnected) return;

            if (platoId) {

                await seleccionarPlato(platoId);

            }

        } catch (error) {

            if (raiz.isConnected) {

                mensaje(error.message);

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                mostrarPlatos();

                actualizarControles();

            }

        }

    }

    raiz.querySelector("#buscarPlatoReceta")
        .addEventListener("input", mostrarPlatos);

    raiz.querySelector("#btnActualizarRecetas")
        .addEventListener("click", actualizarRecetas);

    actualizarRecetas();

}
