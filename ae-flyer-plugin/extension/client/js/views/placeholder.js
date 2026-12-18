/* Vista genérica para módulos que llegan en fases siguientes. */
window.Views.register("__placeholder", function (el, mod) {
  var esc = window.UI.esc;
  el.innerHTML =
    '<div class="card"><span class="eyebrow">Llega en la Fase ' + mod.phase + '</span>' +
    "<h2>" + esc(mod.label) + "</h2><p>" + esc(mod.desc) + "</p>" +
    '<ul class="feature-list">' + (mod.features || []).map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul></div>";
});
