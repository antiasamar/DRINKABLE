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
        primero: "media/podio/trofeoverde.png",
        segundo: "media/podio/estrellaverde.png",
        tercero: "media/podio/llamaverde.png"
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

// [MODALES FIN DE JUEGO]

function abrirPodioFinJuego() {
        partidaTerminada = true;
        setTextoBotonPrincipal("NEW GAME");
        if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
            window.DrinkableModales.abrirPodio(jugadores, {
                guardarMemoria: true,
                sumarAlHistorico: true
            });
        } else {
            resetearPartidaSipOrHit();
        }
    }
    
(function (window, $) {
    "use strict";

    var CLAVE_ACUMULADOS = "siporhit_jugadores_acumulados";

    // Iconos propios del podio (distintos a los del marcador lateral)
    var ICONOS_PODIO_DEFECTO = {
        primero: "media/podio/trofeoverde.png",
        segundo: "media/podio/estrellaverde.png",
        tercero: "media/podio/llamaverde.png"
    };

    // Iconos de la lista Final ranking dentro de la modal
    var ICONOS_RANKING_DEFECTO = {
        primero: "media/podio/trofeoverde.png",
        segundo: "media/podio/estrellaverde.png",
        tercero: "media/podio/llamaverde.png"
    };

    function escaparHtml(texto) {
        return String(texto || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function ordenarJugadores(jugadores) {
        return (jugadores || []).slice().sort(function (a, b) {
            var pa = Number(a.puntos) || 0;
            var pb = Number(b.puntos) || 0;
            if (pb !== pa) {
                return pb - pa;
            }
            return (Number(a.id) || 0) - (Number(b.id) || 0);
        });
    }

    function leerAcumulados() {
        try {
            var raw = sessionStorage.getItem(CLAVE_ACUMULADOS);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function guardarAcumulados(ranking, sumarAlHistorico) {
        var actual = leerAcumulados();
        var mapa = {};
        var i, item, clave;

        for (i = 0; i < actual.length; i++) {
            item = actual[i];
            clave = String(item.nombre || "").toLowerCase();
            mapa[clave] = {
                nombre: item.nombre,
                img: item.img,
                puntos: Number(item.puntos) || 0
            };
        }

        for (i = 0; i < ranking.length; i++) {
            item = ranking[i];
            clave = String(item.nombre || "").toLowerCase();
            var pts = Number(item.puntos) || 0;
            if (sumarAlHistorico && mapa[clave]) {
                mapa[clave].puntos += pts;
                mapa[clave].img = item.img || mapa[clave].img;
            } else {
                mapa[clave] = {
                    nombre: item.nombre,
                    img: item.img,
                    puntos: pts
                };
            }
        }

        var salida = [];
        for (clave in mapa) {
            if (Object.prototype.hasOwnProperty.call(mapa, clave)) {
                salida.push(mapa[clave]);
            }
        }

        try {
            sessionStorage.setItem(CLAVE_ACUMULADOS, JSON.stringify(salida));
        } catch (e) {
            // Ignorar si sessionStorage no está disponible
        }
    }

    function iconoPorPosicion(pos, mapa, puntos) {
        if (!puntos || puntos <= 0) {
            return "";
        }
        if (pos === 0) {
            return mapa.primero;
        }
        if (pos === 1) {
            return mapa.segundo;
        }
        if (pos === 2) {
            return mapa.tercero;
        }
        return "";
    }

    function pintarContenido(ranking, iconosPodio, iconosRanking) {
        var $escenario = $("#qz-podio-escenario");
        var $lista = $("#qz-ranking-final-lista");

        // Orden visual del podio: 2º (izq), 1º (centro), 3º (der)
        var ordenVisual = [
            { idx: 1, clase: "qz-podio-columna--2", label: "2nd" },
            { idx: 0, clase: "qz-podio-columna--1", label: "1st" },
            { idx: 2, clase: "qz-podio-columna--3", label: "3rd" }
        ];

        var htmlPodio = "";
        for (var i = 0; i < ordenVisual.length; i++) {
            var slot = ordenVisual[i];
            var jugador = ranking[slot.idx];
            if (!jugador) {
                continue;
            }
            var pts = Number(jugador.puntos) || 0;
            var rutaIcono = iconoPorPosicion(slot.idx, iconosPodio, pts);
            var imgIcono = rutaIcono
                ? "<img src='" + escaparHtml(rutaIcono) + "' alt='" + slot.label + "'>"
                : "<span>" + slot.label + "</span>";

            htmlPodio +=
                "<div class='qz-podio-columna " + slot.clase + "'>" +
                    "<span class='qz-podio-nombre'>" +
                        "<img src='" + escaparHtml(jugador.img) + "' alt='" + escaparHtml(jugador.nombre) + "' class='qz-podio-avatar'>" +
                        "<span>" + escaparHtml(jugador.nombre) + "</span>" +
                    "</span>" +
                    "<div class='qz-podio-escalon'>" +
                        imgIcono +
                        "<span class='qz-podio-puntos'>" + pts + " pts</span>" +
                    "</div>" +
                "</div>";
        }
        $escenario.html(htmlPodio);

        var htmlRanking = "";
        for (var r = 0; r < ranking.length; r++) {
            var j = ranking[r];
            var ptsRank = Number(j.puntos) || 0;
            var rutaRank = iconoPorPosicion(r, iconosRanking, ptsRank);
            var medallaHtml = rutaRank
                ? "<img src='" + escaparHtml(rutaRank) + "' alt='Rank " + (r + 1) + "'>"
                : "<span>#" + (r + 1) + "</span>";

            htmlRanking +=
                "<li class='qz-ranking-final-item'>" +
                    "<div class='qz-ranking-final-izq'>" +
                        "<strong>" + (r + 1) + ".</strong>" +
                        "<img src='" + escaparHtml(j.img) + "' alt='" + escaparHtml(j.nombre) + "' class='qz-ranking-final-avatar'>" +
                        "<span>" + escaparHtml(j.nombre) + "</span>" +
                    "</div>" +
                    "<div class='qz-ranking-final-der'>" +
                        "<span>" + ptsRank + "</span>" +
                        medallaHtml +
                    "</div>" +
                "</li>";
        }
        $lista.html(htmlRanking);
    }

    function hayModalAbierta() {
        return $("#qz-modal-podio.is-open, #qz-modal-juegos.is-open").length > 0;
    }

    function sincronizarBloqueoScroll() {
        $("body").toggleClass("qz-modal-abierta", hayModalAbierta());
    }

    function abrirModal($el) {
        if (!$el || !$el.length) {
            return;
        }
        $el.addClass("is-open").attr("aria-hidden", "false");
        sincronizarBloqueoScroll();
    }

    function cerrarModal($el) {
        if (!$el || !$el.length) {
            return;
        }
        $el.removeClass("is-open").attr("aria-hidden", "true");
        sincronizarBloqueoScroll();
    }

    function enlazarEventos() {
        $("#qz-cerrar-podio").on("click", function () {
            cerrarModal($("#qz-modal-podio"));
        });

        $("#qz-btn-play-another").on("click", function () {
            abrirModal($("#qz-modal-juegos"));
            cerrarModal($("#qz-modal-podio"));
        });

        $("#qz-cerrar-juegos").on("click", function () {
            cerrarModal($("#qz-modal-juegos"));
        });

        $("#qz-modal-podio, #qz-modal-juegos").on("click", function (e) {
            if (e.target === this) {
                cerrarModal($(this));
            }
        });

        $("#qz-modal-juegos").on("click", ".qz-juego-card", function () {
            var destino = $(this).attr("data-juego");
            if (destino) {
                window.location.href = destino;
            }
        });
    }

    $(enlazarEventos);

    window.DrinkableModales = {
        abrirPodio: function (jugadores, opciones) {
            var opts = opciones || {};
            var ranking = ordenarJugadores(jugadores);
            var iconosPodio = $.extend({}, ICONOS_PODIO_DEFECTO, opts.iconosPodio || {});
            var iconosRanking = $.extend({}, ICONOS_RANKING_DEFECTO, opts.iconosRanking || {});

            if (opts.guardarMemoria !== false) {
                guardarAcumulados(ranking, Boolean(opts.sumarAlHistorico));
            }

            pintarContenido(ranking, iconosPodio, iconosRanking);
            abrirModal($("#qz-modal-podio"));
            cerrarModal($("#qz-modal-juegos"));
        },
        cerrarTodo: function () {
            cerrarModal($("#qz-modal-podio"));
            cerrarModal($("#qz-modal-juegos"));
        }
    };
})(window, jQuery);

