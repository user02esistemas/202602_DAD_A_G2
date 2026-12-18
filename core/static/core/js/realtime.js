
// COMUNICACION EN TIEMPO REAL


(function () {

    let socket = null;
    let reconexion = null;
    let detenerConexion = false;

    function mostrarEstado(texto, conectado = false) {

        const indicador = document.getElementById(
            "estadoTiempoReal"
        );

        if (!indicador) return;

        indicador.textContent = texto;

        indicador.classList.toggle(
            "realtime-conectado",
            conectado
        );

    }

    function conectar() {

        if (detenerConexion) return;

        const token = sessionStorage.getItem("access");

        if (!token) return;

        if (socket && (
            socket.readyState === WebSocket.OPEN ||
            socket.readyState === WebSocket.CONNECTING
        )) return;

        const protocolo =
            window.location.protocol === "https:"
                ? "wss:"
                : "ws:";

        const url =
            `${protocolo}//${window.location.host}` +
            "/ws/restaurante/";

        mostrarEstado("Conectando...");

        socket = new WebSocket(url);

        socket.addEventListener("open", () => {

            socket.send(JSON.stringify({
                tipo: "autenticar",
                token: token
            }));

        });

        socket.addEventListener("message", event => {

            let datos;

            try {
                datos = JSON.parse(event.data);
            } catch (error) {
                console.error(error);
                return;
            }

            if (datos.tipo === "conexion") {

                console.log(
                    "[WebSocket] Conexión autenticada."
                );

                mostrarEstado("En línea", true);

            document.dispatchEvent(

                new CustomEvent(
                    "restaurante:actualizar",
                    {
                        detail: {
                            modulo: "reconexion"
                        }
                    }
                )

            );

            }


            if (datos.tipo === "cambio") {

                console.log(
                    "[WebSocket] Evento recibido:",
                    datos.modulo
                );

                document.dispatchEvent(
                    new CustomEvent(
                        "restaurante:actualizar",
                        { detail: datos }
                    )
                );

            }

        });

        socket.addEventListener("close", event => {

            socket = null;

            mostrarEstado("Sin conexión");

            if (event.code === 4401) {

                mostrarEstado("Sesión WebSocket no válida");

                return;

            }

            if (!detenerConexion) {

                clearTimeout(reconexion);

                reconexion = setTimeout(
                    conectar,
                    5000
                );

            }

        });

        socket.addEventListener("error", () => {

            mostrarEstado("Sin conexión");

        });

    }

    window.addEventListener("pagehide", () => {

        detenerConexion = true;

        clearTimeout(reconexion);

        if (socket) {
            socket.close();
        }

    });

    window.addEventListener("pageshow", () => {

        detenerConexion = false;

        conectar();

    });

    document.addEventListener(
        "DOMContentLoaded",
        conectar
    );

})();




// ACTUALIZACION HIBRIDA
// WEBSOCKET + POLLING DE RESPALDO


function intervaloTiempoReal(
    modulos,
    callback,
    milisegundos
) {

    const contenido = document.getElementById(
        "contenidoModulo"
    );

    const raiz = contenido?.firstElementChild;

    // CONSERVAR POLLING SI NO EXISTE EL MODULO

    if (!raiz) {

        return setInterval(
            callback,
            milisegundos
        );

    }

    let ejecutando = false;

    let detenido = false;

    let temporizadorEvento = null;

    let pendiente = false;


    // ======================================
    // ACTUALIZAR DATOS DEL MODULO
    // ======================================

    async function actualizar() {

        if (detenido || !raiz.isConnected) return;

        if (ejecutando) {

            pendiente = true;

            return;

        }

        ejecutando = true;

        try {

            await callback();

        } catch (error) {

            console.error(
                "Error en actualización:",
                error
            );

        } finally {

            ejecutando = false;

            if (pendiente && !detenido) {

                pendiente = false;

                programarActualizacion();

            }

        }

    }


    // AGRUPAR EVENTOS CERCANOS

    function programarActualizacion() {

        if (detenido) return;

        clearTimeout(temporizadorEvento);

        temporizadorEvento = setTimeout(
            actualizar,
            100
        );

    }


    // ======================================
    // ESCUCHAR EVENTOS WEBSOCKET
    // ======================================

    function recibirEvento(evento) {

        const modulo = evento.detail?.modulo;

        if (

            modulos.includes(modulo) ||

            modulo === "general" ||

            modulo === "reconexion" ||

            modulo === "prueba"

        ) {

            programarActualizacion();

        }

    }

    document.addEventListener(

        "restaurante:actualizar",

        recibirEvento

    );


    // ======================================
    // POLLING DE RESPALDO
    // ======================================

    const intervalo = setInterval(

        actualizar,

        milisegundos

    );


    // ======================================
    // LIBERAR RECURSOS AL CAMBIAR DE MODULO
    // ======================================

    function detener() {

        detenido = true;

        clearInterval(intervalo);

        clearTimeout(temporizadorEvento);

        document.removeEventListener(

            "restaurante:actualizar",

            recibirEvento

        );

        observador.disconnect();

    }

    const observador = new MutationObserver(() => {

        if (
            !raiz.isConnected ||
            !contenido.contains(raiz)
        ) {

            detener();

        }

    });

    observador.observe(contenido, {

        childList: true

    });

    return intervalo;

}



