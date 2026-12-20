// [GAME GUESSAHOLIC]

$(function () {
    var maxRondasPermitidas = 10;
    var duracionCrono = 20;
    var puntosPorAcierto = 10;
    var radioCirculo = 52;
    var perimetroCirculo = 2 * Math.PI * radioCirculo;

    var mapaCategoriasLobby = {
        "22": "mimic",
        "23": "draw",
        "17": "sound",
        "": "random",
        "mimic": "mimic",
        "draw": "draw",
        "sound": "sound",
        "random": "random"
    };

    var categoriasInterpretacion = ["mimic", "draw", "sound"];
    var semillasDatamuse = [
        "action",
        "animal",
        "food",
        "sport",
        "movie",
        "music",
        "job",
        "weather"
    ];
    var respaldoPalabras = [
        "brush teeth",
        "zombie walk",
        "rock star",
        "cooking pasta",
        "taking a selfie",
        "lion roar",
        "ice cream",
        "astronaut",
        "sneezing",
        "riding a bike",
        "pirate ship",
        "pizza delivery",
        "washing dishes",
        "cat nap",
        "siren",
        "golf swing"
    ];

    var iconosPodioPng = {
        primero: "media/podio/trofeonaranja.png",
        segundo: "media/podio/estrellanaranja.png",
        tercero: "media/podio/llamanaranja.png"
    };

    var jugadoresGuardados = JSON.parse(sessionStorage.getItem("siporhit_jugadores")) || [];
    var configGuess = JSON.parse(sessionStorage.getItem("siporhit_guess_config") || "null") || {};
    var configQuiz = JSON.parse(sessionStorage.getItem("siporhit_quiz_config") || "null") || {};
    var configLocal = JSON.parse(localStorage.getItem("guessaholicConfig") || "null") || {};
    var paramsUrl = new URLSearchParams(window.location.search);

    var rondasGuardadas = Number(
        paramsUrl.get("rounds") ||
        sessionStorage.getItem("guess_rondas_objetivo") ||
        sessionStorage.getItem("siporhit_rondas_objetivo") ||
        configGuess.rondas ||
        configGuess.rounds ||
        configQuiz.rondas ||
        configLocal.rondas ||
        sessionStorage.getItem("siporhit_rondas") ||
        10
    );

    var jugadores = [];
    var totalRondas = Math.min(Math.max(rondasGuardadas || 10, 1), maxRondasPermitidas);
    var rondaActual = 0;
    var turnoDentroDeRonda = 0;
    var categoriaSeleccionada = "random";
    var categoriaPorRonda = {};
    var ultimaCategoriaRandom = null;
    var categoriaActual = "mimic";
    var palabraActual = "";
    var palabrasUsadas = {};
    var turnoResuelto = false;
    var cargandoPalabra = false;
    var partidaFinalizada = false;
    var tiempoRestante = duracionCrono;
    var intervaloCrono = null;

    var $circuloCrono = $("#ga-crono-circulo");
    var $contadorRonda = $("#qz-ronda-contador");
    var $textoSegundos = $("#ga-segundos-texto, #qz-segundos-texto");
    var $turnoAvatar = $("#ga-turno-avatar");
    var $turnoNombre = $("#ga-turno-nombre");
    var $categoria = $("#ga-categoria");
    var $preguntaTexto = $("#ga-pregunta-texto");
    var $estadoJuego = $("#ga-estado-juego");
    var $accionesRonda = $("#ga-acciones-ronda");
    var $btnSiguiente = $("#ga-btn-siguiente");
    var $scoreLista = $("#ga-score-lista");

    $circuloCrono.attr("stroke-dasharray", perimetroCirculo);
    $circuloCrono.attr("stroke-dashoffset", 0);

    function normalizarCategoria(valor) {
        if (valor === null || valor === undefined) {
            return "random";
        }
        var clave = String(valor).toLowerCase().trim();
        return mapaCategoriasLobby[clave] || "random";
    }

    function leerCategoriaPrevia() {
        var candidatos = [
            paramsUrl.get("modo"),
            paramsUrl.get("category"),
            paramsUrl.get("categoria"),
            sessionStorage.getItem("guess_modo"),
            sessionStorage.getItem("guess_categoria"),
            sessionStorage.getItem("siporhit_guess_categoria"),
            configGuess.modo,
            configGuess.categoria,
            configGuess.category,
            configQuiz.categoria,
            configLocal.categoria,
            localStorage.getItem("guessaholicCategoria")
        ];

        for (var i = 0; i < candidatos.length; i++) {
            var val = candidatos[i];
            if (val !== null && val !== undefined && String(val).trim() !== "") {
                return normalizarCategoria(val);
            }
        }
        return "random";
    }

    function inicializarJugadores() {
        var limiteJugadores = 6;
        if (jugadoresGuardados.length > 0) {
            var total = Math.min(jugadoresGuardados.length, limiteJugadores);
            for (var i = 0; i < total; i++) {
                jugadores.push({
                    id: i,
                    nombre: jugadoresGuardados[i].nombre,
                    img: jugadoresGuardados[i].img,
                    puntos: Number(jugadoresGuardados[i].puntos || 0)
                });
            }
        } else {
            jugadores.push({
                id: 0,
                nombre: "Player 1",
                img: "media/img/guess.png",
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
            html +=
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
                resolverTurno(false, "Time is up! Take a sip (+0 points).");
                return;
            }
            actualizarBordeCrono();
        }, paso * 1000);
    }

    function esUltimoTurno() {
        return (
            rondaActual >= totalRondas - 1 &&
            turnoDentroDeRonda >= jugadores.length - 1
        );
    }

    function resolverCategoriaTurno() {
        // mimic, draw o sound se mantienen fijos en toda la partida
        if (categoriaSeleccionada !== "random") {
            categoriaActual = categoriaSeleccionada;
            return;
        }

        // random rota por ronda (sin repetir la ronda anterior)
        if (!categoriaPorRonda[rondaActual]) {
            var anterior = categoriaPorRonda[rondaActual - 1] || ultimaCategoriaRandom;
            var opciones = categoriasInterpretacion.filter(function (cat) {
                return cat !== anterior;
            });
            var pool = opciones.length > 0 ? opciones : categoriasInterpretacion;
            var elegida = pool[Math.floor(Math.random() * pool.length)];

            categoriaPorRonda[rondaActual] = elegida;
            ultimaCategoriaRandom = elegida;
        }

        categoriaActual = categoriaPorRonda[rondaActual];
    }

    function esPalabraFacil(texto) {
        if (!texto || /[^a-z\s'-]/i.test(texto)) {
            return false;
        }
        var partes = texto.trim().split(/\s+/);
        return partes.length <= 3 && texto.length >= 3 && texto.length <= 24;
    }

    function tomarRespaldoSinRepetir() {
        var disponibles = respaldoPalabras.filter(function (p) {
            return !palabrasUsadas[p];
        });
        var pool = disponibles.length > 0 ? disponibles : respaldoPalabras;
        var elegida = pool[Math.floor(Math.random() * pool.length)];
        palabrasUsadas[elegida] = true;
        return elegida;
    }

    function fetchPalabraDatamuse() {
        var semilla = semillasDatamuse[Math.floor(Math.random() * semillasDatamuse.length)];
        var param = Math.random() < 0.5 ? "ml" : "rel_trg";
        var url = "https://api.datamuse.com/words?" + param + "=" + encodeURIComponent(semilla) + "&max=40";

        return fetch(url, { cache: "no-store" })
            .then(function (res) {
                if (!res.ok) {
                    throw new Error("HTTP " + res.status);
                }
                return res.json();
            })
            .then(function (lista) {
                var candidatas = (lista || [])
                    .map(function (item) {
                        return String(item.word || "").toLowerCase().trim();
                    })
                    .filter(function (palabra) {
                        return esPalabraFacil(palabra) && !palabrasUsadas[palabra];
                    });

                if (candidatas.length === 0) {
                    return tomarRespaldoSinRepetir();
                }

                var elegida = candidatas[Math.floor(Math.random() * candidatas.length)];
                palabrasUsadas[elegida] = true;
                return elegida;
            })
            .catch(function () {
                return tomarRespaldoSinRepetir();
            });
    }

    function abrirModalFinJuego() {
        if (partidaFinalizada) {
            return;
        }
        partidaFinalizada = true;
        detenerCrono();
        sessionStorage.removeItem("guess_rondas_objetivo");

        $estadoJuego.text("");
        $categoria.text("GAME OVER");
        $preguntaTexto.text("Final scores");
        $accionesRonda.html(
            "<button type='button' class='ga-btn-estado ga-btn-estado--ok' id='ga-abrir-podio-manual'>VIEW PODIUM</button>"
        );
        $btnSiguiente.prop("disabled", true).text("FINISHED");

        if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
            window.DrinkableModales.abrirPodio(jugadores, {
                guardarMemoria: true,
                sumarAlHistorico: true
            });
        }
    }

    function resolverTurno(acerto, mensaje) {
        if (turnoResuelto || partidaFinalizada || cargandoPalabra) {
            return;
        }
        turnoResuelto = true;
        detenerCrono();

        var jugadorActivo = jugadores[turnoDentroDeRonda];
        if (acerto && jugadorActivo) {
            jugadorActivo.puntos += puntosPorAcierto;
        }

        var $btnOk = $accionesRonda.find("#ga-btn-acertada");
        var $btnSip = $accionesRonda.find("#ga-btn-beber");

        $accionesRonda.find(".ga-btn-estado")
            .prop("disabled", true)
            .removeClass("seleccionado no-seleccionado");

        if (acerto) {
            $btnOk.addClass("seleccionado");
            $btnSip.addClass("no-seleccionado");
        } else {
            $btnSip.addClass("seleccionado");
            $btnOk.addClass("no-seleccionado");
        }

        $estadoJuego.text(mensaje);
        pintarScoreboard();

        if (esUltimoTurno()) {
            setTimeout(abrirModalFinJuego, 700);
        } else {
            $btnSiguiente.prop("disabled", false);
        }
    }

    function pintarTurnoActual() {
        if (partidaFinalizada) {
            return;
        }
        if (rondaActual >= totalRondas) {
            abrirModalFinJuego();
            return;
        }

        cargandoPalabra = true;
        turnoResuelto = false;
        $btnSiguiente.prop("disabled", true);
        $estadoJuego.text("");

        var jugadorActivo = jugadores[turnoDentroDeRonda];
        resolverCategoriaTurno();

        $contadorRonda.text((rondaActual + 1) + "/" + totalRondas);
        $turnoAvatar.attr("src", jugadorActivo.img).attr("alt", jugadorActivo.nombre);
        $turnoNombre.text(jugadorActivo.nombre);
        $categoria.text(categoriaActual.toUpperCase()).attr("data-category", categoriaActual);
        $preguntaTexto.text("Loading word...");

        $accionesRonda.html(
            "<button type='button' id='ga-btn-acertada' class='ga-btn-estado ga-btn-estado--ok' disabled>RIGHT</button>" +
            "<button type='button' id='ga-btn-beber' class='ga-btn-estado ga-btn-estado--sip' disabled>WRONG</button>"
        );

        pintarScoreboard();

        fetchPalabraDatamuse().then(function (palabra) {
            if (partidaFinalizada) {
                return;
            }
            palabraActual = palabra;
            $preguntaTexto.text(palabraActual);
            $accionesRonda.find(".ga-btn-estado")
                .prop("disabled", false)
                .removeClass("seleccionado no-seleccionado");
            cargandoPalabra = false;
            iniciarCrono();
        });
    }

    $accionesRonda.on("click", "#ga-btn-acertada", function () {
        var jugadorActivo = jugadores[turnoDentroDeRonda];
        resolverTurno(true, "+" + puntosPorAcierto + " points for " + jugadorActivo.nombre + "!");
    });

    $accionesRonda.on("click", "#ga-btn-beber", function () {
        var jugadorActivo = jugadores[turnoDentroDeRonda];
        resolverTurno(false, jugadorActivo.nombre + " takes a sip!");
    });

    $accionesRonda.on("click", "#ga-abrir-podio-manual", function () {
        if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
            window.DrinkableModales.abrirPodio(jugadores, {
                guardarMemoria: false
            });
        }
    });

    $btnSiguiente.on("click", function () {
        if ($(this).prop("disabled") || partidaFinalizada || cargandoPalabra) {
            return;
        }

        turnoDentroDeRonda += 1;
        if (turnoDentroDeRonda >= jugadores.length) {
            turnoDentroDeRonda = 0;
            rondaActual += 1;
        }

        if (rondaActual >= totalRondas) {
            abrirModalFinJuego();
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

    categoriaPorRonda = {};
    ultimaCategoriaRandom = null;
    categoriaSeleccionada = leerCategoriaPrevia();
    inicializarJugadores();
    pintarScoreboard();
    pintarTurnoActual();
});