
// GESTION DE TURNOS Y ARQUEO DE CAJA
// EL RINCON CRIOLLO


function cargarTurno() {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    contenido.innerHTML = `

        <section id="moduloTurno">

            <div class="cabecera-caja">

                <div>

                    <h3>Gestión de turno</h3>

                    <p>Control de ingresos y arqueo de caja</p>

                </div>

                <div class="d-flex gap-2 align-items-center">

                    <span id="estadoTurno"
                          class="badge text-bg-secondary">

                        Consultando...

                    </span>

                    <button type="button"
                            id="btnActualizarTurno"
                            class="btn btn-outline-secondary">

                        <i class="bi bi-arrow-clockwise"></i>

                        Actualizar

                    </button>

                </div>

            </div>

            <div id="mensajeTurno"></div>

            <div id="informacionTurno" class="mb-3"></div>

            <div id="indicadoresTurno"
                 class="indicadores-turno mb-4"></div>

            <div id="panelesTurno"
                 class="turno-distribucion">

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-bar-chart"></i>

                        <h5>Ventas por método de pago</h5>

                    </div>

                    <div id="metodosTurno"></div>

                </div>

                <div class="caja-panel">

                    <div class="caja-titulo-panel">

                        <i class="bi bi-wallet2"></i>

                        <h5>Arqueo de caja</h5>

                    </div>

                    <div id="arqueoTurno"></div>

                </div>

            </div>

            <div id="aperturaTurno"
                 class="mt-4"></div>

            <div class="caja-panel mt-4"
                 id="panelHistorialTurno">

                <div class="caja-titulo-panel">

                    <i class="bi bi-clock-history"></i>

                    <h5>Operaciones del turno</h5>

                </div>

                <div class="table-responsive">

                    <table class="table align-middle">

                        <thead>

                            <tr>

                                <th>Hora</th>
                                <th>Comanda</th>
                                <th>Mesa</th>
                                <th>Método</th>
                                <th>Recibido</th>
                                <th>Vuelto</th>
                                <th>Venta neta</th>

                            </tr>

                        </thead>

                        <tbody id="historialTurno"></tbody>

                    </table>

                </div>

            </div>

            <small id="ultimaConsultaTurno"
                   class="text-muted d-block mt-3"></small>

        </section>

    `;

    const raiz = contenido.querySelector("#moduloTurno");

    let datosActuales = null;

    let procesando = false;

    let firmaTurno = null;


    
    // FUNCIONES AUXILIARES
    

    function moneda(valor) {

        return "S/ " + Number(valor ?? 0).toFixed(2);

    }

    function centimos(valor) {

        return Math.round(Number(valor) * 100);

    }

    function fechaLocal(valor) {

        if (!valor) return "-";

        return new Date(valor).toLocaleString(
            "es-PE",
            { timeZone: "America/Lima" }
        );

    }

    function mensajeTurno(texto, tipo = "danger") {

        const contenedor = raiz.querySelector(
            "#mensajeTurno"
        );

        contenedor.innerHTML = "";

        const alerta = document.createElement("div");

        alerta.className = `alert alert-${tipo}`;

        alerta.textContent = texto;

        contenedor.appendChild(alerta);

    }


    
    // INDICADORES PRINCIPALES
    

    function mostrarIndicadores(resumen) {

        const indicadores = [

            [
                "Saldo inicial",
                moneda(resumen.saldo_inicial),
                "wallet2",
                "indicador-azul"
            ],

            [
                "Ventas totales",
                moneda(resumen.total_ventas),
                "cash-coin",
                "indicador-verde"
            ],

            [
                "Operaciones",
                resumen.cantidad_operaciones,
                "receipt",
                "indicador-rojo"
            ],

            [
                "Efectivo esperado",
                moneda(resumen.efectivo_esperado),
                "coins",
                "indicador-amarillo"
            ]

        ];

        raiz.querySelector(
            "#indicadoresTurno"
        ).innerHTML = indicadores.map(item => `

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

    }


    
    // VENTAS POR METODO DE PAGO
    

    function mostrarMetodos(datos) {

        const total = Number(
            datos.resumen.total_ventas
        );

        const colores = {

            EFECTIVO: "#198754",
            TARJETA: "#2563eb",
            YAPE: "#742b95",
            PLIN: "#0891b2"

        };

        raiz.querySelector(
            "#metodosTurno"
        ).innerHTML = datos.ventas_por_metodo.map(item => {

            const porcentaje = total > 0

                ? Math.max(
                    0,
                    Math.min(
                        100,
                        Number(item.total) / total * 100
                    )
                )

                : 0;

            const color = colores[item.metodo] || "#64748b";

            return `

                <div class="metodo-turno">

                    <div class="d-flex justify-content-between">

                        <strong>
                            ${escaparSalon(item.metodo)}
                        </strong>

                        <strong>
                            ${moneda(item.total)}
                        </strong>

                    </div>

                    <div class="barra-metodo-turno">

                        <div style="width:${porcentaje}%;
                                    background:${color}">
                        </div>

                    </div>

                    <small class="text-muted">

                        ${escaparSalon(item.operaciones)}
                        operación(es) ·
                        ${porcentaje.toFixed(1)} %

                    </small>

                </div>

            `;

        }).join("");

    }



    // HISTORIAL DE OPERACIONES
    

    function mostrarHistorial(operaciones) {

        const historial = raiz.querySelector(
            "#historialTurno"
        );

        historial.innerHTML = operaciones.map(pago => `

            <tr>

                <td>
                    ${escaparSalon(fechaLocal(pago.fecha_pago))}
                </td>

                <td>
                    #${escaparSalon(pago.comanda_id)}
                </td>

                <td>
                    ${escaparSalon(pago.mesa)}
                </td>

                <td>
                    ${escaparSalon(pago.metodo)}
                </td>

                <td>${moneda(pago.monto)}</td>

                <td>${moneda(pago.vuelto)}</td>

                <td class="fw-bold text-success">
                    ${moneda(pago.venta_neta)}
                </td>

            </tr>

        `).join("");

        if (operaciones.length === 0) {

            historial.innerHTML = `

                <tr>

                    <td colspan="7"
                        class="text-center text-muted py-4">

                        No hay operaciones registradas.

                    </td>

                </tr>

            `;

        }

    }


    // MOSTRAR ARQUEO
    

    function mostrarArqueo(datos) {

        const arqueo = raiz.querySelector(
            "#arqueoTurno"
        );

        const resumen = datos.resumen;

        // MOSTRAR RESULTADO DEL TURNO CERRADO

        if (!datos.caja_abierta) {

            const diferencia = Number(resumen.diferencia);

            arqueo.innerHTML = `

                <div class="alert alert-secondary">

                    <i class="bi bi-lock-fill"></i>

                    Turno finalizado

                </div>

                <div class="fila-arqueo">

                    <span>Efectivo esperado</span>

                    <strong>
                        ${moneda(resumen.efectivo_esperado)}
                    </strong>

                </div>

                <div class="fila-arqueo">

                    <span>Efectivo contado</span>

                    <strong>
                        ${resumen.saldo_final === null
                            ? "Sin registro"
                            : moneda(resumen.saldo_final)}
                    </strong>

                </div>

                <div class="resultado-arqueo
                    ${
                        resumen.diferencia === null
                        ? ""
                        : diferencia === 0
                            ? "arqueo-cuadrado"
                            : diferencia < 0
                                ? "arqueo-faltante"
                                : "arqueo-sobrante"
                    }">

                    <small>Diferencia final</small>

                    <h3>
                        ${resumen.diferencia === null
                            ? "Sin registro"
                            : moneda(diferencia)}
                    </h3>

                </div>

                <p class="text-muted small mt-3">

                    Fecha de cierre:
                    ${escaparSalon(
                        fechaLocal(datos.caja.fecha_cierre)
                    )}

                </p>

            `;

            return;

        }


        // FORMULARIO DE ARQUEO DEL TURNO ABIERTO

        arqueo.innerHTML = `

            <div class="fila-arqueo">

                <span>Saldo inicial</span>

                <strong>
                    ${moneda(resumen.saldo_inicial)}
                </strong>

            </div>

            <div class="fila-arqueo">

                <span>Ventas en efectivo</span>

                <strong>
                    ${moneda(resumen.ventas_efectivo)}
                </strong>

            </div>

            <div class="fila-arqueo">

                <span>Ventas por otros medios</span>

                <strong>
                    ${moneda(resumen.ventas_digitales)}
                </strong>

            </div>

            <div class="efectivo-esperado-turno">

                <small>EFECTIVO ESPERADO</small>

                <h2 id="efectivoEsperadoTurno">

                    ${moneda(resumen.efectivo_esperado)}

                </h2>

            </div>

            <form id="formCerrarTurno">

                <label for="efectivoContadoTurno"
                       class="form-label mt-3">

                    Efectivo contado (S/)

                </label>

                <input type="number"
                       id="efectivoContadoTurno"
                       class="form-control"
                       min="0"
                       max="99999999.99"
                       step="0.01"
                       placeholder="Ingresa el efectivo contado"
                       required>

                <div id="resultadoArqueo"
                     class="resultado-arqueo mt-3">

                    <small>DIFERENCIA DE CAJA</small>

                    <h3 id="diferenciaTurno">--</h3>

                    <p id="descripcionArqueo" class="mb-0">

                        Registra el efectivo contado.

                    </p>

                </div>

                <button type="submit"
                        id="btnCerrarTurno"
                        class="btn btn-danger w-100 mt-3"
                        disabled>

                    <i class="bi bi-lock-fill"></i>

                    Cerrar turno

                </button>

            </form>

        `;

        const formulario = arqueo.querySelector(
            "#formCerrarTurno"
        );

        const contado = arqueo.querySelector(
            "#efectivoContadoTurno"
        );

        const botonCerrar = arqueo.querySelector(
            "#btnCerrarTurno"
        );


        // CALCULAR DIFERENCIA DE CAJA

        function calcularDiferencia() {

            const resultado = arqueo.querySelector(
                "#resultadoArqueo"
            );

            const diferenciaTexto = arqueo.querySelector(
                "#diferenciaTurno"
            );

            const descripcion = arqueo.querySelector(
                "#descripcionArqueo"
            );

            resultado.className =
                "resultado-arqueo mt-3";

            if (
                contado.value === "" ||
                !contado.validity.valid
            ) {

                diferenciaTexto.textContent = "--";

                descripcion.textContent =
                    "Ingresa un monto válido.";

                botonCerrar.disabled = true;

                return;

            }

            const diferencia = (

                centimos(contado.value) -

                centimos(
                    datosActuales.resumen.efectivo_esperado
                )

            ) / 100;

            diferenciaTexto.textContent =
                moneda(diferencia);

            if (diferencia === 0) {

                resultado.classList.add(
                    "arqueo-cuadrado"
                );

                descripcion.textContent =
                    "Caja cuadrada correctamente.";

            } else if (diferencia < 0) {

                resultado.classList.add(
                    "arqueo-faltante"
                );

                descripcion.textContent =
                    "Faltante de efectivo.";

            } else {

                resultado.classList.add(
                    "arqueo-sobrante"
                );

                descripcion.textContent =
                    "Sobrante de efectivo.";

            }

            botonCerrar.disabled = procesando;

        }

        contado.addEventListener(
            "input",
            calcularDiferencia
        );


        // CERRAR TURNO

        formulario.addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                if (
                    procesando ||
                    !formulario.reportValidity()
                ) return;

                const cajaId = datosActuales.caja.caja_id;

                const efectivoEsperado = centimos(
                    datosActuales.resumen.efectivo_esperado
                );

                const saldoFinal = (
                    centimos(contado.value) / 100
                ).toFixed(2);

                if (!window.confirm(

                    "¿Confirmas el cierre del turno? " +
                    "Se registrará el efectivo contado de S/ " +
                    saldoFinal + "."

                )) return;

                procesando = true;

                botonCerrar.disabled = true;

                contado.disabled = true;

                try {

                    // VERIFICAR QUE EL TURNO NO HAYA CAMBIADO

                    const actual = await peticionSalon(
                        "/api/caja/resumen-turno/"
                    );

                    if (!raiz.isConnected) return;

                    if (

                        !actual.caja_abierta ||

                        actual.caja.caja_id !== cajaId ||

                        centimos(
                            actual.resumen.efectivo_esperado
                        ) !== efectivoEsperado

                    ) {

                        mostrarTurno(actual);

                        mensajeTurno(
                            "El turno cambió. Revisa el arqueo " +
                            "antes de confirmar nuevamente.",
                            "warning"
                        );

                        return;

                    }

                    // EJECUTAR CIERRE REAL

                    await peticionSalon(

                        "/api/caja/cerrar/",

                        "POST",

                        {
                            saldo_final: saldoFinal
                        }

                    );

                    if (!raiz.isConnected) return;

                    mensajeTurno(

                        "Turno cerrado correctamente.",

                        "success"

                    );

                    await consultarTurno();

                } catch (error) {

                    if (raiz.isConnected) {

                        mensajeTurno(error.message);

                    }

                } finally {

                    procesando = false;

                    contado.disabled = false;

                    if (
                        raiz.isConnected &&
                        formulario.isConnected
                    ) {

                        calcularDiferencia();

                    }

                }

            }

        );

        calcularDiferencia();

    }


    
    // ABRIR NUEVO TURNO
    

    function mostrarApertura() {

        const apertura = raiz.querySelector(
            "#aperturaTurno"
        );

        if (apertura.querySelector("form")) return;

        apertura.innerHTML = `

            <div class="caja-panel">

                <div class="caja-titulo-panel">

                    <i class="bi bi-unlock"></i>

                    <h5>Apertura de nuevo turno</h5>

                </div>

                <form id="formNuevoTurno">

                    <div class="row g-3">

                        <div class="col-md-6">

                            <label class="form-label"
                                   for="nuevoNombreTurno">

                                Nombre del turno

                            </label>

                            <input type="text"
                                   id="nuevoNombreTurno"
                                   class="form-control"
                                   maxlength="20"
                                   placeholder="TURNO TARDE"
                                   required>

                        </div>

                        <div class="col-md-6">

                            <label class="form-label"
                                   for="nuevoSaldoTurno">

                                Saldo inicial (S/)

                            </label>

                            <input type="number"
                                   id="nuevoSaldoTurno"
                                   class="form-control"
                                   min="0"
                                   max="99999999.99"
                                   step="0.01"
                                   required>

                        </div>

                    </div>

                    <button type="submit"
                            class="btn btn-success mt-3">

                        <i class="bi bi-unlock-fill"></i>

                        Abrir nuevo turno

                    </button>

                </form>

            </div>

        `;

        const formulario = apertura.querySelector("form");

        formulario.addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                if (procesando) return;

                procesando = true;

                const boton = formulario.querySelector(
                    "button"
                );

                boton.disabled = true;

                try {

                    await peticionSalon(

                        "/api/caja/abrir/",

                        "POST",

                        {

                            turno: formulario.querySelector(
                                "#nuevoNombreTurno"
                            ).value.trim(),

                            saldo_inicial: formulario.querySelector(
                                "#nuevoSaldoTurno"
                            ).value

                        }

                    );

                    if (!raiz.isConnected) return;

                    mensajeTurno(
                        "Nuevo turno abierto correctamente.",
                        "success"
                    );

                    await consultarTurno();

                } catch (error) {

                    if (raiz.isConnected) {

                        mensajeTurno(error.message);

                    }

                } finally {

                    procesando = false;

                    boton.disabled = false;

                }

            }

        );

    }


    
    // MOSTRAR INFORMACION DEL TURNO
    

    function mostrarTurno(datos) {

        datosActuales = datos;

        const estado = raiz.querySelector(
            "#estadoTurno"
        );

        const paneles = raiz.querySelector(
            "#panelesTurno"
        );

        const historial = raiz.querySelector(
            "#panelHistorialTurno"
        );

        const indicadores = raiz.querySelector(
            "#indicadoresTurno"
        );

        estado.className = datos.caja_abierta

            ? "badge text-bg-success"

            : "badge text-bg-secondary";

        estado.textContent = datos.caja_abierta

            ? "Turno abierto"

            : "Caja cerrada";

        if (!datos.caja) {

            indicadores.innerHTML = "";

            raiz.querySelector(
                "#informacionTurno"
            ).textContent = "No hay turnos registrados.";

            paneles.hidden = true;

            historial.hidden = true;

            firmaTurno = null;

            mostrarApertura();

            return;

        }

        paneles.hidden = false;

        historial.hidden = false;

        raiz.querySelector(
            "#informacionTurno"
        ).innerHTML = `

            <strong>

                ${escaparSalon(datos.caja.turno)}

            </strong>

            <span class="text-muted small ms-2">

                Caja #${escaparSalon(datos.caja.caja_id)}

                · Apertura:

                ${escaparSalon(
                    fechaLocal(datos.caja.fecha_apertura)
                )}

            </span>

        `;

        mostrarIndicadores(datos.resumen);

        mostrarMetodos(datos);

        mostrarHistorial(datos.operaciones);

        // PRESERVAR EL EFECTIVO QUE SE ESTA ESCRIBIENDO

        const nuevaFirma = JSON.stringify({

            caja: datos.caja.caja_id,

            abierta: datos.caja_abierta,

            resumen: datos.resumen

        });

        if (nuevaFirma !== firmaTurno) {

            const inputAnterior = raiz.querySelector(
                "#efectivoContadoTurno"
            );

            const valorAnterior = inputAnterior

                ? inputAnterior.value

                : "";

            const firmaAnterior = firmaTurno
                ? JSON.parse(firmaTurno)
                : null;

            const mismoTurno = firmaAnterior &&
                firmaAnterior.caja === datos.caja.caja_id;

            firmaTurno = nuevaFirma;

            mostrarArqueo(datos);

            if (mismoTurno && datos.caja_abierta) {

                const nuevoInput = raiz.querySelector(
                    "#efectivoContadoTurno"
                );

                if (nuevoInput) {

                    nuevoInput.value = valorAnterior;

                    nuevoInput.dispatchEvent(
                        new Event("input")
                    );

                }

            }

        }

        if (datos.caja_abierta) {

            raiz.querySelector(
                "#aperturaTurno"
            ).innerHTML = "";

        } else {

            mostrarApertura();

        }

    }


    
    // CONSULTAR SERVIDOR
    

    async function consultarTurno() {

        const datos = await peticionSalon(
            "/api/caja/resumen-turno/"
        );

        if (!raiz.isConnected) return;

        mostrarTurno(datos);

        raiz.querySelector(
            "#ultimaConsultaTurno"
        ).textContent =

            "Última actualización: " +

            new Date().toLocaleTimeString("es-PE");

    }


    

    // ACTUALIZACION AUTOMATICA
    

    async function actualizarTurno() {

        if (procesando || !raiz.isConnected) return;

        procesando = true;

        try {

            await consultarTurno();

        } catch (error) {

            if (raiz.isConnected) {

                mensajeTurno(error.message);

            }

        } finally {

            procesando = false;

            if (raiz.isConnected) {

                const contado = raiz.querySelector(
                    "#efectivoContadoTurno"
                );

                if (contado) {

                    contado.dispatchEvent(
                        new Event("input")
                    );

                }

            }

        }

    }


    // EVENTOS

    raiz.querySelector("#btnActualizarTurno")

        .addEventListener(
            "click",
            actualizarTurno
        );


    // ACTUALIZAR CADA CINCO SEGUNDOS

    const intervaloTurno = setInterval(() => {

        if (!raiz.isConnected) {

            clearInterval(intervaloTurno);

            return;

        }

        actualizarTurno();

    }, 5000);


    // CARGA INICIAL

    actualizarTurno();

}
