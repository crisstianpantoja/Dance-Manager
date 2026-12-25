/*
 * Módulo Cámara: movimientos (dolly, pan, zoom, órbita, shake) y cortes de cámara entre capas.
 * Todo vive en el rig "[PREFIJO] Rig cámara" como grupos de controles editables.
 */
window.Views.register("camara", function (el) {
  var K = window.Kit, P = window.UI.esc(window.APP_CONFIG.prefix);
  var state = { move: "dolly_in" };
  var MOVES = [
    { id: "dolly_in", label: "Dolly in", glyph: "\u2299" }, { id: "dolly_out", label: "Dolly out", glyph: "\u25CE" },
    { id: "zoom_in", label: "Zoom in", glyph: "+" }, { id: "zoom_out", label: "Zoom out", glyph: "\u2212" },
    { id: "pan_left", label: "Pan", glyph: "\u2190" }, { id: "pan_right", label: "Pan", glyph: "\u2192" },
    { id: "pan_up", label: "Pan", glyph: "\u2191" }, { id: "pan_down", label: "Pan", glyph: "\u2193" },
    { id: "orbit_left", label: "Órbita", glyph: "\u21BA" }, { id: "orbit_right", label: "Órbita", glyph: "\u21BB" },
    { id: "shake", label: "Shake", glyph: "\u2248" }
  ];

  el.innerHTML =
    '<div class="card"><h2>Movimiento</h2><p>Arranca en el playhead. Si las capas no tienen parallax, se pasan a 3D planas para que la cámara tenga efecto.</p>' +
      K.tiles("cm-moves", MOVES, state.move) +
      K.slider("cm-dur", "Duración", 0.5, 15, 0.5, 3, " s") +
      K.slider("cm-int", "Intensidad", 0, 100, 1, 40, "%") +
      '<div id="cm-shake" style="display:none">' + K.slider("cm-freq", "Frecuencia del shake", 0.5, 15, 0.5, 2, " /s") +
        K.check("cm-forever", "Shake hasta el final", true) + "</div>" +
      '<button class="btn primary block" id="cm-apply">' + window.Icons.svg("camara") + "Aplicar movimiento</button>" +
      '<p class="hint">Cada movimiento queda como <b>[' + P + '] Cam N</b> en el rig (Tipo, Inicio, Duración, Intensidad, Dirección).</p>' +
    "</div>" +
    '<div class="card"><h2>Cortes de cámara</h2><p>La cámara salta (o se desliza) a cada capa y la encuadra.</p>' +
      '<span class="label" style="margin-top:0">Capas</span>' +
      '<input class="text" id="ct-targets" value="@fotos">' +
      '<p class="hint">@fotos = FOTO 01, 02… · también nombres separados por coma: FECHA, [Artista], FOTO*</p>' +
      K.slider("ct-hold", "Duración por plano", 0.3, 5, 0.1, 1.5, " s") +
      K.slider("ct-tr", "Transición (0 = corte seco)", 0, 1.5, 0.05, 0.35, " s") +
      K.slider("ct-zoom", "Acercamiento", 0, 100, 1, 60, "%") +
      K.check("ct-wide", "Volver al plano general al final", true) +
      '<button class="btn primary block" id="ct-apply">Aplicar cortes desde el playhead</button>' +
    "</div>" +
    '<div class="card"><h2>Empezar de cero</h2><p>Borra el rig, la cámara y el parallax; las capas vuelven a 2D. Las entradas y salidas se conservan.</p>' +
      '<button class="btn danger block" id="cm-remove">Quitar cámara y parallax</button></div>';

  K.bindSliders(el);
  K.resultsCard(el);

  K.bindPick(el, "#cm-moves", function (id) {
    state.move = id;
    el.querySelector("#cm-shake").style.display = id === "shake" ? "" : "none";
  });

  el.querySelector("#cm-apply").addEventListener("click", function (e) {
    var shake = state.move === "shake";
    K.busy(e.currentTarget, window.UI.runProgram([{
      type: "camera_move",
      params: {
        move: state.move, intensity: K.val("cm-int"), frequency: K.val("cm-freq"),
        duration: shake && el.querySelector("#cm-forever").checked ? 0 : K.val("cm-dur")
      }
    }], "Cámara"));
  });

  el.querySelector("#ct-apply").addEventListener("click", function (e) {
    var targets = el.querySelector("#ct-targets").value.split(",").map(function (s) { return s.replace(/^\s+|\s+$/g, ""); })
      .filter(function (s) { return s; });
    K.busy(e.currentTarget, window.UI.runProgram([{
      type: "camera_cut", target: targets.length ? targets : ["@fotos"],
      params: { hold: K.val("ct-hold"), transition: K.val("ct-tr"), zoom: K.val("ct-zoom"), return_wide: el.querySelector("#ct-wide").checked }
    }], "Cortes de cámara"));
  });

  el.querySelector("#cm-remove").addEventListener("click", function (e) {
    K.busy(e.currentTarget, window.UI.run({ action: "camera_remove", label: "Quitar cámara" }));
  });
});
