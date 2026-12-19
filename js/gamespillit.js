// [GAME SPILL IT]

$(function () {
    var maxJugadoresPermitidos = 5;
    var maxRondasPermitidas = 20;
    var duracionCrono = 20;
    var puntosPorAcierto = 10;
    var concurrenciaFetch = 3;
    var apiBase = "https://api.truthordarebot.xyz/v1";

    var iconosPodioPng = {
        primero: "media/podio/trofeorosa.png",
        segundo: "media/podio/estrellarosa.png",
        tercero: "media/podio/llamarosa.png"
    };

    var fallbackPreguntas = {
        truth: [
            "What is the oddest form of entertainment you enjoy?",
            "What is the most embarrassing thing you have done in public?",
            "Who in this group would survive a zombie apocalypse first and why?",
            "What is a secret you have kept from your closest friends?",
            "What is the worst advice you have ever followed?"
        ],
        dare: [
            "Do your best dramatic whisper reading the last text you sent.",
            "Hold a serious face while someone tries to make you laugh for 15 seconds.",
            "Speak in an accent for the next two rounds.",
            "Let the person on your right choose your profile bio for 1 minute.",
            "Act out your favorite movie scene in 10 seconds."
        ]
    };

    var jugadoresGuardados = JSON.parse(sessionStorage.getItem("siporhit_jugadores")) || [];
    var rondasGuardadas = Number(sessionStorage.getItem("siporhit_rondas") || 10);

    var jugadores = [];
    var totalRondas = Math.min(Math.max(rondasGuardadas || 10, 1), maxRondasPermitidas);
    var rondaActual = 0;
    var turnoDentroDeRonda = 0;
    var turnoGlobal = 1;
    var partidaTerminada = false;
    var animando = false;
    var respondidoEnTurno = false;
    var tiempoRestante = duracionCrono;
    var intervaloCrono = null;
    var timeoutGiro = null;

    var poolPreguntas = { truth: [], dare: [] };
    var vistasPreguntas = { truth: new Set(), dare: new Set() };
    var precargaEnCurso = false;

    var $infoPartida = $("#si-info-partida");
    var $circuloCrono = $("#si-crono-circulo");
    var radioCirculo = 52;
    var perimetroCirculo = 2 * Math.PI * radioCirculo;
    var $contadorRonda = $("#si-ronda-contador");
    var $textoSegundos = $("#si-segundos-texto");
    var $turnoAvatar = $("#si-turno-avatar");
    var $turnoNombre = $("#si-turno-nombre");
    var $eleccion = $("#si-eleccion");
    var $btnTruth = $("#si-btn-truth");
    var $btnDare = $("#si-btn-dare");
    var $preguntaContenedor = $("#si-pregunta-contenedor");
    var $preguntaTarjeta = $("#si-pregunta-tarjeta");
    var $preguntaEtiqueta = $("#si-pregunta-etiqueta");
    var $preguntaTexto = $("#si-pregunta-texto");
    var $btnRight = $("#si-btn-right");
    var $btnWrong = $("#si-btn-wrong");
    var $btnSiguiente = $("#si-btn-siguiente");
    var $scoreLista = $("#si-score-lista");

    var $podio = $("#si-podio");
    if ($podio.length === 0 && $preguntaTarjeta.length > 0) {
        $podio = $("<div id='si-podio' class='si-podio'></div>");
        var $respuestas = $preguntaTarjeta.find(".si-pregunta-respuestas");
        if ($respuestas.length > 0) {
            $podio.insertBefore($respuestas);
        } else {
            $preguntaTarjeta.append($podio);
        }
    }

    $circuloCrono.attr("stroke-dasharray", perimetroCirculo);
    $circuloCrono.attr("stroke-dashoffset", 0);

    function inicializarJugadores() {
        if (jugadoresGuardados.length > 0) {
            var limite = Math.min(jugadoresGuardados.length, maxJugadoresPermitidos);
            for (var i = 0; i < limite; i++) {
                jugadores.push({
                    id: i,
                    nombre: jugadoresGuardados[i].nombre || jugadoresGuardados[i].name || ("Player " + (i + 1)),
                    img: jugadoresGuardados[i].img || jugadoresGuardados[i].avatar || "media/img/personajes/azulin.png",
                    puntos: 0
                });
            }
        } else {
            jugadores.push(
                { id: 0, nombre: "Player 1", img: "media/img/personajes/azulin.png", puntos: 0 },
                { id: 1, nombre: "Player 2", img: "media/img/personajes/rosin.png", puntos: 0 }
            );
        }
    }

    function calcularTotalTurnos() {
        return jugadores.length * totalRondas;
    }

    function obtenerIconoPodio(posicion, puntos) {
        var rutaPng = "";

        if (!puntos || puntos <= 0) {
            return "<span class='si-score-medalla' aria-hidden='true'></span>";
        }

        if (posicion === 0) {
            rutaPng = iconosPodioPng.primero;
        } else if (posicion === 1) {
            rutaPng = iconosPodioPng.segundo;
        } else if (posicion === 2) {
            rutaPng = iconosPodioPng.tercero;
        }

        if (!rutaPng) {
            return "<span class='si-score-medalla' aria-hidden='true'></span>";
        }

        return "<span class='si-score-medalla'>" +
            "<img src='" + rutaPng + "' alt='Puesto " + (posicion + 1) + "' class='si-score-medalla-img'>" +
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
            var claseActiva = (!partidaTerminada && j.id === turnoDentroDeRonda) ? " activo" : "";
            html = html +
                "<li class='si-score-item" + claseActiva + "'>" +
                    "<div class='si-score-jugador'>" +
                        "<img src='" + j.img + "' alt='" + j.nombre + "' class='si-score-avatar'>" +
                        "<span>" + j.nombre + "</span>" +
                    "</div>" +
                    "<div class='si-score-derecha'>" +
                        "<span class='si-score-puntos'>" + j.puntos + "</span>" +
                        obtenerIconoPodio(i, j.puntos) +
                    "</div>" +
                "</li>";
        }
        $scoreLista.html(html);
    }

    function pintarPodioFinal() {
        if ($podio.length === 0) return;

        var top3 = jugadores.slice().sort(function (a, b) {
            if (b.puntos !== a.puntos) return b.puntos - a.puntos;
            return a.id - b.id;
        }).slice(0, 3);

        var claves = ["primero", "segundo", "tercero"];
        var puestos = top3.map(function (jugador, idx) {
            return {
                jugador: jugador,
                puesto: idx + 1,
                icono: iconosPodioPng[claves[idx]]
            };
        });

        var ordenVisual = (puestos.length === 3) ? [puestos[1], puestos[0], puestos[2]] : puestos;
        var html = "";

        for (var i = 0; i < ordenVisual.length; i++) {
            var item = ordenVisual[i];
            html = html +
                "<div class='si-podio-item si-podio-item--" + item.puesto + "'>" +
                    "<img src='" + item.icono + "' alt='Puesto " + item.puesto + "' class='si-podio-icono'>" +
                    "<img src='" + item.jugador.img + "' alt='" + item.jugador.nombre + "' class='si-podio-avatar'>" +
                    "<span class='si-podio-nombre'>" + item.jugador.nombre + "</span>" +
                    "<span class='si-podio-puntos'>" + item.jugador.puntos + " pts</span>" +
                "</div>";
        }

        $podio.html(html).addClass("visible");
    }

    function ocultarPodio() {
        $podio.removeClass("visible").empty();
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

    function prepararCronoReposo() {
        detenerCrono();
        tiempoRestante = duracionCrono;
        actualizarBordeCrono();
    }

    function iniciarCrono() {
        detenerCrono();
        tiempoRestante = duracionCrono;
        actualizarBordeCrono();

        var paso = 0.25;
        intervaloCrono = setInterval(function () {
            tiempoRestante = tiempoRestante - paso;
            if (tiempoRestante <= 0) {
                tiempoRestante = 0;
                actualizarBordeCrono();
                detenerCrono();
                return;
            }
            actualizarBordeCrono();
        }, paso * 1000);
    }

    function setTextoSiguiente(texto) {
        var $span = $btnSiguiente.find("span");
        if ($span.length > 0) {
            $span.text(texto);
        } else {
            var $img = $btnSiguiente.find("img").detach();
            $btnSiguiente.text(texto + " ");
            if ($img.length > 0) $btnSiguiente.append($img);
        }
    }

    async function fetchUnaPregunta(endpoint) {
        var controller = new AbortController();
        var timeoutId = setTimeout(function () { controller.abort(); }, 4500);
        try {
            var respuesta = await fetch(apiBase + "/" + endpoint + "?rating=pg13", {
                signal: controller.signal
            });
            if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
            var datos = await respuesta.json();
            if (datos && typeof datos.question === "string" && datos.question.trim()) {
                return datos.question.trim();
            }
            throw new Error("Sin campo question");
        } catch (err) {
            var lista = fallbackPreguntas[endpoint];
            return lista[Math.floor(Math.random() * lista.length)];
        } finally {
            clearTimeout(timeoutId);
        }
    }

    function calcularLlamadasPendientes() {
        var turnosRestantes = Math.max(0, calcularTotalTurnos() - turnoGlobal + 1);
        var objetivoPorTipo = Math.min(Math.max(Math.ceil(turnosRestantes / 2), 2), 25);
        return {
            truth: Math.max(0, objetivoPorTipo - poolPreguntas.truth.length),
            dare: Math.max(0, objetivoPorTipo - poolPreguntas.dare.length)
        };
    }

    async function precargarPreguntasCalculadas() {
        if (precargaEnCurso) return;
        precargaEnCurso = true;

        try {
            var pendientes = calcularLlamadasPendientes();
            var cola = [];
            for (var t = 0; t < pendientes.truth; t++) cola.push("truth");
            for (var d = 0; d < pendientes.dare; d++) cola.push("dare");

            for (var i = 0; i < cola.length; i += concurrenciaFetch) {
                var lote = cola.slice(i, i + concurrenciaFetch);
                var resultados = await Promise.all(
                    lote.map(async function (endpoint) {
                        return { endpoint: endpoint, pregunta: await fetchUnaPregunta(endpoint) };
                    })
                );

                for (var r = 0; r < resultados.length; r++) {
                    var res = resultados[r];
                    if (!vistasPreguntas[res.endpoint].has(res.pregunta)) {
                        vistasPreguntas[res.endpoint].add(res.pregunta);
                        poolPreguntas[res.endpoint].push(res.pregunta);
                    }
                }
            }
        } finally {
            precargaEnCurso = false;
        }
    }

    async function obtenerPregunta(tipo) {
        var endpoint = (tipo === "DARE") ? "dare" : "truth";
        if (poolPreguntas[endpoint].length > 0) {
            var pregunta = poolPreguntas[endpoint].shift();
            precargarPreguntasCalculadas();
            return pregunta;
        }
        var nueva = await fetchUnaPregunta(endpoint);
        precargarPreguntasCalculadas();
        return nueva;
    }

    function pintarTurnoActual() {
        var jugadorActivo = jugadores[turnoDentroDeRonda];
        if ($infoPartida.length > 0) {
            $infoPartida.text("UP TO " + maxJugadoresPermitidos + " PARTICIPANTS");
        }
        $contadorRonda.text((rondaActual + 1) + "/" + totalRondas);
        $turnoAvatar.attr("src", jugadorActivo.img).attr("alt", jugadorActivo.nombre);
        $turnoNombre.text(jugadorActivo.nombre);
        pintarScoreboard();
    }

    function resetearTablero() {
        clearTimeout(timeoutGiro);
        timeoutGiro = null;
        animando = false;
        respondidoEnTurno = false;
        ocultarPodio();

        $preguntaContenedor.removeClass("activo");
        $eleccion.css({ opacity: "1", "pointer-events": "auto" });
        $btnTruth.removeClass("elegida-expandiendo no-elegida");
        $btnDare.removeClass("elegida-expandiendo no-elegida");
        $btnRight.show().prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnWrong.show().prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnSiguiente.prop("disabled", true).removeClass("visible");
        setTextoSiguiente("NEXT QUESTION");
        prepararCronoReposo();
    }

    function manejarEleccion(tipo, $elegido, $otro) {
        if (partidaTerminada || animando) return;
        animando = true;
        detenerCrono();
        clearTimeout(timeoutGiro);
        ocultarPodio();

        var turnoMarcador = turnoGlobal;
        respondidoEnTurno = false;
        $btnRight.prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnWrong.prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnSiguiente.prop("disabled", true).removeClass("visible");

        $preguntaEtiqueta.text(tipo);
        $preguntaTexto.text("Loading...");

        $otro.addClass("no-elegida");
        $elegido.addClass("elegida-expandiendo");

        var preguntaPromise = obtenerPregunta(tipo);

        timeoutGiro = setTimeout(async function () {
            timeoutGiro = null;
            if (partidaTerminada || turnoMarcador !== turnoGlobal) {
                animando = false;
                return;
            }
            $eleccion.css({ opacity: "0", "pointer-events": "none" });
            $preguntaContenedor.addClass("activo");

            var pregunta = await preguntaPromise;
            if (partidaTerminada || turnoMarcador !== turnoGlobal) {
                animando = false;
                return;
            }
            $preguntaTexto.text(pregunta);
            iniciarCrono();
            animando = false;
        }, 400);
    }

    function manejarRespuesta(esCorrecto) {
        if (partidaTerminada || respondidoEnTurno) return;
        respondidoEnTurno = true;
        detenerCrono();

        $btnRight.prop("disabled", true);
        $btnWrong.prop("disabled", true);

        if (esCorrecto) {
            $btnRight.addClass("seleccionado");
            $btnWrong.addClass("no-seleccionado");
            jugadores[turnoDentroDeRonda].puntos += puntosPorAcierto;
            pintarScoreboard();
        } else {
            $btnWrong.addClass("seleccionado");
            $btnRight.addClass("no-seleccionado");
        }

        var esUltimo = turnoGlobal >= calcularTotalTurnos();
        setTextoSiguiente(esUltimo ? "FINISH GAME" : "NEXT QUESTION");
        $btnSiguiente.prop("disabled", false).addClass("visible");
    }

    function mostrarResumenFinal() {
        clearTimeout(timeoutGiro);
        timeoutGiro = null;
        animando = false;
        partidaTerminada = true;
        detenerCrono();
        pintarScoreboard();

        var ganador = jugadores.slice().sort(function (a, b) {
            return b.puntos - a.puntos;
        })[0];

        $eleccion.css({ opacity: "0", "pointer-events": "none" });
        $preguntaContenedor.addClass("activo");
        $preguntaEtiqueta.text("GAME OVER");
        $preguntaTexto.text(ganador ? ("Winner: " + ganador.nombre + " (" + ganador.puntos + " pts)") : "Final scores");
        pintarPodioFinal();

        $btnRight.hide();
        $btnWrong.hide();
        setTextoSiguiente("PLAY AGAIN");
        $btnSiguiente.prop("disabled", false).addClass("visible");
    }

    $btnTruth.on("click", function () {
        manejarEleccion("TRUTH", $btnTruth, $btnDare);
    });

    $btnDare.on("click", function () {
        manejarEleccion("DARE", $btnDare, $btnTruth);
    });

    $btnRight.on("click", function () {
        manejarRespuesta(true);
    });

    $btnWrong.on("click", function () {
        manejarRespuesta(false);
    });

    $btnSiguiente.on("click", function () {
        if ($btnSiguiente.prop("disabled") || animando) return;
        $btnSiguiente.prop("disabled", true);

        if (partidaTerminada) {
            for (var i = 0; i < jugadores.length; i++) {
                jugadores[i].puntos = 0;
            }
            rondaActual = 0;
            turnoDentroDeRonda = 0;
            turnoGlobal = 1;
            partidaTerminada = false;
            poolPreguntas.truth = [];
            poolPreguntas.dare = [];
            vistasPreguntas.truth.clear();
            vistasPreguntas.dare.clear();
            resetearTablero();
            pintarTurnoActual();
            precargarPreguntasCalculadas();
            return;
        }

        if (turnoGlobal >= calcularTotalTurnos()) {
            mostrarResumenFinal();
            return;
        }

        turnoGlobal += 1;
        turnoDentroDeRonda += 1;
        if (turnoDentroDeRonda >= jugadores.length) {
            turnoDentroDeRonda = 0;
            rondaActual += 1;
        }

        resetearTablero();
        pintarTurnoActual();
    });

    inicializarJugadores();
    resetearTablero();
    pintarTurnoActual();
    precargarPreguntasCalculadas();
});