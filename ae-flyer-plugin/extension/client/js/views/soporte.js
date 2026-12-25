/* Módulo Soporte: diagnóstico de conexión, composición y capas del PSD detectadas. */
window.Views.register("soporte", function (el) {
  var esc = window.UI.esc;
  var ROLE_LABEL = {
    background: "Fondo", photo: "Foto", artist: "Artista", date: "Fecha",
    address: "Direcci\u00F3n", elements: "Elementos", light: "Luz",
    title: "T\u00EDtulo", logo: "Logo", info: "Info"
  };
  var EXPECTED = ["background", "photo", "artist", "date", "address", "elements", "light"];

  el.innerHTML =
    '<div class="card"><h2>Diagn\u00F3stico</h2><p>Comprueba la conexi\u00F3n con After Effects y qu\u00E9 capas del flyer reconoce el plugin.</p>' +
    '<button class="btn primary block" id="diag-run">' + window.Icons.svg("refresh") + "Ejecutar diagn\u00F3stico</button></div>" +
    '<div id="diag-out"></div>';

  var out = el.querySelector("#diag-out");

  function render(d) {
    var html = '<div class="card"><h2>After Effects</h2><dl class="kv">' +
      "<dt>Versi\u00F3n AE</dt><dd>" + esc(d.aeVersion) + "</dd>" +
      "<dt>Sistema</dt><dd>" + esc(d.os) + "</dd>" +
      "<dt>Motor de expresiones</dt><dd>" + esc(d.expressionEngine || "\u2014") + "</dd>" +
      "<dt>Motor del plugin</dt><dd>v" + esc(d.pluginVersion) + " \u00B7 prefijo [" + esc(d.prefix) + "]</dd>" +
      "<dt>Proyecto</dt><dd>" + esc(d.projectName || "sin guardar") + "</dd></dl></div>";

    if (!d.comp) {
      html += '<div class="notice">No hay composici\u00F3n activa. Abre tu composici\u00F3n, haz clic en su l\u00EDnea de tiempo y repite el diagn\u00F3stico.</div>';
      out.innerHTML = html;
      return;
    }
    var c = d.comp, found = {};
    c.layers.forEach(function (l) { if (l.role) { found[l.role] = true; } });
    var missing = EXPECTED.filter(function (r) { return !found[r]; });

    html += '<div class="card"><h2>' + esc(c.name) + '</h2><dl class="kv">' +
      "<dt>Tama\u00F1o</dt><dd>" + c.width + " \u00D7 " + c.height + "</dd>" +
      "<dt>FPS \u00B7 duraci\u00F3n</dt><dd>" + (+c.fps).toFixed(2) + " \u00B7 " + (+c.duration).toFixed(2) + " s</dd>" +
      "<dt>Playhead</dt><dd>" + (+c.time).toFixed(2) + " s</dd></dl></div>";

    html += '<div class="card"><h2>Capas (' + c.layers.length + ")</h2>";
    if (missing.length) {
      html += '<p>Sin detectar: ' + missing.map(function (r) { return '<span class="tag warn">' + ROLE_LABEL[r] + "</span>"; }).join("") + "</p>";
    } else {
      html += '<p><span class="tag ok" style="margin-left:0">Todas las capas del flyer detectadas</span></p>';
    }
    html += '<ul class="list">' + c.layers.map(function (l) {
      return "<li><span class=\"idx\">" + l.index + "</span><span class=\"name\">" + esc(l.name) +
        (l.selected ? '<span class="sel">\u25CF</span>' : "") + "</span>" +
        (l.role ? '<span class="tag role">' + ROLE_LABEL[l.role] + "</span>" : "") +
        '<span class="tag">' + esc(l.type) + (l.threeD ? " 3D" : "") + "</span></li>";
    }).join("") + "</ul></div>";
    out.innerHTML = html;
  }

  el.querySelector("#diag-run").addEventListener("click", function () {
    window.UI.setState("applying", "Diagn\u00F3stico");
    window.Bridge.call("ping", {}).then(function (res) {
      if (!res.ok) {
        var msg = window.Errors.format(res.error);
        window.UI.setState("error", msg);
        window.UI.toast("error", "Diagn\u00F3stico", msg);
        return;
      }
      window.UI.setState("done", "Conexi\u00F3n correcta");
      render(res.data);
    });
  });
});
