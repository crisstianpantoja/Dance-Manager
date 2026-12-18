/*
 * Utilidades de interfaz: estado "Pensando -> Aplicando -> Listo", toasts,
 * escape de HTML y el ejecutor común de acciones (UI.run).
 */
window.UI = (function () {
  var STEPS = ["thinking", "applying", "done"];
  var bar, msgEl, toasts, doneTimer;

  function init() {
    bar = document.getElementById("statusbar");
    msgEl = document.getElementById("status-msg");
    toasts = document.getElementById("toasts");
    setState("idle");
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // state: idle | thinking | applying | done | error
  function setState(state, message) {
    clearTimeout(doneTimer);
    var activeIdx = STEPS.indexOf(state === "error" ? bar.getAttribute("data-step") : state);
    bar.classList.toggle("is-done", state === "done");
    bar.classList.toggle("is-error", state === "error");
    if (state !== "error") { bar.setAttribute("data-step", state); }
    var items = bar.querySelectorAll(".pipeline li");
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle("active", i === activeIdx);
      items[i].classList.toggle("passed", activeIdx > -1 && i < activeIdx);
    }
    msgEl.textContent = message || "";
    if (state === "done") {
      doneTimer = setTimeout(function () { setState("idle", ""); }, 4000);
    }
  }

  function toast(kind, title, text) {
    var t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.innerHTML = "<b>" + esc(title) + "</b>" + (text ? esc(text) : "");
    toasts.appendChild(t);
    setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, kind === "error" ? 7000 : 3500);
    t.addEventListener("click", function () { if (t.parentNode) { t.parentNode.removeChild(t); } });
  }

  /*
   * Ejecuta una acción del motor mostrando el estado.
   * opts: { action, args, label }. ("Pensando" lo marcará la IA en la Fase 4.)
   */
  function run(opts) {
    setState("applying", opts.label || "");
    return window.Bridge.call(opts.action, opts.args).then(function (res) {
      if (res.ok) {
        setState("done", (res.data && res.data.summary) || "Listo");
        if (window.Store) { window.Store.pushResult(res.data); }
      } else {
        var msg = window.Errors.format(res.error);
        setState("error", msg);
        toast("error", "No se pudo aplicar", msg);
      }
      return res;
    });
  }

  return { init: init, esc: esc, setState: setState, toast: toast, run: run };
})();

/* Estado compartido mínimo (historial de resultados para el panel "Resultado"). */
window.Store = (function () {
  var results = [];
  var listeners = [];
  return {
    results: results,
    pushResult: function (r) {
      if (!r) { return; }
      results.unshift({ at: new Date(), data: r });
      if (results.length > 30) { results.pop(); }
      listeners.forEach(function (fn) { fn(results); });
    },
    onResults: function (fn) { listeners.push(fn); }
  };
})();

/* Piezas de vista reutilizables. */
window.Kit = (function () {
  var esc = function (s) { return window.UI.esc(s); };

  function slider(id, label, min, max, step, value, unit) {
    return '<div class="slider"><div class="slider-head"><span>' + esc(label) + '</span><b id="' + id + '-val">' +
      value + (unit || "") + '</b></div><input type="range" id="' + id + '" min="' + min + '" max="' + max +
      '" step="' + step + '" value="' + value + '" data-unit="' + (unit || "") + '"></div>';
  }

  // Conecta los sliders de un contenedor para que muestren su valor.
  function bindSliders(root) {
    var inputs = root.querySelectorAll('input[type="range"]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener("input", function (e) {
        var el = document.getElementById(e.target.id + "-val");
        if (el) { el.textContent = e.target.value + e.target.getAttribute("data-unit"); }
      });
    }
  }

  function val(id) { return parseFloat(document.getElementById(id).value); }

  function resultsHTML(results) {
    if (!results.length) { return '<p class="empty">A\u00FAn no se ha aplicado nada.</p>'; }
    var html = '<ul class="result-list">';
    results.slice(0, 8).forEach(function (r) {
      var d = r.data;
      var time = r.at.toTimeString().substr(0, 8);
      html += "<li>" + esc(d.summary || d.action) + " <small>\u00B7 " + time + "</small>";
      (d.applied || []).forEach(function (a) {
        html += '<br><small>' + esc(a.layer) + (typeof a.start === "number" ? " \u2014 inicia en " + a.start.toFixed(2) + " s" : "") + "</small>";
      });
      html += "</li>";
      (d.warnings || []).forEach(function (w) {
        html += '<li class="warn">' + esc(w.layer) + " <small>\u00B7 omitida (" + esc(w.code) + ")</small></li>";
      });
    });
    return html + "</ul>";
  }

  return { slider: slider, bindSliders: bindSliders, val: val, resultsHTML: resultsHTML };
})();
