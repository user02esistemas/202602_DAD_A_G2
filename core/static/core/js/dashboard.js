

// DASHBOARD ADMINISTRATIVO
// EL RINCON CRIOLLO


function cargarDashboard() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloDashboard">

            <div class="cabecera-caja">

                <div>

                    <h3>Panel administrativo</h3>

                    <p>Resumen de operaciones del restaurante</p>

                </div>

                <button type="button"
                        id="btnActualizarDashboard"
                        class="btn btn-outline-secondary">

                    <i class="bi bi-arrow-clockwise"></i>

                    Actualizar

                </button>

            </div>

            <div id="mensajeDashboard"></div>

            <div id="fechaDashboard"
                 class="text-muted small mb-3"></div>

            <div id="indicadoresDashboard"
                 class="dashboard-indicadores mb-4"></div>


            <!-- GRAFICAS PRINCIPALES -->

            <div class="dashboard-distribucion mb-4">

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-bar-chart"></i>

                        <h5>Ventas de los últimos 7 días</h5>

                    </div>

                    <div class="dashboard-grafico">

                        <canvas id="graficoVentasDashboard"></canvas>

                    </div>

                    <div id="totalSemanaDashboard"
                         class="dashboard-total mt-3"></div>

                </div>

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-pie-chart"></i>

                        <h5>Métodos de pago de hoy</h5>

                    </div>

                    <div class="dashboard-grafico">

                        <canvas id="graficoPagosDashboard"></canvas>

                    </div>

                    <div id="resumenPagosDashboard"></div>

                </div>

            </div>


            <!-- SALON Y COMANDAS -->

            <div class="dashboard-distribucion mb-4">

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-grid-3x3-gap"></i>

                        <h5>Estado del salón</h5>

                    </div>

                    <div id="estadoMesasDashboard"></div>

                </div>

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-receipt"></i>

                        <h5>Comandas activas</h5>

                    </div>

                    <div id="estadoComandasDashboard"></div>

                </div>

            </div>


            <!-- RANKING E INVENTARIO -->

            <div class="dashboard-distribucion mb-4">

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-trophy"></i>

                        <h5>Top 5 platos vendidos hoy</h5>

                    </div>

                    <div class="dashboard-grafico">

                        <canvas id="graficoRankingDashboard"></canvas>

                    </div>

                    <div id="rankingDashboard"></div>

                </div>

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-exclamation-triangle"></i>

                        <h5>Alertas de inventario</h5>

                    </div>

                    <div id="alertasDashboard"></div>

                    <button type="button"
                            id="btnVerInventarioDashboard"
                            class="btn btn-outline-secondary mt-3">

                        Ver inventario

                    </button>

                </div>

            </div>


            <!-- OPERACIONES RECIENTES -->

            <div class="caja-panel">

                <div class="caja-titulo-panel">

                    <i class="bi bi-clock-history"></i>

                    <h5>Últimos cobros del día</h5>

                </div>

                <div class="table-responsive">

                    <table class="table tabla-dashboard align-middle">

                        <thead>

                            <tr>
                                <th>Hora</th>
                                <th>Comanda</th>
                                <th>Mesa</th>
                                <th>Método</th>
                                <th>Venta neta</th>
                            </tr>

                        </thead>

                        <tbody id="operacionesDashboard"></tbody>

                    </table>

                </div>

            </div>

            <small id="ultimaActualizacionDashboard"
                   class="text-muted d-block mt-3"></small>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloDashboard");

    let procesando = false;

    let graficos = [];

    let firmaGraficos = null;


    
    // FUNCIONES AUXILIARES
    

    function campo(selector) {

        return raiz.querySelector(selector);

    }

    function moneda(valor) {

        return new Intl.NumberFormat("es-PE", {

            style: "currency",
            currency: "PEN"

        }).format(Number(valor || 0));

    }

    function fechaCorta(valor) {

        return new Date(
            valor + "T12:00:00-05:00"
        ).toLocaleDateString("es-PE", {

            day: "2-digit",
            month: "short",
            timeZone: "America/Lima"

        });

    }

    function horaLocal(valor) {

        return new Date(valor).toLocaleTimeString("es-PE", {

            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Lima"

        });

    }

    function mostrarMensaje(texto) {

        const destino = campo("#mensajeDashboard");

        destino.innerHTML = "";

        if (!texto) return;

        const alerta = document.createElement("div");

        alerta.className = "alert alert-warning";

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }


    
    // INDICADORES PRINCIPALES
    

    function mostrarIndicadores(datos) {

        const resumen = datos.resumen;

        const indicadores = [

            [
                "Ventas de hoy",
                moneda(resumen.ventas_hoy),
                "cash-stack",
                "indicador-verde"
            ],

            [
                "Comandas activas",
                resumen.comandas_activas,
                "receipt",
                "indicador-azul"
            ],

            [
                "Mesas ocupadas",
                `${resumen.mesas_ocupadas} / ${resumen.mesas_totales}`,
                "grid-3x3-gap",
                "indicador-rojo"
            ],

            [
                "Insumos críticos",
                resumen.insumos_criticos,
                "exclamation-triangle",
                "indicador-amarillo"
            ],

            [
                "Comandas cobradas hoy",
                resumen.comandas_cobradas,
                "check-circle",
                "indicador-verde"
            ],

            [
                "Ticket promedio",
                moneda(resumen.ticket_promedio),
                "calculator",
                "indicador-azul"
            ],

            [
                "Ocupación del salón",
                `${resumen.porcentaje_ocupacion}%`,
                "people",
                "indicador-amarillo"
            ],

            [
                "Cajas abiertas",
                resumen.cajas_abiertas,
                "wallet2",
                "indicador-verde"
            ]

        ];

        campo("#indicadoresDashboard").innerHTML =

            indicadores.map(item => `

                <div class="indicador-turno">

                    <div class="icono-indicador-turno ${item[3]}">

                        <i class="bi bi-${item[2]}"></i>

                    </div>

                    <div>

                        <small>${item[0]}</small>

                        <h4>${escaparSalon(item[1])}</h4>

                    </div>

                </div>

            `).join("");

        campo("#totalSemanaDashboard").innerHTML = `

            <small>Total de los últimos 7 días</small>

            <strong>

                ${moneda(resumen.ventas_ultimos_7_dias)}

            </strong>

        `;

    }



    // ESTADOS DE MESAS Y COMANDAS
    

    function mostrarEstados(datos) {

        const mesas = [

            ["Libres", datos.mesas.LIBRE, "#198754"],

            ["Ocupadas", datos.mesas.OCUPADA, "#c62828"],

            ["Reservadas", datos.mesas.RESERVADA, "#d97706"],

            ["Limpieza", datos.mesas.LIMPIEZA, "#64748b"]

        ];

        campo("#estadoMesasDashboard").innerHTML = `

            <div class="dashboard-estados">

                ${mesas.map(item => `

                    <div class="dashboard-estado"
                         style="border-left-color:${item[2]}">

                        <small>${item[0]}</small>

                        <strong style="color:${item[2]}">

                            ${item[1]}

                        </strong>

                    </div>

                `).join("")}

            </div>

        `;

        const comandas = [

            [
                "Abiertas",
                datos.comandas.ABIERTA,
                "#64748b"
            ],

            [
                "En preparación",
                datos.comandas.EN_PREPARACION,
                "#d97706"
            ],

            [
                "Listas para cobrar",
                datos.comandas.LISTA,
                "#198754"
            ]

        ];

        campo("#estadoComandasDashboard").innerHTML = `

            <div class="dashboard-estados">

                ${comandas.map(item => `

                    <div class="dashboard-estado"
                         style="border-left-color:${item[2]}">

                        <small>${item[0]}</small>

                        <strong style="color:${item[2]}">

                            ${item[1]}

                        </strong>

                    </div>

                `).join("")}

            </div>

        `;

    }


    
    // CREAR GRAFICAS CON CHART.JS
    

    function destruirGraficos() {

        graficos.forEach(grafico => {

            grafico.destroy();

        });

        graficos = [];

    }

    function mostrarGraficos(datos) {

        if (typeof Chart === "undefined") {

            mostrarMensaje(
                "Chart.js no se pudo cargar. " +
                "Comprueba tu conexión a Internet."
            );

            return;

        }

        const firma = JSON.stringify([

            datos.ventas_diarias,

            datos.ventas_por_metodo,

            datos.ranking

        ]);

        if (firma === firmaGraficos) return;

        destruirGraficos();

        const graficoVentas = new Chart(

            campo("#graficoVentasDashboard"),

            {

                type: "bar",

                data: {

                    labels: datos.ventas_diarias.map(
                        item => fechaCorta(item.fecha)
                    ),

                    datasets: [{

                        label: "Ventas",

                        data: datos.ventas_diarias.map(
                            item => Number(item.total)
                        ),

                        backgroundColor: "#c62828",

                        borderRadius: 6,

                        maxBarThickness: 48

                    }]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false,

                    plugins: {

                        legend: {
                            display: false
                        },

                        tooltip: {

                            callbacks: {

                                label: contexto =>
                                    moneda(contexto.raw)

                            }

                        }

                    },

                    scales: {

                        y: {

                            beginAtZero: true,

                            ticks: {

                                callback: valor =>
                                    moneda(valor)

                            }

                        },

                        x: {

                            grid: {
                                display: false
                            }

                        }

                    }

                }

            }

        );

        graficos.push(graficoVentas);


        // GRAFICO DE METODOS DE PAGO

        const colores = {

            EFECTIVO: "#198754",
            TARJETA: "#2563eb",
            YAPE: "#742b95",
            PLIN: "#0891b2"

        };

        const graficoPagos = new Chart(

            campo("#graficoPagosDashboard"),

            {

                type: "doughnut",

                data: {

                    labels: datos.ventas_por_metodo.map(
                        item => item.metodo
                    ),

                    datasets: [{

                        data: datos.ventas_por_metodo.map(
                            item => Number(item.total)
                        ),

                        backgroundColor: datos.ventas_por_metodo.map(
                            item => colores[item.metodo] || "#64748b"
                        ),

                        borderWidth: 2,

                        borderColor: "#ffffff"

                    }]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false,

                    cutout: "70%",

                    plugins: {

                        legend: {
                            position: "bottom"
                        },

                        tooltip: {

                            callbacks: {

                                label: contexto =>

                                    contexto.label + ": " +

                                    moneda(contexto.raw)

                            }

                        }

                    }

                }

            }

        );

        graficos.push(graficoPagos);


        // RANKING DE PLATOS

        const graficoRanking = new Chart(

            campo("#graficoRankingDashboard"),

            {

                type: "bar",

                data: {

                    labels: datos.ranking.map(
                        item => item.nombre
                    ),

                    datasets: [{

                        label: "Unidades vendidas",

                        data: datos.ranking.map(
                            item => item.unidades
                        ),

                        backgroundColor: "#c62828",

                        borderRadius: 5,

                        maxBarThickness: 30

                    }]

                },

                options: {

                    indexAxis: "y",

                    responsive: true,

                    maintainAspectRatio: false,

                    plugins: {

                        legend: {
                            display: false
                        }

                    },

                    scales: {

                        x: {

                            beginAtZero: true,

                            ticks: {
                                precision: 0
                            }

                        },

                        y: {

                            grid: {
                                display: false
                            }

                        }

                    }

                }

            }

        );

        graficos.push(graficoRanking);

        firmaGraficos = firma;

    }



    // RESUMEN DE METODOS DE PAGO Y RANKING
    

    function mostrarResumenVentas(datos) {

        campo("#resumenPagosDashboard").innerHTML =

            datos.ventas_por_metodo.map(item => `

                <div class="dashboard-fila-resumen">

                    <span>
                        ${escaparSalon(item.metodo)}
                    </span>

                    <strong>
                        ${moneda(item.total)}
                    </strong>

                </div>

            `).join("");

        campo("#rankingDashboard").innerHTML =

            datos.ranking.length

                ? datos.ranking.map((item, indice) => `

                    <div class="dashboard-fila-resumen">

                        <span>

                            ${indice + 1}.

                            ${escaparSalon(item.nombre)}

                        </span>

                        <strong>

                            ${item.unidades} und.

                        </strong>

                    </div>

                `).join("")

                : `<p class="text-muted">
                        Todavía no hay platos vendidos hoy.
                   </p>`;

    }



    // ALERTAS DE INVENTARIO
    

    function mostrarAlertas(alertas) {

        const destino = campo("#alertasDashboard");

        if (!alertas.length) {

            destino.innerHTML = `

                <div class="alert alert-success">

                    <i class="bi bi-check-circle"></i>

                    Todos los insumos tienen stock normal.

                </div>

            `;

            return;

        }

        destino.innerHTML = alertas.map(item => `

            <div class="dashboard-alerta-insumo">

                <i class="bi bi-exclamation-circle ${
                    item.estado === "AGOTADO"
                        ? "text-danger"
                        : "text-warning"
                }"></i>

                <div class="flex-grow-1">

                    <strong>
                        ${escaparSalon(item.nombre)}
                    </strong>

                    <small>

                        Mínimo:

                        ${escaparSalon(item.stock_minimo)}

                        ${escaparSalon(item.unidad)}

                    </small>

                </div>

                <div class="text-end">

                    <strong>

                        ${escaparSalon(item.stock_actual)}

                        ${escaparSalon(item.unidad)}

                    </strong>

                    <span class="badge ${
                        item.estado === "AGOTADO"
                            ? "text-bg-danger"
                            : "text-bg-warning"
                    }">

                        ${item.estado === "AGOTADO"
                            ? "Agotado"
                            : "Stock bajo"}

                    </span>

                </div>

            </div>

        `).join("");

    }


    
    // OPERACIONES RECIENTES
    

    function mostrarOperaciones(operaciones) {

        const cuerpo = campo("#operacionesDashboard");

        cuerpo.innerHTML = operaciones.map(item => `

            <tr>

                <td>
                    ${escaparSalon(horaLocal(item.fecha_pago))}
                </td>

                <td>
                    #${escaparSalon(item.comanda_id)}
                </td>

                <td>
                    Mesa ${escaparSalon(item.mesa)}
                </td>

                <td>

                    <span class="badge text-bg-light">

                        ${escaparSalon(item.metodo)}

                    </span>

                </td>

                <td class="fw-bold text-success">

                    ${moneda(item.total)}

                </td>

            </tr>

        `).join("");

        if (!operaciones.length) {

            cuerpo.innerHTML = `

                <tr>

                    <td colspan="5"
                        class="text-center text-muted py-4">

                        No hay cobros registrados hoy.

                    </td>

                </tr>

            `;

        }

    }


    
    // CONSULTAR API
    

    async function actualizarDashboard() {

        if (procesando || !raiz.isConnected) return;

        procesando = true;

        campo("#btnActualizarDashboard").disabled = true;

        try {

            const datos = await peticionSalon(

                "/api/admin/dashboard/"

            );

            if (!raiz.isConnected) return;

            mostrarMensaje("");

            mostrarIndicadores(datos);

            mostrarEstados(datos);

            mostrarResumenVentas(datos);

            mostrarAlertas(datos.alertas_inventario);

            mostrarOperaciones(datos.ultimas_operaciones);

            mostrarGraficos(datos);

            campo("#fechaDashboard").textContent =

                new Date(

                    datos.fecha + "T12:00:00-05:00"

                ).toLocaleDateString("es-PE", {

                    weekday: "long",

                    day: "numeric",

                    month: "long",

                    year: "numeric",

                    timeZone: "America/Lima"

                });

            campo("#ultimaActualizacionDashboard").textContent =

                "Última actualización: " +

                horaLocal(datos.fecha_actualizacion);

        } catch (error) {

            if (raiz.isConnected) {

                mostrarMensaje(

                    "No se pudo actualizar el dashboard: "

                    + error.message

                );

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                campo("#btnActualizarDashboard").disabled = false;

            }

        }

    }


    
    // EVENTOS Y ACTUALIZACION AUTOMATICA
    

    campo("#btnActualizarDashboard")

        .addEventListener("click", actualizarDashboard);

    campo("#btnVerInventarioDashboard")

        .addEventListener("click", () => {

            abrirModulo("Inventario");

        });

    const intervaloDashboard = setInterval(() => {

        if (!raiz.isConnected) {

            clearInterval(intervaloDashboard);

            destruirGraficos();

            return;

        }

        actualizarDashboard();

    }, 15000);

    actualizarDashboard();

}


