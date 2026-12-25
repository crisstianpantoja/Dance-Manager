/*
 * Módulo Animar: entradas y salidas en 1 clic (Fade, Slide, Scale, Blur, Bounce) con stagger,
 * y wiggle. Todo pasa por el motor DSL (animate_in / animate_out / wiggle) y queda editable
 * con los controles [PREFIJO] de cada capa.
 */
window.Views.register("animar", function (el) {
  var K = window.Kit, P = window.UI.esc(window.APP_CONFIG.prefix);
  var state = { kind: "in", preset: "slide", direction: "up" };
  var PRESETS = [
    { id: "fade", label: "Fade", glyph: "\u25D0", fx: "fade" },
    { id: "slide", label: "Slide", glyph: "\u2191", fx: "slide" },
    { id: "scale", label: "Scale", glyph: "\u25A3", fx: "scale" },
    { id: "blur", label: "Blur", glyph: "\u25CC", fx: "blur" },
    { id: "bounce", label: "Bounce", glyph: "\u25CF", fx: "bounce" }
  ];

  el.innerHTML =
    '<div class="card">' +
      '<div class="seg" id="an-kind"><button type="button" data-id="in" class="active">Entrada</button><button type="button" data-id="out">Salida</button></div>' +
      K.tiles("an-presets", PRESETS, state.preset) +
      '<span class="label" style="margin-top:0">Dirección (Slide)</span>' +
      '<div class="dpad" id="an-dir">' +
        '<button type="button" data-id="up" class="active" title="Arriba">\u2191</button>' +
        '<button type="button" data-id="down" title="Abajo">\u2193</button>' +
        '<button type="button" data-id="left" title="Izquierda">\u2190</button>' +
        '<button type="button" data-id="right" title="Derecha">\u2192</button>' +
      "</div>" +
      K.slider("an-dur", "Duración", 0.1, 3, 0.05, 0.6, " s") +
      K.slider("an-int", "Intensidad", 0, 100, 1, 40, "%") +
      K.slider("an-delay", "Retraso", 0, 3, 0.05, 0, " s") +
      K.slider("an-stagger", "Stagger entre capas", 0, 1, 0.01, 0.08, " s") +
      '<button class="btn primary block" id="an-apply" style="margin-top:6px">' + window.Icons.svg("play") + '<span id="an-apply-label">Aplicar entrada a las capas seleccionadas</span></button>' +
      '<p class="hint">Nace en el playhead. Ajusta después con los controles <b>[' + P + '] Entrada</b> / <b>Salida</b> en Controles de efectos (el menú Tipo cambia el preset).</p>' +
    "</div>" +
    '<div class="card"><h2>Wiggle</h2><p>Movimiento orgánico suave desde el playhead.</p>' +
      K.slider("wg-freq", "Frecuencia", 0.2, 10, 0.1, 2, " /s") +
      K.slider("wg-amp", "Amplitud", 1, 100, 1, 12, " px") +
      '<button class="btn block" id="wg-apply">Aplicar wiggle a las capas seleccionadas</button>' +
    "</div>";

  K.bindSliders(el);
  K.resultsCard(el);

  var dpad = el.querySelector("#an-dir");
  function syncDir() { dpad.classList.toggle("disabled", state.preset !== "slide"); }
  syncDir();

  K.bindPick(el, "#an-kind", function (id) {
    state.kind = id;
    el.querySelector("#an-apply-label").textContent = "Aplicar " + (id === "in" ? "entrada" : "salida") + " a las capas seleccionadas";
    // Valores típicos de salida un poco más cortos
    if (id === "out" && K.val("an-dur") === 0.6) { setSlider("an-dur", 0.5); }
  });
  K.bindPick(el, "#an-presets", function (id) { state.preset = id; syncDir(); });
  K.bindPick(el, "#an-dir", function (id) { state.direction = id; });

  function setSlider(id, v) {
    var s = document.getElementById(id);
    s.value = v;
    s.dispatchEvent(new Event("input"));
  }

  el.querySelector("#an-apply").addEventListener("click", function (e) {
    var type = state.kind === "in" ? "animate_in" : "animate_out";
    K.busy(e.currentTarget, window.UI.runProgram([{
      type: type,
      params: {
        preset: state.preset, direction: state.direction, duration: K.val("an-dur"),
        intensity: K.val("an-int"), delay: K.val("an-delay"), stagger: K.val("an-stagger")
      }
    }], state.kind === "in" ? "Entrada" : "Salida"));
  });

  el.querySelector("#wg-apply").addEventListener("click", function (e) {
    K.busy(e.currentTarget, window.UI.runProgram([{
      type: "wiggle", params: { frequency: K.val("wg-freq"), amplitude: K.val("wg-amp") }
    }], "Wiggle"));
  });
});
