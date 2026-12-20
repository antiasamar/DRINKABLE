// [LOBBY]

$(function () {
    var maxJugadores = 5;
    var maxRondas = 10;
    var maxPreguntasApi = 50;
    var timeoutMs = 4000;
    var jugadores = [];
    var rondasElegidas = 10;
    var categoriaElegida = "";
    var dificultadElegida = "easy";
    var peticionEnCurso = false;

    var categoriasAfines = {
        "17": ["18", "19", "30"],
        "11": ["14", "12", "10"],
        "22": ["23", "20", "24"],
        "23": ["22", "24", "20"],
        "25": ["10", "11", "12"]
    };

    var respaldoLocal = [
        { categoria: "General Knowledge", pregunta: "Which planet is known as the Red Planet?", respuestaCorrecta: "Mars", opciones: ["Venus", "Jupiter", "Saturn", "Mars"] },
        { categoria: "Science & Nature", pregunta: "What is the chemical symbol for water?", respuestaCorrecta: "H2O", opciones: ["O2", "CO2", "NaCl", "H2O"] },
        { categoria: "Geography", pregunta: "Which country has the longest coastline in the world?", respuestaCorrecta: "Canada", opciones: ["Australia", "Russia", "Norway", "Canada"] },
        { categoria: "History", pregunta: "In which year did the Berlin Wall fall?", respuestaCorrecta: "1989", opciones: ["1987", "1991", "1985", "1989"] },
        { categoria: "Film", pregunta: "Who directed Women on the Verge of a Nervous Breakdown?", respuestaCorrecta: "Pedro Almodóvar", opciones: ["Luis Buñuel", "Carlos Saura", "Alejandro Amenábar", "Pedro Almodóvar"] },
        { categoria: "Art", pregunta: "Which school is associated with Walter Gropius?", respuestaCorrecta: "Bauhaus", opciones: ["Baroque", "Rococo", "Bauhaus", "Dada"] }
    ];

    var $lobby = $("#quizzy_lobby");
    var $inputNombre = $("#jugador-nombre");
    var $listaJugadores = $("#lista-jugadores");
    var $btnStart = $("#btn-start-playing");
    var $avisoApi = $("#aviso-quizzy");

    function decodificarHtml(texto) {
        return $("<textarea>").html(texto).text();
    }

    function calcularPreguntasNecesarias() {
        return Math.min(rondasElegidas * Math.max(jugadores.length, 1), maxPreguntasApi);
    }

    function construirUrlApi(cantidad, categoria, dificultad, token) {
        var url = "https://opentdb.com/api.php?amount=" + encodeURIComponent(cantidad);
        if (categoria !== "") {
            url += "&category=" + encodeURIComponent(categoria);
        }
        if (dificultad) {
            url += "&difficulty=" + encodeURIComponent(dificultad);
        }
        if (token) {
            url += "&token=" + encodeURIComponent(token);
        }
        return url;
    }

    function pintarJugadores() {
        var html = "";
        for (var i = 0; i < jugadores.length; i++) {
            var j = jugadores[i];
            html +=
                "<li class='lobby_jugador-item'>" +
                    "<div class='lobby_jugador-info'>" +
                        "<img src='" + j.img + "' alt='" + j.nombre + "' class='lobby_jugador-avatar'>" +
                        "<span class='lobby_jugador-nombre'>" + j.nombre + "</span>" +
                    "</div>" +
                    "<button type='button' class='lobby_jugador-quitar' data-index='" + i + "' aria-label='Remove " + j.nombre + "'>×</button>" +
                "</li>";
        }
        $listaJugadores.html(html);
    }

    function clavePregunta(texto) {
        return String(texto || "").toLowerCase().replace(/\s+/g, " ").trim();
    }

    function normalizarResultados(results, acumuladas, vistas) {
        if (!results) {
            return;
        }
        for (var i = 0; i < results.length; i++) {
            var item = results[i];
            var correcta = decodificarHtml(item.correct_answer);
            var incorrectas = [];
            for (var j = 0; j < item.incorrect_answers.length; j++) {
                incorrectas.push(decodificarHtml(item.incorrect_answers[j]));
            }
            var limpia = {
                categoria: decodificarHtml(item.category),
                pregunta: decodificarHtml(item.question),
                respuestaCorrecta: correcta,
                opciones: incorrectas.concat(correcta)
            };
            var clave = clavePregunta(limpia.pregunta);
            if (!vistas[clave]) {
                vistas[clave] = true;
                acumuladas.push(limpia);
            }
        }
    }

    function fetchConTimeout(url) {
        if (typeof AbortController === "undefined") {
            return fetch(url);
        }
        var controller = new AbortController();
        var timer = setTimeout(function () {
            controller.abort();
        }, timeoutMs);

        return fetch(url, { signal: controller.signal }).then(
            function (r) {
                clearTimeout(timer);
                return r;
            },
            function (err) {
                clearTimeout(timer);
                throw err;
            }
        );
    }

    function construirPlanFallback() {
        var plan = [{ cat: categoriaElegida, dif: dificultadElegida }];
        var afines = categoriasAfines[categoriaElegida] || [];

        if (categoriaElegida !== "" && dificultadElegida) {
            plan.push({ cat: categoriaElegida, dif: "" });
        }
        for (var i = 0; i < afines.length; i++) {
            if (dificultadElegida) {
                plan.push({ cat: afines[i], dif: dificultadElegida });
            }
            plan.push({ cat: afines[i], dif: "" });
        }
        plan.push({ cat: "", dif: "" });
        return plan;
    }

    function completarConRespaldo(acumuladas, totalNecesarias) {
        var i = 0;
        while (acumuladas.length < totalNecesarias) {
            var base = respaldoLocal[i % respaldoLocal.length];
            acumuladas.push({
                categoria: base.categoria,
                pregunta: base.pregunta,
                respuestaCorrecta: base.respuestaCorrecta,
                opciones: base.opciones.slice()
            });
            i++;
        }
    }

    function cargarPreguntasCompletas(totalNecesarias, urlConfigOriginal) {
        if (peticionEnCurso) {
            return;
        }
        peticionEnCurso = true;
        $avisoApi.text("Cargando preguntas...");
        $btnStart.prop("disabled", true);

        var acumuladas = [];
        var vistas = {};
        var plan = construirPlanFallback();
        var pasoIdx = 0;
        var token = sessionStorage.getItem("siporhit_opentdb_token") || "";

        function entrarAlJuego() {
            completarConRespaldo(acumuladas, totalNecesarias);
            sessionStorage.setItem("siporhit_preguntas", JSON.stringify(acumuladas.slice(0, totalNecesarias)));
            sessionStorage.setItem("siporhit_preguntas_url", urlConfigOriginal);
            sessionStorage.setItem("siporhit_rondas_objetivo", String(rondasElegidas));
            peticionEnCurso = false;
            $btnStart.prop("disabled", false);
            window.location.href = "guessaholic_game.html";
        }

        function ejecutarPaso() {
            var faltan = totalNecesarias - acumuladas.length;
            if (faltan <= 0 || pasoIdx >= plan.length) {
                entrarAlJuego();
                return;
            }

            var etapa = plan[pasoIdx++];
            var cantidad = Math.min(Math.max(faltan + 4, faltan), maxPreguntasApi);
            var url = construirUrlApi(cantidad, etapa.cat, etapa.dif, token);

            fetchConTimeout(url)
                .then(function (r) {
                    if (!r.ok) {
                        throw new Error("HTTP " + r.status);
                    }
                    return r.json();
                })
                .then(function (datos) {
                    if (datos && datos.response_code === 4) {
                        sessionStorage.removeItem("siporhit_opentdb_token");
                        token = "";
                    } else if (datos && datos.results) {
                        normalizarResultados(datos.results, acumuladas, vistas);
                    }
                    if (acumuladas.length >= totalNecesarias || pasoIdx >= plan.length) {
                        entrarAlJuego();
                    } else {
                        setTimeout(ejecutarPaso, 400);
                    }
                })
                .catch(function () {
                    sessionStorage.removeItem("siporhit_opentdb_token");
                    token = "";
                    // Si falla la red en los primeros intentos, entra con respaldo en vez de bloquear el botón
                    if (acumuladas.length === 0 && pasoIdx >= 2) {
                        entrarAlJuego();
                    } else if (pasoIdx >= plan.length) {
                        entrarAlJuego();
                    } else {
                        setTimeout(ejecutarPaso, 400);
                    }
                });
        }

        ejecutarPaso();
    }

    $lobby.find(".lobby_carita").on("click", function () {
        $lobby.find(".lobby_carita").removeClass("seleccionada");
        $(this).addClass("seleccionada");
    });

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
        jugadores.push({ nombre: nombre, img: imgSeleccionada });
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
        $avisoApi.text("");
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

    $("#dificultad_quizzy .lobby_ronda").on("click", function () {
        $("#dificultad_quizzy .lobby_ronda").removeClass("activa");
        $(this).addClass("activa");
        var dif = $(this).data("dificultad");
        dificultadElegida = dif ? String(dif).toLowerCase() : "easy";
    });

    $btnStart.on("click", function (evento) {
        evento.preventDefault();

        if (jugadores.length === 0) {
            $avisoApi.text("Añade al menos un participante antes de empezar.");
            $inputNombre.focus();
            return;
        }

        var totalNecesarias = calcularPreguntasNecesarias();
        var apiUrl = construirUrlApi(totalNecesarias, categoriaElegida, dificultadElegida, "");
        var configQuiz = {
            rondas: rondasElegidas,
            categoria: categoriaElegida || null,
            dificultad: dificultadElegida,
            preguntasNecesarias: totalNecesarias,
            apiUrl: apiUrl
        };

        sessionStorage.removeItem("siporhit_preguntas");
        sessionStorage.removeItem("siporhit_preguntas_url");
        sessionStorage.setItem("siporhit_jugadores", JSON.stringify(jugadores));
        sessionStorage.setItem("siporhit_rondas", String(rondasElegidas));
        sessionStorage.setItem("siporhit_quiz_config", JSON.stringify(configQuiz));

        cargarPreguntasCompletas(totalNecesarias, apiUrl);
    });

    $(window).on("pageshow", function () {
        peticionEnCurso = false;
        $avisoApi.text("");
        $btnStart.prop("disabled", false);
    });
});
