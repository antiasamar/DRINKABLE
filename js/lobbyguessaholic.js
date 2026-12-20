// [LOBBY GUESSAHOLIC]

$(function () {
    var maxJugadores = 5;
    var maxRondas = 10;
    var jugadores = [];
    var rondasElegidas = 10;
    var categoriaElegida = "";
    var avatarPorDefecto = "media/img/caritas/NARANJA1.png";

    var $lobby = $("#guessaholic_lobby");
    var $inputNombre = $("#jugador-nombre");
    var $listaJugadores = $("#lista-jugadores");
    var $btnStart = $("#btn-start-playing");
    var $aviso = $("#aviso-guessaholic, #aviso-quizzy");

    function obtenerAvatarSeleccionado() {
        var $caritaActiva = $lobby.find(".lobby_carita.seleccionada").first();
        if (!$caritaActiva.length) {
            $caritaActiva = $lobby.find(".lobby_carita").first();
        }
        var img =
            $caritaActiva.find("img").attr("src") ||
            $caritaActiva.attr("data-img") ||
            $caritaActiva.data("img") ||
            avatarPorDefecto;
        return String(img).trim() || avatarPorDefecto;
    }

    function pintarJugadores() {
        var html = "";
        for (var i = 0; i < jugadores.length; i++) {
            var j = jugadores[i] || {};
            var imgSrc = (j.img && String(j.img).trim()) || avatarPorDefecto;
            html +=
                "<li class='lobby_jugador-item'>" +
                    "<div class='lobby_jugador-info'>" +
                        "<img src='" + imgSrc + "' alt='" + j.nombre + "' class='lobby_jugador-avatar'>" +
                        "<span class='lobby_jugador-nombre'>" + j.nombre + "</span>" +
                    "</div>" +
                    "<button type='button' class='lobby_jugador-quitar' data-index='" + i + "' aria-label='Remove " + j.nombre + "'>×</button>" +
                "</li>";
        }
        $listaJugadores.html(html);
    }

    $lobby.find(".lobby_carita").on("click", function () {
        $lobby.find(".lobby_carita").removeClass("seleccionada");
        $(this).addClass("seleccionada");
    });

    $("#btn-agregar-jugador").on("click", function () {
        var nombre = $inputNombre.val().trim();
        var imgSeleccionada = obtenerAvatarSeleccionado();

        if (!nombre) {
            $inputNombre.focus();
            return;
        }
        if (jugadores.length >= maxJugadores) {
            $aviso.text("Máximo 5 participantes.");
            return;
        }

        $aviso.text("");
        jugadores.push({ nombre: nombre, img: imgSeleccionada, puntos: 0 });
        pintarJugadores();
        $inputNombre.val("").focus();
    });

    $inputNombre.on("keydown", function (evento) {
        if (evento.key === "Enter") {
            evento.preventDefault();
            $("#btn-agregar-jugador").click();
        }
    });

    $listaJugadores.on("click", ".lobby_jugador-quitar", function () {
        jugadores.splice($(this).data("index"), 1);
        $aviso.text("");
        pintarJugadores();
    });

    $("#rondas_quizzy .lobby_ronda").on("click", function () {
        $("#rondas_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        rondasElegidas = Math.min(Math.max(Number($(this).data("rondas")) || 10, 1), maxRondas);
    });

    $("#category_quizzy .lobby_ronda").on("click", function () {
        $("#category_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        var cat = $(this).attr("data-categoria");
        categoriaElegida = cat ? String(cat) : "";
    });

    $btnStart.on("click", function (evento) {
        evento.preventDefault();

        if (jugadores.length === 0) {
            $aviso.text("Añade al menos un participante antes de empezar.");
            $inputNombre.focus();
            return;
        }

        var configGuess = {
            rondas: rondasElegidas,
            categoria: categoriaElegida || "random"
        };

        sessionStorage.setItem("siporhit_jugadores", JSON.stringify(jugadores));
        sessionStorage.setItem("siporhit_rondas", String(rondasElegidas));
        sessionStorage.setItem("guess_rondas_objetivo", String(rondasElegidas));
        sessionStorage.setItem("guess_categoria", categoriaElegida || "random");
        sessionStorage.setItem("siporhit_guess_config", JSON.stringify(configGuess));

        $btnStart.prop("disabled", true);
        window.location.href = "guessaholic_game.html";
    });

    $(window).on("pageshow", function () {
        $aviso.text("");
        $btnStart.prop("disabled", false);
    });
});