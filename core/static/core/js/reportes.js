

// REPORTES Y ESTADISTICAS
// EL RINCON CRIOLLO


function cargarReportes() {

    const contenido = document.getElementById("contenidoModulo");

    contenido.innerHTML = `

        <section id="moduloReportes">

            <div class="cabecera-caja">

                <div>
                    <h3>Reportes y estadísticas</h3>
                    <p>Análisis de ventas y rendimiento operativo</p>
                </div>

                <div class="d-flex flex-wrap gap-2">

                    <button type="button"
                            id="btnActualizarReportes"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-arrow-clockwise"></i>
                        Actualizar

                    </button>

                    <button type="button"
                            id="btnExportarReporte"
                            class="btn btn-outline-success"
                            disabled>

                        <i class="bi bi-file-earmark-spreadsheet"></i>
                        Exportar CSV

                    </button>

                </div>

            </div>

            <div id="mensajeReportes"></div>

            <div class="caja-panel mb-4">

                <div class="menu-pestanas reportes-pestanas">

                    <button type="button"
                            class="menu-pestana activa"
                            data-reporte="ventas">

                        <i class="bi bi-cash-stack"></i>
                        Ventas por turno

                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-reporte="ranking">

                        <i class="bi bi-trophy"></i>
                        Ranking de platos

                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-reporte="tiempos">

                        <i class="bi bi-clock-history"></i>
                        Tiempos de cocina

                    </button>

                    <button type="button"
                            class="menu-pestana"
                            data-reporte="comparativa">

                        <i class="bi bi-bar-chart-line"></i>
                        Comparativa de turnos

                    </button>

                </div>

                <div id="filtrosReportes" class="mt-3">

                    <label for="selectTurnoReporte"
                           class="form-label fw-bold">

                        Seleccionar turno de caja

                    </label>

                    <select id="selectTurnoReporte"
                            class="form-select"></select>

                </div>

            </div>

            <div id="descripcionReporte"
                 class="text-muted small mb-3"></div>

            <div id="indicadoresReportes"
                 class="dashboard-indicadores mb-4"></div>

            <div class="caja-panel mb-4">

                <h5 id="tituloGraficoReporte"
                    class="mb-3"></h5>

                <div class="grafico-reportes">

                    <canvas id="canvasReportes"></canvas>

                </div>

            </div>

            <div class="caja-panel">

                <h5 id="tituloTablaReporte"
                    class="mb-3"></h5>

                <div id="tablaReportes"
                     class="table-responsive"></div>

            </div>

            <small id="ultimaConsultaReportes"
                   class="text-muted d-block mt-3"></small>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloReportes");

    const campo = selector => raiz.querySelector(selector);

    let reporte = "ventas";

    let grafico = null;

    let archivoCSV = "";

    let filasCSV = [];

    let versionConsulta = 0;



    // FUNCIONES AUXILIARES
    

    function moneda(valor) {

        return "S/ " + Number(valor || 0).toFixed(2);

    }

    function fecha(valor) {

        if (!valor) return "—";

        return new Date(valor).toLocaleString("es-PE", {

            timeZone: "America/Lima",

            day: "2-digit",

            month: "2-digit",

            year: "numeric",

            hour: "2-digit",

            minute: "2-digit"

        });

    }

    function mensaje(texto, tipo = "danger") {

        const destino = campo("#mensajeReportes");

        destino.innerHTML = "";

        if (!texto) return;

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        destino.appendChild(alerta);

    }

    function destruirGrafico() {

        if (grafico) {

            grafico.destroy();

            grafico = null;

        }

    }


    
    // INDICADORES
    

    function mostrarIndicadores(datos) {

        campo("#indicadoresReportes").innerHTML =

            datos.map(item => `

                <div class="indicador-turno">

                    <div class="icono-indicador-turno ${item[3]}">

                        <i class="bi bi-${item[2]}"></i>

                    </div>

                    <div>

                        <small>${escaparSalon(item[0])}</small>

                        <h4>${escaparSalon(item[1])}</h4>

                    </div>

                </div>

            `).join("");

    }



    // TABLAS DE REPORTES
    

    function mostrarTabla(titulo, encabezados, filas) {

        campo("#tituloTablaReporte").textContent = titulo;

        campo("#tablaReportes").innerHTML = `

            <table class="table tabla-dashboard align-middle">

                <thead>

                    <tr>

                        ${encabezados.map(item => `
                            <th>${escaparSalon(item)}</th>
                        `).join("")}

                    </tr>

                </thead>

                <tbody>

                    ${filas.length

                        ? filas.map(fila => `

                            <tr>

                                ${fila.map(valor => `

                                    <td>
                                        ${escaparSalon(valor ?? "—")}
                                    </td>

                                `).join("")}

                            </tr>

                        `).join("")

                        : `

                            <tr>

                                <td colspan="${encabezados.length}"
                                    class="text-center text-muted py-4">

                                    No hay registros disponibles.

                                </td>

                            </tr>

                        `

                    }

                </tbody>

            </table>

        `;

    }


    
    // GRAFICAS CON CHART.JS
    

    function mostrarGrafico(titulo, etiquetas, series, opciones = {}) {

        destruirGrafico();

        campo("#tituloGraficoReporte").textContent = titulo;

        if (typeof Chart === "undefined") {

            mensaje(
                "Chart.js no está disponible. " +
                "Los datos y la exportación siguen funcionando.",
                "warning"
            );

            return;

        }

        const horizontal = opciones.horizontal || false;

        grafico = new Chart(

            campo("#canvasReportes"),

            {

                type: "bar",

                data: {

                    labels: etiquetas,

                    datasets: series.map(serie => ({

                        label: serie.nombre,

                        data: serie.valores.map(Number),

                        backgroundColor: serie.color,

                        borderRadius: 5,

                        maxBarThickness: 50

                    }))

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false,

                    indexAxis: horizontal ? "y" : "x",

                    plugins: {

                        legend: {
                            display: series.length > 1
                        },

                        tooltip: {

                            callbacks: {

                                label: contexto => {

                                    const valor = contexto.raw;

                                    return contexto.dataset.label +

                                        ": " +

                                        (opciones.moneda
                                            ? moneda(valor)
                                            : valor + (opciones.sufijo || ""));

                                }

                            }

                        }

                    },

                    scales: {

                        [horizontal ? "x" : "y"]: {

                            beginAtZero: true,

                            ticks: {

                                callback: valor =>

                                    opciones.moneda
                                        ? moneda(valor)
                                        : valor

                            }

                        },

                        [horizontal ? "y" : "x"]: {

                            grid: {
                                display: false
                            }

                        }

                    }

                }

            }

        );

    }


    
    // CONSULTAR HISTORIAL DE TURNOS
    

    async function cargarTurnos() {

        const select = campo("#selectTurnoReporte");

        const seleccionado = select.value;

        const datos = await peticionSalon(

            "/api/admin/historial-turnos/"

        );

        if (!raiz.isConnected) return;

        select.innerHTML = "";

        if (!datos.turnos.length) {

            select.add(new Option(
                "No hay turnos registrados", ""
            ));

            return;

        }

        datos.turnos.forEach(turno => {

            select.add(new Option(

                `#${turno.caja_id} | ${turno.turno} | ` +
                `${turno.estado} | ${turno.cajero} | ` +
                fecha(turno.fecha_apertura),

                turno.caja_id

            ));

        });

        if (datos.turnos.some(
            item => String(item.caja_id) === seleccionado
        )) {

            select.value = seleccionado;

        }

    }


   
    // REPORTE 1: VENTAS POR TURNO
    

    function mostrarVentas(datos) {

        const r = datos.resumen;

        const turno = datos.turno;

        campo("#descripcionReporte").textContent =

            `Caja #${turno.caja_id} | ` +
            `${turno.nombre_turno} | ${turno.estado} | ` +
            `Cajero: ${turno.cajero} | ` +
            `Apertura: ${fecha(turno.fecha_apertura)} | ` +
            `Cierre: ${fecha(turno.fecha_cierre)}`;

        mostrarIndicadores([

            ["Ventas netas", moneda(r.total_ventas),
                "cash-stack", "indicador-verde"],

            ["Operaciones", r.cantidad_operaciones,
                "receipt", "indicador-azul"],

            ["Monto recibido", moneda(r.total_recibido),
                "wallet2", "indicador-azul"],

            ["Vuelto entregado", moneda(r.total_vuelto),
                "arrow-left-right", "indicador-amarillo"]

        ]);

        const encabezados = [

            "Fecha", "Comanda", "Mesa", "Método",
            "Recibido", "Vuelto", "Venta neta"

        ];

        const filas = datos.operaciones.map(item => [

            fecha(item.fecha_pago),

            "#" + item.comanda_id,

            item.mesa,

            item.metodo,

            moneda(item.monto_recibido),

            moneda(item.vuelto),

            moneda(item.venta_neta)

        ]);

        mostrarTabla(
            "Detalle de operaciones del turno",
            encabezados,
            filas
        );

        archivoCSV = `ventas_caja_${turno.caja_id}.csv`;

        filasCSV = [

            [
                "Caja", "Fecha", "Comanda", "Mesa",
                "Metodo", "Recibido", "Vuelto",
                "Venta neta", "Referencia"
            ],

            ...datos.operaciones.map(item => [

                turno.caja_id,

                fecha(item.fecha_pago),

                item.comanda_id,

                item.mesa,

                item.metodo,

                item.monto_recibido,

                item.vuelto,

                item.venta_neta,

                item.referencia || ""

            ])

        ];

        mostrarGrafico(

            "Ventas por método de pago",

            datos.ventas_por_metodo.map(
                item => item.metodo
            ),

            [{

                nombre: "Ventas",

                valores: datos.ventas_por_metodo.map(
                    item => item.total_ventas
                ),

                color: "#198754"

            }],

            { horizontal: true, moneda: true }

        );

    }


    
    // REPORTE 2: RANKING DE PLATOS
    

    function mostrarRanking(datos) {

        const ranking = datos.ranking;

        const unidades = ranking.reduce(

            (total, item) =>
                total + Number(item.unidades_vendidas),

            0

        );

        const ingresos = ranking.reduce(

            (total, item) =>
                total + Number(item.ingresos_generados),

            0

        );

        campo("#descripcionReporte").textContent =

            "Historial general de comandas cobradas. " +
            "Ordenado por unidades vendidas.";

        mostrarIndicadores([

            ["Platos en el ranking", ranking.length,
                "trophy", "indicador-amarillo"],

            ["Unidades del top 5", unidades,
                "boxes", "indicador-azul"],

            ["Ingresos del top 5", moneda(ingresos),
                "cash-stack", "indicador-verde"]

        ]);

        const encabezados = [

            "Puesto", "Plato", "Unidades vendidas",
            "Comandas", "Ingresos"

        ];

        mostrarTabla(

            "Ranking histórico de productos",

            encabezados,

            ranking.map(item => [

                item.puesto,

                item.plato,

                item.unidades_vendidas,

                item.comandas_atendidas,

                moneda(item.ingresos_generados)

            ])

        );

        archivoCSV = "ranking_platos.csv";

        filasCSV = [

            encabezados,

            ...ranking.map(item => [

                item.puesto,

                item.plato,

                item.unidades_vendidas,

                item.comandas_atendidas,

                item.ingresos_generados

            ])

        ];

        mostrarGrafico(

            "Top 5 platos más vendidos",

            ranking.map(item => item.plato),

            [{

                nombre: "Unidades vendidas",

                valores: ranking.map(
                    item => item.unidades_vendidas
                ),

                color: "#c62828"

            }],

            { horizontal: true }

        );

    }


    
    // REPORTE 3: TIEMPOS DE PREPARACION
    

    function mostrarTiempos(datos) {

        const resultados = datos.resultados;

        const demorados = resultados.filter(

            item => Number(
                item.diferencia_vs_estimado_min
            ) > 0

        ).length;

        const totalMinutos = resultados.reduce(

            (total, item) =>

                total + Number(item.tiempo_promedio_real_min) *

                Number(item.preparaciones_registradas),

            0

        );

        const promedio = datos.total_preparaciones

            ? totalMinutos / datos.total_preparaciones

            : 0;

        campo("#descripcionReporte").textContent =

            "Historial de preparaciones finalizadas " +
            "con tiempos de inicio y fin registrados.";

        mostrarIndicadores([

            ["Platos evaluados", resultados.length,
                "egg-fried", "indicador-azul"],

            ["Preparaciones", datos.total_preparaciones,
                "check-circle", "indicador-verde"],

            ["Promedio general", promedio.toFixed(2) + " min",
                "clock", "indicador-azul"],

            ["Platos sobre el estimado", demorados,
                "exclamation-triangle", "indicador-rojo"]

        ]);

        const encabezados = [

            "Plato", "Preparaciones", "Real (min)",
            "Estimado (min)", "Diferencia (min)", "Estado"

        ];

        const filas = resultados.map(item => [

            item.plato,

            item.preparaciones_registradas,

            item.tiempo_promedio_real_min,

            item.tiempo_estimado_min,

            item.diferencia_vs_estimado_min,

            Number(item.diferencia_vs_estimado_min) > 0

                ? "Supera estimado"

                : "Dentro del estimado"

        ]);

        mostrarTabla(
            "Rendimiento por plato",
            encabezados,
            filas
        );

        archivoCSV = "tiempos_preparacion.csv";

        filasCSV = [encabezados, ...filas];

        mostrarGrafico(

            "Tiempo real frente al tiempo estimado",

            resultados.map(item => item.plato),

            [

                {

                    nombre: "Tiempo estimado",

                    valores: resultados.map(
                        item => item.tiempo_estimado_min
                    ),

                    color: "#2563eb"

                },

                {

                    nombre: "Tiempo real",

                    valores: resultados.map(
                        item => item.tiempo_promedio_real_min
                    ),

                    color: "#c62828"

                }

            ],

            { sufijo: " min" }

        );

    }


    
    // REPORTE 4: COMPARATIVA DE TURNOS
    

    function mostrarComparativa(datos) {

        const turnos = datos.turnos;

        const total = turnos.reduce(

            (suma, item) => suma + Number(item.total_ventas),

            0

        );

        const mejor = turnos.length

            ? turnos.reduce((a, b) =>

                Number(a.total_ventas) >= Number(b.total_ventas)

                    ? a : b

            )

            : null;

        campo("#descripcionReporte").textContent =

            "Comparación de los últimos turnos registrados. " +
            "Los turnos abiertos muestran ventas parciales.";

        mostrarIndicadores([

            ["Turnos comparados", turnos.length,
                "calendar3", "indicador-azul"],

            ["Ventas acumuladas", moneda(total),
                "cash-stack", "indicador-verde"],

            ["Promedio por turno",
                moneda(turnos.length ? total / turnos.length : 0),
                "calculator", "indicador-azul"],

            ["Mayor venta",
                mejor ? moneda(mejor.total_ventas) : "—",
                "trophy", "indicador-amarillo"]

        ]);

        const encabezados = [

            "Caja", "Turno", "Apertura", "Cajero",
            "Estado", "Operaciones", "Ventas", "Variación"

        ];

        mostrarTabla(

            "Historial comparativo",

            encabezados,

            turnos.map(item => [

                "#" + item.caja_id,

                item.turno,

                fecha(item.fecha_apertura),

                item.cajero,

                item.estado,

                item.operaciones,

                moneda(item.total_ventas),

                item.variacion_porcentual == null

                    ? "—"

                    : Number(item.variacion_porcentual)
                        .toFixed(2) + "%"

            ])

        );

        archivoCSV = "comparativa_turnos.csv";

        filasCSV = [

            encabezados,

            ...turnos.map(item => [

                item.caja_id,

                item.turno,

                fecha(item.fecha_apertura),

                item.cajero,

                item.estado,

                item.operaciones,

                item.total_ventas,

                item.variacion_porcentual ?? ""

            ])

        ];

        mostrarGrafico(

            "Ventas por turno de caja",

            turnos.map(item =>

                "#" + item.caja_id + " " + item.turno

            ),

            [{

                nombre: "Ventas netas",

                valores: turnos.map(
                    item => item.total_ventas
                ),

                color: "#c62828"

            }],

            { moneda: true }

        );

    }


    
    // EXPORTAR CSV COMPATIBLE CON EXCEL
    

    function exportarCSV() {

        if (filasCSV.length <= 1) return;

        function escaparCSV(valor) {

            let texto = String(valor ?? "");

            // EVITAR FORMULAS INYECTADAS EN EXCEL

            const esNumero = /^-?\d+(\.\d+)?$/.test(texto);

            if (

                !esNumero &&

                /^[\s]*[=+\-@]/.test(texto)

            ) {

                texto = "'" + texto;

            }

            return '"' + texto.replace(/"/g, '""') + '"';

        }

        const contenidoCSV = "\uFEFF" +

            filasCSV.map(fila =>

                fila.map(escaparCSV).join(";")

            ).join("\r\n");

        const blob = new Blob(

            [contenidoCSV],

            { type: "text/csv;charset=utf-8;" }

        );

        const url = URL.createObjectURL(blob);

        const enlace = document.createElement("a");

        enlace.href = url;

        enlace.download = archivoCSV;

        document.body.appendChild(enlace);

        enlace.click();

        enlace.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

    }


    
    // CONSULTAR EL REPORTE SELECCIONADO
    

    async function consultarReporte(recargarTurnos = false) {

        const version = ++versionConsulta;

        const tipo = reporte;

        const botonActualizar = campo("#btnActualizarReportes");

        const botonExportar = campo("#btnExportarReporte");

        botonActualizar.disabled = true;

        botonExportar.disabled = true;

        filasCSV = [];

        campo("#filtrosReportes").hidden =
            tipo !== "ventas";

        campo("#indicadoresReportes").innerHTML = "";

        campo("#descripcionReporte").textContent = "";

        campo("#tituloTablaReporte").textContent = "";

        campo("#tituloGraficoReporte").textContent = "";

        campo("#ultimaConsultaReportes").textContent = "";

        campo("#tablaReportes").textContent =
            "Consultando información...";

        destruirGrafico();

        mensaje("");

        try {

            let url;

            switch (tipo) {

                case "ventas":

                    if (recargarTurnos ||
                        !campo("#selectTurnoReporte").options.length) {

                        await cargarTurnos();

                    }

                    if (!raiz.isConnected ||
                        version !== versionConsulta) return;

                    const cajaId =
                        campo("#selectTurnoReporte").value;

                    if (!cajaId) {

                        campo("#tablaReportes").textContent =
                            "No hay turnos registrados.";

                        return;

                    }

                    url = `/api/reportes/ventas-turno/?caja_id=${cajaId}`;

                    break;

                case "ranking":

                    url = "/api/reportes/ranking-platos/";

                    break;

                case "tiempos":

                    url = "/api/reportes/tiempos-preparacion/";

                    break;

                case "comparativa":

                    url = "/api/reportes/comparativa-turnos/";

                    break;

            }

            const datos = await peticionSalon(url);

            if (!raiz.isConnected ||
                version !== versionConsulta) return;

            switch (tipo) {

                case "ventas":
                    mostrarVentas(datos);
                    break;

                case "ranking":
                    mostrarRanking(datos);
                    break;

                case "tiempos":
                    mostrarTiempos(datos);
                    break;

                case "comparativa":
                    mostrarComparativa(datos);
                    break;

            }

            botonExportar.disabled = filasCSV.length <= 1;

            campo("#ultimaConsultaReportes").textContent =

                "Última consulta: " + fecha(new Date());

        } catch (error) {

            if (raiz.isConnected &&
                version === versionConsulta) {

                mensaje(error.message);

                campo("#tablaReportes").textContent =
                    "No se pudo obtener el reporte.";

            }

        } finally {

            if (raiz.isConnected &&
                version === versionConsulta) {

                botonActualizar.disabled = false;

            }

        }

    }


    
    // EVENTOS
    

    raiz.querySelectorAll(".menu-pestana")
        .forEach(boton => {

            boton.addEventListener("click", () => {

                reporte = boton.dataset.reporte;

                raiz.querySelectorAll(".menu-pestana")
                    .forEach(item => {

                        item.classList.toggle(
                            "activa",
                            item === boton
                        );

                    });

                consultarReporte();

            });

        });

    campo("#selectTurnoReporte")
        .addEventListener("change", () => consultarReporte());

    campo("#btnActualizarReportes")
        .addEventListener("click", () => consultarReporte(true));

    campo("#btnExportarReporte")
        .addEventListener("click", exportarCSV);


    // LIBERAR GRAFICA AL CAMBIAR DE MODULO

    const observador = new MutationObserver(() => {

        if (!raiz.isConnected) {

            destruirGrafico();

            observador.disconnect();

        }

    });

    observador.observe(contenido, {

        childList: true

    });

    consultarReporte(true);

}
