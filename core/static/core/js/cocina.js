

// COCINA KDS - TABLERO DE TRES COLUMNAS


function cargarCocina() {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    const columnas = [

        {
            estado: "PENDIENTE",
            titulo: "Pendientes",
            icono: "clock-history",
            clase: "columna-pendientes"
        },

        {
            estado: "EN_PREP",
            titulo: "En preparación",
            icono: "fire",
            clase: "columna-preparacion"
        },

        {
            estado: "LISTO",
            titulo: "Listos",
            icono: "check-circle-fill",
            clase: "columna-listos"
        }

    ];


    // ESTRUCTURA PRINCIPAL DEL TABLERO

    contenido.innerHTML = `

        <section id="moduloCocina">

            <div class="cabecera-cocina">

                <div>

                    <h3>Kitchen Display System (KDS)</h3>

                    <p>
                        Monitor de preparación de comandas
                    </p>

                </div>

                <div class="acciones-cabecera-kds">

                    <span class="indicador-kds">

                        <i class="bi bi-broadcast"></i>

                        Actualización cada 5 s

                    </span>

                    <button type="button"
                            id="btnActualizarCocina"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-arrow-clockwise"></i>

                    </button>

                </div>

            </div>

            <div id="mensajeCocina"></div>

            <p id="ultimaActualizacionKDS"
               class="text-muted small">
                Conectando con el servidor...
            </p>

            <div class="tablero-kds-tres">

                ${columnas.map(columna => `

                    <div class="columna-kds ${columna.clase}">

                        <div class="titulo-columna-kds">

                            <h4>

                                <i class="bi bi-${columna.icono}"></i>

                                ${columna.titulo}

                            </h4>

                            <span class="contador-kds"
                                  id="contador-${columna.estado}">
                                0
                            </span>

                        </div>

                        <div class="lista-kds"
                             id="columna-${columna.estado}">

                            <p class="text-muted">
                                Cargando...
                            </p>

                        </div>

                    </div>

                `).join("")}

            </div>

        </section>

    `;

    const raiz = contenido.querySelector(
        "#moduloCocina"
    );

    let procesando = false;



    // MOSTRAR MENSAJES
    

    function mostrarMensaje(texto, tipo = "danger") {

        const contenedorMensaje = raiz.querySelector(
            "#mensajeCocina"
        );

        contenedorMensaje.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        contenedorMensaje.appendChild(alerta);

    }



    // DISTRIBUIR COMANDAS ENTRE COLUMNAS
    

    function mostrarTablero(datos) {

        if (!raiz.isConnected) return;

        columnas.forEach(columna => {

            const contenedorColumna = raiz.querySelector(
                `#columna-${columna.estado}`
            );

            contenedorColumna.innerHTML = "";

            let cantidad = 0;

            datos.comandas.forEach(comanda => {

                const platos = comanda.platos.filter(

                    plato => plato.estado === columna.estado

                );

                if (platos.length === 0) return;

                cantidad += platos.length;

                const tarjeta = crearTarjetaComanda(

                    comanda,
                    platos,
                    columna.estado

                );

                contenedorColumna.appendChild(tarjeta);

            });

            raiz.querySelector(

                `#contador-${columna.estado}`

            ).textContent = cantidad;

            if (cantidad === 0) {

                contenedorColumna.innerHTML = `

                    <div class="columna-kds-vacia">

                        <i class="bi bi-inbox"></i>

                        <p>No hay pedidos</p>

                    </div>

                `;

            }

        });

        actualizarCronometros();

    }


    
    // CREAR TARJETA DE UNA COMANDA
    

    function crearTarjetaComanda(
        comanda,
        platos,
        estado
    ) {

        const tarjeta = document.createElement(
            "article"
        );

        tarjeta.className = "tarjeta-kds-nueva";

        tarjeta.innerHTML = `

            <div class="cabecera-comanda-kds">

                <div>

                    <h5>

                        Comanda #${escaparSalon(
                            comanda.comanda_id
                        )}

                    </h5>

                    <small>

                        <i class="bi bi-geo-alt"></i>

                        Mesa ${escaparSalon(comanda.mesa)}

                    </small>

                </div>

                <i class="bi bi-receipt"></i>

            </div>

            <div class="cuerpo-comanda-kds"></div>

        `;

        const cuerpo = tarjeta.querySelector(
            ".cuerpo-comanda-kds"
        );

        platos.forEach(plato => {

            const fila = document.createElement(
                "div"
            );

            fila.className = "item-kds-nuevo";

            fila.innerHTML = `

                <div class="detalle-plato-kds">

                    <span class="cantidad-kds">

                        ${escaparSalon(plato.cantidad)}x

                    </span>

                    <div>

                        <h6>

                            ${escaparSalon(plato.plato)}

                        </h6>

                        <p class="observacion-plato-kds">

                            <i class="bi bi-chat-left-text"></i>

                            ${escaparSalon(
                                plato.observacion ||
                                "Sin observaciones"
                            )}

                        </p>

                    </div>

                </div>

                <div class="tiempo-plato-kds">

                    <div>

                        <small>Tiempo estimado</small>

                        <strong>

                            ${escaparSalon(
                                plato.tiempo_estimado_min
                            )} min

                        </strong>

                    </div>

                    <div>

                        <small>Tiempo real</small>

                        <strong class="reloj-kds-nuevo">

                            --:--

                        </strong>

                    </div>

                </div>

                <div class="aviso-retraso-kds"></div>

                <div class="botones-plato-kds"></div>

            `;


            // CONFIGURAR CRONOMETRO

            const reloj = fila.querySelector(
                ".reloj-kds-nuevo"
            );

            if (estado === "PENDIENTE") {

                reloj.textContent = "Sin iniciar";

            } else if (plato.fecha_inicio) {

                reloj.dataset.inicio = plato.fecha_inicio;

                reloj.dataset.fin = plato.fecha_fin || "";

                reloj.dataset.estimado =
                    plato.tiempo_estimado_min ?? "";

                reloj.dataset.estado = estado;

            } else {

                reloj.textContent = "Sin registro";

            }


            // CONFIGURAR BOTONES

            const acciones = fila.querySelector(
                ".botones-plato-kds"
            );

            if (estado === "PENDIENTE") {

                const boton = document.createElement(
                    "button"
                );

                boton.type = "button";

                boton.className =
                    "btn btn-outline-warning w-100";

                boton.innerHTML = `

                    <i class="bi bi-fire"></i>

                    Iniciar preparación

                `;

                boton.addEventListener("click", () => {

                    cambiarEstadoPlato(
                        plato.linea_id,
                        "EN_PREP"
                    );

                });

                acciones.appendChild(boton);

            } else if (estado === "EN_PREP") {

                const boton = document.createElement(
                    "button"
                );

                boton.type = "button";

                boton.className =
                    "btn btn-success w-100";

                boton.innerHTML = `

                    <i class="bi bi-check-lg"></i>

                    Marcar como listo

                `;

                boton.addEventListener("click", () => {

                    cambiarEstadoPlato(
                        plato.linea_id,
                        "LISTO"
                    );

                });

                acciones.appendChild(boton);

            } else {

                acciones.innerHTML = `

                    <div class="plato-finalizado-kds">

                        <i class="bi bi-check-circle-fill"></i>

                        Preparación finalizada

                    </div>

                `;

            }

            cuerpo.appendChild(fila);

        });

        return tarjeta;

    }


    
    // CRONOMETROS Y ALERTAS
    

    function actualizarCronometros() {

        raiz.querySelectorAll(

            ".reloj-kds-nuevo[data-inicio]"

        ).forEach(reloj => {

            const inicio = Date.parse(
                reloj.dataset.inicio
            );

            const finalizado =
                reloj.dataset.estado === "LISTO";

            const fin = finalizado

                ? Date.parse(reloj.dataset.fin)

                : Date.now();

            if (!Number.isFinite(inicio) ||
                !Number.isFinite(fin) ||
                fin < inicio) {

                reloj.textContent = "Sin registro";

                return;

            }

            const segundos = Math.floor(

                (fin - inicio) / 1000

            );

            const minutos = Math.floor(
                segundos / 60
            );

            const restantes = segundos % 60;

            reloj.textContent =

                String(minutos).padStart(2, "0") +

                ":" +

                String(restantes).padStart(2, "0");

            const limite = Number(
                reloj.dataset.estimado
            ) * 60;

            const retrasado =

                !finalizado &&
                limite > 0 &&
                segundos > limite;

            const fila = reloj.closest(
                ".item-kds-nuevo"
            );

            fila.classList.toggle(
                "item-kds-retrasado",
                retrasado
            );

            fila.querySelector(

                ".aviso-retraso-kds"

            ).textContent = retrasado

                ? "Tiempo estimado superado"

                : "";

        });

    }



    // CONSULTAR PEDIDOS REALES
    

    async function consultarTablero() {

        const datos = await peticionSalon(
            "/api/cocina/tablero/"
        );

        if (!raiz.isConnected) return;

        mostrarTablero(datos);

        raiz.querySelector(

            "#ultimaActualizacionKDS"

        ).textContent =

            "Última actualización: " +

            new Date().toLocaleTimeString("es-PE");

    }


    
    // ACTUALIZACION AUTOMATICA
    

    async function actualizarTablero() {

        if (procesando || !raiz.isConnected) return;

        procesando = true;

        try {

            await consultarTablero();

        } catch (error) {

            if (raiz.isConnected) {

                raiz.querySelector(

                    "#ultimaActualizacionKDS"

                ).textContent =

                    "No se pudo actualizar: " +
                    error.message;

            }

        } finally {

            procesando = false;

        }

    }


    
    // CAMBIAR ESTADO DEL PLATO
    

    async function cambiarEstadoPlato(
        lineaId,
        nuevoEstado
    ) {

        if (procesando || !raiz.isConnected) return;

        procesando = true;

        const botones = raiz.querySelectorAll(
            "button"
        );

        botones.forEach(
            boton => boton.disabled = true
        );

        let registrado = false;

        try {

            await peticionSalon(

                `/api/lineas/${lineaId}/estado/`,

                "PATCH",

                {
                    estado: nuevoEstado
                }

            );

            registrado = true;

            if (!raiz.isConnected) return;

            await consultarTablero();

            mostrarMensaje(

                nuevoEstado === "EN_PREP"

                ? "Preparación iniciada correctamente."

                : "Plato marcado como listo.",

                "success"

            );

        } catch (error) {

            if (raiz.isConnected) {

                mostrarMensaje(

                    registrado

                    ? "Estado registrado. Actualiza el tablero."

                    : error.message

                );

            }

        } finally {

            procesando = false;

            botones.forEach(
                boton => boton.disabled = false
            );

        }

    }


    
    // EVENTOS E INTERVALOS
    

    raiz.querySelector(

        "#btnActualizarCocina"

    ).addEventListener(

        "click",

        actualizarTablero

    );


    // CONSULTAR SERVIDOR CADA 5 SEGUNDOS

    const intervalo = intervaloTiempoReal(
        ["comandas", "cocina", "cobro"],
        () => {

        if (!raiz.isConnected) {

            clearInterval(intervaloDatos);

            return;

        }

        actualizarTablero();

    }, 5000);


    // ACTUALIZAR CRONOMETROS CADA SEGUNDO

    const intervaloReloj = setInterval(() => {

        if (!raiz.isConnected) {

            clearInterval(intervaloReloj);

            return;

        }

        actualizarCronometros();

    }, 1000);


    // CARGA INICIAL

    actualizarTablero();

}
