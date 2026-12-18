/* Módulo Ajustes (Fase 1: idioma, identidad y recarga del motor en desarrollo). */
window.Views.register("ajustes", function (el) {
  var cfg = window.APP_CONFIG, esc = window.UI.esc;
  el.innerHTML =
    '<div class="card"><h2>General</h2>' +
      '<span class="label">Idioma</span><select class="input" id="set-lang"><option value="es" selected>Espa\u00F1ol</option></select>' +
      '<dl class="kv" style="margin-top:12px">' +
        "<dt>Producto</dt><dd>" + esc(cfg.name) + " v" + esc(cfg.version) + "</dd>" +
        "<dt>Prefijo de controles</dt><dd>[" + esc(cfg.prefix) + "]</dd>" +
        "<dt>Entorno</dt><dd>" + (window.Bridge.inCEP ? "After Effects (CEP)" : "Vista previa en navegador") + "</dd>" +
      "</dl></div>" +
    '<div class="card"><h2>Desarrollo</h2><p>Recarga los archivos .jsx sin reiniciar After Effects (\u00FAtil al editar el motor).</p>' +
      '<button class="btn block" id="set-reload">' + window.Icons.svg("refresh") + "Recargar motor ExtendScript</button></div>" +
    '<div class="card"><span class="eyebrow">Fase 7</span><h2>Licencia y actualizaciones</h2><p>Login, clave de licencia por equipo y actualizaciones llegan en la Fase 7.</p></div>';

  el.querySelector("#set-reload").addEventListener("click", function () {
    window.Bridge.reloadHost().then(function () {
      return window.Bridge.call("init", { prefix: cfg.prefix });
    }).then(function (res) {
      if (res && res.ok) { window.UI.toast("ok", "Motor recargado", "v" + res.data.version); }
      else { window.UI.toast("error", "No se pudo recargar", window.Errors.format(res && res.error)); }
    }, function (err) {
      window.UI.toast("error", "No se pudo recargar", window.Errors.format(err));
    });
  });
});
