document.addEventListener("DOMContentLoaded", () => {
    const API_BASE = "https://api.truthordarebot.xyz/v1";
    const TIEMPO_TURNO = 20;
    const CIRCUNFERENCIA = 2 * Math.PI * 52; // 326.73

    const FALLBACK = {
        truth: [
            "What is the oddest form of entertainment you enjoy?",
            "What is the most embarrassing thing you have done in public?",
            "Who in this group would survive a zombie apocalypse first and why?"
        ],
        dare: [
            "Do your best dramatic whisper reading the last text you sent.",
            "Hold a serious face while someone tries to make you laugh for 15 seconds.",
            "Speak in an accent for the next two rounds."
        ]
    };

    function cargarJugadoresDesdeLobby() {
        try {
            const raw = sessionStorage.getItem("siporhit_jugadores");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed.map((p, idx) => ({
                        id: idx,
                        nombre: p.nombre || p.name || `Player ${idx + 1}`,
                        avatar: p.img || p.avatar || "media/img/personajes/azulin.png",
                        puntos: 0
                    }));
                }
            }
        } catch (e) {
            console.warn("No se pudieron leer siporhit_jugadores:", e);
        }

        return [
            { id: 0, nombre: "Player 1", avatar: "media/img/personajes/azulin.png", puntos: 0 },
            { id: 1, nombre: "Player 2", avatar: "media/img/personajes/rosin.png", puntos: 0 }
        ];
    }

    function cargarRondasDesdeLobby() {
        const rawRondas = Number(sessionStorage.getItem("siporhit_rondas"));
        return Number.isFinite(rawRondas) && rawRondas > 0 ? rawRondas : 10;
    }

    const jugadores = cargarJugadoresDesdeLobby();
    const totalRondas = cargarRondasDesdeLobby();

    let turnoActual = 0;
    let rondaActual = 1;
    let partidaTerminada = false;
    let animando = false;
    let respondidoEnTurno = false;
    let segundosRestantes = TIEMPO_TURNO;
    let intervaloTimer = null;

    // Elementos del DOM
    const elInfoPartida = document.getElementById("si-info-partida");
    const elTurnoNombre = document.getElementById("si-turno-nombre");
    const elTurnoAvatar = document.getElementById("si-turno-avatar");
    const btnTruth = document.getElementById("si-btn-truth");
    const btnDare = document.getElementById("si-btn-dare");

    const elPreguntaContenedor = document.getElementById("si-pregunta-contenedor");
    const elPreguntaEtiqueta = document.getElementById("si-pregunta-etiqueta");
    const elPreguntaTexto = document.getElementById("si-pregunta-texto");
    const btnRight = document.getElementById("si-btn-right");
    const btnWrong = document.getElementById("si-btn-wrong");
    const btnNextTurn = document.getElementById("si-btn-next-turn");

    const elScoreLista = document.getElementById("si-score-lista");
    const elRondaContador = document.getElementById("si-ronda-contador");
    const elSegundosTexto = document.getElementById("si-segundos-texto");
    const elCronoCirculo = document.getElementById("si-crono-circulo");

    if (elCronoCirculo) {
        elCronoCirculo.style.strokeDasharray = CIRCUNFERENCIA;
    }

    if (elInfoPartida) {
        elInfoPartida.textContent = `${jugadores.length} PARTICIPANTS · ${totalRondas} ROUNDS`;
    }

    function renderScore() {
        if (!elScoreLista) return;
        const ordenados = [...jugadores].sort((a, b) => b.puntos - a.puntos);
        elScoreLista.innerHTML = "";

        ordenados.forEach((jugador, index) => {
            const icono = index === 0 && jugador.puntos > 0 ? " 🏆" : "";
            const li = document.createElement("li");
            li.className = "si-score-item";
            li.innerHTML = `
                <div class="si-score-jugador">
                    <img src="${jugador.avatar}" alt="${jugador.nombre}" class="si-score-avatar">
                    <span>${jugador.nombre}</span>
                </div>
                <span class="si-score-puntos">${jugador.puntos}${icono}</span>
            `;
            elScoreLista.appendChild(li);
        });
    }

    function actualizarTurnoUI() {
        const jugador = jugadores[turnoActual];
        if (elTurnoNombre) elTurnoNombre.textContent = jugador.nombre;
        if (elTurnoAvatar) {
            elTurnoAvatar.src = jugador.avatar;
            elTurnoAvatar.alt = jugador.nombre;
        }
        if (elRondaContador) {
            elRondaContador.textContent = `${rondaActual}/${totalRondas}`;
        }
    }

    function iniciarTemporizador() {
        clearInterval(intervaloTimer);
        segundosRestantes = TIEMPO_TURNO;
        actualizarCronoVisual();

        intervaloTimer = setInterval(() => {
            segundosRestantes -= 0.25;
            if (segundosRestantes <= 0) {
                segundosRestantes = 0;
                clearInterval(intervaloTimer);
            }
            actualizarCronoVisual();
        }, 250);
    }

    function detenerTemporizador() {
        clearInterval(intervaloTimer);
    }

    function actualizarCronoVisual() {
        const segMostrados = Math.ceil(segundosRestantes);
        if (elSegundosTexto) elSegundosTexto.textContent = `${segMostrados}s`;
        if (elCronoCirculo) {
            const progreso = Math.max(0, segundosRestantes / TIEMPO_TURNO);
            elCronoCirculo.style.strokeDashoffset = CIRCUNFERENCIA * (1 - progreso);
        }
    }

    async function obtenerPregunta(tipo) {
        const endpoint = tipo === "DARE" ? "dare" : "truth";
        try {
            const res = await fetch(`${API_BASE}/${endpoint}?rating=pg13`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (data && data.question) return data.question;
            throw new Error("Sin campo question");
        } catch (err) {
            console.warn("Usando pregunta local de respaldo:", err);
            const lista = FALLBACK[endpoint];
            return lista[Math.floor(Math.random() * lista.length)];
        }
    }

    async function manejarEleccion(tipo, botonElegido, botonOtro) {
        if (partidaTerminada || animando) return;
        animando = true;

        respondidoEnTurno = false;
        btnRight.disabled = false;
        btnWrong.disabled = false;
        btnRight.classList.remove("seleccionado", "no-seleccionado");
        btnWrong.classList.remove("seleccionado", "no-seleccionado");
        btnNextTurn.classList.remove("visible");

        if (elPreguntaEtiqueta) elPreguntaEtiqueta.textContent = tipo;
        if (elPreguntaTexto) elPreguntaTexto.textContent = "Loading...";

        // 1. La tarjeta no elegida desaparece; la elegida se expande y gira
        botonOtro.classList.add("no-elegida");
        botonElegido.classList.add("elegida-expandiendo");

        const preguntaPromise = obtenerPregunta(tipo);

        // 2. A mitad del giro (400ms), entra la cara trasera ocupando las dos tarjetas
        setTimeout(async () => {
            elPreguntaContenedor.classList.add("activo");
            const pregunta = await preguntaPromise;
            if (elPreguntaTexto) elPreguntaTexto.textContent = pregunta;
            animando = false;
        }, 400);
    }

    function manejarRespuesta(esCorrecto) {
        if (partidaTerminada || respondidoEnTurno) return;
        respondidoEnTurno = true;
        detenerTemporizador();

        btnRight.disabled = true;
        btnWrong.disabled = true;

        if (esCorrecto) {
            btnRight.classList.add("seleccionado");
            btnWrong.classList.add("no-seleccionado");
            jugadores[turnoActual].puntos += 100;
            renderScore();
        } else {
            btnWrong.classList.add("seleccionado");
            btnRight.classList.add("no-seleccionado");
        }

        const esUltimoTurnoDeUltimaRonda =
            rondaActual >= totalRondas && turnoActual === jugadores.length - 1;

        btnNextTurn.querySelector("span").textContent = esUltimoTurnoDeUltimaRonda
            ? "FINISH GAME"
            : "NEXT TURN";
        btnNextTurn.classList.add("visible");
    }

    function resetearTarjetas() {
        elPreguntaContenedor.classList.remove("activo");
        btnTruth.classList.remove("elegida-expandiendo", "no-elegida");
        btnDare.classList.remove("elegida-expandiendo", "no-elegida");
        btnNextTurn.classList.remove("visible");
    }

    function mostrarFinalPartida() {
        partidaTerminada = true;
        detenerTemporizador();
        const ganador = [...jugadores].sort((a, b) => b.puntos - a.puntos)[0];

        elPreguntaEtiqueta.textContent = "GAME OVER";
        elPreguntaTexto.textContent = ganador
            ? `Winner: ${ganador.nombre} (${ganador.puntos} pts)`
            : "Game finished!";
        btnRight.style.display = "none";
        btnWrong.style.display = "none";
        btnNextTurn.querySelector("span").textContent = "PLAY AGAIN";
    }

    function siguienteTurno() {
        if (animando) return;

        if (partidaTerminada) {
            jugadores.forEach((j) => { j.puntos = 0; });
            turnoActual = 0;
            rondaActual = 1;
            partidaTerminada = false;
            btnRight.style.display = "";
            btnWrong.style.display = "";
            btnNextTurn.querySelector("span").textContent = "NEXT TURN";
            renderScore();
            resetearTarjetas();
            actualizarTurnoUI();
            iniciarTemporizador();
            return;
        }

        const esUltimoTurno = turnoActual === jugadores.length - 1;
        if (esUltimoTurno && rondaActual >= totalRondas) {
            mostrarFinalPartida();
            return;
        }

        if (esUltimoTurno) {
            turnoActual = 0;
            rondaActual += 1;
        } else {
            turnoActual += 1;
        }

        resetearTarjetas();
        actualizarTurnoUI();
        iniciarTemporizador();
    }

    btnTruth?.addEventListener("click", () => manejarEleccion("TRUTH", btnTruth, btnDare));
    btnDare?.addEventListener("click", () => manejarEleccion("DARE", btnDare, btnTruth));
    btnRight?.addEventListener("click", () => manejarRespuesta(true));
    btnWrong?.addEventListener("click", () => manejarRespuesta(false));
    btnNextTurn?.addEventListener("click", siguienteTurno);

    renderScore();
    actualizarTurnoUI();
    iniciarTemporizador();
});