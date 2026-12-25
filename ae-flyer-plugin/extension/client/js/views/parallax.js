/*
 * Módulo Parallax: separa las capas en Z según su rol (fondo atrás, fotos al medio, textos adelante),
 * crea el rig de cámara y compensa escala y posición: con la cámara quieta el flyer se ve igual.
 */
window.Views.register("parallax", function (el) {
  var K = window.Kit, esc = window.UI.esc, P = esc(window.APP_CONFIG.prefix);
  el.innerHTML =
    '<div class="card"><h2>Profundidad por rol</h2>' +
      "<p>Fondo atrás, fotos al medio, textos adelante. Se crea la cámara y nada cambia de tamaño ni de lugar hasta que la muevas.</p>" +
      K.slider("px-depth", "Profundidad", 0, 150, 1, 50, "%") +
      K.slider("px-margin", "Margen extra del fondo", 0, 40, 1, 10, "%") +
      K.check("px-sel", "Solo las capas seleccionadas", false) +
      '<button class="btn primary block" id="px-apply">' + window.Icons.svg("parallax") + "Aplicar parallax y crear cámara</button>" +
      '<p class="hint">Luego ajusta <b>[' + P + '] Parallax: Profundidad</b> en el rig y <b>Nivel</b> en cada capa (+ atrás, − adelante).</p>' +
    "</div>";

  K.bindSliders(el);
  var roles = K.rolesCard(el, { depth: true });
  K.resultsCard(el);

  el.querySelector("#px-apply").addEventListener("click", function (e) {
    var action = { type: "parallax", params: { depth: K.val("px-depth"), margin: K.val("px-margin") } };
    if (el.querySelector("#px-sel").checked) { action.target = ["@seleccion"]; }
    K.busy(e.currentTarget, window.UI.runProgram([action], "Parallax")).then(roles.reload);
  });
});
