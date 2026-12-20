// INICIALIZAR AOS 
AOS.init({
   duration: 2000, 
   offset: 200, 
   once: true, 
});

// [MENU RESPONSIVE]
$(".menu-btn").on("click", function () {
    $(".menu").slideToggle();
    $(this).toggleClass("abierto");
});

$(".menu a").on("click", function () {
    $(".menu").slideUp();
    $(".menu-btn").removeClass("abierto");
});


// [PERSONAJES DRAGGABLE FOOTER]
$(function () {
    $(".footer_personaje").draggable({
        containment: ".footer",
        scroll: false,
        stack: ".footer_personaje"
    });
});

// [HOME ACORDEON]
$(function () {
    $(".home_acordeon-cabecera").on("click", function () {
        const contenido = $(this).next(".home_acordeon-contenido");

        $(".home_acordeon-contenido").not(contenido).slideUp(250);
        $(".home_acordeon-cabecera").not(this).removeClass("abierto");

        contenido.slideToggle(250);
        $(this).toggleClass("abierto");
    });
});

// [NEWSLETTER MODAL]
$(function () {
    const $form = $(".footer_form");
    const $modal = $("#newsletterModal");
    let ultimoFoco = null;

    if (!$form.length || !$modal.length) {
        return;
    }

    $form.attr("novalidate", "novalidate");

    const $errorMsg = $('<p class="footer_form-error" role="alert" aria-live="polite"></p>');
    $form.append($errorMsg);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function validarFormulario() {
        const $name = $form.find('input[type="text"]').eq(0);
        const $surname = $form.find('input[type="text"]').eq(1);
        const $email = $form.find('input[type="email"]');
        const $checkbox = $form.find(".footer_checkbox");
        const $checkboxLabel = $form.find(".footer_checkbox-label");

        const nameVal = $.trim($name.val());
        const surnameVal = $.trim($surname.val());
        const emailVal = $.trim($email.val());

        $form.find(".footer_input").removeClass("is-invalid");
        $checkboxLabel.removeClass("is-invalid");
        $errorMsg.text("");

        let primerInvalido = null;
        let mensajeError = "";

        if (!nameVal) {
            $name.addClass("is-invalid");
            primerInvalido = primerInvalido || $name;
            mensajeError = "Please enter your name.";
        }

        if (!surnameVal) {
            $surname.addClass("is-invalid");
            primerInvalido = primerInvalido || $surname;
            if (!mensajeError) mensajeError = "Please enter your surname.";
        }

        if (!emailVal || !emailRegex.test(emailVal)) {
            $email.addClass("is-invalid");
            primerInvalido = primerInvalido || $email;
            if (!mensajeError) mensajeError = "Please enter a valid email address.";
        }

        if (!$checkbox.is(":checked")) {
            $checkboxLabel.addClass("is-invalid");
            primerInvalido = primerInvalido || $checkbox;
            if (!mensajeError) mensajeError = "You must accept the terms and conditions.";
        }

        if (primerInvalido) {
            $errorMsg.text(mensajeError);
            primerInvalido.trigger("focus");
            return false;
        }

        return true;
    }

    function abrirModal() {
        ultimoFoco = document.activeElement;
        $modal.removeAttr("hidden");
        $("body").addClass("modal-open");
        $modal.find(".newsletter-modal_close").trigger("focus");
    }

    function cerrarModal() {
        $modal.attr("hidden", "hidden");
        $("body").removeClass("modal-open");
        if (ultimoFoco && $(ultimoFoco).length) {
            $(ultimoFoco).trigger("focus");
        }
    }

    $form.on("input change", ".footer_input, .footer_checkbox", function () {
        if ($(this).hasClass("footer_checkbox")) {
            $(this).closest(".footer_checkbox-label").removeClass("is-invalid");
        } else {
            $(this).removeClass("is-invalid");
        }
        if (validarSilencioso()) {
            $errorMsg.text("");
        }
    });

    function validarSilencioso() {
        const texts = $form.find('input[type="text"]');
        const nameOk = $.trim(texts.eq(0).val()).length > 0;
        const surnameOk = $.trim(texts.eq(1).val()).length > 0;
        const emailOk = emailRegex.test($.trim($form.find('input[type="email"]').val()));
        const termsOk = $form.find(".footer_checkbox").is(":checked");
        return nameOk && surnameOk && emailOk && termsOk;
    }

    $form.on("submit", function (e) {
        e.preventDefault();

        if (!validarFormulario()) {
            return;
        }

        // Aquí podrías enganchar un fetch/AJAX a tu endpoint si más adelante guardas altas en backend.
        $form[0].reset();
        $form.find(".footer_input").removeClass("is-invalid");
        $form.find(".footer_checkbox-label").removeClass("is-invalid");
        $errorMsg.text("");

        abrirModal();
    });

    $modal.on("click", "[data-close-modal]", function () {
        cerrarModal();
    });

    $(document).on("keydown", function (e) {
        if (e.key === "Escape" && !$modal.is("[hidden]")) {
            cerrarModal();
        }
    });
});

