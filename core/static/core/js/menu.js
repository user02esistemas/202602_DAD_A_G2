
// ADMINISTRACION DEL MENU
// EL RINCON CRIOLLO


function cargarGestionMenu() {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    contenido.innerHTML = `

        <section id="moduloMenuAdmin">

            <div class="cabecera-caja">

                <div>
                    <h3>Gestión del menú</h3>
                    <p>Administración de platos y categorías</p>
                </div>

                <button type="button"
                        id="btnNuevoMenu"
                        class="btn btn-pos-primario">

                    <i class="bi bi-plus-lg"></i>

                    Nuevo plato

                </button>

            </div>

            <div id="mensajeMenu"></div>

            <div id="indicadoresMenu"
                 class="menu-indicadores mb-4"></div>

            <div class="caja-panel">

                <div class="menu-pestanas">

                    <button type="button"
                            class="menu-pestana activa"
                            data-tab="platos">

                        <i class="bi bi-egg-fried"></i>

                        Platos

                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-tab="categorias">

                        <i class="bi bi-tags"></i>

                        Categorías

                    </button>

                </div>

                <div class="row g-3 my-3">

                    <div class="col-md-7">

                        <div class="input-group">

                            <span class="input-group-text bg-white">

                                <i class="bi bi-search"></i>

                            </span>

                            <input type="search"
                                   id="buscarMenu"
                                   class="form-control"
                                   placeholder="Buscar producto...">

                        </div>

                    </div>

                    <div class="col-md-5">

                        <select id="filtroCategoriaMenu"
                                class="form-select"></select>

                    </div>

                </div>

                <div class="table-responsive"
                     id="tablaMenuAdmin"></div>

            </div>

            <dialog id="modalMenuAdmin"
                    class="modal-menu-admin">

                <form id="formMenuAdmin">

                    <div class="modal-menu-cabecera">

                        <h5 id="tituloModalMenu"></h5>

                        <button type="button"
                                class="btn-close"
                                id="btnCerrarModalMenu"
                                aria-label="Cerrar"></button>

                    </div>

                    <div id="errorModalMenu"></div>

                    <div id="camposMenuAdmin"
                         class="modal-menu-cuerpo"></div>

                    <div class="modal-menu-pie">

                        <button type="button"
                                id="btnCancelarMenu"
                                class="btn btn-outline-secondary">

                            Cancelar

                        </button>

                        <button type="submit"
                                id="btnGuardarMenu"
                                class="btn btn-pos-primario">

                            <i class="bi bi-check-lg"></i>

                            Guardar

                        </button>

                    </div>

                </form>

            </dialog>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloMenuAdmin");

    const modal = raiz.querySelector("#modalMenuAdmin");

    const formulario = raiz.querySelector("#formMenuAdmin");

    const tabla = raiz.querySelector("#tablaMenuAdmin");

    const buscador = raiz.querySelector("#buscarMenu");

    const filtro = raiz.querySelector("#filtroCategoriaMenu");

    let platos = [];

    let categorias = [];

    let pestana = "platos";

    let tipoEditor = "platos";

    let registroId = null;

    let procesando = false;

    let requiereActualizar = false;


    
    // FUNCIONES AUXILIARES
    

    function moneda(valor) {

        return "S/ " + Number(valor).toFixed(2);

    }

    function mensaje(texto, tipo = "danger", enModal = false) {

        const destino = raiz.querySelector(

            enModal
                ? "#errorModalMenu"
                : "#mensajeMenu"

        );

        destino.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }

    function crearOpcion(select, valor, texto) {

        const opcion = document.createElement("option");

        opcion.value = valor;

        opcion.textContent = texto;

        select.appendChild(opcion);

    }


    
    // SOLICITUD MULTIPART PARA FOTOGRAFIAS
    

    async function enviarFormulario(url, metodo, datos) {

        const token = sessionStorage.getItem("access");

        const respuesta = await fetch(url, {

            method: metodo,

            headers: {

                Authorization: `Bearer ${token}`

            },

            body: datos

        });

        if (respuesta.status === 401) {

            cerrarSesion();

            throw new Error("Sesión expirada.");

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


    
    // INDICADORES DEL MENU
    

    function mostrarIndicadores() {

        const disponibles = platos.filter(
            plato => plato.disponible
        ).length;

        const datos = [

            [
                "Total de platos",
                platos.length,
                "egg-fried",
                "indicador-azul"
            ],

            [
                "Disponibles",
                disponibles,
                "check-circle",
                "indicador-verde"
            ],

            [
                "No disponibles",
                platos.length - disponibles,
                "slash-circle",
                "indicador-rojo"
            ],

            [
                "Categorías",
                categorias.length,
                "tags",
                "indicador-amarillo"
            ]

        ];

        raiz.querySelector(
            "#indicadoresMenu"
        ).innerHTML = datos.map(item => `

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



    // CARGAR FILTROS
    

    function mostrarFiltros() {

        const anterior = filtro.value;

        filtro.innerHTML = "";

        crearOpcion(
            filtro,
            "",
            "Todas las categorías"
        );

        categorias.forEach(categoria => {

            crearOpcion(
                filtro,
                categoria.id,
                categoria.nombre
            );

        });

        filtro.value = anterior;

        if (filtro.selectedIndex === -1) {

            filtro.value = "";

        }

    }



    // TABLA DE PLATOS
    

    function mostrarPlatosAdmin() {

        const texto = buscador.value.trim().toLowerCase();

        const filtrados = platos.filter(plato => {

            const coincideTexto = (

                plato.nombre + " " +
                (plato.descripcion || "")

            ).toLowerCase().includes(texto);

            const coincideCategoria =

                !filtro.value ||

                String(plato.categoria) === filtro.value;

            return coincideTexto && coincideCategoria;

        });

        tabla.innerHTML = `

            <table class="table tabla-menu-admin align-middle">

                <thead>

                    <tr>

                        <th>Producto</th>
                        <th>Categoría</th>
                        <th>Precio</th>
                        <th>Tiempo</th>
                        <th>Receta</th>
                        <th>Estado</th>
                        <th>Acciones</th>

                    </tr>

                </thead>

                <tbody></tbody>

            </table>

        `;

        const cuerpo = tabla.querySelector("tbody");

        filtrados.forEach(plato => {

            const fila = document.createElement("tr");

            fila.innerHTML = `

                <td>

                    <div class="producto-menu">

                        <div class="foto-menu">

                            <i class="bi bi-egg-fried"></i>

                        </div>

                        <div>

                            <strong>

                                ${escaparSalon(plato.nombre)}

                            </strong>

                            <small>

                                ${escaparSalon(
                                    plato.descripcion || ""
                                )}

                            </small>

                        </div>

                    </div>

                </td>

                <td>

                    ${escaparSalon(plato.categoria_nombre)}

                </td>

                <td class="fw-bold text-nowrap">

                    ${moneda(plato.precio)}

                </td>

                <td>

                    ${escaparSalon(
                        plato.tiempo_preparacion_min
                    )} min

                </td>

                <td>

                    <span class="badge ${
                        plato.tiene_receta
                            ? "text-bg-success"
                            : "text-bg-warning"
                    }">

                        ${plato.tiene_receta
                            ? "Configurada"
                            : "Pendiente"}

                    </span>

                </td>

                <td>

                    <span class="badge ${
                        plato.disponible
                            ? "text-bg-success"
                            : "text-bg-secondary"
                    }">

                        ${plato.disponible
                            ? "Disponible"
                            : "No disponible"}

                    </span>

                </td>

                <td>

                    <div class="acciones-menu-admin">

                        <button type="button"
                                class="btn btn-sm btn-outline-primary
                                       btn-editar-menu"
                                title="Editar plato">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                                class="btn btn-sm
                                ${
                                    plato.disponible
                                        ? "btn-outline-danger"
                                        : "btn-outline-success"
                                }
                                btn-estado-menu"
                                title="${
                                    plato.disponible
                                        ? "Desactivar"
                                        : "Activar"
                                }">

                            <i class="bi bi-power"></i>

                        </button>

                    </div>

                </td>

            `;

            // MOSTRAR FOTOGRAFIA REAL

            if (plato.imagen_url || plato.imagen) {

                const foto = fila.querySelector(".foto-menu");

                const imagen = document.createElement("img");

                imagen.referrerPolicy = "no-referrer";

                imagen.src = plato.imagen_url || plato.imagen;

                imagen.alt = plato.nombre;

                imagen.loading = "lazy";

                imagen.addEventListener("error", () => {

                    imagen.remove();

                });

                foto.appendChild(imagen);

            }

            fila.querySelector(".btn-editar-menu")
                .addEventListener("click", () => {

                    abrirEditor("platos", plato);

                });

            fila.querySelector(".btn-estado-menu")
                .addEventListener("click", () => {

                    cambiarEstado("platos", plato);

                });

            cuerpo.appendChild(fila);

        });

        if (!filtrados.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="7"
                        class="text-center text-muted py-4">

                        No se encontraron platos.

                    </td>

                </tr>

            `;

        }

    }


    
    // TABLA DE CATEGORIAS
    

    function mostrarCategoriasAdmin() {

        const texto = buscador.value.trim().toLowerCase();

        const filtradas = categorias.filter(categoria =>

            categoria.nombre.toLowerCase().includes(texto)

        );

        tabla.innerHTML = `

            <table class="table tabla-menu-admin align-middle">

                <thead>

                    <tr>

                        <th>Categoría</th>
                        <th>Tipo</th>
                        <th>Orden</th>
                        <th>Platos</th>
                        <th>Estado</th>
                        <th>Acciones</th>

                    </tr>

                </thead>

                <tbody></tbody>

            </table>

        `;

        const cuerpo = tabla.querySelector("tbody");

        filtradas.forEach(categoria => {

            const fila = document.createElement("tr");

            const cantidad = platos.filter(plato =>

                plato.categoria === categoria.id

            ).length;

            fila.innerHTML = `

                <td class="fw-bold">

                    ${escaparSalon(categoria.nombre)}

                </td>

                <td>

                    ${categoria.es_bebida
                        ? "Bebidas"
                        : "Comidas"}

                </td>

                <td>

                    ${escaparSalon(categoria.orden_display)}

                </td>

                <td>${cantidad}</td>

                <td>

                    <span class="badge ${
                        categoria.activo
                            ? "text-bg-success"
                            : "text-bg-secondary"
                    }">

                        ${categoria.activo
                            ? "Activa"
                            : "Inactiva"}

                    </span>

                </td>

                <td>

                    <div class="acciones-menu-admin">

                        <button type="button"
                                class="btn btn-sm btn-outline-primary
                                       btn-editar-menu">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                                class="btn btn-sm btn-outline-secondary
                                       btn-estado-menu">

                            <i class="bi bi-power"></i>

                        </button>

                    </div>

                </td>

            `;

            fila.querySelector(".btn-editar-menu")
                .addEventListener("click", () => {

                    abrirEditor("categorias", categoria);

                });

            fila.querySelector(".btn-estado-menu")
                .addEventListener("click", () => {

                    cambiarEstado("categorias", categoria);

                });

            cuerpo.appendChild(fila);

        });

        if (!filtradas.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="6"
                        class="text-center text-muted py-4">

                        No se encontraron categorías.

                    </td>

                </tr>

            `;

        }

    }


    
    // MOSTRAR PESTANA ACTUAL
    

    function mostrarTabla() {

        filtro.hidden = pestana !== "platos";

        buscador.placeholder =

            pestana === "platos"

                ? "Buscar plato..."

                : "Buscar categoría...";

        raiz.querySelector("#btnNuevoMenu").innerHTML =

            pestana === "platos"

                ? `<i class="bi bi-plus-lg"></i> Nuevo plato`

                : `<i class="bi bi-plus-lg"></i> Nueva categoría`;

        if (pestana === "platos") {

            mostrarPlatosAdmin();

        } else {

            mostrarCategoriasAdmin();

        }

    }


    
    // ABRIR FORMULARIO MODAL
    

    function abrirEditor(tipo, registro = null) {

        if (procesando || requiereActualizar) return;

        tipoEditor = tipo;

        registroId = registro ? registro.id : null;

        raiz.querySelector("#errorModalMenu").innerHTML = "";

        raiz.querySelector("#tituloModalMenu").textContent =

            (registro ? "Editar " : "Registrar ") +

            (tipo === "platos" ? "plato" : "categoría");

        const campos = raiz.querySelector("#camposMenuAdmin");

        if (tipo === "categorias") {

            campos.innerHTML = `

                <label class="form-label" for="nombreMenu">

                    Nombre de la categoría

                </label>

                <input type="text"
                       id="nombreMenu"
                       class="form-control mb-3"
                       maxlength="100"
                       required>

                <label class="form-label" for="ordenMenu">

                    Orden de visualización

                </label>

                <input type="number"
                       id="ordenMenu"
                       class="form-control mb-3"
                       min="0"
                       max="2147483647"
                       step="1"
                       value="0"
                       required>

                <div class="form-check mb-3">

                    <input type="checkbox"
                           class="form-check-input"
                           id="bebidaMenu">

                    <label class="form-check-label"
                           for="bebidaMenu">

                        Categoría de bebidas

                    </label>

                </div>

                <div class="form-check form-switch">

                    <input type="checkbox"
                           class="form-check-input"
                           id="activoMenu"
                           checked>

                    <label class="form-check-label"
                           for="activoMenu">

                        Categoría activa

                    </label>

                </div>

            `;

            campos.querySelector("#nombreMenu").value =

                registro?.nombre || "";

            campos.querySelector("#ordenMenu").value =

                registro?.orden_display ?? 0;

            campos.querySelector("#bebidaMenu").checked =

                registro?.es_bebida ?? false;

            campos.querySelector("#activoMenu").checked =

                registro?.activo ?? true;

        } else {

            campos.innerHTML = `

                <div class="vista-previa-menu">

                    <img id="previewImagenMenu"
                         alt="Vista previa del plato"
                         hidden>

                    <i class="bi bi-image"
                       id="iconoPreviewMenu"></i>

                </div>

                <label class="form-label"
                       for="imagenMenu">

                    Fotografía del producto

                </label>

                <input type="file"
                       id="imagenMenu"
                       class="form-control mb-1"
                       accept="image/jpeg,image/png,image/webp">

                <small class="text-muted d-block mb-3">

                    JPG, PNG o WEBP. Máximo 5 MB.

                </small>
                <label class="form-label" for="imagenUrlMenu">

                    URL de la imagen (opcional)

                </label>

                <div class="input-group mb-2">

                    <span class="input-group-text bg-white">

                        <i class="bi bi-link-45deg"></i>

                    </span>

                    <input type="url"
                        id="imagenUrlMenu"
                        class="form-control"
                        maxlength="2048"
                        placeholder="https://ejemplo.com/imagen.jpg">

                </div>

                <small class="text-muted d-block mb-3">

                    Pega la dirección directa de una imagen de Internet.

                </small>

                <label class="form-label" for="nombreMenu">

                    Nombre del producto

                </label>

                <input type="text"
                       id="nombreMenu"
                       class="form-control mb-3"
                       maxlength="100"
                       required>

                <label class="form-label"
                       for="descripcionMenu">

                    Descripción

                </label>

                <textarea id="descripcionMenu"
                          class="form-control mb-3"
                          rows="3"></textarea>

                <label class="form-label"
                       for="categoriaMenu">

                    Categoría

                </label>

                <select id="categoriaMenu"
                        class="form-select mb-3"
                        required></select>

                <div class="row g-3 mb-3">

                    <div class="col-6">

                        <label class="form-label"
                               for="precioMenu">

                            Precio (S/)

                        </label>

                        <input type="number"
                               id="precioMenu"
                               class="form-control"
                               min="0.01"
                               max="99999999.99"
                               step="0.01"
                               required>

                    </div>

                    <div class="col-6">

                        <label class="form-label"
                               for="tiempoMenu">

                            Preparación (min)

                        </label>

                        <input type="number"
                               id="tiempoMenu"
                               class="form-control"
                               min="1"
                               max="1440"
                               step="1"
                               required>

                    </div>

                </div>

                <div class="form-check form-switch">

                    <input type="checkbox"
                           class="form-check-input"
                           id="disponibleMenu">

                    <label class="form-check-label"
                           for="disponibleMenu">

                        Disponible para venta

                    </label>

                </div>

                <small class="text-muted d-block mt-2">

                    El plato debe tener receta y stock
                    suficiente para estar disponible.

                </small>

            `;

            const selectCategoria = campos.querySelector(
                "#categoriaMenu"
            );

            crearOpcion(
                selectCategoria,
                "",
                "Selecciona una categoría"
            );

            categorias.filter(categoria =>

                categoria.activo ||

                categoria.id === registro?.categoria

            ).forEach(categoria => {

                crearOpcion(

                    selectCategoria,

                    categoria.id,

                    categoria.nombre +
                    (categoria.activo ? "" : " (Inactiva)")

                );

            });

            campos.querySelector("#nombreMenu").value =

                registro?.nombre || "";
            
            campos.querySelector("#imagenUrlMenu").value =

                registro?.imagen_url || "";

            campos.querySelector("#descripcionMenu").value =

                registro?.descripcion || "";

            selectCategoria.value = registro?.categoria || "";

            campos.querySelector("#precioMenu").value =

                registro?.precio || "";

            campos.querySelector("#tiempoMenu").value =

                registro?.tiempo_preparacion_min ?? 15;

            campos.querySelector("#disponibleMenu").checked =

                registro?.disponible ?? false;

            campos.querySelector("#disponibleMenu").disabled =

                !registro || !registro.tiene_receta;

            // VISTA PREVIA DE LA FOTOGRAFIA

            const preview = campos.querySelector(
                "#previewImagenMenu"
            );

            const icono = campos.querySelector(
                "#iconoPreviewMenu"
            );

            function mostrarImagen(url) {

                preview.src = url;

                preview.hidden = false;

                icono.hidden = true;

            }

            const inputUrl = campos.querySelector(
    "#imagenUrlMenu"
);

const imagenLocal = registro?.imagen || "";

preview.referrerPolicy = "no-referrer";

preview.addEventListener("error", () => {

    preview.hidden = true;

    icono.hidden = false;

});

const imagenActual =

    registro?.imagen_url || imagenLocal;

if (imagenActual) {

    mostrarImagen(imagenActual);

}

inputUrl.addEventListener("change", () => {

    const url = inputUrl.value.trim();

    if (!url) {

        if (imagenLocal) {

            mostrarImagen(imagenLocal);

        } else {

            preview.removeAttribute("src");

            preview.hidden = true;

            icono.hidden = false;

        }

        return;

    }

    if (!/^https?:\/\//i.test(url) ||
        !inputUrl.validity.valid) {

        mensaje(
            "Ingresa una URL de imagen válida.",
            "danger",
            true
        );

        return;

    }

    raiz.querySelector(
        "#errorModalMenu"
    ).innerHTML = "";

    mostrarImagen(url);

});

            campos.querySelector("#imagenMenu")
                .addEventListener("change", event => {

                    const archivo = event.target.files[0];

                    if (!archivo) return;

                    if (

                        archivo.size > 5 * 1024 * 1024 ||

                        ![
                            "image/jpeg",
                            "image/png",
                            "image/webp"
                        ].includes(archivo.type)

                    ) {

                        mensaje(

                            "Selecciona una imagen válida de hasta 5 MB.",

                            "danger",

                            true

                        );

                        event.target.value = "";

                        return;

                    }
                    
                    campos.querySelector("#imagenUrlMenu").value = "";

                    const lector = new FileReader();

                    lector.onload = () => {

                        mostrarImagen(lector.result);

                    };

                    lector.readAsDataURL(archivo);

                });

        }

        modal.showModal();

    }


    
    // GUARDAR REGISTRO
    

    formulario.addEventListener("submit", async event => {

        event.preventDefault();

        if (procesando || requiereActualizar) return;

        procesando = true;

        const boton = raiz.querySelector("#btnGuardarMenu");

        boton.disabled = true;

        const url =

            `/api/admin/${tipoEditor}/` +

            (registroId ? `${registroId}/` : "");

        const metodo = registroId ? "PATCH" : "POST";

        let registrado = false;

        try {

            if (tipoEditor === "categorias") {

                const datos = {

                    nombre: raiz.querySelector(
                        "#nombreMenu"
                    ).value.trim(),

                    orden_display: Number(
                        raiz.querySelector("#ordenMenu").value
                    ),

                    es_bebida: raiz.querySelector(
                        "#bebidaMenu"
                    ).checked,

                    activo: raiz.querySelector(
                        "#activoMenu"
                    ).checked

                };

                await peticionSalon(url, metodo, datos);

            } else {

                const datos = new FormData();
                datos.append(

                    "imagen_url",

                    raiz.querySelector(
                        "#imagenUrlMenu"
                    ).value.trim()

                );

                datos.append(
                    "nombre",
                    raiz.querySelector("#nombreMenu").value.trim()
                );

                datos.append(
                    "descripcion",
                    raiz.querySelector("#descripcionMenu").value
                );

                datos.append(
                    "categoria",
                    raiz.querySelector("#categoriaMenu").value
                );

                datos.append(
                    "precio",
                    raiz.querySelector("#precioMenu").value
                );

                datos.append(
                    "tiempo_preparacion_min",
                    raiz.querySelector("#tiempoMenu").value
                );

                datos.append(
                    "disponible",
                    String(
                        raiz.querySelector(
                            "#disponibleMenu"
                        ).checked
                    )
                );

                const archivo = raiz.querySelector(
                    "#imagenMenu"
                ).files[0];

                if (archivo) {

                    datos.append("imagen", archivo);

                }

                await enviarFormulario(url, metodo, datos);

            }

            registrado = true;

            modal.close();

            if (!raiz.isConnected) return;

            mensaje(
                "Registro guardado correctamente.",
                "success"
            );

            await consultarMenu();

        } catch (error) {

            if (raiz.isConnected) {

                requiereActualizar = registrado;

                mensaje(

                    registrado

                        ? "Registro guardado. Vuelve a ingresar al módulo."

                        : error.message,

                    registrado ? "warning" : "danger",

                    !registrado

                );

            }

        } finally {

            procesando = false;

            boton.disabled = false;

        }

    });


    
    // ACTIVAR Y DESACTIVAR REGISTROS
    

    async function cambiarEstado(tipo, registro) {

        if (procesando || requiereActualizar) return;

        const campo =

            tipo === "platos" ? "disponible" : "activo";

        const nuevoEstado = !registro[campo];

        let texto =

            `¿${nuevoEstado ? "Activar" : "Desactivar"} ` +

            `"${registro.nombre}"?`;

        if (tipo === "categorias" && !nuevoEstado) {

            texto += " También se desactivarán sus platos.";

        }

        if (!window.confirm(texto)) return;

        procesando = true;

        let registrado = false;

        try {

            await peticionSalon(

                `/api/admin/${tipo}/${registro.id}/`,

                "PATCH",

                {
                    [campo]: nuevoEstado
                }

            );

            registrado = true;

            if (!raiz.isConnected) return;

            mensaje(
                "Estado actualizado correctamente.",
                "success"
            );

            await consultarMenu();

        } catch (error) {

            if (raiz.isConnected) {

                requiereActualizar = registrado;

                mensaje(

                    registrado

                        ? "Estado guardado. Vuelve a ingresar al módulo."

                        : error.message

                );

            }

        } finally {

            procesando = false;

        }

    }



    // CONSULTAR DATOS REALES
    

    async function consultarMenu() {

        const resultados = await Promise.all([

            peticionSalon("/api/admin/categorias/"),

            peticionSalon("/api/admin/platos/")

        ]);

        if (!raiz.isConnected) return;

        categorias = resultados[0];

        platos = resultados[1];

        requiereActualizar = false;

        mostrarIndicadores();

        mostrarFiltros();

        mostrarTabla();

    }


    
    // EVENTOS DE NAVEGACION
    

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

    raiz.querySelector("#btnNuevoMenu")
        .addEventListener("click", () => {

            abrirEditor(pestana);

        });

    raiz.querySelector("#btnCerrarModalMenu")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    raiz.querySelector("#btnCancelarMenu")
        .addEventListener("click", () => {

            if (!procesando) modal.close();

        });

    modal.addEventListener("cancel", event => {

        if (procesando) event.preventDefault();

    });

    buscador.addEventListener("input", mostrarTabla);

    filtro.addEventListener("change", mostrarTabla);

    procesando = true;

    consultarMenu()

        .catch(error => {

            if (raiz.isConnected) {

                requiereActualizar = true;

                mensaje(error.message);

            }

        })

        .finally(() => {

            procesando = false;

        });

}
