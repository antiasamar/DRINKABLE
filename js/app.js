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