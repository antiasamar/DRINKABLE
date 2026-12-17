// [LOBBY]

$(function () {
    const maxJugadores = 5;
    let jugadores = [];
    let rondasElegidas = 10;
    let categoriaElegida = "";
    let dificultadElegida = "easy";

    // Decodificar entidades HTML devueltas por OpenTDB (ej. &quot;, &#039;)
    function decodificarHtml(texto) {
        return $("<textarea>").html(texto).text();
    }

    // Construir URL de consulta para Open Trivia DB
    function construirUrlApi() {
        const params = new URLSearchParams();
        params.set("amount", String(rondasElegidas));

        if (categoriaElegida !== "") {
            params.set("category", String(categoriaElegida));
        }

        if (dificultadElegida) {
            params.set("difficulty", String(dificultadElegida).toLowerCase());
        }

        return `https://opentdb.com/api.php?${params.toString()}`;
    }

    // Seleccionar carita
    $("#quizzy_lobby .lobby_carita").on("click", function () {
        $("#quizzy_lobby .lobby_carita").removeClass("seleccionada");
        $(this).addClass("seleccionada");
    });

    // Pintar lista de jugadores con su imagen seleccionada
    function pintarJugadores() {
        const html = jugadores.map(function (jugador, index) {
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

    // Añadir jugador (hasta maxJugadores)
    $("#btn-agregar-jugador").on("click", function () {
        const nombre = $("#jugador-nombre").val().trim();
        const imgSeleccionada = $("#quizzy_lobby .lobby_carita.seleccionada").attr("data-img");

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
    $("#rondas_quizzy .lobby_ronda").on("click", function () {
        $("#rondas_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        rondasElegidas = Number($(this).data("rondas"));
    });

    // Seleccionar categoría
    $("#category_quizzy .lobby_ronda").on("click", function () {
        $("#category_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        const cat = $(this).attr("data-categoria");
        categoriaElegida = cat ? String(cat) : "";
    });

    // Seleccionar dificultad
    $("#dificultad_quizzy .lobby_ronda").on("click", function () {
        $("#dificultad_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        dificultadElegida = String($(this).data("dificultad") || "easy").toLowerCase();
    });

    // Preparar y lanzar llamada a OpenTDB al pulsar START PLAYING
    $("#btn-start-playing").on("click", function () {
        if (jugadores.length === 0) {
            $("#jugador-nombre").focus();
            return;
        }

        const apiUrl = construirUrlApi();
        const configQuiz = {
            rondas: rondasElegidas,
            categoria: categoriaElegida || null,
            dificultad: dificultadElegida,
            apiUrl: apiUrl
        };

        sessionStorage.setItem("siporhit_jugadores", JSON.stringify(jugadores));
        sessionStorage.setItem("siporhit_rondas", String(rondasElegidas));
        sessionStorage.setItem("siporhit_quiz_config", JSON.stringify(configQuiz));

        const $btn = $(this).prop("disabled", true);

        $.ajax({
            url: apiUrl,
            method: "GET",
            dataType: "json"
        })
            .done(function (data) {
                if (!data || data.response_code !== 0 || !Array.isArray(data.results)) {
                    console.warn("OpenTDB sin resultados o código de respuesta:", data && data.response_code);
                    sessionStorage.removeItem("siporhit_preguntas");
                    return;
                }

                const preguntasLimpias = data.results.map(function (item) {
                    const incorrectas = (item.incorrect_answers || []).map(decodificarHtml);
                    const correcta = decodificarHtml(item.correct_answer);
                    const opciones = incorrectas.concat(correcta);

                    return {
                        categoria: decodificarHtml(item.category),
                        dificultad: item.difficulty,
                        tipo: item.type,
                        pregunta: decodificarHtml(item.question),
                        respuestaCorrecta: correcta,
                        opciones: opciones
                    };
                });

                sessionStorage.setItem("siporhit_preguntas", JSON.stringify(preguntasLimpias));
                // Si navegas a otra página al iniciar, hazlo aquí:
                // window.location.href = "quizzy-game.html";
            })
            .fail(function (jqXHR, textStatus, errorThrown) {
                console.error("Error al consultar OpenTDB:", textStatus, errorThrown);
            })
            .always(function () {
                $btn.prop("disabled", false);
            });
    });
});