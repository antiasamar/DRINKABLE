// [GAME SPILL IT]

$(function () {
    var maxJugadoresPermitidos = 5;
    var maxRondasPermitidas = 20;
    var duracionCrono = 20;
    var puntosPorAcierto = 10;
    var concurrenciaFetch = 1;
    var cooldownApiMs = 120000;
    var apiBase = "https://api.truthordarebot.xyz/v1";
    var claveCachePreguntas = "spillit_cache_preguntas_v1";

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

    // [MODALES FIN DE JUEGO]
    var DrinkableModales = (function (window, $) {
        "use strict";

        var CLAVE_ACUMULADOS = "siporhit_jugadores_acumulados";
        var disparadorAnterior = null;

        var ICONOS_PODIO_DEFECTO = {
            primero: "media/podio/trofeorosa.png",
            segundo: "media/podio/estrellarosa.png",
            tercero: "media/podio/llamarosa.png"
        };

        function resolverPrefijo(prefijoForzado) {
            if (prefijoForzado === "si" || prefijoForzado === "qz") {
                return prefijoForzado;
            }
            return $("#si-modal-podio").length ? "si" : "qz";
        }

        function escaparHtml(texto) {
            return String(texto || "")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
        }

        function ordenarJugadores(lista) {
            return (lista || []).slice().sort(function (a, b) {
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
            if (pos === 0) return mapa.primero;
            if (pos === 1) return mapa.segundo;
            if (pos === 2) return mapa.tercero;
            return "";
        }

        function pintarContenido(prefijo, ranking, iconosPodio, iconosRanking) {
            var $escenario = $("#" + prefijo + "-podio-escenario");
            var $lista = $("#" + prefijo + "-ranking-final-lista");

            if (!$escenario.length && $("#qz-podio-escenario").length) {
                prefijo = "qz";
                $escenario = $("#qz-podio-escenario");
                $lista = $("#qz-ranking-final-lista");
            }

            var ordenVisual = [
                { idx: 1, clase: prefijo + "-podio-columna--2", label: "2nd" },
                { idx: 0, clase: prefijo + "-podio-columna--1", label: "1st" },
                { idx: 2, clase: prefijo + "-podio-columna--3", label: "3rd" }
            ];

            var htmlPodio = "";
            for (var i = 0; i < ordenVisual.length; i++) {
                var slot = ordenVisual[i];
                var jugador = ranking[slot.idx];
                if (!jugador) continue;
                var pts = Number(jugador.puntos) || 0;
                var rutaIcono = iconoPorPosicion(slot.idx, iconosPodio, pts);
                var imgIcono = rutaIcono
                    ? "<img src='" + escaparHtml(rutaIcono) + "' alt='" + slot.label + "'>"
                    : "<span>" + slot.label + "</span>";

                htmlPodio +=
                    "<div class='" + prefijo + "-podio-columna " + slot.clase + "'>" +
                        "<span class='" + prefijo + "-podio-nombre'>" +
                            "<img src='" + escaparHtml(jugador.img) + "' alt='" + escaparHtml(jugador.nombre) + "' class='" + prefijo + "-podio-avatar'>" +
                            "<span>" + escaparHtml(jugador.nombre) + "</span>" +
                        "</span>" +
                        "<div class='" + prefijo + "-podio-escalon'>" +
                            imgIcono +
                            "<span class='" + prefijo + "-podio-puntos'>" + pts + " pts</span>" +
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
                    "<li class='" + prefijo + "-ranking-final-item'>" +
                        "<div class='" + prefijo + "-ranking-final-izq'>" +
                            "<strong>" + (r + 1) + ".</strong>" +
                            "<img src='" + escaparHtml(j.img) + "' alt='" + escaparHtml(j.nombre) + "' class='" + prefijo + "-ranking-final-avatar'>" +
                            "<span>" + escaparHtml(j.nombre) + "</span>" +
                        "</div>" +
                        "<div class='" + prefijo + "-ranking-final-der'>" +
                            "<span>" + ptsRank + "</span>" +
                            medallaHtml +
                        "</div>" +
                    "</li>";
            }
            $lista.html(htmlRanking);
        }

        function hayModalAbierta() {
            return $("#si-modal-podio.is-open, #si-modal-juegos.is-open, #qz-modal-podio.is-open, #qz-modal-juegos.is-open").length > 0;
        }

        function sincronizarBloqueoScroll() {
            var abierta = hayModalAbierta();
            $("body").toggleClass("si-modal-abierta", abierta).toggleClass("qz-modal-abierta", abierta);
        }

        function enfocarPrimerControlModal($el) {
            var $objetivo = $el.find("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")
                .filter(":visible")
                .first();
            if ($objetivo.length) {
                $objetivo.trigger("focus");
            }
        }

        function liberarFocoDeModal($el) {
            var activo = document.activeElement;
            if (!activo || !$el || !$el.length) return;
            if (!$el[0].contains(activo)) return;

            if (typeof activo.blur === "function") {
                activo.blur();
            }

            if (disparadorAnterior && document.contains(disparadorAnterior) && !$el[0].contains(disparadorAnterior)) {
                if (typeof disparadorAnterior.focus === "function") {
                    disparadorAnterior.focus();
                    return;
                }
            }

            var $fallback = $("#si-btn-view-podium:visible, #si-btn-siguiente:visible, #qz-btn-siguiente:visible, #si-btn-truth:visible, #si-btn-dare:visible").first();
            if ($fallback.length) {
                $fallback.trigger("focus");
            }
        }

        function abrirModal($el) {
            if (!$el || !$el.length) return;
            if (!hayModalAbierta() && document.activeElement && !$el[0].contains(document.activeElement)) {
                disparadorAnterior = document.activeElement;
            }
            $el[0].inert = false;
            $el.removeAttr("inert").addClass("is-open").attr("aria-hidden", "false");
            sincronizarBloqueoScroll();
            enfocarPrimerControlModal($el);
        }

        function cerrarModal($el) {
            if (!$el || !$el.length) return;
            liberarFocoDeModal($el);
            $el.removeClass("is-open").attr("aria-hidden", "true").attr("inert", "");
            $el[0].inert = true;
            sincronizarBloqueoScroll();
        }

        function enlazarEventos() {
            $("#si-cerrar-podio, #qz-cerrar-podio").on("click", function () {
                cerrarModal($(this).closest("#si-modal-podio, #qz-modal-podio"));
            });

            $("#si-btn-play-another, #qz-btn-play-another").on("click", function () {
                var $podioActual = $(this).closest("#si-modal-podio, #qz-modal-podio");
                var esSi = $podioActual.attr("id") === "si-modal-podio";
                var $siguienteModal = esSi ? $("#si-modal-juegos") : $("#qz-modal-juegos");
                abrirModal($siguienteModal);
                cerrarModal($podioActual);
            });

            $("#si-cerrar-juegos, #qz-cerrar-juegos").on("click", function () {
                cerrarModal($(this).closest("#si-modal-juegos, #qz-modal-juegos"));
            });

            $("#si-modal-podio, #si-modal-juegos, #qz-modal-podio, #qz-modal-juegos").on("click", function (e) {
                if (e.target === this) {
                    cerrarModal($(this));
                }
            });

            $("#si-modal-juegos, #qz-modal-juegos").on("click", ".si-juego-card", function () {
                var destino = $(this).attr("data-juego");
                if (destino) {
                    window.location.href = destino;
                }
            });
        }

        $(enlazarEventos);

        var api = {
            abrirPodio: function (listaJugadores, opciones) {
                var opts = opciones || {};
                var prefijo = resolverPrefijo(opts.prefijo);
                var ranking = ordenarJugadores(listaJugadores);
                var iconosPodio = $.extend({}, ICONOS_PODIO_DEFECTO, opts.iconosPodio || {});
                var iconosRanking = $.extend({}, ICONOS_PODIO_DEFECTO, opts.iconosRanking || {});

                if (opts.guardarMemoria !== false) {
                    guardarAcumulados(ranking, Boolean(opts.sumarAlHistorico));
                }

                pintarContenido(prefijo, ranking, iconosPodio, iconosRanking);

                var $modalPodio = $("#" + prefijo + "-modal-podio");
                var $modalJuegos = $("#" + prefijo + "-modal-juegos");
                if (!$modalPodio.length) {
                    $modalPodio = $("#qz-modal-podio");
                    $modalJuegos = $("#qz-modal-juegos");
                }

                abrirModal($modalPodio);
                cerrarModal($modalJuegos);
            },
            cerrarTodo: function () {
                cerrarModal($("#si-modal-podio.is-open, #si-modal-juegos.is-open, #qz-modal-podio.is-open, #qz-modal-juegos.is-open"));
            }
        };

        window.DrinkableModales = api;
        return api;
    })(window, jQuery);

    var jugadoresGuardados = JSON.parse(sessionStorage.getItem("siporhit_jugadores")) || [];
    var rondasGuardadas = Number(
        sessionStorage.getItem("siporhit_rondas_objetivo") ||
        sessionStorage.getItem("siporhit_rondas") ||
        10
    );

    var jugadores = [];
    var totalRondas = Math.min(Math.max(rondasGuardadas || 10, 1), maxRondasPermitidas);
    var rondaActual = 0;
    var turnoDentroDeRonda = 0;
    var turnoGlobal = 1;
    var partidaTerminada = false;
    var partidaFinalizada = false;
    var animando = false;
    var respondidoEnTurno = false;
    var tiempoRestante = duracionCrono;
    var intervaloCrono = null;
    var timeoutGiro = null;
    var timeoutModalFin = null;

    var apiBloqueadaHasta = 0;
    var poolPreguntas = { truth: [], dare: [] };
    var vistasPreguntas = { truth: new Set(), dare: new Set() };
    var precargaEnCurso = false;

    function leerCachePreguntas() {
        try {
            var raw = sessionStorage.getItem(claveCachePreguntas);
            var parsed = raw ? JSON.parse(raw) : null;
            if (parsed && Array.isArray(parsed.truth) && Array.isArray(parsed.dare)) {
                return parsed;
            }
        } catch (e) {}
        return { truth: [], dare: [] };
    }

    function guardarCachePreguntas(cache) {
        try {
            sessionStorage.setItem(claveCachePreguntas, JSON.stringify(cache));
        } catch (e) {}
    }

    var cachePreguntas = leerCachePreguntas();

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

    var $btnVerPodio = $("#si-btn-view-podium");
    if ($btnVerPodio.length === 0 && $preguntaTarjeta.length > 0) {
        $btnVerPodio = $("<button type='button' id='si-btn-view-podium' class='si-btn-view-podium'>VIEW PODIUM</button>");
        var $respuestasFinal = $preguntaTarjeta.find(".si-pregunta-respuestas");
        if ($respuestasFinal.length > 0) {
            $respuestasFinal.before($btnVerPodio);
        } else {
            $preguntaTarjeta.append($btnVerPodio);
        }
    }
    $btnVerPodio.hide();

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

    function esUltimoTurno() {
        return turnoGlobal >= calcularTotalTurnos();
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
        var ranking = jugadores.map(function (jugador, indiceOriginal) {
            return {
                id: jugador.id,
                indiceOriginal: indiceOriginal,
                nombre: jugador.nombre,
                img: jugador.img,
                puntos: jugador.puntos
            };
        }).sort(function (a, b) {
            if (b.puntos !== a.puntos) {
                return b.puntos - a.puntos;
            }
            return a.indiceOriginal - b.indiceOriginal;
        });

        var html = "";
        for (var i = 0; i < ranking.length; i++) {
            var j = ranking[i];
            var claseActiva = (!partidaTerminada && j.indiceOriginal === turnoDentroDeRonda) ? " activo" : "";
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

    function ocultarPodio() {
        $podio.removeClass("visible").empty();
    }

    function abrirModalPodioFinal(guardarMemoria) {
        if (window.DrinkableModales && typeof window.DrinkableModales.abrirPodio === "function") {
            window.DrinkableModales.abrirPodio(jugadores, {
                prefijo: "si",
                guardarMemoria: guardarMemoria !== false,
                sumarAlHistorico: guardarMemoria !== false,
                iconosPodio: iconosPodioPng,
                iconosRanking: iconosPodioPng
            });
        }
    }

    function cerrarModalPodioFinal() {
        if (window.DrinkableModales && typeof window.DrinkableModales.cerrarTodo === "function") {
            window.DrinkableModales.cerrarTodo();
        }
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

    function obtenerFallbackUnico(endpoint) {
        var base = fallbackPreguntas[endpoint] || [];
        var extra = cachePreguntas[endpoint] || [];
        var combinada = base.concat(extra);
        var noVistas = combinada.filter(function (q) {
            return !vistasPreguntas[endpoint].has(q);
        });
        var fuente = noVistas.length > 0 ? noVistas : combinada;
        if (!fuente.length) return "Take a risk!";
        var elegida = fuente[Math.floor(Math.random() * fuente.length)];
        vistasPreguntas[endpoint].add(elegida);
        return elegida;
    }

    async function fetchUnaPregunta(endpoint) {
        if (Date.now() < apiBloqueadaHasta) {
            return obtenerFallbackUnico(endpoint);
        }

        var controller = new AbortController();
        var timeoutId = setTimeout(function () { controller.abort(); }, 4500);
        try {
            var respuesta = await fetch(apiBase + "/" + endpoint + "?rating=pg13", {
                signal: controller.signal
            });

            if (respuesta.status === 429) {
                apiBloqueadaHasta = Date.now() + cooldownApiMs;
                return obtenerFallbackUnico(endpoint);
            }

            if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
            var datos = await respuesta.json();
            if (datos && typeof datos.question === "string" && datos.question.trim()) {
                var pregunta = datos.question.trim();
                if (cachePreguntas[endpoint].indexOf(pregunta) === -1) {
                    cachePreguntas[endpoint].push(pregunta);
                    guardarCachePreguntas(cachePreguntas);
                }
                return pregunta;
            }
            throw new Error("Sin campo question");
        } catch (err) {
            apiBloqueadaHasta = Date.now() + cooldownApiMs;
            return obtenerFallbackUnico(endpoint);
        } finally {
            clearTimeout(timeoutId);
        }
    }

    function calcularLlamadasPendientes() {
        if (Date.now() < apiBloqueadaHasta) {
            return { truth: 0, dare: 0 };
        }
        var turnosRestantes = Math.max(0, calcularTotalTurnos() - turnoGlobal + 1);
        var objetivoPorTipo = Math.min(Math.max(Math.ceil(turnosRestantes / 4), 1), 4);
        return {
            truth: Math.max(0, objetivoPorTipo - poolPreguntas.truth.length),
            dare: Math.max(0, objetivoPorTipo - poolPreguntas.dare.length)
        };
    }

    async function precargarPreguntasCalculadas() {
        if (precargaEnCurso || Date.now() < apiBloqueadaHasta) return;
        precargaEnCurso = true;

        try {
            var pendientes = calcularLlamadasPendientes();
            var cola = [];
            for (var t = 0; t < pendientes.truth; t++) cola.push("truth");
            for (var d = 0; d < pendientes.dare; d++) cola.push("dare");

            for (var i = 0; i < cola.length; i += concurrenciaFetch) {
                if (Date.now() < apiBloqueadaHasta) break;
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
        if (Date.now() < apiBloqueadaHasta) {
            return obtenerFallbackUnico(endpoint);
        }
        var nueva = await fetchUnaPregunta(endpoint);
        precargarPreguntasCalculadas();
        return nueva;
    }

    function pintarTurnoActual() {
        if (partidaFinalizada) return;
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
        clearTimeout(timeoutModalFin);
        timeoutModalFin = null;
        animando = false;
        respondidoEnTurno = false;
        ocultarPodio();

        $preguntaContenedor.removeClass("activo");
        $preguntaTarjeta.removeClass("is-game-over");
        $eleccion.css({ opacity: "1", "pointer-events": "auto" });
        $btnTruth.removeClass("elegida-expandiendo no-elegida");
        $btnDare.removeClass("elegida-expandiendo no-elegida");
        $btnVerPodio.hide().prop("disabled", true);
        $btnRight.show().prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnWrong.show().prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnSiguiente.prop("disabled", true).removeClass("visible is-finished");
        setTextoSiguiente("NEXT QUESTION");
        prepararCronoReposo();
    }

    function manejarEleccion(tipo, $elegido, $otro) {
        if (partidaTerminada || partidaFinalizada || animando) return;
        animando = true;
        detenerCrono();
        clearTimeout(timeoutGiro);
        ocultarPodio();

        var turnoMarcador = turnoGlobal;
        respondidoEnTurno = false;
        $btnVerPodio.hide();
        $btnRight.prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnWrong.prop("disabled", false).removeClass("seleccionado no-seleccionado");
        $btnSiguiente.prop("disabled", true).removeClass("visible is-finished");

        $preguntaEtiqueta.text(tipo);
        $preguntaTexto.text("Loading...");

        $otro.addClass("no-elegida");
        $elegido.addClass("elegida-expandiendo");

        var preguntaPromise = obtenerPregunta(tipo);

        timeoutGiro = setTimeout(async function () {
            timeoutGiro = null;
            if (partidaTerminada || partidaFinalizada || turnoMarcador !== turnoGlobal) {
                animando = false;
                return;
            }
            $eleccion.css({ opacity: "0", "pointer-events": "none" });
            $preguntaContenedor.addClass("activo");

            var pregunta = await preguntaPromise;
            if (partidaTerminada || partidaFinalizada || turnoMarcador !== turnoGlobal) {
                animando = false;
                return;
            }
            $preguntaTexto.text(pregunta);
            iniciarCrono();
            animando = false;
        }, 400);
    }

    function manejarRespuesta(esCorrecto) {
        if (partidaTerminada || partidaFinalizada || respondidoEnTurno) return;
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

        var ultimo = esUltimoTurno();
        setTextoSiguiente(ultimo ? "FINISH GAME" : "NEXT QUESTION");
        $btnSiguiente.prop("disabled", false).addClass("visible");

        if (ultimo) {
            clearTimeout(timeoutModalFin);
            timeoutModalFin = setTimeout(function () {
                timeoutModalFin = null;
                mostrarResumenFinal();
            }, 700);
        }
    }

    function mostrarResumenFinal() {
        clearTimeout(timeoutGiro);
        timeoutGiro = null;
        clearTimeout(timeoutModalFin);
        timeoutModalFin = null;
        animando = false;
        partidaTerminada = true;
        detenerCrono();
        pintarScoreboard();

        $eleccion.css({ opacity: "0", "pointer-events": "none" });
        $preguntaContenedor.addClass("activo");
        $preguntaTarjeta.addClass("is-game-over");
        $preguntaEtiqueta.text("GAME OVER");
        $preguntaTexto.text("Final scores");

        $btnRight.hide();
        $btnWrong.hide();
        $btnVerPodio.show().prop("disabled", false);

        setTextoSiguiente("FINISHED");
        $btnSiguiente.prop("disabled", true).addClass("visible is-finished");

        if (!partidaFinalizada) {
            partidaFinalizada = true;
            abrirModalPodioFinal(true);
        } else {
            abrirModalPodioFinal(false);
        }
    }

    $btnVerPodio.on("click", function () {
        abrirModalPodioFinal(false);
    });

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
        if ($btnSiguiente.prop("disabled") || animando || partidaTerminada) return;
        $btnSiguiente.prop("disabled", true);

        if (esUltimoTurno()) {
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

    $(window).on("pagehide", function () {
        detenerCrono();
        clearTimeout(timeoutGiro);
        clearTimeout(timeoutModalFin);
    });

    $(window).on("pageshow", function (evento) {
        if (evento.originalEvent && evento.originalEvent.persisted) {
            detenerCrono();
        }
    });

    inicializarJugadores();
    resetearTablero();
    pintarTurnoActual();
    precargarPreguntasCalculadas();
});

