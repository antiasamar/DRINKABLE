// [LOBBY]

$(function () {
    const maxJugadores = 6;
    let jugadores = [];
    let rondasElegidas = 10;

    function guardarRondasSipOrHit(numRondas) {
        const rondas = Number(numRondas) || 10;
        const configActual = JSON.parse(sessionStorage.getItem("siporhit_soh_config")) || {};
        configActual.rondas = rondas;

        sessionStorage.setItem("siporhit_rondas", String(rondas));
        sessionStorage.setItem("siporhit_soh_rondas", String(rondas));
        sessionStorage.setItem("siporhit_soh_config", JSON.stringify(configActual));
        localStorage.setItem("siporhit_soh_rondas", String(rondas));
    }

    // Seleccionar carita
    $(".lobby_carita").on("click", function () {
        $(".lobby_carita").removeClass("seleccionada");
        $(this).addClass("seleccionada");
    });

    // Pintar lista de jugadores
    function pintarJugadores() {
        var html = jugadores.map(function (jugador, index) {
            return `<li class="lobby_jugador-item">
                    <div class="lobby_jugador-info">
                        <img src="${jugador.img}" alt="${jugador.nombre}" class="lobby_jugador-avatar">
                        <span class="lobby_jugador-nombre">${jugador.nombre}</span>
                    </div>
                    <button type="button" class="lobby_jugador-quitar" data-index="${index}" aria-label="Remove ${jugador.nombre}">×</button>
                </li>`;
        }).join("");

        $("#lista-jugadores").html(html);
    }

    // Añadir jugador
    $("#btn-agregar-jugador").on("click", function () {
        const nombre = $("#jugador-nombre").val().trim();
        const imgSeleccionada = $(".lobby_carita.seleccionada").attr("data-img");

        if (!nombre) {
            $("#jugador-nombre").focus();
            return;
        }

        if (jugadores.length >= maxJugadores) {
            return;
        }

        jugadores.push({
            nombre: nombre,
            img: imgSeleccionada
        });

        pintarJugadores();
        $("#jugador-nombre").val("").focus();
    });

    // Añadir con Enter
    $("#jugador-nombre").on("keydown", function (e) {
        if (e.key === "Enter") {
            e.preventDefault();
            $("#btn-agregar-jugador").click();
        }
    });

    // Quitar jugador
    $("#lista-jugadores").on("click", ".lobby_jugador-quitar", function () {
        const index = $(this).data("index");
        jugadores.splice(index, 1);
        pintarJugadores();
    });

    // Seleccionar número de rondas
    $(".lobby_ronda").on("click", function () {
        $(".lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        rondasElegidas = Number($(this).data("rondas")) || 10;
        guardarRondasSipOrHit(rondasElegidas);
    });

    // Botón jugar
    $("#btn-start-playing").on("click", function () {
        if (jugadores.length === 0) {
            $("#jugador-nombre").focus();
            return;
        }

        sessionStorage.setItem("siporhit_jugadores", JSON.stringify(jugadores));
        guardarRondasSipOrHit(rondasElegidas);
    });
});