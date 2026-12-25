/*
 * Módulo Parallax: separa las capas en Z según su rol (fondo atrás, fotos al medio, textos adelante),
 * crea el rig de cámara y compensa escala y posición: con la cámara quieta el flyer se ve igual.
 */
window.Views.register("parallax", function (el) {
  var K = window.Kit, esc = window.UI.esc, P = esc(window.APP_CONFIG.prefix);
  var ROLE_LABEL = {
    background: "Fondo", photo: "Foto", artist: "Artista", date: "Fecha", address: "Dirección",
    elements: "Elementos", light: "Luz", title: "Título", logo: "Logo", info: "Info"
  };

  el.innerHTML =
    '<div class="card"><h2>Profundidad por rol</h2>' +
      "<p>Fondo atrás, fotos al medio, textos adelante. Se crea la cámara y nada cambia de tamaño ni de lugar hasta que la muevas.</p>" +
      K.slider("px-depth", "Profundidad", 0, 150, 1, 50, "%") +
      K.slider("px-margin", "Margen extra del fondo", 0, 40, 1, 10, "%") +
      K.check("px-sel", "Solo las capas seleccionadas", false) +
      '<button class="btn primary block" id="px-apply">' + window.Icons.svg("parallax") + "Aplicar parallax y crear cámara</button>" +
      '<p class="hint">Luego ajusta <b>[' + P + '] Parallax: Profundidad</b> en el rig y <b>Nivel</b> en cada capa (+ atrás, − adelante).</p>' +
    "</div>" +
    '<div class="card"><h2>Reparto</h2><div id="px-preview"><p class="empty">Cargando capas…</p></div></div>';

  K.bindSliders(el);
  K.resultsCard(el);

  // Vista previa del reparto con los mismos niveles que usa el motor (DSL.depthForRole).
  window.Bridge.call("ping", {}).then(function (res) {
    var box = el.querySelector("#px-preview");
    if (!res.ok || !res.data.comp) { box.innerHTML = '<p class="empty">Abre una composición para ver el reparto.</p>'; return; }
    var rows = res.data.comp.layers.filter(function (l) {
      return ["camera", "light", "null", "adjustment"].indexOf(l.type) === -1 && !/\] (Rig c|C)ámara$/.test(l.name);
    });
    if (!rows.length) { box.innerHTML = '<p class="empty">No hay capas de contenido.</p>'; return; }
    box.innerHTML = rows.map(function (l) {
      var lv = window.DSL.depthForRole(l.role);
      var left = Math.round((lv + 0.5) / 1.5 * 100);   // -0.5 (adelante) .. 1 (atrás)
      return '<div class="depth-row"><span class="name">' + esc(l.name) + "</span>" +
        (l.role ? '<span class="tag role">' + ROLE_LABEL[l.role] + "</span>" : '<span class="tag">sin rol</span>') +
        '<span class="depth-bar" title="' + (lv > 0 ? "atrás" : "adelante") + " (" + lv + ')"><i style="left:' + left + '%"></i></span></div>';
    }).join("") + '<p class="hint">← adelante · atrás →</p>';
  });

  el.querySelector("#px-apply").addEventListener("click", function (e) {
    var action = { type: "parallax", params: { depth: K.val("px-depth"), margin: K.val("px-margin") } };
    if (el.querySelector("#px-sel").checked) { action.target = ["@seleccion"]; }
    K.busy(e.currentTarget, window.UI.runProgram([action], "Parallax"));
  });
});
