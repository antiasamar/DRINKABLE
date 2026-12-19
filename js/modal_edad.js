// [MODAL VERIFICACIÓN DE EDAD 18+]

(function (window, document) {
    "use strict";

    var CLAVE_EDAD = "drinkable_edad_verificada";
    var URL_SALIDA_MENOR = "https://www.google.com";

    function establecerEstadoModal(abierta) {
        var backdrop = document.getElementById("dk-modal-edad");
        if (!backdrop) {
            return;
        }

        if (!abierta) {
            var activo = document.activeElement;
            if (activo && backdrop.contains(activo) && typeof activo.blur === "function") {
                activo.blur();
            }
        }

        backdrop.inert = !abierta;
        backdrop.classList.toggle("is-open", abierta);
        backdrop.setAttribute("aria-hidden", abierta ? "false" : "true");

        document.documentElement.classList.toggle("dk-edad-bloqueada", abierta);
        document.body.classList.toggle("dk-edad-bloqueada", abierta);

        if (abierta) {
            var btnSi = document.getElementById("dk-edad-si");
            if (btnSi && typeof btnSi.focus === "function") {
                btnSi.focus({ preventScroll: true });
            }
        }
    }

    function yaVerificado() {
        try {
            return sessionStorage.getItem(CLAVE_EDAD) === "1";
        } catch (e) {
            return false;
        }
    }

    function guardarVerificado() {
        try {
            sessionStorage.setItem(CLAVE_EDAD, "1");
        } catch (e) {
            // Ignorar si sessionStorage no está disponible
        }
    }

    function init() {
        var backdrop = document.getElementById("dk-modal-edad");
        if (!backdrop) {
            return;
        }

        var btnSi = document.getElementById("dk-edad-si");
        var btnNo = document.getElementById("dk-edad-no");
        var avisoMenor = document.getElementById("dk-edad-aviso-menor");

        if (yaVerificado()) {
            establecerEstadoModal(false);
        } else {
            establecerEstadoModal(true);
        }

        if (btnSi) {
            btnSi.addEventListener("click", function () {
                guardarVerificado();
                establecerEstadoModal(false);
            });
        }

        if (btnNo) {
            btnNo.addEventListener("click", function () {
                if (avisoMenor) {
                    avisoMenor.hidden = false;
                }
                if (btnSi) {
                    btnSi.disabled = true;
                }
                btnNo.disabled = true;
                window.setTimeout(function () {
                    window.location.replace(URL_SALIDA_MENOR);
                }, 900);
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    window.DrinkableEdad = {
        abrir: function () {
            establecerEstadoModal(true);
        },
        cerrar: function () {
            establecerEstadoModal(false);
        },
        reiniciar: function () {
            try {
                sessionStorage.removeItem(CLAVE_EDAD);
            } catch (e) {
                // Ignorar
            }
            establecerEstadoModal(true);
        }
    };
})(window, document);
