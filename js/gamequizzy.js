// [GAME QUIZZY]

$(function () {
    var maxRondasPermitidas = 10;
    var maxPreguntasApi = 50;
    var duracionCrono = 20;
    var puntosPorAcierto = 10;

    var iconosPodioPng = {
        primero: "media/podio/trofeonaranja.png",
        segundo: "media/podio/estrellanaranja.png",
        tercero: "media/podio/llamanaranja.png"
    };

    var jugadoresGuardados = JSON.parse(sessionStorage.getItem("siporhit_jugadores")) || [];
    var configGuardada = JSON.parse(sessionStorage.getItem("siporhit_quiz_config")) || {};
    var rondasGuardadas = Number(
        sessionStorage.getItem("siporhit_rondas_objetivo") ||
        configGuardada.rondas ||
        sessionStorage.getItem("siporhit_rondas") ||
        10
    );
    var preguntasGuardadas = JSON.parse(sessionStorage.getItem("siporhit_preguntas")) || [];
    var urlPreguntasGuardadas = sessionStorage.getItem("siporhit_preguntas_url") || "";

    var jugadores = [];
    var preguntas = [];
    var totalRondas = Math.min(Math.max(rondasGuardadas, 1), maxRondasPermitidas);
    var rondaActual = 0;
    var turnoDentroDeRonda = 0;
    var indicePreguntaGlobal = 0;
    var preguntaRespondida = false;
    var partidaFinalizada = false;
    var tiempoRestante = duracionCrono;
    var intervaloCrono = null;

    var $circuloCrono = $("#qz-crono-circulo");
    var radioCirculo = 52;
    var perimetroCirculo = 2 * Math.PI * radioCirculo;
    var $contadorRonda = $("#qz-ronda-contador");
    var $textoSegundos = $("#qz-segundos-texto");
    var $turnoAvatar = $("#qz-turno-avatar");
    var $turnoNombre = $("#qz-turno-nombre");
    var $categoria = $("#qz-categoria");
    var $preguntaTexto = $("#qz-pregunta-texto");
    var $estadoJuego = $("#qz-estado-juego");
    var $opcionesGrid = $("#qz-opciones-grid");
    var $btnSiguiente = $("#qz-btn-siguiente");
    var $scoreLista = $("#qz-score-lista");

    $circuloCrono.attr("stroke-dasharray", perimetroCirculo);
    $circuloCrono.attr("stroke-dashoffset", 0);

    function decodificarHtml(texto) {
        return $("<textarea>").html(texto).text();
    }

    function escaparAtributo(texto) {
        return String(texto)
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function mezclarArray(listaOriginal) {
        var copia = listaOriginal.slice();
        for (var i = copia.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = copia[i];
            copia[i] = copia[j];
            copia[j] = temp;
        }
        return copia;
    }

    function calcularTotalPreguntasNecesarias() {
        return Math.min(totalRondas * jugadores.length, maxPreguntasApi);
    }

    function construirUrlDesdeConfig() {
        if (configGuardada.apiUrl) {
            return configGuardada.apiUrl;
        }

        var url = "https://opentdb.com/api.php?amount=" + encodeURIComponent(calcularTotalPreguntasNecesarias());
        if (configGuardada.categoria) {
            url = url + "&category=" + encodeURIComponent(configGuardada.categoria);
        }
        if (configGuardada.dificultad) {
            url = url + "&difficulty=" + encodeURIComponent(configGuardada.dificultad);
        }
        return url;
    }

    function inicializarJugadores() {
        if (jugadoresGuardados.length > 0) {
            var limiteJugadores = Math.min(jugadoresGuardados.length, 5);
            for (var i = 0; i < limiteJugadores; i++) {
                jugadores.push({
                    id: i,
                    nombre: jugadoresGuardados[i].nombre,
                    img: jugadoresGuardados[i].img,
                    puntos: 0
                });
            }
        } else {
            jugadores.push({
                id: 0,
                nombre: "Player 1",
                img: "media/img/quiz.png",
                puntos: 0
            });
        }
    }

    function obtenerIconoPodio(posicion, puntos) {
        var rutaPng = "";

        if (!puntos || puntos <= 0) {
            return "<span class='qz-score-medalla' aria-hidden='true'></span>";
        }

        if (posicion === 0) {
            rutaPng = iconosPodioPng.primero;
        } else if (posicion === 1) {
            rutaPng = iconosPodioPng.segundo;
        } else if (posicion === 2) {
            rutaPng = iconosPodioPng.tercero;
        }

        if (!rutaPng) {
            return "<span class='qz-score-medalla' aria-hidden='true'></span>";
        }

        return "<span class='qz-score-medalla'>" +
            "<img src='" + rutaPng + "' alt='Puesto " + (posicion + 1) + "' class='qz-score-medalla-img'>" +
            "</span>";
    }

    function pintarScoreboard() {
        var ranking = jugadores.slice().sort(function (a, b) {
            if (b.puntos !== a.puntos) {
                return b.puntos - a.puntos;
            }
            return a.id - b.id;
        });

        var html = "";
        for (var i = 0; i < ranking.length; i++) {
            var j = ranking[i];
            var claseActiva = (j.id === turnoDentroDeRonda) ? " activo" : "";
            html = html +
                "<li class='qz-score-item" + claseActiva + "'>" +
                    "<div class='qz-score-jugador'>" +
                        "<img src='" + j.img + "' alt='" + j.nombre + "' class='qz-score-avatar'>" +
                        "<span>" + j.nombre + "</span>" +
                    "</div>" +
                    "<div class='qz-score-derecha'>" +
                        "<span class='qz-score-puntos'>" + j.puntos + "</span>" +
                        obtenerIconoPodio(i, j.puntos) +
                    "</div>" +
                "</li>";
        }
        $scoreLista.html(html);
    }

    function actualizarBordeCrono() {
        var fraccion = Math.max(tiempoRestante, 0) / duracionCrono;
        var offset = perimetroCirculo * (1 - fraccion);
        $circuloCrono.attr("stroke-dashoffset", offset);
        $textoSegundos.text(Math.ceil(tiempoRestante) + "s");
    }

    function detenerCrono() {
        if (intervaloCrono !== null) {
            clearInterval(intervaloCrono);
            intervaloCrono = null;
        }
    }

    function iniciarCrono() {
        detenerCrono();
        tiempoRestante = duracionCrono;
        actualizarBordeCrono();

        var paso = 0.2;
        intervaloCrono = setInterval(function () {
            tiempoRestante = tiempoRestante - paso;
            if (tiempoRestante <= 0) {
                tiempoRestante = 0;
                actualizarBordeCrono();
                detenerCrono();
                tiempoAgotado();
                return;
            }
            actualizarBordeCrono();
        }, paso * 1000);
    }

    function esUltimaPregunta() {
        return (
            rondaActual >= totalRondas - 1 &&
            turnoDentroDeRonda >= jugadores.length - 1
        ) || (indicePreguntaGlobal >= preguntas.length - 1);
    }

    function limpiarEstadoPartida() {
        sessionStorage.removeItem("siporhit_preguntas");
        sessionStorage.removeItem("siporhit_preguntas_url");
        sessionStorage.removeItem("siporhit_rondas_objetivo");
    }

    function abrirModalFinJuego() {
        if (partidaFinalizada) {
            return;
        }
        partidaFinalizada = true;
        detenerCrono();
        limpiarEstadoPartida();

        $estadoJuego.text("");
        $categoria.text("GAME OVER");
        $preguntaTexto.text("Final scores");
        $opcionesGrid.html(
            "<button type='button' class='qz-opcion-btn correcta' id='qz-abrir-podio-manual'>VIEW PODIUM</button>"
        );
        $btnSiguiente.prop("disabled", true).text("FINISHED");

        if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
            window.DrinkableModales.abrirPodio(jugadores, {
                guardarMemoria: true,
                sumarAlHistorico: true
            });
        }
    }

    function tiempoAgotado() {
        if (preguntaRespondida || partidaFinalizada) {
            return;
        }
        preguntaRespondida = true;
        var preguntaObj = preguntas[indicePreguntaGlobal];

        $opcionesGrid.find(".qz-opcion-btn").prop("disabled", true).each(function () {
            if ($(this).attr("data-opcion") === preguntaObj.respuestaCorrecta) {
                $(this).addClass("correcta");
            }
        });

        $estadoJuego.text("Time is up! +0 points.");

        if (esUltimaPregunta()) {
            setTimeout(abrirModalFinJuego, 700);
        } else {
            $btnSiguiente.prop("disabled", false);
        }
    }

    function manejarRespuesta($botonPulsado) {
        if (preguntaRespondida || partidaFinalizada) {
            return;
        }
        preguntaRespondida = true;
        detenerCrono();

        var seleccionada = $botonPulsado.attr("data-opcion");
        var preguntaObj = preguntas[indicePreguntaGlobal];
        var jugadorActivo = jugadores[turnoDentroDeRonda];

        $opcionesGrid.find(".qz-opcion-btn").prop("disabled", true).each(function () {
            if ($(this).attr("data-opcion") === preguntaObj.respuestaCorrecta) {
                $(this).addClass("correcta");
            }
        });

        if (seleccionada === preguntaObj.respuestaCorrecta) {
            jugadorActivo.puntos = jugadorActivo.puntos + puntosPorAcierto;
            $estadoJuego.text("+" + puntosPorAcierto + " points for " + jugadorActivo.nombre + "!");
        } else {
            $botonPulsado.addClass("incorrecta");
            $estadoJuego.text("Wrong! Correct answer: " + preguntaObj.respuestaCorrecta);
        }

        pintarScoreboard();

        if (esUltimaPregunta()) {
            setTimeout(abrirModalFinJuego, 700);
        } else {
            $btnSiguiente.prop("disabled", false);
        }
    }

    function pintarTurnoActual() {
        if (partidaFinalizada) {
            return;
        }
        if (
            rondaActual >= totalRondas ||
            indicePreguntaGlobal < 0 ||
            indicePreguntaGlobal >= preguntas.length
        ) {
            mostrarResumenFinal();
            return;
        }

        preguntaRespondida = false;
        $btnSiguiente.prop("disabled", true);
        $estadoJuego.text("");

        var jugadorActivo = jugadores[turnoDentroDeRonda];
        var preguntaObj = preguntas[indicePreguntaGlobal];

        $contadorRonda.text((rondaActual + 1) + "/" + totalRondas);
        $turnoAvatar.attr("src", jugadorActivo.img).attr("alt", jugadorActivo.nombre);
        $turnoNombre.text(jugadorActivo.nombre);
        $categoria.text(preguntaObj.categoria || "GENERAL");
        $preguntaTexto.text(preguntaObj.pregunta);

        var opcionesMezcladas = mezclarArray(preguntaObj.opciones);
        var htmlOpciones = "";

        for (var i = 0; i < opcionesMezcladas.length; i++) {
            var textoOpcion = opcionesMezcladas[i];
            htmlOpciones = htmlOpciones +
                "<button type='button' class='qz-opcion-btn' data-opcion='" +
                escaparAtributo(textoOpcion) + "'>" +
                textoOpcion +
                "</button>";
        }

        $opcionesGrid.html(htmlOpciones);
        pintarScoreboard();
        iniciarCrono();
    }

    function mostrarResumenFinal() {
        abrirModalFinJuego();
    }

    function prepararPreguntasDesdeLista(listaFuente) {
        var necesarias = calcularTotalPreguntasNecesarias();
        preguntas = listaFuente.slice(0, necesarias);

        // Si por alguna razón extrema hay menos preguntas que totalRondas * jugadores,
        // recicla sin reiniciar a 0 en medio del turno de forma silenciosa
        if (preguntas.length < necesarias && listaFuente.length > 0) {
            while (preguntas.length < necesarias) {
                preguntas.push(listaFuente[preguntas.length % listaFuente.length]);
            }
        }

        rondaActual = 0;
        turnoDentroDeRonda = 0;
        indicePreguntaGlobal = 0;
        partidaFinalizada = false;
        pintarTurnoActual();
    }

    function cargarPreguntasConFetch() {
        var urlPeticion = construirUrlDesdeConfig();
        $preguntaTexto.text("Cargando preguntas...");
        $btnSiguiente.prop("disabled", true);

        fetch(urlPeticion)
            .then(function (respuesta) {
                if (!respuesta.ok) {
                    throw new Error("HTTP " + respuesta.status);
                }
                return respuesta.json();
            })
            .then(function (datos) {
                if (datos && datos.response_code === 5) {
                    $estadoJuego.text("Límite de peticiones de la API. Espera unos segundos.");
                    $preguntaTexto.text("No se pudieron cargar preguntas nuevas.");
                    return;
                }

                if (!datos || !datos.results || datos.results.length === 0) {
                    $estadoJuego.text("No hay preguntas disponibles para esa configuración.");
                    $preguntaTexto.text("Vuelve al lobby y prueba otra categoría o dificultad.");
                    return;
                }

                var limpias = [];
                for (var i = 0; i < datos.results.length; i++) {
                    var item = datos.results[i];
                    var incorrectas = [];
                    for (var j = 0; j < item.incorrect_answers.length; j++) {
                        incorrectas.push(decodificarHtml(item.incorrect_answers[j]));
                    }
                    var correcta = decodificarHtml(item.correct_answer);
                    limpias.push({
                        categoria: decodificarHtml(item.category),
                        pregunta: decodificarHtml(item.question),
                        respuestaCorrecta: correcta,
                        opciones: incorrectas.concat(correcta)
                    });
                }

                sessionStorage.setItem("siporhit_preguntas", JSON.stringify(limpias));
                sessionStorage.setItem("siporhit_preguntas_url", urlPeticion);
                prepararPreguntasDesdeLista(limpias);
            })
            .catch(function () {
                $estadoJuego.text("No se han podido cargar las preguntas.");
                $preguntaTexto.text("Revisa tu conexión o vuelve al lobby.");
            });
    }

    $opcionesGrid.on("click", ".qz-opcion-btn", function () {
        if ($(this).attr("id") === "qz-abrir-podio-manual") {
            if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
                window.DrinkableModales.abrirPodio(jugadores, {
                    guardarMemoria: false
                });
            }
            return;
        }
        manejarRespuesta($(this));
    });

    $btnSiguiente.on("click", function () {
        if ($(this).prop("disabled") || partidaFinalizada) {
            return;
        }

        indicePreguntaGlobal = indicePreguntaGlobal + 1;
        turnoDentroDeRonda = turnoDentroDeRonda + 1;

        if (turnoDentroDeRonda >= jugadores.length) {
            turnoDentroDeRonda = 0;
            rondaActual = rondaActual + 1;
        }

        if (rondaActual >= totalRondas || indicePreguntaGlobal >= preguntas.length) {
            mostrarResumenFinal();
        } else {
            pintarTurnoActual();
        }
    });

    $(window).on("pagehide", function () {
        detenerCrono();
    });

    $(window).on("pageshow", function (evento) {
        if (evento.originalEvent && evento.originalEvent.persisted) {
            detenerCrono();
        }
    });

    inicializarJugadores();
    pintarScoreboard();

    var urlEsperada = construirUrlDesdeConfig();
    if (preguntasGuardadas.length > 0 && urlPreguntasGuardadas === urlEsperada) {
        prepararPreguntasDesdeLista(preguntasGuardadas);
    } else {
        sessionStorage.removeItem("siporhit_preguntas");
        sessionStorage.removeItem("siporhit_preguntas_url");
        cargarPreguntasConFetch();
    }
});
