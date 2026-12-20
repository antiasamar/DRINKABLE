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
        primero: "media/podio/trofeonaranja.png",
        segundo: "media/podio/estrellanaranja.png",
        tercero: "media/podio/llamanaranja.png"
    };

    // Iconos de la lista Final ranking dentro de la modal
    var ICONOS_RANKING_DEFECTO = {
        primero: "media/podio/trofeonaranja.png",
        segundo: "media/podio/estrellanaranja.png",
        tercero: "media/podio/llamanaranja.png"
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

