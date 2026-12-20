// [GAME SIP OR HIT]
$(function () {
    var duracionCorte = 4;
    var puntosPorAcierto = 1;
    var maxRondasPorDefecto = 10;
    var rondasPermitidas = [5, 10, 15, 20];

    var iconosPodioPng = {
        primero: "media/podio/trofeo_azul.png",
        segundo: "media/podio/estrella_azul.png",
        tercero: "media/podio/fueguito_azul.png"
    };

    var categorias = [
        { nombre: "Old School Reggaeton", artistas: ["Daddy Yankee", "Don Omar", "Wisin & Yandel", "Tego Calderon"] },
        { nombre: "Spanish Urban", artistas: ["Mushkaa", "Lorna", "Bad Gyal", "Quevedo"] },
        { nombre: "Spanish Pop", artistas: ["Estopa", "El Canto del Loco", "Melendi", "La Oreja de Van Gogh"] },
        { nombre: "International Pop", artistas: ["Dua Lipa", "Bruno Mars", "Rihanna", "The Weeknd"] },
        { nombre: "Classic Rock", artistas: ["Queen", "AC/DC", "Guns N' Roses", "Nirvana"] },
        { nombre: "Disney & Movies", artistas: ["El Rey Leon", "Frozen", "Toy Story", "Shrek"] },
        { nombre: "Party & Summer", artistas: ["Chayanne", "David Bisbal", "Shakira", "Pitbull"] },
        { nombre: "Urban Hits", artistas: ["Quevedo", "Rosalia", "Bad Bunny", "C. Tangana"] },
        { nombre: "80s / 90s Throwbacks", artistas: ["Michael Jackson", "ABBA", "Madonna", "Backstreet Boys"] },
        { nombre: "Electronic / Dance", artistas: ["Daft Punk", "Avicii", "Calvin Harris", "David Guetta"] },
        { nombre: "Final Round · Top Hits", artistas: ["Coldplay", "Imagine Dragons", "Karol G", "Adele"] }
    ];

    var reglasRonda = [
        { texto: "Whoever wins the round gets 1 point and hands out 2 sips.", puntos: 1 },
        { texto: "Double trouble: winner gets 2 points and hands out 3 sips.", puntos: 2 },
        { texto: "Fast ear: winner gets 1 point and everyone else takes 1 sip.", puntos: 1 },
        { texto: "High stakes: winner gets 2 points, last place takes 2 sips.", puntos: 2 },
        { texto: "Crowd favorite: winner gets 1 point and picks 2 people to sip.", puntos: 1 },
        { texto: "Bonus round: winner gets 2 points and skips the next sip.", puntos: 2 }
    ];

    function leerRondasConfiguradas() {
        var configSession = JSON.parse(sessionStorage.getItem("siporhit_soh_config")) || {};
        var configLocal = JSON.parse(localStorage.getItem("siporhit_soh_config")) || {};

        var candidatos = [
            new URLSearchParams(window.location.search).get("rounds"),
            sessionStorage.getItem("siporhit_soh_rondas"),
            sessionStorage.getItem("siporhit_rondas"),
            configSession.rondas,
            configSession.numRondas,
            localStorage.getItem("siporhit_soh_rondas"),
            configLocal.rondas
        ];

        for (var i = 0; i < candidatos.length; i++) {
            var valor = Number(candidatos[i]);
            if (rondasPermitidas.indexOf(valor) !== -1) {
                return valor;
            }
            if (valor >= 1 && valor <= 20) {
                return valor;
            }
        }
        return maxRondasPorDefecto;
    }

    var jugadoresGuardados = JSON.parse(sessionStorage.getItem("siporhit_jugadores")) || [];
    var configGuardada = JSON.parse(sessionStorage.getItem("siporhit_soh_config")) || {};

    var jugadores = [];
    var totalRondas = leerRondasConfiguradas();
    var rondaActual = 0;
    var cancionActual = null;
    var usadas = new Set();
    var ganadorRondaId = null;
    var puntosGanadorRonda = 0;
    var puntosRondaActual = puntosPorAcierto;
    var reglaRondaActual = null;
    var estaRevelada = false;
    var cargandoCancion = false;
    var partidaIniciada = false;
    var partidaTerminada = false;
    var pendienteSiguienteRonda = false;
    var tokenReproduccion = 0;

    var audio = new Audio();
    audio.preload = "auto";
    var temporizadorCorte = null;
    var timersCuenta = [];
    var timerAvanceWinner = null;

    var $circuloCrono = $("#qz-crono-circulo");
    var radioCirculo = 52;
    var perimetroCirculo = 2 * Math.PI * radioCirculo;
    var $contadorRonda = $("#qz-ronda-contador");
    var $textoSegundos = $("#qz-segundos-texto");
    var $reglaRonda = $("#soh-regla-ronda");
    var $categoria = $("#soh-categoria");
    var $cabeceraRonda = $("#soh-cabecera-ronda");
    var $vistaEscucha = $("#soh-vista-escucha");
    var $iconoEstado = $("#soh-icono-estado");
    var $estadoJuego = $("#soh-estado-juego");
    var $revelado = $("#soh-revelado");
    var $portada = $("#soh-portada");
    var $tituloCancion = $("#soh-titulo-cancion");
    var $artistaCancion = $("#soh-artista-cancion");
    var $btnRepeat = $("#soh-btn-repeat");
    var $btnReveal = $("#soh-btn-reveal");
    var $btnNext = $("#soh-btn-next");
    var $btnNextTexto = $btnNext.find("span");
    var $scoreLista = $("#qz-score-lista");

    var $modalWinner = $("#soh-winner-modal");
    var $winnerGrid = $("#soh-winner-grid");
    var $btnWinnerSkip = $("#soh-winner-skip");

    $circuloCrono.attr("stroke-dasharray", perimetroCirculo);
    $circuloCrono.attr("stroke-dashoffset", perimetroCirculo);

    function setTextoBotonPrincipal(texto) {
        $btnNextTexto.text(texto);
        $btnNext.toggleClass("is-start", texto === "START");
    }

    function setIconoAudio(estado) {
        if (!$iconoEstado.length) return;
        var nombreIcono = (estado === "parado") ? "pause" : "music";
        $iconoEstado.html('<i data-feather="' + nombreIcono + '"></i>');
        if (window.feather && typeof window.feather.replace === "function") {
            window.feather.replace();
        }
    }

    function elegirAzar(lista) {
        return lista[Math.floor(Math.random() * lista.length)];
    }

    function asignarReglaRonda() {
        var candidatas = reglasRonda;
        if (reglaRondaActual && reglasRonda.length > 1) {
            candidatas = reglasRonda.filter(function (r) {
                return r.texto !== reglaRondaActual.texto;
            });
        }
        reglaRondaActual = elegirAzar(candidatas);
        puntosRondaActual = reglaRondaActual.puntos || puntosPorAcierto;
        if ($reglaRonda.length) {
            $reglaRonda.text(reglaRondaActual.texto);
        }
    }

    function resetearReglaPorDefecto() {
        reglaRondaActual = null;
        puntosRondaActual = puntosPorAcierto;
        if ($reglaRonda.length) {
            $reglaRonda.text(reglasRonda[0].texto);
        }
    }

    function inicializarJugadores() {
        jugadores = [];
        if (jugadoresGuardados.length > 0) {
            var limite = Math.min(jugadoresGuardados.length, 6);
            for (var i = 0; i < limite; i++) {
                jugadores.push({
                    id: jugadoresGuardados[i].id !== undefined ? jugadoresGuardados[i].id : i,
                    nombre: jugadoresGuardados[i].nombre,
                    img: jugadoresGuardados[i].img || "media/img/sip.png",
                    puntos: 0
                });
            }
        } else {
            jugadores = [
                { id: 1, nombre: "Fiestero", img: "media/img/personajes/VERDE1.png", puntos: 0 },
                { id: 2, nombre: "DJ", img: "media/img/personajes/VERDE2.png", puntos: 0 },
                { id: 3, nombre: "Leyenda", img: "media/img/personajes/AMARILLO2.png", puntos: 0 },
                { id: 4, nombre: "Rocker", img: "media/img/personajes/ROSA1.png", puntos: 0 },
                { id: 5, nombre: "Estrella", img: "media/img/personajes/VERDE2.png", puntos: 0 }
            ];
        }
    }

    function obtenerIconoPodio(posicion, puntos) {
        var rutaPng = "";
        if (!puntos || puntos <= 0) {
            return "<span class='qz-score-medalla' aria-hidden='true'></span>";
        }
        if (posicion === 0) rutaPng = iconosPodioPng.primero;
        else if (posicion === 1) rutaPng = iconosPodioPng.segundo;
        else if (posicion === 2) rutaPng = iconosPodioPng.tercero;

        if (!rutaPng) {
            return "<span class='qz-score-medalla' aria-hidden='true'></span>";
        }
        return "<span class='qz-score-medalla'>" +
            "<img src='" + rutaPng + "' alt='Puesto " + (posicion + 1) + "' class='qz-score-medalla-img' onerror=\"this.parentNode.style.display='none'\">" +
            "</span>";
    }

    function pintarScoreboard() {
        var ranking = jugadores.slice().sort(function (a, b) {
            if (b.puntos !== a.puntos) return b.puntos - a.puntos;
            return a.id - b.id;
        });

        var html = "";
        for (var i = 0; i < ranking.length; i++) {
            var j = ranking[i];
            var claseGanador = (j.id === ganadorRondaId) ? " activo ganador-ronda" : "";
            html +=
                "<li class='qz-score-item" + claseGanador + "' data-jugador-id='" + j.id + "'>" +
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

    function marcarGanadorRonda(idJugador) {
        var jugador = jugadores.find(function (p) { return p.id === idJugador; });
        if (!jugador) return;

        var puntosDeEstaRonda = puntosRondaActual || puntosPorAcierto;

        if (ganadorRondaId === idJugador) {
            jugador.puntos = Math.max(0, jugador.puntos - (puntosGanadorRonda || puntosDeEstaRonda));
            ganadorRondaId = null;
            puntosGanadorRonda = 0;
        } else {
            if (ganadorRondaId !== null) {
                var anterior = jugadores.find(function (p) { return p.id === ganadorRondaId; });
                if (anterior) {
                    anterior.puntos = Math.max(0, anterior.puntos - (puntosGanadorRonda || puntosDeEstaRonda));
                }
            }
            jugador.puntos += puntosDeEstaRonda;
            ganadorRondaId = idJugador;
            puntosGanadorRonda = puntosDeEstaRonda;
        }
        pintarScoreboard();
    }

    function revertirGanadorRondaActual() {
        if (ganadorRondaId === null) return;
        var anterior = jugadores.find(function (p) { return p.id === ganadorRondaId; });
        if (anterior) {
            anterior.puntos = Math.max(0, anterior.puntos - (puntosGanadorRonda || puntosRondaActual || puntosPorAcierto));
        }
        ganadorRondaId = null;
        puntosGanadorRonda = 0;
        pintarScoreboard();
    }

    function pintarModalWinner() {
        if (!$winnerGrid.length) return;
        var html = "";
        for (var i = 0; i < jugadores.length; i++) {
            var j = jugadores[i];
            var seleccionada = (j.id === ganadorRondaId) ? " is-selected" : "";
            html +=
                "<button type='button' class='soh-winner-item" + seleccionada + "' data-jugador-id='" + j.id + "'>" +
                    "<img src='" + j.img + "' alt='" + j.nombre + "' class='soh-winner-avatar'>" +
                    "<span class='soh-winner-nombre'>" + j.nombre + "</span>" +
                "</button>";
        }
        $winnerGrid.html(html);
    }

    function abrirModalWinner() {
        if (!$modalWinner.length) {
            lanzarSiguienteRonda();
            return;
        }
        detenerAudio();
        pendienteSiguienteRonda = true;
        pintarModalWinner();
        $modalWinner.removeAttr("hidden");
    }

    function cerrarModalWinner() {
        if (timerAvanceWinner !== null) {
            clearTimeout(timerAvanceWinner);
            timerAvanceWinner = null;
        }
        if ($modalWinner.length) {
            $modalWinner.attr("hidden", true);
        }
        pendienteSiguienteRonda = false;
    }

    function actualizarProgresoRonda() {
        var mostrado = Math.min(rondaActual, totalRondas);
        var fraccion = mostrado / totalRondas;
        var offset = perimetroCirculo * (1 - fraccion);
        $circuloCrono.attr("stroke-dashoffset", offset);
        $contadorRonda.text(mostrado + "/" + totalRondas);
        if ($textoSegundos.length) {
            $textoSegundos.text(duracionCorte + "s");
        }
    }

    function limpiarTimers() {
        while (timersCuenta.length > 0) {
            clearTimeout(timersCuenta.pop());
        }
        if (temporizadorCorte !== null) {
            clearTimeout(temporizadorCorte);
            temporizadorCorte = null;
        }
    }

    function detenerAudio() {
        tokenReproduccion++;
        limpiarTimers();
        audio.pause();
        audio.currentTime = 0;
        if (!estaRevelada) {
            setIconoAudio("parado");
        }
    }

    function buscarItunesJSONP(termino, limite) {
        return new Promise(function (resolve, reject) {
            var cb = "sohCB_" + Math.random().toString(36).slice(2);
            var script = document.createElement("script");
            var resuelto = false;

            function limpiar() {
                delete window[cb];
                if (script.parentNode) script.parentNode.removeChild(script);
            }

            var timeoutId = setTimeout(function () {
                if (resuelto) return;
                resuelto = true;
                limpiar();
                reject(new Error("Timeout JSONP iTunes"));
            }, 8000);

            window[cb] = function (data) {
                if (resuelto) return;
                resuelto = true;
                clearTimeout(timeoutId);
                limpiar();
                resolve((data && data.results) || []);
            };

            script.onerror = function () {
                if (resuelto) return;
                resuelto = true;
                clearTimeout(timeoutId);
                limpiar();
                reject(new Error("Error JSONP iTunes"));
            };

            var params = new URLSearchParams({
                term: termino,
                media: "music",
                entity: "song",
                limit: String(limite || 6),
                country: "ES",
                callback: cb
            });

            script.src = "https://itunes.apple.com/search?" + params.toString();
            document.body.appendChild(script);
        });
    }

    async function obtenerCancionRonda(indiceRonda) {
        var listaCats = (Array.isArray(configGuardada.categorias) && configGuardada.categorias.length > 0)
            ? configGuardada.categorias
            : categorias;
        var cat = listaCats[indiceRonda % listaCats.length];
        $categoria.html("Category: <b>" + cat.nombre + "</b>");

        for (var intento = 0; intento < 6; intento++) {
            var artista = elegirAzar(cat.artistas);
            var resultados = await buscarItunesJSONP(artista, 6);
            var candidatas = resultados.filter(function (item) {
                return item && item.previewUrl && !usadas.has(item.trackId);
            });

            if (candidatas.length > 0) {
                var elegida = elegirAzar(candidatas);
                usadas.add(elegida.trackId);
                return elegida;
            }
        }
        throw new Error("No se encontró preview disponible");
    }

    function mostrarVistaEscucha(textoEstado, estadoIcono) {
        estaRevelada = false;
        $revelado.attr("hidden", true);
        $cabeceraRonda.removeAttr("hidden");
        $vistaEscucha.removeAttr("hidden");
        $estadoJuego.text(textoEstado || "Listening!");
        setIconoAudio(estadoIcono || "sonar");
        $btnRepeat.prop("disabled", !cancionActual);
        $btnReveal.prop("disabled", !cancionActual);
    }

    function reproducirConCuentaAtras(segundos, conCuenta) {
        if (!cancionActual || !cancionActual.previewUrl) return;

        detenerAudio();
        var token = tokenReproduccion;
        var urlPreview = cancionActual.previewUrl.replace(/^http:\/\//i, "https://");
        audio.src = urlPreview;
        audio.currentTime = 0;
        audio.load();

        function arrancarAudio() {
            if (token !== tokenReproduccion) return;
            if (!estaRevelada) {
                $estadoJuego.text("Listening!");
                setIconoAudio("sonar");
            }
            audio.play().then(function () {
                if (token !== tokenReproduccion) return;
                temporizadorCorte = setTimeout(function () {
                    if (token !== tokenReproduccion) return;
                    audio.pause();
                    if (!estaRevelada) {
                        $estadoJuego.text("Time's up! Reveal the song");
                        setIconoAudio("parado");
                    }
                }, (segundos || duracionCorte) * 1000);
            }).catch(function () {
                if (!estaRevelada) {
                    $estadoJuego.text("Tap Repeat to play");
                    setIconoAudio("parado");
                }
            });
        }

        if (!conCuenta || estaRevelada) {
            arrancarAudio();
            return;
        }

        setIconoAudio("sonar");
        $estadoJuego.text("3");
        timersCuenta.push(setTimeout(function () {
            if (token === tokenReproduccion) $estadoJuego.text("2");
        }, 650));
        timersCuenta.push(setTimeout(function () {
            if (token === tokenReproduccion) $estadoJuego.text("1");
        }, 1300));
        timersCuenta.push(setTimeout(function () {
            if (token === tokenReproduccion) arrancarAudio();
        }, 1950));
    }

    function revelarCancion() {
        if (!cancionActual) return;
        detenerAudio();
        estaRevelada = true;

        var portadaAlta = (cancionActual.artworkUrl100 || "").replace("100x100", "600x600");
        $portada.attr("src", portadaAlta).attr("alt", cancionActual.trackName || "Album cover");
        $tituloCancion.text(cancionActual.trackName || "");
        $artistaCancion.text(cancionActual.artistName || "");

        $cabeceraRonda.attr("hidden", true);
        $vistaEscucha.attr("hidden", true);
        $revelado.removeAttr("hidden");

        $btnRepeat.prop("disabled", true);
        $btnReveal.prop("disabled", true);

        var urlPreview = (cancionActual.previewUrl || "").replace(/^http:\/\//i, "https://");
        if (urlPreview) {
            audio.src = urlPreview;
            audio.currentTime = 0;
            audio.play().catch(function () {});
        }
    }

    function resetearPartidaSipOrHit() {
        totalRondas = leerRondasConfiguradas();
        configGuardada = JSON.parse(sessionStorage.getItem("siporhit_soh_config")) || {};
        rondaActual = 0;
        partidaIniciada = false;
        partidaTerminada = false;
        usadas.clear();
        ganadorRondaId = null;
        puntosGanadorRonda = 0;
        cancionActual = null;
        resetearReglaPorDefecto();
        inicializarJugadores();
        pintarScoreboard();
        actualizarProgresoRonda();
        mostrarVistaEscucha("Press START to begin", "parado");
        $btnRepeat.prop("disabled", true);
        $btnReveal.prop("disabled", true);
        setTextoBotonPrincipal("START");
    }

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

    async function lanzarSiguienteRonda() {
        if (cargandoCancion) return;
        cerrarModalWinner();
        detenerAudio();

        if (partidaTerminada) {
            resetearPartidaSipOrHit();
            return;
        }

        if (partidaIniciada && rondaActual >= totalRondas) {
            abrirPodioFinJuego();
            return;
        }

        cargandoCancion = true;
        partidaIniciada = true;
        ganadorRondaId = null;
        puntosGanadorRonda = 0;
        pintarScoreboard();
        asignarReglaRonda();

        $btnNext.prop("disabled", true);
        $btnRepeat.prop("disabled", true);
        $btnReveal.prop("disabled", true);
        mostrarVistaEscucha("Loading...", "sonar");

        try {
            cancionActual = await obtenerCancionRonda(rondaActual);
            rondaActual++;
            actualizarProgresoRonda();
            mostrarVistaEscucha("3", "sonar");
            $btnRepeat.prop("disabled", false);
            $btnReveal.prop("disabled", false);
            reproducirConCuentaAtras(duracionCorte, true);

            if (rondaActual >= totalRondas) {
                setTextoBotonPrincipal("FINISH GAME");
            } else {
                setTextoBotonPrincipal("NEXT SONG");
            }
        } catch (err) {
            $estadoJuego.text("Couldn't load track. Try again.");
            setIconoAudio("parado");
            if (rondaActual === 0) {
                partidaIniciada = false;
                setTextoBotonPrincipal("START");
            }
        } finally {
            cargandoCancion = false;
            $btnNext.prop("disabled", false);
        }
    }

    $scoreLista.on("click", ".qz-score-item", function () {
        marcarGanadorRonda(Number($(this).attr("data-jugador-id")));
    });

    $winnerGrid.on("click", ".soh-winner-item", function () {
        if (timerAvanceWinner !== null) return;
        var idJugador = Number($(this).attr("data-jugador-id"));
        marcarGanadorRonda(idJugador);
        pintarModalWinner();

        timerAvanceWinner = setTimeout(function () {
            timerAvanceWinner = null;
            cerrarModalWinner();
            lanzarSiguienteRonda();
        }, 260);
    });

    $btnWinnerSkip.on("click", function () {
        if (timerAvanceWinner !== null) return;
        revertirGanadorRondaActual();
        cerrarModalWinner();
        lanzarSiguienteRonda();
    });

    $modalWinner.on("click", "[data-cerrar-modal]", function () {
        cerrarModalWinner();
    });

    $(document).on("keydown", function (evento) {
        if (evento.key === "Escape" && pendienteSiguienteRonda) {
            cerrarModalWinner();
        }
    });

    $btnRepeat.on("click", function () {
        if ($(this).prop("disabled")) return;
        reproducirConCuentaAtras(duracionCorte, false);
    });

    $btnReveal.on("click", function () {
        if ($(this).prop("disabled")) return;
        revelarCancion();
    });

    $btnNext.on("click", function () {
        if ($(this).prop("disabled")) return;
        if (partidaTerminada) {
            resetearPartidaSipOrHit();
            return;
        }
        if (partidaIniciada && estaRevelada && !pendienteSiguienteRonda) {
            abrirModalWinner();
            return;
        }
        lanzarSiguienteRonda();
    });

    $(window).on("pagehide", detenerAudio);
    $(window).on("pageshow", function (evento) {
        if (evento.originalEvent && evento.originalEvent.persisted) detenerAudio();
    });

    resetearPartidaSipOrHit();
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
        primero: "media/podio/trofeo_azul.png",
        segundo: "media/podio/estrella_azul.png",
        tercero: "media/podio/fueguito_azul.png"
    };

    // Iconos de la lista Final ranking dentro de la modal
    var ICONOS_RANKING_DEFECTO = {
        primero: "media/podio/trofeo_azul.png",
        segundo: "media/podio/estrella_azul.png",
        tercero: "media/podio/fueguito_azul.png"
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

