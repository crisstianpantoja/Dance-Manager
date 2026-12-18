/*
 * Módulo Animar. En la Fase 1 solo trae la acción de prueba del motor:
 * "Pop de entrada" con controles editables [PREFIJO] (sin keyframes).
 */
window.Views.register("animar", function (el) {
  var K = window.Kit, P = window.APP_CONFIG.prefix;
  el.innerHTML =
    '<div class="card"><span class="eyebrow">Prueba del motor \u00B7 Fase 1</span>' +
      "<h2>Pop de entrada</h2>" +
      "<p>Nace en el playhead. Crea en cada capa los controles <b>[" + window.UI.esc(P) + "] Pop</b> (Inicio, Retraso, Duraci\u00F3n, Intensidad) " +
      "y los enlaza por expresi\u00F3n a Escala y Opacidad: aj\u00FAstalo con sliders en Controles de efectos.</p>" +
      K.slider("pop-int", "Intensidad (rebote)", 0, 100, 1, 30, "%") +
      K.slider("pop-dur", "Duraci\u00F3n", 0.1, 3, 0.05, 0.6, " s") +
      K.slider("pop-delay", "Retraso", 0, 2, 0.05, 0, " s") +
      K.slider("pop-stagger", "Stagger entre capas", 0, 1, 0.01, 0.08, " s") +
      '<button class="btn primary block" id="pop-apply" style="margin-top:6px">' + window.Icons.svg("play") + "Aplicar a capas seleccionadas</button>" +
    "</div>" +
    '<div class="card"><h2>Resultado</h2><div id="anim-results"></div></div>';

  K.bindSliders(el);
  var results = el.querySelector("#anim-results");
  results.innerHTML = K.resultsHTML(window.Store.results);

  var btn = el.querySelector("#pop-apply");
  btn.addEventListener("click", function () {
    btn.disabled = true;
    window.UI.run({
      action: "test_pop",
      label: "Pop de entrada",
      args: { intensity: K.val("pop-int"), duration: K.val("pop-dur"), delay: K.val("pop-delay"), stagger: K.val("pop-stagger") }
    }).then(function (res) {
      btn.disabled = false;
      results.innerHTML = K.resultsHTML(window.Store.results);
      if (res.ok) { window.App.refreshComp(); }
    });
  });
});
