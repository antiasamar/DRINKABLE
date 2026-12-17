// [LOBBY]

$(function () {
    var maxJugadores = 5;
    var jugadores = [];
    var rondasElegidas = 10;
    var categoriaElegida = "";
    var dificultadElegida = "easy";

    var $lobby = $("#quizzy_lobby");
    var $inputNombre = $("#jugador-nombre");
    var $listaJugadores = $("#lista-jugadores");
    var $btnStart = $("#btn-start-playing");
    var $avisoApi = $("#aviso-quizzy");

    // Decodificar entidades HTML que devuelve OpenTDB (ej. &quot;, &#039;)
    function decodificarHtml(texto) {
        return $("<textarea>").html(texto).text();
    }

    // Construir la URL de OpenTDB concatenando parámetros con encodeURIComponent
    function construirUrlApi() {
        var url = "https://opentdb.com/api.php?amount=" + encodeURIComponent(rondasElegidas);

        if (categoriaElegida !== "") {
            url = url + "&category=" + encodeURIComponent(categoriaElegida);
        }

        if (dificultadElegida) {
            url = url + "&difficulty=" + encodeURIComponent(dificultadElegida);
        }

        return url;
    }

    // Pintar la lista de participantes con la carita seleccionada
    function pintarJugadores() {
        var html = "";

        for (var i = 0; i < jugadores.length; i++) {
            var jugador = jugadores[i];
            html = html +
                "<li class='lobby_jugador-item'>" +
                    "<div class='lobby_jugador-info'>" +
                        "<img src='" + jugador.img + "' alt='" + jugador.nombre + "' class='lobby_jugador-avatar'>" +
                        "<span class='lobby_jugador-nombre'>" + jugador.nombre + "</span>" +
                    "</div>" +
                    "<button type='button' class='lobby_jugador-quitar' data-index='" + i + "' aria-label='Remove " + jugador.nombre + "'>×</button>" +
                "</li>";
        }

        $listaJugadores.html(html);
    }

    // Pedir preguntas a OpenTDB con fetch y guardar en sessionStorage
    function cargarPreguntasYEntrar(url) {
        $avisoApi.text("Cargando preguntas...");
        $btnStart.prop("disabled", true);

        fetch(url)
            .then(function (respuesta) {
                return respuesta.json();
            })
            .then(function (datos) {
                console.log(datos);

                if (!datos.results || datos.results.length === 0) {
                    sessionStorage.removeItem("siporhit_preguntas");
                    $avisoApi.text("No hay preguntas disponibles para esa configuración.");
                    $btnStart.prop("disabled", false);
                    return;
                }

                var preguntasLimpias = [];

                for (var i = 0; i < datos.results.length; i++) {
                    var item = datos.results[i];
                    var incorrectas = [];

                    for (var j = 0; j < item.incorrect_answers.length; j++) {
                        incorrectas.push(decodificarHtml(item.incorrect_answers[j]));
                    }

                    var correcta = decodificarHtml(item.correct_answer);
                    var opciones = incorrectas.concat(correcta);

                    preguntasLimpias.push({
                        categoria: decodificarHtml(item.category),
                        dificultad: item.difficulty,
                        tipo: item.type,
                        pregunta: decodificarHtml(item.question),
                        respuestaCorrecta: correcta,
                        opciones: opciones
                    });
                }

                sessionStorage.setItem("siporhit_preguntas", JSON.stringify(preguntasLimpias));
                $avisoApi.text("");
                $btnStart.prop("disabled", false);

                // Descomenta esta línea cuando tengas lista la otra página HTML del juego:
                // window.location.href = "quizzy_game.html";
            })
            .catch(function () {
                $avisoApi.text("No se han podido cargar las preguntas.");
                $btnStart.prop("disabled", false);
            });
    }

    // Seleccionar carita
    $lobby.find(".lobby_carita").on("click", function () {
        $lobby.find(".lobby_carita").removeClass("seleccionada");
        $(this).addClass("seleccionada");
    });

    // Añadir jugador (máximo 5)
    $("#btn-agregar-jugador").on("click", function () {
        var nombre = $inputNombre.val().trim();
        var $caritaActiva = $lobby.find(".lobby_carita.seleccionada");
        var imgSeleccionada = $caritaActiva.find("img").attr("src") || $caritaActiva.attr("data-img");

        if (!nombre) {
            $inputNombre.focus();
            return;
        }

        if (jugadores.length >= maxJugadores) {
            $avisoApi.text("Máximo 5 participantes.");
            return;
        }

        $avisoApi.text("");
        jugadores.push({
            nombre: nombre,
            img: imgSeleccionada
        });

        pintarJugadores();
        $inputNombre.val("").focus();
    });

    // Añadir con Enter
    $inputNombre.on("keydown", function (evento) {
        if (evento.key === "Enter") {
            evento.preventDefault();
            $("#btn-agregar-jugador").click();
        }
    });

    // Quitar jugador
    $listaJugadores.on("click", ".lobby_jugador-quitar", function () {
        var index = $(this).data("index");
        jugadores.splice(index, 1);
        $avisoApi.text("");
        pintarJugadores();
    });

    // Seleccionar número de rondas
    $("#rondas_quizzy .lobby_ronda").on("click", function () {
        $("#rondas_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        rondasElegidas = Number($(this).data("rondas"));
    });

    // Seleccionar categoría
    $("#category_quizzy .lobby_ronda").on("click", function () {
        $("#category_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        var cat = $(this).attr("data-categoria");
        categoriaElegida = cat ? String(cat) : "";
    });

    // Seleccionar dificultad
    $("#dificultad_quizzy .lobby_ronda").on("click", function () {
        $("#dificultad_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        var dif = $(this).data("dificultad");
        dificultadElegida = dif ? String(dif).toLowerCase() : "easy";
    });

    // Botón jugar: guarda configuración y pide preguntas con fetch()
    $btnStart.on("click", function () {
        if (jugadores.length === 0) {
            $avisoApi.text("Añade al menos un participante antes de empezar.");
            $inputNombre.focus();
            return;
        }

        var apiUrl = construirUrlApi();
        var configQuiz = {
            rondas: rondasElegidas,
            categoria: categoriaElegida || null,
            dificultad: dificultadElegida,
            apiUrl: apiUrl
        };

        sessionStorage.setItem("siporhit_jugadores", JSON.stringify(jugadores));
        sessionStorage.setItem("siporhit_rondas", String(rondasElegidas));
        sessionStorage.setItem("siporhit_quiz_config", JSON.stringify(configQuiz));

        cargarPreguntasYEntrar(apiUrl);
    });
});

