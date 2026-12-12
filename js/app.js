// [MENU RESPONSIVE]

$(".menu-btn").on("click", function () {
    $(".menu").slideToggle();
    $(this).toggleClass("abierto");

})

$(".menu a").on("click", function() {
    $(".menu").slideUp();
    $(".menu-btn").removeClass("abierto");
})

// [PERSONJES DRAGGABLE FOOTER]
$(function () {
        $(".footer_personaje").draggable({
            containment: ".footer",
            scroll: false,
            stack: ".footer_personaje"
        });
    });